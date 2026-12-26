import { lookup } from "node:dns/promises";
import { once } from "node:events";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { connect as netConnect } from "node:net";
import { isIP } from "node:net";
import { connect as tlsConnect } from "node:tls";
import type { Socket } from "node:net";
import { SocksProxyAgent } from "socks-proxy-agent";
import { z } from "zod";
import { applySetCookie, cookieHeader, ipBlocked, parseSetCookie, siteDomain, stripTracking } from "./cookies";
import { buildDocument, rewriteCss, type RewriteCtx } from "./rewrite";
import type { Cookie, RuntimeCfg } from "./types";

const LAB_HOST = "lab.container";
const MOBILE_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const TRACKERS = [
  "google-analytics.com",
  "googletagmanager.com",
  "doubleclick.net",
  "googleadservices.com",
  "googlesyndication.com",
  "scorecardresearch.com",
  "hotjar.com",
  "mixpanel.com",
  "segment.io",
  "segment.com",
  "adnxs.com",
  "taboola.com",
  "outbrain.com",
  "clarity.ms",
  "fullstory.com",
  "criteo.com",
  "quantserve.com",
  "facebook.net",
];

const PEOPLE = [
  {
    id: "ava",
    email: "ava@northwind.dev",
    password: "atlas",
    name: "Ava Shah",
    role: "Finance",
    code: "AV-441",
    note: "The Q4 wire batch is waiting on this login only.",
  },
  {
    id: "ravi",
    email: "ravi@northwind.dev",
    password: "ridge",
    name: "Ravi Menon",
    role: "Studio",
    code: "RV-908",
    note: "Storyboard v3 was shared only with this login.",
  },
] as const;

type ProxyIn = NonNullable<RuntimeCfg["proxy"]>;

type Upstream = {
  status: number;
  headers: Headers;
  body: Uint8Array;
  setCookies: string[];
};

type Session = { jar: Cookie[]; at: number; cfg: RuntimeCfg };

type EngineGlobal = typeof globalThis & {
  __cbSessions?: Map<string, Session>;
  __cbProxyCache?: { at: number; items: { host: string; port: number }[] };
};

function g(): EngineGlobal {
  return globalThis as EngineGlobal;
}

function sessionMap(): Map<string, Session> {
  const box = g();
  box.__cbSessions ??= new Map();
  return box.__cbSessions;
}

function pruneSessions() {
  const now = Date.now();
  const map = sessionMap();
  for (const [key, value] of map) {
    if (now - value.at > 20 * 60 * 1000) map.delete(key);
  }
  if (map.size > 250) {
    const extra = [...map.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, map.size - 200);
    for (const [key] of extra) map.delete(key);
  }
}

function putSession(jar: Cookie[], cfg: RuntimeCfg): string {
  pruneSessions();
  const id = crypto.randomUUID().replace(/-/g, "");
  sessionMap().set(id, { jar, at: Date.now(), cfg });
  return id;
}

function touchSession(sid: string, jar: Cookie[]) {
  const row = sessionMap().get(sid);
  if (!row) return;
  row.jar = jar;
  row.at = Date.now();
}

const proxySchema = z.object({
  id: z.string().max(80),
  kind: z.enum(["http", "https", "socks5"]),
  host: z.string().min(1).max(255),
  port: z.number().int().min(1).max(65535),
  username: z.string().max(128).optional(),
  password: z.string().max(256).optional(),
});

const cookieSchema = z.object({
  name: z.string().max(256),
  value: z.string().max(4096),
  domain: z.string().max(253),
  path: z.string().max(512),
  expires: z.number().optional(),
  secure: z.boolean().optional(),
  hostOnly: z.boolean(),
});

const cfgSchema = z.object({
  tp: z.boolean(),
  dnt: z.boolean(),
  desktop: z.boolean(),
  blockThirdParty: z.boolean(),
  basePath: z.string().max(200),
  proxy: proxySchema.nullable(),
});

const viewSchema = z.object({
  url: z.string().min(1).max(4000),
  containerId: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/),
  jar: z.array(cookieSchema).max(40),
  cfg: cfgSchema,
  method: z.enum(["GET", "POST"]).optional(),
  body: z.string().max(120_000).optional(),
  contentType: z.string().max(200).optional(),
  storage: z.record(z.string(), z.string()).optional(),
});

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function errText(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "Could not open that page.";
}

