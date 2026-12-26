import { cookieHeader, readableCookies } from "./cookies";
import type { Cookie } from "./types";

const SKIP_URL = /^(?:data:|blob:|javascript:|mailto:|tel:|about:|#)/i;

export type RewriteCtx = {
  pageUrl: string;
  origin: string;
  basePath: string;
  sid: string;
  containerId: string;
  jar: Cookie[];
  storage: Record<string, string>;
  desktop: boolean;
};

const AMP = String.fromCharCode(38) + "amp;";
const QUOT = String.fromCharCode(38) + "quot;";
const LT = String.fromCharCode(38) + "lt;";

function escAttr(value: string): string {
  return value.replace(/&/g, AMP).replace(/"/g, QUOT).replace(/</g, LT);
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function assetUrl(ctx: RewriteCtx, abs: string): string {
  const bp = ctx.basePath ? `&bp=${encodeURIComponent(ctx.basePath)}` : "";
  const path = `${ctx.basePath}/api/asset?sid=${encodeURIComponent(ctx.sid)}&c=${encodeURIComponent(ctx.containerId)}&u=${encodeURIComponent(abs)}${bp}`;
  return `${ctx.origin}${path}`;
}

function resolveUrl(raw: string, base: string): string | null {
  if (!raw || SKIP_URL.test(raw.trim())) return null;
  try {
    const abs = new URL(raw, base);
    if (abs.protocol !== "http:" && abs.protocol !== "https:") return null;
    return abs.href;
  } catch {
    return null;
  }
}

export function rewriteCss(css: string, base: string, mapUrl: (abs: string) => string): string {
  const withUrl = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, _q, raw: string) => {
    const abs = resolveUrl(raw.trim(), base);
    if (!abs) return full;
    return `url("${mapUrl(abs)}")`;
  });
  return withUrl.replace(/@import\s+(['"])([^'"]+)\1/gi, (full, _q, raw: string) => {
    const abs = resolveUrl(raw.trim(), base);
    if (!abs) return full;
    return `@import "${mapUrl(abs)}"`;
  });
}

function rewriteSrcset(value: string, base: string, mapUrl: (abs: string) => string): string {
  return value
    .split(",")
    .map((part) => {
      const bits = part.trim().split(/\s+/);
      const first = bits[0];
      if (!first) return part;
      const abs = resolveUrl(first, base);
      if (!abs) return part.trim();
      bits[0] = mapUrl(abs);
      return bits.join(" ");
    })
    .join(", ");
}

function readTag(html: string, start: number): { raw: string; end: number } | null {
  let i = start + 1;
  let quote: string | null = null;
  while (i < html.length) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      i += 1;
      continue;
    }
    if (ch === ">") return { raw: html.slice(start, i + 1), end: i + 1 };
    i += 1;
  }
  return null;
}

function tagName(raw: string): string {
  const m = /^<\s*\/?\s*([a-zA-Z][\w:-]*)/.exec(raw);
  return (m?.[1] ?? "").toLowerCase();
}

