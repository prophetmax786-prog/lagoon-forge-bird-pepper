import type { Cookie } from "./types";

const MULTI_TLDS = new Set(["co.uk", "org.uk", "com.au", "co.in", "com.br", "co.jp", "co.nz", "com.mx"]);

const TRACK_KEYS = new Set([
  "fbclid",
  "gclid",
  "gclsrc",
  "dclid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "yclid",
  "_ga",
  "msclkid",
  "twclid",
  "vero_id",
]);

export function isIp(host: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
  return host.includes(":");
}

export function siteDomain(host: string): string {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
  if (isIp(h) || h === "localhost" || !h.includes(".")) return h;
  const parts = h.split(".");
  if (parts.length <= 2) return h;
  const tail2 = parts.slice(-2).join(".");
  if (MULTI_TLDS.has(tail2) && parts.length >= 3) return parts.slice(-3).join(".");
  return tail2;
}

export function domainMatch(host: string, cookie: Cookie): boolean {
  const h = host.toLowerCase();
  const d = cookie.domain.toLowerCase().replace(/^\./, "");
  if (cookie.hostOnly) return h === d;
  return h === d || h.endsWith(`.${d}`);
}

function defaultPath(pathname: string): string {
  if (!pathname.startsWith("/")) return "/";
  const idx = pathname.lastIndexOf("/");
  if (idx <= 0) return "/";
  return pathname.slice(0, idx);
}

export function cookieHeader(jar: Cookie[], url: URL, now = Date.now()): string {
  const pairs: string[] = [];
  for (const c of jar) {
    if (!c.name) continue;
    if (c.expires && c.expires < now) continue;
    if (c.secure && url.protocol !== "https:") continue;
    if (!domainMatch(url.hostname, c)) continue;
    const path = c.path || "/";
    if (!url.pathname.startsWith(path)) continue;
    pairs.push(`${c.name}=${c.value}`);
  }
  return pairs.join("; ");
}

export function parseSetCookie(header: string, requestUrl: URL): Cookie | null {
  const parts = header.split(";").map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return null;
  const nv = parts[0] ?? "";
  const eq = nv.indexOf("=");
  if (eq <= 0) return null;
  const name = nv.slice(0, eq).trim();
  const value = nv.slice(eq + 1).trim();
  if (!name || /[\s;]/.test(name)) return null;
  let domain = requestUrl.hostname.toLowerCase();
  let hostOnly = true;
  let path = defaultPath(requestUrl.pathname);
  let secure = false;
  let expires: number | undefined;
  let deleteCookie = false;
  for (const attr of parts.slice(1)) {
    const aeq = attr.indexOf("=");
    const key = (aeq === -1 ? attr : attr.slice(0, aeq)).trim().toLowerCase();
    const raw = aeq === -1 ? "" : attr.slice(aeq + 1).trim();
    if (key === "domain" && raw) {
      domain = raw.replace(/^\./, "").toLowerCase();
      hostOnly = false;
      if (domain !== requestUrl.hostname.toLowerCase() && !requestUrl.hostname.toLowerCase().endsWith(`.${domain}`)) {
        return null;
      }
    } else if (key === "path" && raw.startsWith("/")) {
      path = raw.slice(0, 512);
    } else if (key === "secure") {
      secure = true;
    } else if (key === "max-age") {
      const n = Number(raw);
      if (!Number.isFinite(n)) continue;
      if (n <= 0) deleteCookie = true;
      else expires = Date.now() + n * 1000;
    } else if (key === "expires") {
      const t = Date.parse(raw);
      if (!Number.isNaN(t)) {
        if (t <= Date.now()) deleteCookie = true;
        else expires = t;
      }
    }
  }
  if (deleteCookie) {
    return { name, value: "", domain, path, hostOnly, secure, expires: 0 };
  }
  return { name, value: value.slice(0, 4096), domain, path, hostOnly, secure, expires };
}

export function applySetCookie(jar: Cookie[], incoming: Cookie): Cookie[] {
  const next = jar.filter(
    (c) => !(c.name === incoming.name && c.domain === incoming.domain && c.path === incoming.path),
  );
  if (incoming.expires === 0 || incoming.value === "") return next.slice(-40);
  if (incoming.expires && incoming.expires < Date.now()) return next.slice(-40);
  next.push(incoming);
  return next.slice(-40);
}

export function applyDocumentCookie(jar: Cookie[], cookieStr: string, pageUrl: string): Cookie[] {
  let url: URL;
  try {
    url = new URL(pageUrl);
  } catch {
    return jar;
  }
  const parsed = parseSetCookie(cookieStr, url);
  if (!parsed) return jar;
  return applySetCookie(jar, parsed);
}

export function readableCookies(jar: Cookie[], pageUrl: string): string {
  let url: URL;
  try {
    url = new URL(pageUrl);
  } catch {
    return "";
  }
  return cookieHeader(jar, url);
}

export function stripTracking(url: URL): URL {
  const next = new URL(url.href);
  for (const key of [...next.searchParams.keys()]) {
    const k = key.toLowerCase();
    if (k.startsWith("utm_") || TRACK_KEYS.has(k)) next.searchParams.delete(key);
  }
  return next;
}

export function ipBlocked(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v === "::1" || v === "0:0:0:0:0:0:0:1") return true;
  if (v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
  if (v.startsWith("::ffff:")) return ipBlocked(v.slice(7));
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(v);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if ([a, b, Number(m[3]), Number(m[4])].some((n) => n > 255)) return true;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  return false;
}