function safeBase(base: string): string {
  if (!base) return "";
  if (!base.startsWith("/") || base.includes("..") || base.includes("//") || base.includes("\\")) return "";
  if (!/^\/[A-Za-z0-9/_-]+$/.test(base)) return "";
  return base;
}

function requestOrigin(request: Request): string {
  const u = new URL(request.url);
  const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || u.host).split(",")[0]!.trim();
  const proto = (request.headers.get("x-forwarded-proto") || u.protocol.replace(":", "")).split(",")[0]!.trim();
  return `${proto}://${host}`;
}

function capStorage(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value).slice(0, 200)) {
    if (typeof raw === "string" && key.length <= 180 && raw.length <= 8000) out[key] = raw;
  }
  return out;
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("That address is not a valid URL.");
  }
  if (url.username || url.password) throw new Error("Addresses with embedded passwords are blocked.");
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https pages can be opened.");
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (host === LAB_HOST) return url;
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost") ||
    host === "metadata.google.internal"
  ) {
    throw new Error("Local and metadata addresses are blocked.");
  }
  if (isIP(host)) {
    if (ipBlocked(host)) throw new Error("That network address is blocked.");
    return url;
  }
  let records: { address: string }[] = [];
  try {
    records = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error("Could not resolve that host.");
  }
  if (!records.length || records.some((record) => ipBlocked(record.address))) {
    throw new Error("That host points at a blocked network.");
  }
  return url;
}

function isTracker(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  if (host.endsWith("facebook.com") && url.pathname.startsWith("/tr")) return true;
  return TRACKERS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function absorbCookies(jar: Cookie[], setCookies: string[], page: URL, blockThirdParty: boolean): Cookie[] {
  let next = jar;
  for (const header of setCookies) {
    const parsed = parseSetCookie(header, page);
    if (!parsed) continue;
    if (blockThirdParty && siteDomain(parsed.domain) !== siteDomain(page.hostname)) continue;
    next = applySetCookie(next, parsed);
  }
  return next;
}

async function fetchSocks(
  url: string,
  method: string,
  body: string | undefined,
  headers: Record<string, string>,
  proxy: ProxyIn,
): Promise<Upstream> {
  await assertPublicUrl(`http://${proxy.host}:${proxy.port}`);
  const auth =
    proxy.username ? `${encodeURIComponent(proxy.username)}:${encodeURIComponent(proxy.password ?? "")}@` : "";
  const agent = new SocksProxyAgent(`socks5://${auth}${proxy.host}:${proxy.port}`);
  return await new Promise((resolve, reject) => {
    const reqFn = url.startsWith("https:") ? httpsRequest : httpRequest;
    const req = reqFn(
      url,
      { method, headers, agent, timeout: 15000 },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > 2_500_000) {
            req.destroy();
            reject(new Error("That page is too large to open in a container."));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => {
          const setCookies: string[] = [];
          const raw = res.rawHeaders ?? [];
          const headersOut = new Headers();
          for (let i = 0; i < raw.length; i += 2) {
            const key = raw[i];
            const value = raw[i + 1];
            if (!key || value == null) continue;
            if (key.toLowerCase() === "set-cookie") {
              setCookies.push(value);
              continue;
            }
            try {
              headersOut.append(key, value);
            } catch {
              /* ignore invalid header */
            }
          }
          resolve({
            status: res.statusCode ?? 502,
            headers: headersOut,
            body: new Uint8Array(Buffer.concat(chunks)),
            setCookies,
          });
        });
      },
    );
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("The proxy timed out."));
    });
    if (body && method !== "GET" && method !== "HEAD") req.write(body);
    req.end();
  });
}