function rewriteTag(raw: string, ctx: RewriteCtx): string {
  const closing = /^<\s*\//.test(raw);
  const name = tagName(raw);
  if (!name || closing) return raw;
  if (name === "base") return "";
  if (name === "meta" && /http-equiv\s*=\s*['"]?\s*content-security-policy/i.test(raw)) return "";
  if (name === "meta" && /http-equiv\s*=\s*['"]?\s*refresh/i.test(raw)) return "";
  if (name === "link" && /rel\s*=\s*['"][^'"]*manifest/i.test(raw)) return "";

  let attrs = raw.replace(/\s(?:integrity|nonce|crossorigin|referrerpolicy)\s*=\s*(['"]).*?\1/gi, "");
  attrs = attrs.replace(/\s(?:integrity|nonce)\s*=\s*[^\s>]+/gi, "");

  const map = (abs: string) => assetUrl(ctx, abs);
  attrs = attrs.replace(
    /(\s(?:href|src|poster|data-src|action|formaction|srcset)\s*=\s*)(['"])([\s\S]*?)\2/gi,
    (full, pre: string, q: string, val: string) => {
      const attr = (/\s([^\s=]+)\s*=\s*$/.exec(pre)?.[1] ?? "").toLowerCase();
      if (attr === "srcset") return `${pre}${q}${rewriteSrcset(val, ctx.pageUrl, map)}${q}`;
      const abs = resolveUrl(val, ctx.pageUrl);
      if (!abs) return full;
      const isLink = name === "a" || name === "area";
      const isForm = name === "form" && (attr === "action" || attr === "formaction");
      const isStylesheet = name === "link";
      if ((isLink && attr === "href") || isForm) {
        if (isForm) return ` data-cb-action=${q}${escAttr(abs)}${q} ${attr}=${q}#${q}`;
        return ` data-cb-url=${q}${escAttr(abs)}${q} href=${q}#${q}`;
      }
      if (isStylesheet || attr !== "href") return `${pre}${q}${escAttr(map(abs))}${q}`;
      return `${pre}${q}${escAttr(map(abs))}${q}`;
    },
  );

  attrs = attrs.replace(/(\sstyle\s*=\s*)(['"])([\s\S]*?)\2/gi, (_f, pre: string, q: string, css: string) => {
    return `${pre}${q}${rewriteCss(css, ctx.pageUrl, map).replace(/"/g, QUOT)}${q}`;
  });

  if (!attrs.endsWith(">")) attrs += ">";
  return attrs;
}

function findClose(html: string, from: number, close: string): number {
  const lower = html.toLowerCase();
  const idx = lower.indexOf(close, from);
  return idx === -1 ? html.length : idx + close.length;
}

export function rewriteHtml(html: string, ctx: RewriteCtx): string {
  const map = (abs: string) => assetUrl(ctx, abs);
  let i = 0;
  let out = "";
  const capped = html.length > 2_200_000 ? html.slice(0, 2_200_000) : html;
  while (i < capped.length) {
    if (capped[i] !== "<") {
      const next = capped.indexOf("<", i);
      if (next === -1) {
        out += capped.slice(i);
        break;
      }
      out += capped.slice(i, next);
      i = next;
      continue;
    }
    if (capped.startsWith("<!--", i)) {
      const end = capped.indexOf("-->", i + 4);
      const stop = end === -1 ? capped.length : end + 3;
      out += capped.slice(i, stop);
      i = stop;
      continue;
    }
    const tag = readTag(capped, i);
    if (!tag) {
      out += capped.slice(i);
      break;
    }
    const name = tagName(tag.raw);
    if (name === "script" && !/^<\s*\//.test(tag.raw)) {
      const closeAt = findClose(capped, tag.end, "</script>");
      out += rewriteTag(tag.raw, ctx);
      out += capped.slice(tag.end, closeAt);
      i = closeAt;
      continue;
    }
    if (name === "style" && !/^<\s*\//.test(tag.raw)) {
      const closeAt = findClose(capped, tag.end, "</style>");
      const closeIdx = capped.toLowerCase().lastIndexOf("</style>", closeAt);
      const bodyEnd = closeIdx === -1 ? closeAt : closeIdx;
      out += rewriteTag(tag.raw, ctx);
      out += rewriteCss(capped.slice(tag.end, bodyEnd), ctx.pageUrl, map);
      out += capped.slice(bodyEnd, closeAt);
      i = closeAt;
      continue;
    }
    out += rewriteTag(tag.raw, ctx);
    i = tag.end;
  }
  return out;
}

function shim(ctx: RewriteCtx): string {
  const boot = {
    pageUrl: ctx.pageUrl,
    origin: ctx.origin,
    basePath: ctx.basePath,
    sid: ctx.sid,
    cid: ctx.containerId,
    jar: ctx.jar,
    storage: ctx.storage,
    cookies: readableCookies(ctx.jar, ctx.pageUrl),
  };
  return `<script>(function(){
var B=${jsonForScript(boot)};
var REAL=B.pageUrl;
function abs(u){try{return new URL(u, REAL).href}catch(e){return String(u)}}
function proxied(u){
  var a=abs(u);
  if(a.indexOf(B.origin+B.basePath+"/api/")===0) return a;
  if(!/^https?:/i.test(a)) return u;
  var bp=B.basePath?("&bp="+encodeURIComponent(B.basePath)):"";
  return B.origin+B.basePath+"/api/asset?sid="+encodeURIComponent(B.sid)+"&c="+encodeURIComponent(B.cid)+"&u="+encodeURIComponent(a)+bp;
}
var mem=Object.assign({}, B.storage||{});
function storeApi(persist){
  return {
    getItem:function(k){return Object.prototype.hasOwnProperty.call(mem,k)?String(mem[k]):null},
    setItem:function(k,v){mem[String(k)]=String(v); if(persist) parent.postMessage({t:"storage",op:"set",key:String(k),value:String(v)},"*")},
    removeItem:function(k){delete mem[String(k)]; if(persist) parent.postMessage({t:"storage",op:"remove",key:String(k)},"*")},
    clear:function(){mem={}; if(persist) parent.postMessage({t:"storage",op:"clear"},"*")},
    key:function(i){return Object.keys(mem)[i]||null},
    get length(){return Object.keys(mem).length}
  };
}
try{Object.defineProperty(window,"localStorage",{configurable:true,get:function(){return storeApi(true)}})}catch(e){}
var sessionMem={};
try{Object.defineProperty(window,"sessionStorage",{configurable:true,get:function(){
  return {
    getItem:function(k){return Object.prototype.hasOwnProperty.call(sessionMem,k)?String(sessionMem[k]):null},
    setItem:function(k,v){sessionMem[String(k)]=String(v)},
    removeItem:function(k){delete sessionMem[String(k)]},
    clear:function(){sessionMem={}},
    key:function(i){return Object.keys(sessionMem)[i]||null},
    get length(){return Object.keys(sessionMem).length}
  };
}})}catch(e){}
var cookieStr=B.cookies||"";
try{Object.defineProperty(Document.prototype,"cookie",{configurable:true,
  get:function(){return cookieStr},
  set:function(v){parent.postMessage({t:"cookie",set:String(v),url:REAL},"*"); var p=String(v).split(";")[0]; var i=p.indexOf("="); if(i>0){var n=p.slice(0,i).trim(); var val=p.slice(i+1).trim(); var parts=cookieStr?cookieStr.split("; "):[]; var next=[]; var found=false; for(var k=0;k<parts.length;k++){var eq=parts[k].indexOf("="); if(eq>0 && parts[k].slice(0,eq)===n){found=true; if(val) next.push(n+"="+val);} else if(parts[k]) next.push(parts[k]);} if(!found && val) next.push(n+"="+val); cookieStr=next.join("; ");}}
})}catch(e){}
var seq=1; var pending={};
window.addEventListener("message",function(e){
  var d=e.data; if(!d||d.t!=="fetch-result") return;
  var p=pending[d.id]; if(!p) return; delete pending[d.id];
  if(typeof d.cookieStr==="string") cookieStr=d.cookieStr;
  if(d.error){p.reject(new Error(d.error)); return;}
  var bytes=new Uint8Array(0);
  if(d.bodyB64){var bin=atob(d.bodyB64); bytes=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);}
  var headers=new Headers(d.headers||{});
  p.resolve(new Response(bytes, {status:d.status||200, headers:headers}));
});
function bridge(url, method, headers, body){
  var id=String(++seq);
  return new Promise(function(resolve, reject){
    pending[id]={resolve:resolve, reject:reject};
    parent.postMessage({t:"fetch", id:id, url:url, method:method||"GET", headers:headers||{}, body:body||null}, "*");
    setTimeout(function(){ if(pending[id]){ delete pending[id]; reject(new Error("Container fetch timed out")); } }, 20000);
  });
}
var origFetch=window.fetch;
window.fetch=function(input, init){
  var url=typeof input==="string"?input:(input&&input.url)||"";
  var absUrl=abs(url);
  if(absUrl.indexOf(B.origin)===0) return origFetch(input, init);
  var method=(init&&init.method)||(typeof input!=="string"&&input&&input.method)||"GET";
  var headers={};
  try{
    var h=new Headers((init&&init.headers)||(typeof input!=="string"&&input&&input.headers)||undefined);
    h.forEach(function(v,k){headers[k]=v});
  }catch(e){}
  var body=null;
  if(init&&typeof init.body==="string") body=init.body;
  return bridge(absUrl, method, headers, body);
};
var XO=XMLHttpRequest.prototype.open;
var XS=XMLHttpRequest.prototype.send;
var XH=XMLHttpRequest.prototype.setRequestHeader;
XMLHttpRequest.prototype.open=function(method, url){ this.__cb={method:method, url:abs(url), headers:{}}; return XO.apply(this, arguments); };
XMLHttpRequest.prototype.setRequestHeader=function(k,v){ if(this.__cb) this.__cb.headers[k]=v; return XH.apply(this, arguments); };
XMLHttpRequest.prototype.send=function(body){
  var self=this; var info=this.__cb;
  if(!info || String(info.url).indexOf(B.origin)===0) return XS.apply(this, arguments);
  bridge(info.url, info.method, info.headers, typeof body==="string"?body:null).then(function(res){
    return res.arrayBuffer().then(function(buf){
      var text=new TextDecoder().decode(buf);
      Object.defineProperty(self,"status",{value:res.status});
      Object.defineProperty(self,"readyState",{value:4});
      Object.defineProperty(self,"responseText",{value:text});
      Object.defineProperty(self,"response",{value:text});
      Object.defineProperty(self,"responseURL",{value:info.url});
      if(self.onreadystatechange) self.onreadystatechange();
      if(self.onload) self.onload();
    });
  }).catch(function(){ if(self.onerror) self.onerror(); });
};
function patchProp(proto, prop){
  var d=Object.getOwnPropertyDescriptor(proto, prop); if(!d||!d.set||!d.get) return;
  Object.defineProperty(proto, prop, {configurable:true, get:d.get, set:function(v){ try{ d.set.call(this, proxied(String(v))); }catch(e){ d.set.call(this, v);} }});
}
patchProp(HTMLImageElement.prototype,"src");
patchProp(HTMLScriptElement.prototype,"src");
patchProp(HTMLIFrameElement.prototype,"src");
patchProp(HTMLSourceElement.prototype,"src");
patchProp(HTMLMediaElement.prototype,"src");
try{ patchProp(HTMLLinkElement.prototype,"href"); }catch(e){}
document.addEventListener("click", function(e){
  var n=e.target; if(!n||!n.closest) return;
  var a=n.closest("a,[data-cb-url]"); if(!a) return;
  var href=a.getAttribute("data-cb-url"); if(!href) return;
  e.preventDefault(); e.stopPropagation();
  parent.postMessage({t:"nav", url:href, newTab:a.getAttribute("target")==="_blank"}, "*");
}, true);
document.addEventListener("submit", function(e){
  var form=e.target; if(!form||!form.getAttribute) return;
  var action=form.getAttribute("data-cb-action")||REAL;
  e.preventDefault(); e.stopPropagation();
  var fd=new FormData(form);
  var params=new URLSearchParams();
  fd.forEach(function(v,k){ if(typeof v==="string") params.append(k,v); });
  var method=(form.getAttribute("method")||"GET").toUpperCase();
  if(method==="GET"){
    var u=new URL(action);
    params.forEach(function(v,k){u.searchParams.set(k,v)});
    parent.postMessage({t:"nav", url:u.href}, "*");
  } else {
    parent.postMessage({t:"nav", url:action, method:"POST", body:params.toString(), contentType:"application/x-www-form-urlencoded"}, "*");
  }
}, true);
window.open=function(url){ if(url) parent.postMessage({t:"nav", url:abs(url), newTab:true}, "*"); return null; };
function sendMeta(){
  var icon=document.querySelector('link[rel~="icon"]');
  parent.postMessage({t:"meta", title:document.title||"", favicon: icon? icon.getAttribute("href"): ""}, "*");
}
document.addEventListener("DOMContentLoaded", sendMeta);
setTimeout(sendMeta, 30);
var startY=0;
document.addEventListener("touchstart", function(e){ if(e.touches&&e.touches[0]) startY=e.touches[0].clientY; }, {passive:true});
document.addEventListener("touchend", function(e){
  if(!e.changedTouches||!e.changedTouches[0]) return;
  if((window.scrollY||0)<=2 && e.changedTouches[0].clientY-startY>78) parent.postMessage({t:"refresh"}, "*");
}, {passive:true});
})();</script>`;
}

function csp(origin: string): string {
  const src = `${origin}`;
  return `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' ${src}; style-src 'unsafe-inline' ${src}; img-src ${src} data: blob:; font-src ${src} data:; media-src ${src} data: blob:; connect-src ${src}; frame-src ${src}; worker-src blob:; base-uri 'none'; form-action 'none'">`;
}

export function buildDocument(rawHtml: string, ctx: RewriteCtx): { html: string; title: string } {
  const rewritten = rewriteHtml(rawHtml, ctx);
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rewritten);
  const title = decodeTitle(titleMatch?.[1] ?? "").slice(0, 180);
  const headInject = `${csp(ctx.origin)}<meta name="referrer" content="no-referrer">${viewport(ctx.desktop)}${shim(ctx)}`;
  let html = rewritten;
  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head[^>]*>/i, (m) => `${m}${headInject}`);
  } else if (/<html[^>]*>/i.test(html)) {
    html = html.replace(/<html[^>]*>/i, (m) => `${m}<head>${headInject}</head>`);
  } else {
    html = `<!doctype html><html><head>${headInject}</head><body>${html}</body></html>`;
  }
  return { html, title };
}

function viewport(desktop: boolean): string {
  if (desktop) return `<meta name="viewport" content="width=1280, initial-scale=1">`;
  return `<meta name="viewport" content="width=device-width, initial-scale=1">`;
}

function decodeTitle(value: string): string {
  const amp = String.fromCharCode(38) + "amp;";
  const lt = String.fromCharCode(38) + "lt;";
  const gt = String.fromCharCode(38) + "gt;";
  const quot = String.fromCharCode(38) + "quot;";
  const apos = String.fromCharCode(38) + "#39;";
  const nbsp = String.fromCharCode(38) + "nbsp;";
  return value
    .replace(/<[^>]+>/g, "")
    .replaceAll(amp, "&")
    .replaceAll(lt, "<")
    .replaceAll(gt, ">")
    .replaceAll(quot, '"')
    .replaceAll(apos, "'")
    .replaceAll(nbsp, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function cookieHeaderFor(jar: Cookie[], url: string): string {
  try {
    return cookieHeader(jar, new URL(url));
  } catch {
    return "";
  }
}