async function fetchDirect(
  url: string,
  method: string,
  body: string | undefined,
  headers: Record<string, string>,
): Promise<Upstream> {
  const res = await fetch(url, {
    method,
    headers,
    body: body && method !== "GET" && method !== "HEAD" ? body : undefined,
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength > 2_500_000) throw new Error("That page is too large to open in a container.");
  const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  return { status: res.status, headers: res.headers, body: buf, setCookies };
}

function decodeChunked(buf: Buffer): Buffer {
  const parts: Buffer[] = [];
  let index = 0;
  while (index < buf.length) {
    const lineEnd = buf.indexOf("\r\n", index);
    if (lineEnd < 0) break;
    const size = Number.parseInt(buf.slice(index, lineEnd).toString("latin1"), 16);
    if (!Number.isFinite(size) || size <= 0) break;
    const start = lineEnd + 2;
    parts.push(buf.slice(start, start + size));
    index = start + size + 2;
  }
  return Buffer.concat(parts);
}

function parseRawResponse(raw: Buffer): Upstream {
  const sep = raw.indexOf("\r\n\r\n");
  if (sep < 0) throw new Error("The proxy returned an empty response.");
  const head = raw.subarray(0, sep).toString("latin1");
  let payload = raw.subarray(sep + 4);
  const [statusLine, ...headerLines] = head.split("\r\n");
  const status = Number(statusLine?.split(" ")[1] ?? 502);
  const headers = new Headers();
  const setCookies: string[] = [];
  for (const line of headerLines) {
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (key.toLowerCase() === "set-cookie") {
      setCookies.push(value);
      continue;
    }
    try {
      headers.append(key, value);
    } catch {
      /* skip invalid header */
    }
  }
  if (/chunked/i.test(headers.get("transfer-encoding") ?? "")) payload = decodeChunked(payload);
  const length = Number(headers.get("content-length"));
  if (Number.isFinite(length) && length >= 0 && payload.length > length) payload = payload.subarray(0, length);
  if (payload.length > 2_500_000) throw new Error("That page is too large to open in a container.");
  return { status, headers, body: new Uint8Array(payload), setCookies };
}

async function readSocket(socket: Socket): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  socket.on("data", (chunk: Buffer) => {
    size += chunk.length;
    if (size > 2_600_000) socket.destroy();
    else chunks.push(chunk);
  });
  await once(socket, "end").catch(() => undefined);
  return Buffer.concat(chunks);
}

async function openProxyTunnel(proxy: ProxyIn, targetHost: string, targetPort: number): Promise<Socket> {
  await assertPublicUrl(`http://${proxy.host}:${proxy.port}`);
  const socket: Socket = await new Promise((resolve, reject) => {
    const done = (sock: Socket) => resolve(sock);
    const fail = (error: Error) => reject(error);
    if (proxy.kind === "https") {
      const tls = tlsConnect({ host: proxy.host, port: proxy.port, servername: proxy.host });
      tls.once("secureConnect", () => done(tls));
      tls.once("error", fail);
    } else {
      const plain = netConnect(proxy.port, proxy.host);
      plain.once("connect", () => done(plain));
      plain.once("error", fail);
    }
  });
  const auth = proxy.username
    ? `\r\nProxy-Authorization: Basic ${Buffer.from(`${proxy.username}:${proxy.password ?? ""}`).toString("base64")}`
    : "";
  socket.write(`CONNECT ${targetHost}:${targetPort} HTTP/1.1\r\nHost: ${targetHost}:${targetPort}${auth}\r\n\r\n`);
  const headerChunks: Buffer[] = [];
  let header = Buffer.alloc(0);
  while (!header.includes("\r\n\r\n")) {
    const [chunk] = (await once(socket, "data")) as [Buffer];
    headerChunks.push(chunk);
    header = Buffer.concat(headerChunks);
    if (header.length > 16_384) throw new Error("The proxy handshake was too large.");
  }
  const statusLine = header.subarray(0, header.indexOf("\r\n")).toString("latin1");
  if (!/ 200 /.test(statusLine)) {
    socket.destroy();
    throw new Error(`Proxy refused the connection (${statusLine}).`);
  }
  const extra = header.subarray(header.indexOf("\r\n\r\n") + 4);
  if (extra.length) socket.unshift(extra);
  return socket;
}

async function fetchHttpProxy(
  url: string,
  method: string,
  body: string | undefined,
  headers: Record<string, string>,
  proxy: ProxyIn,
): Promise<Upstream> {
  const target = new URL(url);
  const port = Number(target.port || (target.protocol === "https:" ? 443 : 80));
  const tunnel = await openProxyTunnel(proxy, target.hostname, port);
  const socket: Socket =
    target.protocol === "https:"
      ? await new Promise((resolve, reject) => {
          const tls = tlsConnect({ socket: tunnel, servername: target.hostname });
          tls.once("secureConnect", () => resolve(tls));
          tls.once("error", reject);
        })
      : tunnel;
  const path = `${target.pathname || "/"}${target.search}`;
  const lines = [`${method} ${path} HTTP/1.1`, `Host: ${target.host}`];
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === "host") continue;
    lines.push(`${key}: ${value}`);
  }
  if (body && method !== "GET" && method !== "HEAD") lines.push(`Content-Length: ${Buffer.byteLength(body)}`);
  lines.push("Connection: close", "", "");
  socket.write(lines.join("\r\n"));
  if (body && method !== "GET" && method !== "HEAD") socket.write(body);
  socket.end();
  const raw = await readSocket(socket);
  return parseRawResponse(raw);
}

async function fetchUpstream(
  url: string,
  method: string,
  body: string | undefined,
  headers: Record<string, string>,
  proxy: ProxyIn | null,
): Promise<Upstream> {
  if (proxy?.kind === "socks5") return fetchSocks(url, method, body, headers, proxy);
  if (proxy) return fetchHttpProxy(url, method, body, headers, proxy);
  return fetchDirect(url, method, body, headers);
}

function uaFor(desktop: boolean): string {
  return desktop ? DESKTOP_UA : MOBILE_UA;
}

async function requestOnce(
  url: URL,
  method: string,
  body: string | undefined,
  contentType: string | undefined,
  jar: Cookie[],
  cfg: RuntimeCfg,
): Promise<{ upstream: Upstream; jar: Cookie[] }> {
  if (cfg.tp && isTracker(url)) {
    return {
      upstream: { status: 204, headers: new Headers({ "content-type": "text/plain" }), body: new Uint8Array(), setCookies: [] },
      jar,
    };
  }
  const headers: Record<string, string> = {
    "user-agent": uaFor(cfg.desktop),
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "accept-language": "en-US,en;q=0.8",
    "accept-encoding": "identity",
    "cache-control": "no-cache",
  };
  if (cfg.dnt) headers.dnt = "1";
  const cookie = cookieHeader(jar, url);
  if (cookie) headers.cookie = cookie;
  if (body && contentType && method !== "GET" && method !== "HEAD") headers["content-type"] = contentType;
  const upstream = await fetchUpstream(url.href, method, body, headers, cfg.proxy);
  const nextJar = absorbCookies(jar, upstream.setCookies, url, cfg.blockThirdParty);
  return { upstream, jar: nextJar };
}

type Loaded = { status: number; headers: Headers; body: Uint8Array; jar: Cookie[]; finalUrl: string };

async function follow(start: string, method: string, body: string | undefined, contentType: string | undefined, jar: Cookie[], cfg: RuntimeCfg): Promise<Loaded> {
  let current = start;
  let verb = method;
  let payload = body;
  let nextJar = jar;
  for (let hop = 0; hop < 6; hop += 1) {
    let url = await assertPublicUrl(current);
    if (cfg.tp && hop === 0) url = stripTracking(url);
    if (url.hostname === LAB_HOST) {
      const lab = renderLab(url, verb, payload, nextJar);
      return {
        status: 200,
        headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
        body: new TextEncoder().encode(lab.html),
        jar: lab.jar,
        finalUrl: lab.finalUrl,
      };
    }
    const hit = await requestOnce(url, verb, payload, contentType, nextJar, cfg);
    nextJar = hit.jar;
    if ([301, 302, 303, 307, 308].includes(hit.upstream.status)) {
      const loc = hit.upstream.headers.get("location");
      if (!loc) {
        return { status: hit.upstream.status, headers: hit.upstream.headers, body: hit.upstream.body, jar: nextJar, finalUrl: url.href };
      }
      current = new URL(loc, url).href;
      if (hit.upstream.status === 303 || ((hit.upstream.status === 301 || hit.upstream.status === 302) && verb !== "GET")) {
        verb = "GET";
        payload = undefined;
      }
      continue;
    }
    return { status: hit.upstream.status, headers: hit.upstream.headers, body: hit.upstream.body, jar: nextJar, finalUrl: url.href };
  }
  throw new Error("This page redirected too many times.");
}

function decodeBody(buf: Uint8Array, ctype: string): string {
  const match = /charset=([^;]+)/i.exec(ctype);
  let charset = match?.[1]?.trim().replace(/['"]/g, "") || "utf-8";
  if (/iso-8859-1|latin-?1/i.test(charset)) charset = "windows-1252";
  try {
    return new TextDecoder(charset).decode(buf);
  } catch {
    return new TextDecoder().decode(buf);
  }
}

function ctxFor(opts: {
  pageUrl: string;
  origin: string;
  basePath: string;
  sid: string;
  containerId: string;
  jar: Cookie[];
  storage: Record<string, string>;
  desktop: boolean;
}): RewriteCtx {
  return opts;
}

async function loadDocument(opts: {
  url: string;
  jar: Cookie[];
  method: string;
  body?: string;
  contentType?: string;
  cfg: RuntimeCfg;
  storage: Record<string, string>;
  containerId: string;
  origin: string;
}): Promise<{ html: string; jar: Cookie[]; finalUrl: string; title: string; sid: string; status: number }> {
  const loaded = await follow(opts.url, opts.method, opts.body, opts.contentType, opts.jar, opts.cfg);
  const sid = putSession(loaded.jar, opts.cfg);
  const ctype = loaded.headers.get("content-type") ?? "";
  let raw = decodeBody(loaded.body, ctype);
  const looksHtml = /html|xml|text\/plain/i.test(ctype) || /^\s*</.test(raw);
  if (!looksHtml) {
    const link = `${opts.origin}${opts.cfg.basePath}/api/asset?sid=${encodeURIComponent(sid)}&c=${encodeURIComponent(opts.containerId)}&u=${encodeURIComponent(loaded.finalUrl)}`;
    raw = `<!doctype html><html><head><title>File</title></head><body style="font-family:sans-serif"><p>This file is not a web page.</p><p><a href="${link}">Open file</a></p></body></html>`;
  }
  if (/^\s*$/.test(raw) && loaded.status === 204) {
    raw = `<!doctype html><html><head><title>Blocked</title></head><body><p>Tracking request blocked.</p></body></html>`;
  }
  const built = buildDocument(raw, ctxFor({
    pageUrl: loaded.finalUrl,
    origin: opts.origin,
    basePath: opts.cfg.basePath,
    sid,
    containerId: opts.containerId,
    jar: loaded.jar,
    storage: opts.storage,
    desktop: opts.cfg.desktop,
  }));
  return {
    html: built.html,
    jar: loaded.jar,
    finalUrl: loaded.finalUrl,
    title: built.title || hostnameOf(loaded.finalUrl),
    sid,
    status: loaded.status,
  };
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function esc(value: string): string {
  const amp = String.fromCharCode(38) + "amp;";
  const lt = String.fromCharCode(38) + "lt;";
  const gt = String.fromCharCode(38) + "gt;";
  const quot = String.fromCharCode(38) + "quot;";
  return value.replace(/&/g, amp).replace(/</g, lt).replace(/>/g, gt).replace(/"/g, quot);
}

function renderLab(url: URL, method: string, body: string | undefined, jar: Cookie[]): { html: string; jar: Cookie[]; finalUrl: string } {
  let next = jar;
  let error = "";
  if (method === "POST" && url.pathname === "/login") {
    const params = new URLSearchParams(body ?? "");
    const email = params.get("email")?.trim().toLowerCase() ?? "";
    const password = params.get("password") ?? "";
    const person = PEOPLE.find((item) => item.email === email && item.password === password);
    if (!person) error = "Those credentials do not match a Northwind account.";
    else {
      next = applySetCookie(next, {
        name: "nw_session",
        value: person.id,
        domain: LAB_HOST,
        path: "/",
        hostOnly: true,
        secure: true,
      });
      const dest = "https://lab.container/inbox";
      return { html: labInbox(person.id), jar: next, finalUrl: dest };
    }
  }
  if (method === "POST" && url.pathname === "/logout") {
    next = applySetCookie(next, {
      name: "nw_session",
      value: "",
      domain: LAB_HOST,
      path: "/",
      hostOnly: true,
      expires: 0,
    });
    return { html: labLogin(""), jar: next, finalUrl: "https://lab.container/" };
  }
  const session = cookieHeader(next, new URL("https://lab.container/")).split("; ").find((p) => p.startsWith("nw_session="));
  const who = session?.slice("nw_session=".length);
  const person = PEOPLE.find((item) => item.id === who);
  if (person && url.pathname !== "/login") {
    return { html: labInbox(person.id), jar: next, finalUrl: "https://lab.container/inbox" };
  }
  return { html: labLogin(error), jar: next, finalUrl: "https://lab.container/" };
}

function labShell(title: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; font-family: Outfit, system-ui, sans-serif; background:#07090c; color:#e7eef6; }
  main { max-width: 32rem; margin: 0 auto; padding: 1.5rem 1.1rem 3rem; }
  .mark { width:2.4rem; height:2.4rem; border:1px solid #3ee0b0; border-radius:.7rem; position:relative; }
  .mark i { position:absolute; inset:.45rem .35rem .35rem .55rem; background:#3ee0b0; border-radius:.35rem; display:block; }
  h1 { font-size:1.55rem; line-height:1.15; margin:0.8rem 0 .3rem; letter-spacing:-.03em; }
  p { color:#8b98a8; line-height:1.5; }
  .card { background:#10151c; border:1px solid #2a3544; border-radius:1rem; padding:1rem; margin:.8rem 0; }
  button, .btn { font:inherit; border:0; border-radius:.8rem; padding:.85rem 1rem; background:#3ee0b0; color:#04241b; font-weight:650; width:100%; }
  .ghost { background:#171e28; color:#e7eef6; border:1px solid #2a3544; }
  label { display:block; font-size:.8rem; color:#8b98a8; margin:.7rem 0 .3rem; }
  input, textarea { width:100%; box-sizing:border-box; background:#07090c; color:#e7eef6; border:1px solid #2a3544; border-radius:.7rem; padding:.75rem .8rem; font:inherit; }
  .row { display:grid; grid-template-columns:1fr 1fr; gap:.6rem; }
  .err { color:#f07178; }
  code { font-family: "JetBrains Mono", ui-monospace, monospace; color:#3ee0b0; font-size:.85rem; }
  .who { display:flex; justify-content:space-between; gap:1rem; align-items:baseline; }
</style></head><body><main>
  <div class="mark"><i></i></div>
  ${body}
</main></body></html>`;
}

function labLogin(error: string): string {
  const quick = PEOPLE.map(
    (person) => `<form method="POST" action="https://lab.container/login">
      <input type="hidden" name="email" value="${person.email}">
      <input type="hidden" name="password" value="${person.password}">
      <button type="submit">${esc(person.name.split(" ")[0] ?? person.name)} · ${esc(person.role)}</button>
    </form>`,
  ).join("");
  return labShell(
    "Northwind Mail",
    `<h1>Northwind Mail</h1>
     <p>Same site. Separate container. A login in this tab cannot appear in another tab.</p>
     ${error ? `<p class="err">${esc(error)}</p>` : ""}
     <div class="card"><div class="row">${quick}</div>
       <p>Ava uses <code>atlas</code>. Ravi uses <code>ridge</code>.</p>
     </div>
     <form method="POST" action="https://lab.container/login" class="card">
       <label>Work email</label>
       <input name="email" autocomplete="off" placeholder="ava@northwind.dev">
       <label>Password</label>
       <input name="password" type="password" autocomplete="off">
       <div style="height:.8rem"></div>
       <button type="submit">Sign in</button>
     </form>`,
  );
}

function labInbox(id: string): string {
  const person = PEOPLE.find((item) => item.id === id) ?? PEOPLE[0];
  return labShell(
    `Northwind · ${person.name}`,
    `<div class="who"><h1>${esc(person.name)}</h1><span>${esc(person.role)}</span></div>
     <p>${esc(person.note)}</p>
     <div class="card">
       <p>Vault code</p>
       <p><code>${esc(person.code)}</code></p>
       <p>Cookie held by this container only</p>
       <p><code>nw_session=${esc(person.id)}</code></p>
     </div>
     <div class="card">
       <label for="draft">Draft saved in this container's storage</label>
       <textarea id="draft" rows="4" placeholder="Type here, then check the other tab."></textarea>
     </div>
     <form method="POST" action="https://lab.container/logout">
       <button class="ghost" type="submit">Sign out of this container</button>
     </form>
     <script>
       var box=document.getElementById("draft");
       box.value=localStorage.getItem("nw-draft")||"";
       box.addEventListener("input", function(){ localStorage.setItem("nw-draft", box.value); });
     </script>`,
  );
}

export async function handleView(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid request." }, 400);
  }
  const parsed = viewSchema.safeParse(payload);
  if (!parsed.success) return json({ ok: false, error: "Invalid request." }, 400);
  const cfg: RuntimeCfg = { ...parsed.data.cfg, basePath: safeBase(parsed.data.cfg.basePath) };
  try {
    const result = await loadDocument({
      url: parsed.data.url,
      jar: parsed.data.jar,
      method: parsed.data.method ?? "GET",
      body: parsed.data.body,
      contentType: parsed.data.contentType,
      cfg,
      storage: capStorage(parsed.data.storage),
      containerId: parsed.data.containerId,
      origin: requestOrigin(request),
    });
    return json({ ok: true, ...result });
  } catch (error) {
    return json({ ok: false, error: errText(error) });
  }
}

export async function handleAsset(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const sid = url.searchParams.get("sid") ?? "";
  const target = url.searchParams.get("u") ?? "";
  const session = sessionMap().get(sid);
  if (!sid || !session) return new Response("Unknown container session.", { status: 404 });
  session.at = Date.now();
  try {
    const parsed = await assertPublicUrl(target);
    if (parsed.hostname === LAB_HOST) return new Response("Not found.", { status: 404 });
    const bp = safeBase(url.searchParams.get("bp") ?? session.cfg.basePath ?? "");
    const origin = requestOrigin(request);
    const hit = await requestOnce(parsed, "GET", undefined, undefined, session.jar, session.cfg);
    touchSession(sid, hit.jar);
    const ctype = hit.upstream.headers.get("content-type") ?? "application/octet-stream";
    const copy = new Uint8Array(hit.upstream.body.byteLength);
    copy.set(hit.upstream.body);
    let body: BodyInit = new Blob([copy]);
    let type = ctype;
    if (/text\/css/i.test(ctype)) {
      const css = rewriteCss(decodeBody(hit.upstream.body, ctype), parsed.href, (abs) => {
        const extra = bp ? `&bp=${encodeURIComponent(bp)}` : "";
        return `${origin}${bp}/api/asset?sid=${encodeURIComponent(sid)}&c=asset&u=${encodeURIComponent(abs)}${extra}`;
      });
      body = css;
      type = "text/css; charset=utf-8";
    }
    return new Response(body, {
      status: hit.upstream.status || 200,
      headers: {
        "content-type": type,
        "cache-control": "private, max-age=120",
        "x-content-type-options": "nosniff",
        "access-control-allow-origin": "*",
        "referrer-policy": "no-referrer",
      },
    });
  } catch (error) {
    return new Response(errText(error), { status: 502, headers: { "content-type": "text/plain" } });
  }
}

const xhrSchema = z.object({
  url: z.string().min(1).max(4000),
  method: z.string().max(12).optional(),
  headers: z.record(z.string(), z.string()).optional(),
  body: z.string().max(200_000).nullable().optional(),
  jar: z.array(cookieSchema).max(40),
  cfg: cfgSchema,
  sid: z.string().max(80).optional(),
});

export async function handleXhr(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid request." }, 400);
  }
  const parsed = xhrSchema.safeParse(payload);
  if (!parsed.success) return json({ ok: false, error: "Invalid request." }, 400);
  const method = (parsed.data.method ?? "GET").toUpperCase();
  if (!["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].includes(method)) {
    return json({ ok: false, error: "Method not allowed." }, 405);
  }
  const cfg: RuntimeCfg = { ...parsed.data.cfg, basePath: safeBase(parsed.data.cfg.basePath) };
  try {
    const url = await assertPublicUrl(parsed.data.url);
    const headerIn = parsed.data.headers ?? {};
    const contentType = headerIn["content-type"] || headerIn["Content-Type"];
    const hit = await requestOnce(url, method, parsed.data.body ?? undefined, contentType, parsed.data.jar, cfg);
    if (parsed.data.sid) touchSession(parsed.data.sid, hit.jar);
    let bytes = hit.upstream.body;
    if (bytes.byteLength > 1_500_000) bytes = bytes.slice(0, 1_500_000);
    const headers: Record<string, string> = {};
    const pass = hit.upstream.headers.get("content-type");
    if (pass) headers["content-type"] = pass;
    return json({
      ok: true,
      status: hit.upstream.status,
      headers,
      bodyB64: Buffer.from(bytes).toString("base64"),
      jar: hit.jar,
      cookieStr: cookieHeader(hit.jar, url),
    });
  } catch (error) {
    return json({ ok: false, error: errText(error) });
  }
}

const sessionSchema = z.object({
  sid: z.string().min(8).max(80),
  jar: z.array(cookieSchema).max(40),
});

export async function handleSession(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid request." }, 400);
  }
  const parsed = sessionSchema.safeParse(payload);
  if (!parsed.success) return json({ ok: false, error: "Invalid request." }, 400);
  if (!sessionMap().has(parsed.data.sid)) return json({ ok: false, error: "Session expired." }, 404);
  touchSession(parsed.data.sid, parsed.data.jar);
  return json({ ok: true });
}

async function probe(proxy: ProxyIn | null): Promise<{ ok: true; ip: string; via: string } | { ok: false; error: string }> {
  try {
    const upstream = await fetchUpstream(
      "https://api.ipify.org?format=json",
      "GET",
      undefined,
      { accept: "application/json", "user-agent": MOBILE_UA, "accept-encoding": "identity" },
      proxy,
    );
    const data = JSON.parse(new TextDecoder().decode(upstream.body)) as { ip?: string };
    if (!data.ip) return { ok: false, error: "The egress check did not return an address." };
    return { ok: true, ip: data.ip, via: proxy ? `${proxy.kind}://${proxy.host}:${proxy.port}` : "relay" };
  } catch (error) {
    return { ok: false, error: errText(error) };
  }
}

export async function handleIp(request: Request): Promise<Response> {
  let proxy: ProxyIn | null = null;
  if (request.method === "POST") {
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return json({ ok: false, error: "Invalid request." }, 400);
    }
    const parsed = z.object({ proxy: proxySchema.nullable() }).safeParse(payload);
    if (!parsed.success) return json({ ok: false, error: "Invalid proxy." }, 400);
    proxy = parsed.data.proxy;
  }
  return json(await probe(proxy));
}

export async function handleProxies(): Promise<Response> {
  const box = g();
  const fresh = box.__cbProxyCache && Date.now() - box.__cbProxyCache.at < 10 * 60 * 1000;
  if (!fresh) {
    try {
      const res = await fetch(
        "https://api.proxyscrape.com/v2/?request=displayproxies&protocol=http&timeout=3000&country=all&ssl=yes&anonymity=elite",
        { signal: AbortSignal.timeout(6000) },
      );
      const text = await res.text();
      const items = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 40)
        .map((line) => {
          const [host, portRaw] = line.split(":");
          return { host: host?.trim() ?? "", port: Number(portRaw) };
        })
        .filter((item) => item.host && Number.isInteger(item.port) && item.port > 0 && item.port < 65536 && !ipBlocked(item.host));
      box.__cbProxyCache = { at: Date.now(), items: items.slice(0, 20) };
    } catch {
      box.__cbProxyCache = { at: Date.now(), items: box.__cbProxyCache?.items ?? [] };
    }
  }
  return json({
    ok: true,
    warning: "Public relays can read anything you type, including passwords. Use them only on public pages.",
    proxies: box.__cbProxyCache?.items ?? [],
  });
}
