import { r as __toESM } from "../_runtime.mjs";
import { _ as createRootRoute, d as HeadContent, g as createFileRoute, h as lazyRouteComponent, m as Outlet, p as createRouter, u as Scripts, v as useRouter } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as TriangleAlert } from "../_libs/lucide-react.mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { a as number, c as string, i as literal, l as union, n as array, o as object, r as boolean, s as record, t as _enum } from "../_libs/zod.mjs";
import { lookup } from "node:dns/promises";
import { once } from "node:events";
import { request } from "node:http";
import { request as request$1 } from "node:https";
import { connect, isIP } from "node:net";
import { connect as connect$1 } from "node:tls";
import { t as SocksProxyAgent } from "../_libs/socks-proxy-agent.mjs";
// node_modules/.nitro/vite/services/ssr/assets/router-Aod1KiJ6.js
var import_jsx_runtime = require_jsx_runtime();
var import_react = /* @__PURE__ */ __toESM(require_react());
var __defProp = Object.defineProperty;
var __exportAll = (all, flags) => {
	let target = Object.setPrototypeOf({}, null);
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return flags & 2 ? target : Object.preventExtensions(target);
};
var FALLBACK_MESSAGE = "An unexpected error occurred. Try reloading the page.";
function errorMessage(error) {
	if (error instanceof Error && error.message) return error.message;
	if (typeof error === "string" && error) return error;
	return FALLBACK_MESSAGE;
}
function AppErrorComponent({ error }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-red-500",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, {
					className: "size-10",
					strokeWidth: 2
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "text-lg font-semibold",
				children: "Something went wrong"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-md text-sm break-words text-zinc-500 dark:text-zinc-400",
				children: errorMessage(error)
			})
		]
	});
}
/**
* Path-based preview hosts serve the dev server under `/{port_id}/` and strip
* that prefix before forwarding, so SSR sees `/` while the browser URL keeps the
* prefix. TanStack Start resets `basepath` on hydration, so a `rewrite` keeps
* client routing and generated links aligned with the public URL.
*/
var PATH_BASED_PREVIEW_HOSTS = /* @__PURE__ */ new Set([
	"preview.grok.genai.mil",
	"preview.grok.mil",
	"preview.grokgsac.com"
]);
var PORT_ID_PREFIX = /^\/hds-[a-z0-9]+-\d+-[a-z0-9]+(?=\/|$)/i;
function previewPathPrefix(hostname, pathname) {
	if (!PATH_BASED_PREVIEW_HOSTS.has(hostname.toLowerCase())) return void 0;
	return PORT_ID_PREFIX.exec(pathname)?.[0];
}
function prefixRewrite(prefix) {
	return {
		input: ({ url }) => {
			if (url.pathname === prefix) url.pathname = "/";
			else if (url.pathname.startsWith(`${prefix}/`)) url.pathname = url.pathname.slice(prefix.length);
			return url;
		},
		output: ({ url }) => {
			url.pathname = `${prefix}${url.pathname}`;
			return url;
		}
	};
}
function previewPathRewrite() {
	if (typeof window === "undefined") return void 0;
	const prefix = previewPathPrefix(window.location.hostname, window.location.pathname);
	return prefix ? prefixRewrite(prefix) : void 0;
}
/**
* App-wide client provider mounted once near the root (in `src/routes/__root.tsx`):
*
*   <AuthProvider><Outlet /></AuthProvider>
*
* Better Auth's React client (`@/lib/auth/client`) needs NO context provider —
* its `useSession()` works standalone — so this is a passthrough today. It's
* kept as the single, stable mount point for any future client-side providers
* (e.g. a toast or theme provider) without churning the root shell.
*/
function AuthProvider({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children });
}
var CONNECTOR_TOKEN_READY_EVENT = "grok:connector-token-ready";
function isGrokEmbedderOrigin(origin) {
	try {
		const url = new URL(origin);
		if (url.protocol !== "https:" && url.protocol !== "http:") return false;
		const host = url.hostname.toLowerCase();
		if (host === "grok.com" || host.endsWith(".grok.com")) return true;
		if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
		return false;
	} catch {
		return false;
	}
}
function isSandboxPreviewGuestHost(hostname) {
	const host = hostname.toLowerCase();
	return host === "grok-sandbox.com" || host.endsWith(".grok-sandbox.com");
}
function isRemintPreviewPair(guestHost, parentHost) {
	const guest = guestHost.toLowerCase();
	const parent = parentHost.toLowerCase();
	const i = guest.indexOf(".preview.");
	if (i <= 0) return false;
	const label = guest.slice(0, i);
	const rest = guest.slice(i + 9);
	if (label.includes(".") || !rest.includes(".")) return false;
	return parent === rest || parent === `grok.${rest}`;
}
function resolveParentEmbedderOrigin(parentIsSelf, referrer, ancestorOrigin, guestHostname = "") {
	if (parentIsSelf) return null;
	for (const candidate of [referrer, ancestorOrigin ?? ""].filter(Boolean)) try {
		const url = new URL(candidate.includes("://") ? candidate : `https://${candidate}`);
		if (url.protocol !== "https:" && url.protocol !== "http:") continue;
		if (isGrokEmbedderOrigin(url.origin)) return url.origin;
		if (isSandboxPreviewGuestHost(guestHostname) || isRemintPreviewPair(guestHostname, url.hostname)) return url.origin;
	} catch {}
	return null;
}
/**
* Guest side of the grok-web ↔ sandbox preview postMessage bridge.
*
* Activates only when this page is framed by an allowlisted Grok embedder.
* Top-level runs (download/export, local `npm run dev`, deployed sites) noop.
*/
var PREVIEW_BRIDGE_CHANNEL = "grok-preview-bridge";
var EnvelopeSchema = object({
	channel: literal(PREVIEW_BRIDGE_CHANNEL),
	version: number().int().positive(),
	type: string().min(1)
});
var HelloSchema = EnvelopeSchema.extend({ type: literal("hello") });
var NavigateSchema = EnvelopeSchema.extend({
	type: literal("navigate"),
	path: string().min(1)
});
var HistorySchema = EnvelopeSchema.extend({
	type: literal("history"),
	delta: union([literal(-1), literal(1)])
});
var ConnectorTokenReadySchema = EnvelopeSchema.extend({ type: literal("connector-token-ready") });
function isSafeBridgePath(path) {
	if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return false;
	try {
		return new URL(path, "https://preview.invalid").origin === "https://preview.invalid";
	} catch {
		return false;
	}
}
/**
* Origin of the Grok embedder framing this page, or null when the page runs
* top-level (download/export, local `npm run dev`, deployed sites) or under a
* non-Grok parent. Client-only; null during SSR.
*/
function resolveCurrentEmbedderOrigin() {
	if (typeof window === "undefined") return null;
	const ancestorOrigin = typeof location.ancestorOrigins !== "undefined" && location.ancestorOrigins.length > 0 ? location.ancestorOrigins[0] : null;
	return resolveParentEmbedderOrigin(window.parent === window, document.referrer, ancestorOrigin, window.location.hostname);
}
/**
* Install host↔guest messaging. Returns a dispose function.
* Noops (returns a no-op dispose) when not embedded under a Grok parent.
*/
function installPreviewHostBridge(options = {}) {
	const parentOrigin = resolveCurrentEmbedderOrigin();
	if (parentOrigin === null) return () => {};
	const ROOT_STATE_KEY = "__grokPreviewBridgeRoot";
	const originalPushState = window.history.pushState.bind(window.history);
	const originalReplaceState = window.history.replaceState.bind(window.history);
	const isAtHistoryRoot = () => {
		const state = window.history.state;
		return Boolean(state && typeof state === "object" && state[ROOT_STATE_KEY] === true);
	};
	try {
		const current = window.history.state;
		if (!(current !== null && typeof current === "object" && Object.prototype.hasOwnProperty.call(current, ROOT_STATE_KEY))) {
			const isRoot = window.history.length <= 1;
			originalReplaceState(current && typeof current === "object" ? {
				...current,
				[ROOT_STATE_KEY]: isRoot
			} : { [ROOT_STATE_KEY]: isRoot }, "", window.location.href);
		}
	} catch {}
	const post = (message) => {
		window.parent.postMessage(message, parentOrigin);
	};
	const reportLocation = () => {
		post({
			channel: PREVIEW_BRIDGE_CHANNEL,
			version: 1,
			type: "location",
			path: window.location.pathname || "/",
			search: window.location.search,
			hash: window.location.hash
		});
	};
	const reportRoutes = () => {
		const paths = options.getRoutePaths?.() ?? [];
		post({
			channel: PREVIEW_BRIDGE_CHANNEL,
			version: 1,
			type: "routes",
			paths
		});
	};
	const defaultNavigate = (path) => {
		if (!isSafeBridgePath(path)) return;
		try {
			const url = new URL(path, window.location.origin);
			if (url.origin !== window.location.origin) return;
			const next = `${url.pathname}${url.search}${url.hash}`;
			window.history.pushState(window.history.state, "", next);
			window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
		} catch {}
	};
	const navigate = (path) => {
		if (!isSafeBridgePath(path)) return;
		if (options.navigate) {
			options.navigate(path);
			return;
		}
		defaultNavigate(path);
	};
	const announce = () => {
		reportLocation();
		reportRoutes();
		post({
			channel: PREVIEW_BRIDGE_CHANNEL,
			version: 1,
			type: "ready"
		});
	};
	const onHello = (data) => {
		if (!HelloSchema.safeParse(data).success) return;
		announce();
	};
	const onNavigate = (data) => {
		const parsed = NavigateSchema.safeParse(data);
		if (!parsed.success) return;
		navigate(parsed.data.path);
		queueMicrotask(reportLocation);
	};
	const onHistory = (data) => {
		const parsed = HistorySchema.safeParse(data);
		if (!parsed.success) return;
		if (parsed.data.delta === -1 && isAtHistoryRoot()) return;
		window.history.go(parsed.data.delta);
	};
	const onConnectorTokenReady = (data) => {
		if (!ConnectorTokenReadySchema.safeParse(data).success) return;
		window.dispatchEvent(new Event(CONNECTOR_TOKEN_READY_EVENT));
	};
	const hostMessageHandlers = /* @__PURE__ */ new Map([
		["hello", onHello],
		["navigate", onNavigate],
		["history", onHistory],
		["connector-token-ready", onConnectorTokenReady]
	]);
	const onMessage = (event) => {
		if (event.source !== window.parent) return;
		if (event.origin !== parentOrigin) return;
		const envelope = EnvelopeSchema.safeParse(event.data);
		if (!envelope.success || envelope.data.version !== 1) return;
		hostMessageHandlers.get(envelope.data.type)?.(event.data);
	};
	const onPopState = () => {
		reportLocation();
	};
	const onHashChange = () => {
		reportLocation();
	};
	window.history.pushState = (data, unused, url) => {
		const next = data && typeof data === "object" ? {
			...data,
			[ROOT_STATE_KEY]: false
		} : data;
		originalPushState(next, unused, url);
		reportLocation();
	};
	window.history.replaceState = (data, unused, url) => {
		const next = isAtHistoryRoot() ? {
			...data && typeof data === "object" ? data : {},
			[ROOT_STATE_KEY]: true
		} : data;
		originalReplaceState(next, unused, url);
		reportLocation();
	};
	window.addEventListener("message", onMessage);
	window.addEventListener("popstate", onPopState);
	window.addEventListener("hashchange", onHashChange);
	announce();
	return () => {
		window.removeEventListener("message", onMessage);
		window.removeEventListener("popstate", onPopState);
		window.removeEventListener("hashchange", onHashChange);
		window.history.pushState = originalPushState;
		window.history.replaceState = originalReplaceState;
	};
}
/** Collect static path patterns from a TanStack route tree (best-effort). */
function collectRoutePathsFromTree(routeTree) {
	const paths = /* @__PURE__ */ new Set();
	const walk = (node) => {
		if (!node || typeof node !== "object") return;
		const record = node;
		const full = typeof record.fullPath === "string" ? record.fullPath : typeof record.path === "string" ? record.path : null;
		if (full !== null && full !== "") paths.add(full.startsWith("/") ? full : `/${full}`);
		else if (full === "") paths.add("/");
		const children = record.children;
		if (Array.isArray(children)) for (const child of children) walk(child);
		else if (children && typeof children === "object") for (const child of Object.values(children)) walk(child);
	};
	walk(routeTree);
	return [...paths];
}
/**
* Mount once in `__root.tsx` so the Grok preview chrome can drive navigation
* (and later receive registered routes). Noops when the app is not embedded.
*/
function PreviewHostBridge() {
	const router = useRouter();
	(0, import_react.useEffect)(() => {
		return installPreviewHostBridge({
			navigate: (path) => {
				router.history.push(path);
			},
			getRoutePaths: () => collectRoutePathsFromTree(router.routeTree)
		});
	}, [router]);
	return null;
}
var styles_default = "/assets/styles-DkrdJWfw.css";
var APP_NAME = "Container Browser";
var Route$7 = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1, viewport-fit=cover"
			},
			{ title: APP_NAME },
			{
				name: "theme-color",
				content: "#07090c"
			},
			{
				name: "description",
				content: "A mobile browser where every tab is an isolated container with its own logins, cookies, and proxy."
			}
		],
		links: [
			{
				rel: "icon",
				type: "image/svg+xml",
				href: "/favicon.svg"
			},
			{
				rel: "stylesheet",
				href: styles_default
			},
			{
				rel: "manifest",
				href: "/__grok/manifest.webmanifest"
			},
			{
				rel: "apple-touch-icon",
				href: "/__grok/icon-180.png"
			},
			{
				rel: "preconnect",
				href: "https://fonts.googleapis.com"
			},
			{
				rel: "preconnect",
				href: "https://fonts.gstatic.com",
				crossOrigin: "anonymous"
			},
			{
				rel: "stylesheet",
				href: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500&family=Outfit:wght@400;500;600;700&display=swap"
			}
		]
	}),
	component: () => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("html", {
		lang: "en",
		className: "dark",
		suppressHydrationWarning: true,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("head", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeadContent, {}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("body", { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PreviewHostBridge, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AuthProvider, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {}) }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scripts, {})
		] })]
	})
});
var $$splitComponentImporter = () => import("./routes-DIgido_7.mjs");
var Route$6 = createFileRoute("/")({ component: lazyRouteComponent($$splitComponentImporter, "component") });
var MULTI_TLDS = /* @__PURE__ */ new Set([
	"co.uk",
	"org.uk",
	"com.au",
	"co.in",
	"com.br",
	"co.jp",
	"co.nz",
	"com.mx"
]);
var TRACK_KEYS = /* @__PURE__ */ new Set([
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
	"vero_id"
]);
function isIp(host) {
	if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
	return host.includes(":");
}
function siteDomain(host) {
	const h = host.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
	if (isIp(h) || h === "localhost" || !h.includes(".")) return h;
	const parts = h.split(".");
	if (parts.length <= 2) return h;
	const tail2 = parts.slice(-2).join(".");
	if (MULTI_TLDS.has(tail2) && parts.length >= 3) return parts.slice(-3).join(".");
	return tail2;
}
function domainMatch(host, cookie) {
	const h = host.toLowerCase();
	const d = cookie.domain.toLowerCase().replace(/^\./, "");
	if (cookie.hostOnly) return h === d;
	return h === d || h.endsWith(`.${d}`);
}
function defaultPath(pathname) {
	if (!pathname.startsWith("/")) return "/";
	const idx = pathname.lastIndexOf("/");
	if (idx <= 0) return "/";
	return pathname.slice(0, idx);
}
function cookieHeader(jar, url, now = Date.now()) {
	const pairs = [];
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
function parseSetCookie(header, requestUrl) {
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
	let expires;
	let deleteCookie = false;
	for (const attr of parts.slice(1)) {
		const aeq = attr.indexOf("=");
		const key = (aeq === -1 ? attr : attr.slice(0, aeq)).trim().toLowerCase();
		const raw = aeq === -1 ? "" : attr.slice(aeq + 1).trim();
		if (key === "domain" && raw) {
			domain = raw.replace(/^\./, "").toLowerCase();
			hostOnly = false;
			if (domain !== requestUrl.hostname.toLowerCase() && !requestUrl.hostname.toLowerCase().endsWith(`.${domain}`)) return null;
		} else if (key === "path" && raw.startsWith("/")) path = raw.slice(0, 512);
		else if (key === "secure") secure = true;
		else if (key === "max-age") {
			const n = Number(raw);
			if (!Number.isFinite(n)) continue;
			if (n <= 0) deleteCookie = true;
			else expires = Date.now() + n * 1e3;
		} else if (key === "expires") {
			const t = Date.parse(raw);
			if (!Number.isNaN(t)) {
				if (t <= Date.now()) deleteCookie = true;
				else expires = t;
			}
		}
	}
	if (deleteCookie) return {
		name,
		value: "",
		domain,
		path,
		hostOnly,
		secure,
		expires: 0
	};
	return {
		name,
		value: value.slice(0, 4096),
		domain,
		path,
		hostOnly,
		secure,
		expires
	};
}
function applySetCookie(jar, incoming) {
	const next = jar.filter((c) => !(c.name === incoming.name && c.domain === incoming.domain && c.path === incoming.path));
	if (incoming.expires === 0 || incoming.value === "") return next.slice(-40);
	if (incoming.expires && incoming.expires < Date.now()) return next.slice(-40);
	next.push(incoming);
	return next.slice(-40);
}
function applyDocumentCookie(jar, cookieStr, pageUrl) {
	let url;
	try {
		url = new URL(pageUrl);
	} catch {
		return jar;
	}
	const parsed = parseSetCookie(cookieStr, url);
	if (!parsed) return jar;
	return applySetCookie(jar, parsed);
}
function readableCookies(jar, pageUrl) {
	let url;
	try {
		url = new URL(pageUrl);
	} catch {
		return "";
	}
	return cookieHeader(jar, url);
}
function stripTracking(url) {
	const next = new URL(url.href);
	for (const key of [...next.searchParams.keys()]) {
		const k = key.toLowerCase();
		if (k.startsWith("utm_") || TRACK_KEYS.has(k)) next.searchParams.delete(key);
	}
	return next;
}
function ipBlocked(ip) {
	const v = ip.toLowerCase();
	if (v === "::1" || v === "0:0:0:0:0:0:0:1") return true;
	if (v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
	if (v.startsWith("::ffff:")) return ipBlocked(v.slice(7));
	const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(v);
	if (!m) return false;
	const a = Number(m[1]);
	const b = Number(m[2]);
	if ([
		a,
		b,
		Number(m[3]),
		Number(m[4])
	].some((n) => n > 255)) return true;
	if (a === 10 || a === 127 || a === 0) return true;
	if (a === 169 && b === 254) return true;
	if (a === 192 && b === 168) return true;
	if (a === 172 && b >= 16 && b <= 31) return true;
	if (a === 100 && b >= 64 && b <= 127) return true;
	if (a === 198 && (b === 18 || b === 19)) return true;
	return false;
}
var SKIP_URL = /^(?:data:|blob:|javascript:|mailto:|tel:|about:|#)/i;
var AMP = String.fromCharCode(38) + "amp;";
var QUOT = String.fromCharCode(38) + "quot;";
var LT = String.fromCharCode(38) + "lt;";
function escAttr(value) {
	return value.replace(/&/g, AMP).replace(/"/g, QUOT).replace(/</g, LT);
}
function jsonForScript(value) {
	return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function assetUrl(ctx, abs) {
	const bp = ctx.basePath ? `&bp=${encodeURIComponent(ctx.basePath)}` : "";
	const path = `${ctx.basePath}/api/asset?sid=${encodeURIComponent(ctx.sid)}&c=${encodeURIComponent(ctx.containerId)}&u=${encodeURIComponent(abs)}${bp}`;
	return `${ctx.origin}${path}`;
}
function resolveUrl(raw, base) {
	if (!raw || SKIP_URL.test(raw.trim())) return null;
	try {
		const abs = new URL(raw, base);
		if (abs.protocol !== "http:" && abs.protocol !== "https:") return null;
		return abs.href;
	} catch {
		return null;
	}
}
function rewriteCss(css, base, mapUrl) {
	return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, _q, raw) => {
		const abs = resolveUrl(raw.trim(), base);
		if (!abs) return full;
		return `url("${mapUrl(abs)}")`;
	}).replace(/@import\s+(['"])([^'"]+)\1/gi, (full, _q, raw) => {
		const abs = resolveUrl(raw.trim(), base);
		if (!abs) return full;
		return `@import "${mapUrl(abs)}"`;
	});
}
function rewriteSrcset(value, base, mapUrl) {
	return value.split(",").map((part) => {
		const bits = part.trim().split(/\s+/);
		const first = bits[0];
		if (!first) return part;
		const abs = resolveUrl(first, base);
		if (!abs) return part.trim();
		bits[0] = mapUrl(abs);
		return bits.join(" ");
	}).join(", ");
}
function readTag(html, start) {
	let i = start + 1;
	let quote = null;
	while (i < html.length) {
		const ch = html[i];
		if (quote) {
			if (ch === quote) quote = null;
			i += 1;
			continue;
		}
		if (ch === "\"" || ch === "'") {
			quote = ch;
			i += 1;
			continue;
		}
		if (ch === ">") return {
			raw: html.slice(start, i + 1),
			end: i + 1
		};
		i += 1;
	}
	return null;
}
function tagName(raw) {
	return (/^<\s*\/?\s*([a-zA-Z][\w:-]*)/.exec(raw)?.[1] ?? "").toLowerCase();
}
function rewriteTag(raw, ctx) {
	const closing = /^<\s*\//.test(raw);
	const name = tagName(raw);
	if (!name || closing) return raw;
	if (name === "base") return "";
	if (name === "meta" && /http-equiv\s*=\s*['"]?\s*content-security-policy/i.test(raw)) return "";
	if (name === "meta" && /http-equiv\s*=\s*['"]?\s*refresh/i.test(raw)) return "";
	if (name === "link" && /rel\s*=\s*['"][^'"]*manifest/i.test(raw)) return "";
	let attrs = raw.replace(/\s(?:integrity|nonce|crossorigin|referrerpolicy)\s*=\s*(['"]).*?\1/gi, "");
	attrs = attrs.replace(/\s(?:integrity|nonce)\s*=\s*[^\s>]+/gi, "");
	const map = (abs) => assetUrl(ctx, abs);
	attrs = attrs.replace(/(\s(?:href|src|poster|data-src|action|formaction|srcset)\s*=\s*)(['"])([\s\S]*?)\2/gi, (full, pre, q, val) => {
		const attr = (/\s([^\s=]+)\s*=\s*$/.exec(pre)?.[1] ?? "").toLowerCase();
		if (attr === "srcset") return `${pre}${q}${rewriteSrcset(val, ctx.pageUrl, map)}${q}`;
		const abs = resolveUrl(val, ctx.pageUrl);
		if (!abs) return full;
		const isLink = name === "a" || name === "area";
		const isForm = name === "form" && (attr === "action" || attr === "formaction");
		const isStylesheet = name === "link";
		if (isLink && attr === "href" || isForm) {
			if (isForm) return ` data-cb-action=${q}${escAttr(abs)}${q} ${attr}=${q}#${q}`;
			return ` data-cb-url=${q}${escAttr(abs)}${q} href=${q}#${q}`;
		}
		if (isStylesheet || attr !== "href") return `${pre}${q}${escAttr(map(abs))}${q}`;
		return `${pre}${q}${escAttr(map(abs))}${q}`;
	});
	attrs = attrs.replace(/(\sstyle\s*=\s*)(['"])([\s\S]*?)\2/gi, (_f, pre, q, css) => {
		return `${pre}${q}${rewriteCss(css, ctx.pageUrl, map).replace(/"/g, QUOT)}${q}`;
	});
	if (!attrs.endsWith(">")) attrs += ">";
	return attrs;
}
function findClose(html, from, close) {
	const idx = html.toLowerCase().indexOf(close, from);
	return idx === -1 ? html.length : idx + close.length;
}
function rewriteHtml(html, ctx) {
	const map = (abs) => assetUrl(ctx, abs);
	let i = 0;
	let out = "";
	const capped = html.length > 22e5 ? html.slice(0, 22e5) : html;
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
			const closeAt = findClose(capped, tag.end, "<\/script>");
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
function shim(ctx) {
	return `<script>(function(){
var B=${jsonForScript({
		pageUrl: ctx.pageUrl,
		origin: ctx.origin,
		basePath: ctx.basePath,
		sid: ctx.sid,
		cid: ctx.containerId,
		jar: ctx.jar,
		storage: ctx.storage,
		cookies: readableCookies(ctx.jar, ctx.pageUrl)
	})};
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
})();<\/script>`;
}
function csp(origin) {
	const src = `${origin}`;
	return `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' ${src}; style-src 'unsafe-inline' ${src}; img-src ${src} data: blob:; font-src ${src} data:; media-src ${src} data: blob:; connect-src ${src}; frame-src ${src}; worker-src blob:; base-uri 'none'; form-action 'none'">`;
}
function buildDocument(rawHtml, ctx) {
	const rewritten = rewriteHtml(rawHtml, ctx);
	const title = decodeTitle(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(rewritten)?.[1] ?? "").slice(0, 180);
	const headInject = `${csp(ctx.origin)}<meta name="referrer" content="no-referrer">${viewport(ctx.desktop)}${shim(ctx)}`;
	let html = rewritten;
	if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => `${m}${headInject}`);
	else if (/<html[^>]*>/i.test(html)) html = html.replace(/<html[^>]*>/i, (m) => `${m}<head>${headInject}</head>`);
	else html = `<!doctype html><html><head>${headInject}</head><body>${html}</body></html>`;
	return {
		html,
		title
	};
}
function viewport(desktop) {
	if (desktop) return `<meta name="viewport" content="width=1280, initial-scale=1">`;
	return `<meta name="viewport" content="width=device-width, initial-scale=1">`;
}
function decodeTitle(value) {
	const amp = String.fromCharCode(38) + "amp;";
	const lt = String.fromCharCode(38) + "lt;";
	const gt = String.fromCharCode(38) + "gt;";
	const quot = String.fromCharCode(38) + "quot;";
	const apos = String.fromCharCode(38) + "#39;";
	const nbsp = String.fromCharCode(38) + "nbsp;";
	return value.replace(/<[^>]+>/g, "").replaceAll(amp, "&").replaceAll(lt, "<").replaceAll(gt, ">").replaceAll(quot, "\"").replaceAll(apos, "'").replaceAll(nbsp, " ").replace(/\s+/g, " ").trim();
}
var LAB_HOST = "lab.container";
var MOBILE_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
var DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
var TRACKERS = [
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
	"facebook.net"
];
var PEOPLE = [{
	id: "ava",
	email: "ava@northwind.dev",
	password: "atlas",
	name: "Ava Shah",
	role: "Finance",
	code: "AV-441",
	note: "The Q4 wire batch is waiting on this login only."
}, {
	id: "ravi",
	email: "ravi@northwind.dev",
	password: "ridge",
	name: "Ravi Menon",
	role: "Studio",
	code: "RV-908",
	note: "Storyboard v3 was shared only with this login."
}];
function g() {
	return globalThis;
}
function sessionMap() {
	const box = g();
	box.__cbSessions ??= /* @__PURE__ */ new Map();
	return box.__cbSessions;
}
function pruneSessions() {
	const now = Date.now();
	const map = sessionMap();
	for (const [key, value] of map) if (now - value.at > 12e5) map.delete(key);
	if (map.size > 250) {
		const extra = [...map.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, map.size - 200);
		for (const [key] of extra) map.delete(key);
	}
}
function putSession(jar, cfg) {
	pruneSessions();
	const id = crypto.randomUUID().replace(/-/g, "");
	sessionMap().set(id, {
		jar,
		at: Date.now(),
		cfg
	});
	return id;
}
function touchSession(sid, jar) {
	const row = sessionMap().get(sid);
	if (!row) return;
	row.jar = jar;
	row.at = Date.now();
}
var proxySchema = object({
	id: string().max(80),
	kind: _enum([
		"http",
		"https",
		"socks5"
	]),
	host: string().min(1).max(255),
	port: number().int().min(1).max(65535),
	username: string().max(128).optional(),
	password: string().max(256).optional()
});
var cookieSchema = object({
	name: string().max(256),
	value: string().max(4096),
	domain: string().max(253),
	path: string().max(512),
	expires: number().optional(),
	secure: boolean().optional(),
	hostOnly: boolean()
});
var cfgSchema = object({
	tp: boolean(),
	dnt: boolean(),
	desktop: boolean(),
	blockThirdParty: boolean(),
	basePath: string().max(200),
	proxy: proxySchema.nullable()
});
var viewSchema = object({
	url: string().min(1).max(4e3),
	containerId: string().regex(/^[A-Za-z0-9_-]{1,40}$/),
	jar: array(cookieSchema).max(40),
	cfg: cfgSchema,
	method: _enum(["GET", "POST"]).optional(),
	body: string().max(12e4).optional(),
	contentType: string().max(200).optional(),
	storage: record(string(), string()).optional()
});
function json(data, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "no-store"
		}
	});
}
function errText(error) {
	return error instanceof Error && error.message ? error.message : "Could not open that page.";
}
function safeBase(base) {
	if (!base) return "";
	if (!base.startsWith("/") || base.includes("..") || base.includes("//") || base.includes("\\")) return "";
	if (!/^\/[A-Za-z0-9/_-]+$/.test(base)) return "";
	return base;
}
function requestOrigin(request) {
	const u = new URL(request.url);
	const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || u.host).split(",")[0].trim();
	return `${(request.headers.get("x-forwarded-proto") || u.protocol.replace(":", "")).split(",")[0].trim()}://${host}`;
}
function capStorage(value) {
	if (!value || typeof value !== "object") return {};
	const out = {};
	for (const [key, raw] of Object.entries(value).slice(0, 200)) if (typeof raw === "string" && key.length <= 180 && raw.length <= 8e3) out[key] = raw;
	return out;
}
async function assertPublicUrl(raw) {
	let url;
	try {
		url = new URL(raw);
	} catch {
		throw new Error("That address is not a valid URL.");
	}
	if (url.username || url.password) throw new Error("Addresses with embedded passwords are blocked.");
	if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Only http and https pages can be opened.");
	const host = url.hostname.toLowerCase().replace(/\.$/, "");
	if (host === LAB_HOST) return url;
	if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost") || host === "metadata.google.internal") throw new Error("Local and metadata addresses are blocked.");
	if (isIP(host)) {
		if (ipBlocked(host)) throw new Error("That network address is blocked.");
		return url;
	}
	let records = [];
	try {
		records = await lookup(host, {
			all: true,
			verbatim: true
		});
	} catch {
		throw new Error("Could not resolve that host.");
	}
	if (!records.length || records.some((record) => ipBlocked(record.address))) throw new Error("That host points at a blocked network.");
	return url;
}
function isTracker(url) {
	const host = url.hostname.toLowerCase();
	if (host.endsWith("facebook.com") && url.pathname.startsWith("/tr")) return true;
	return TRACKERS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}
function absorbCookies(jar, setCookies, page, blockThirdParty) {
	let next = jar;
	for (const header of setCookies) {
		const parsed = parseSetCookie(header, page);
		if (!parsed) continue;
		if (blockThirdParty && siteDomain(parsed.domain) !== siteDomain(page.hostname)) continue;
		next = applySetCookie(next, parsed);
	}
	return next;
}
async function fetchSocks(url, method, body, headers, proxy) {
	await assertPublicUrl(`http://${proxy.host}:${proxy.port}`);
	const auth = proxy.username ? `${encodeURIComponent(proxy.username)}:${encodeURIComponent(proxy.password ?? "")}@` : "";
	const agent = new SocksProxyAgent(`socks5://${auth}${proxy.host}:${proxy.port}`);
	return await new Promise((resolve, reject) => {
		const req = (url.startsWith("https:") ? request$1 : request)(url, {
			method,
			headers,
			agent,
			timeout: 15e3
		}, (res) => {
			const chunks = [];
			let size = 0;
			res.on("data", (chunk) => {
				size += chunk.length;
				if (size > 25e5) {
					req.destroy();
					reject(/* @__PURE__ */ new Error("That page is too large to open in a container."));
					return;
				}
				chunks.push(chunk);
			});
			res.on("end", () => {
				const setCookies = [];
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
					} catch {}
				}
				resolve({
					status: res.statusCode ?? 502,
					headers: headersOut,
					body: new Uint8Array(Buffer.concat(chunks)),
					setCookies
				});
			});
		});
		req.on("error", reject);
		req.on("timeout", () => {
			req.destroy();
			reject(/* @__PURE__ */ new Error("The proxy timed out."));
		});
		if (body && method !== "GET" && method !== "HEAD") req.write(body);
		req.end();
	});
}
async function fetchDirect(url, method, body, headers) {
	const res = await fetch(url, {
		method,
		headers,
		body: body && method !== "GET" && method !== "HEAD" ? body : void 0,
		redirect: "manual",
		signal: AbortSignal.timeout(15e3)
	});
	const buf = new Uint8Array(await res.arrayBuffer());
	if (buf.byteLength > 25e5) throw new Error("That page is too large to open in a container.");
	const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
	return {
		status: res.status,
		headers: res.headers,
		body: buf,
		setCookies
	};
}
function decodeChunked(buf) {
	const parts = [];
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
function parseRawResponse(raw) {
	const sep = raw.indexOf("\r\n\r\n");
	if (sep < 0) throw new Error("The proxy returned an empty response.");
	const head = raw.subarray(0, sep).toString("latin1");
	let payload = raw.subarray(sep + 4);
	const [statusLine, ...headerLines] = head.split("\r\n");
	const status = Number(statusLine?.split(" ")[1] ?? 502);
	const headers = new Headers();
	const setCookies = [];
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
		} catch {}
	}
	if (/chunked/i.test(headers.get("transfer-encoding") ?? "")) payload = decodeChunked(payload);
	const length = Number(headers.get("content-length"));
	if (Number.isFinite(length) && length >= 0 && payload.length > length) payload = payload.subarray(0, length);
	if (payload.length > 25e5) throw new Error("That page is too large to open in a container.");
	return {
		status,
		headers,
		body: new Uint8Array(payload),
		setCookies
	};
}
async function readSocket(socket) {
	const chunks = [];
	let size = 0;
	socket.on("data", (chunk) => {
		size += chunk.length;
		if (size > 26e5) socket.destroy();
		else chunks.push(chunk);
	});
	await once(socket, "end").catch(() => void 0);
	return Buffer.concat(chunks);
}
async function openProxyTunnel(proxy, targetHost, targetPort) {
	await assertPublicUrl(`http://${proxy.host}:${proxy.port}`);
	const socket = await new Promise((resolve, reject) => {
		const done = (sock) => resolve(sock);
		const fail = (error) => reject(error);
		if (proxy.kind === "https") {
			const tls = connect$1({
				host: proxy.host,
				port: proxy.port,
				servername: proxy.host
			});
			tls.once("secureConnect", () => done(tls));
			tls.once("error", fail);
		} else {
			const plain = connect(proxy.port, proxy.host);
			plain.once("connect", () => done(plain));
			plain.once("error", fail);
		}
	});
	const auth = proxy.username ? `\r\nProxy-Authorization: Basic ${Buffer.from(`${proxy.username}:${proxy.password ?? ""}`).toString("base64")}` : "";
	socket.write(`CONNECT ${targetHost}:${targetPort} HTTP/1.1\r\nHost: ${targetHost}:${targetPort}${auth}\r\n\r\n`);
	const headerChunks = [];
	let header = Buffer.alloc(0);
	while (!header.includes("\r\n\r\n")) {
		const [chunk] = await once(socket, "data");
		headerChunks.push(chunk);
		header = Buffer.concat(headerChunks);
		if (header.length > 16384) throw new Error("The proxy handshake was too large.");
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
async function fetchHttpProxy(url, method, body, headers, proxy) {
	const target = new URL(url);
	const port = Number(target.port || (target.protocol === "https:" ? 443 : 80));
	const tunnel = await openProxyTunnel(proxy, target.hostname, port);
	const socket = target.protocol === "https:" ? await new Promise((resolve, reject) => {
		const tls = connect$1({
			socket: tunnel,
			servername: target.hostname
		});
		tls.once("secureConnect", () => resolve(tls));
		tls.once("error", reject);
	}) : tunnel;
	const lines = [`${method} ${`${target.pathname || "/"}${target.search}`} HTTP/1.1`, `Host: ${target.host}`];
	for (const [key, value] of Object.entries(headers)) {
		if (key.toLowerCase() === "host") continue;
		lines.push(`${key}: ${value}`);
	}
	if (body && method !== "GET" && method !== "HEAD") lines.push(`Content-Length: ${Buffer.byteLength(body)}`);
	lines.push("Connection: close", "", "");
	socket.write(lines.join("\r\n"));
	if (body && method !== "GET" && method !== "HEAD") socket.write(body);
	socket.end();
	return parseRawResponse(await readSocket(socket));
}
async function fetchUpstream(url, method, body, headers, proxy) {
	if (proxy?.kind === "socks5") return fetchSocks(url, method, body, headers, proxy);
	if (proxy) return fetchHttpProxy(url, method, body, headers, proxy);
	return fetchDirect(url, method, body, headers);
}
function uaFor(desktop) {
	return desktop ? DESKTOP_UA : MOBILE_UA;
}
async function requestOnce(url, method, body, contentType, jar, cfg) {
	if (cfg.tp && isTracker(url)) return {
		upstream: {
			status: 204,
			headers: new Headers({ "content-type": "text/plain" }),
			body: /* @__PURE__ */ new Uint8Array(),
			setCookies: []
		},
		jar
	};
	const headers = {
		"user-agent": uaFor(cfg.desktop),
		accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
		"accept-language": "en-US,en;q=0.8",
		"accept-encoding": "identity",
		"cache-control": "no-cache"
	};
	if (cfg.dnt) headers.dnt = "1";
	const cookie = cookieHeader(jar, url);
	if (cookie) headers.cookie = cookie;
	if (body && contentType && method !== "GET" && method !== "HEAD") headers["content-type"] = contentType;
	const upstream = await fetchUpstream(url.href, method, body, headers, cfg.proxy);
	return {
		upstream,
		jar: absorbCookies(jar, upstream.setCookies, url, cfg.blockThirdParty)
	};
}
async function follow(start, method, body, contentType, jar, cfg) {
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
				finalUrl: lab.finalUrl
			};
		}
		const hit = await requestOnce(url, verb, payload, contentType, nextJar, cfg);
		nextJar = hit.jar;
		if ([
			301,
			302,
			303,
			307,
			308
		].includes(hit.upstream.status)) {
			const loc = hit.upstream.headers.get("location");
			if (!loc) return {
				status: hit.upstream.status,
				headers: hit.upstream.headers,
				body: hit.upstream.body,
				jar: nextJar,
				finalUrl: url.href
			};
			current = new URL(loc, url).href;
			if (hit.upstream.status === 303 || (hit.upstream.status === 301 || hit.upstream.status === 302) && verb !== "GET") {
				verb = "GET";
				payload = void 0;
			}
			continue;
		}
		return {
			status: hit.upstream.status,
			headers: hit.upstream.headers,
			body: hit.upstream.body,
			jar: nextJar,
			finalUrl: url.href
		};
	}
	throw new Error("This page redirected too many times.");
}
function decodeBody(buf, ctype) {
	let charset = /charset=([^;]+)/i.exec(ctype)?.[1]?.trim().replace(/['"]/g, "") || "utf-8";
	if (/iso-8859-1|latin-?1/i.test(charset)) charset = "windows-1252";
	try {
		return new TextDecoder(charset).decode(buf);
	} catch {
		return new TextDecoder().decode(buf);
	}
}
function ctxFor(opts) {
	return opts;
}
async function loadDocument(opts) {
	const loaded = await follow(opts.url, opts.method, opts.body, opts.contentType, opts.jar, opts.cfg);
	const sid = putSession(loaded.jar, opts.cfg);
	const ctype = loaded.headers.get("content-type") ?? "";
	let raw = decodeBody(loaded.body, ctype);
	if (!(/html|xml|text\/plain/i.test(ctype) || /^\s*</.test(raw))) raw = `<!doctype html><html><head><title>File</title></head><body style="font-family:sans-serif"><p>This file is not a web page.</p><p><a href="${`${opts.origin}${opts.cfg.basePath}/api/asset?sid=${encodeURIComponent(sid)}&c=${encodeURIComponent(opts.containerId)}&u=${encodeURIComponent(loaded.finalUrl)}`}">Open file</a></p></body></html>`;
	if (/^\s*$/.test(raw) && loaded.status === 204) raw = `<!doctype html><html><head><title>Blocked</title></head><body><p>Tracking request blocked.</p></body></html>`;
	const built = buildDocument(raw, ctxFor({
		pageUrl: loaded.finalUrl,
		origin: opts.origin,
		basePath: opts.cfg.basePath,
		sid,
		containerId: opts.containerId,
		jar: loaded.jar,
		storage: opts.storage,
		desktop: opts.cfg.desktop
	}));
	return {
		html: built.html,
		jar: loaded.jar,
		finalUrl: loaded.finalUrl,
		title: built.title || hostnameOf(loaded.finalUrl),
		sid,
		status: loaded.status
	};
}
function hostnameOf(url) {
	try {
		return new URL(url).hostname;
	} catch {
		return url;
	}
}
function esc(value) {
	const amp = String.fromCharCode(38) + "amp;";
	const lt = String.fromCharCode(38) + "lt;";
	const gt = String.fromCharCode(38) + "gt;";
	const quot = String.fromCharCode(38) + "quot;";
	return value.replace(/&/g, amp).replace(/</g, lt).replace(/>/g, gt).replace(/"/g, quot);
}
function renderLab(url, method, body, jar) {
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
				secure: true
			});
			return {
				html: labInbox(person.id),
				jar: next,
				finalUrl: "https://lab.container/inbox"
			};
		}
	}
	if (method === "POST" && url.pathname === "/logout") {
		next = applySetCookie(next, {
			name: "nw_session",
			value: "",
			domain: LAB_HOST,
			path: "/",
			hostOnly: true,
			expires: 0
		});
		return {
			html: labLogin(""),
			jar: next,
			finalUrl: "https://lab.container/"
		};
	}
	const who = cookieHeader(next, new URL("https://lab.container/")).split("; ").find((p) => p.startsWith("nw_session="))?.slice(11);
	const person = PEOPLE.find((item) => item.id === who);
	if (person && url.pathname !== "/login") return {
		html: labInbox(person.id),
		jar: next,
		finalUrl: "https://lab.container/inbox"
	};
	return {
		html: labLogin(error),
		jar: next,
		finalUrl: "https://lab.container/"
	};
}
function labShell(title, body) {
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
function labLogin(error) {
	const quick = PEOPLE.map((person) => `<form method="POST" action="https://lab.container/login">
      <input type="hidden" name="email" value="${person.email}">
      <input type="hidden" name="password" value="${person.password}">
      <button type="submit">${esc(person.name.split(" ")[0] ?? person.name)} · ${esc(person.role)}</button>
    </form>`).join("");
	return labShell("Northwind Mail", `<h1>Northwind Mail</h1>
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
     </form>`);
}
function labInbox(id) {
	const person = PEOPLE.find((item) => item.id === id) ?? PEOPLE[0];
	return labShell(`Northwind · ${person.name}`, `<div class="who"><h1>${esc(person.name)}</h1><span>${esc(person.role)}</span></div>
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
     <\/script>`);
}
async function handleView(request) {
	if (request.method !== "POST") return json({
		ok: false,
		error: "Method not allowed."
	}, 405);
	let payload;
	try {
		payload = await request.json();
	} catch {
		return json({
			ok: false,
			error: "Invalid request."
		}, 400);
	}
	const parsed = viewSchema.safeParse(payload);
	if (!parsed.success) return json({
		ok: false,
		error: "Invalid request."
	}, 400);
	const cfg = {
		...parsed.data.cfg,
		basePath: safeBase(parsed.data.cfg.basePath)
	};
	try {
		return json({
			ok: true,
			...await loadDocument({
				url: parsed.data.url,
				jar: parsed.data.jar,
				method: parsed.data.method ?? "GET",
				body: parsed.data.body,
				contentType: parsed.data.contentType,
				cfg,
				storage: capStorage(parsed.data.storage),
				containerId: parsed.data.containerId,
				origin: requestOrigin(request)
			})
		});
	} catch (error) {
		return json({
			ok: false,
			error: errText(error)
		});
	}
}
async function handleAsset(request) {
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
		const hit = await requestOnce(parsed, "GET", void 0, void 0, session.jar, session.cfg);
		touchSession(sid, hit.jar);
		const ctype = hit.upstream.headers.get("content-type") ?? "application/octet-stream";
		const copy = new Uint8Array(hit.upstream.body.byteLength);
		copy.set(hit.upstream.body);
		let body = new Blob([copy]);
		let type = ctype;
		if (/text\/css/i.test(ctype)) {
			body = rewriteCss(decodeBody(hit.upstream.body, ctype), parsed.href, (abs) => {
				const extra = bp ? `&bp=${encodeURIComponent(bp)}` : "";
				return `${origin}${bp}/api/asset?sid=${encodeURIComponent(sid)}&c=asset&u=${encodeURIComponent(abs)}${extra}`;
			});
			type = "text/css; charset=utf-8";
		}
		return new Response(body, {
			status: hit.upstream.status || 200,
			headers: {
				"content-type": type,
				"cache-control": "private, max-age=120",
				"x-content-type-options": "nosniff",
				"access-control-allow-origin": "*",
				"referrer-policy": "no-referrer"
			}
		});
	} catch (error) {
		return new Response(errText(error), {
			status: 502,
			headers: { "content-type": "text/plain" }
		});
	}
}
var xhrSchema = object({
	url: string().min(1).max(4e3),
	method: string().max(12).optional(),
	headers: record(string(), string()).optional(),
	body: string().max(2e5).nullable().optional(),
	jar: array(cookieSchema).max(40),
	cfg: cfgSchema,
	sid: string().max(80).optional()
});
async function handleXhr(request) {
	if (request.method !== "POST") return json({
		ok: false,
		error: "Method not allowed."
	}, 405);
	let payload;
	try {
		payload = await request.json();
	} catch {
		return json({
			ok: false,
			error: "Invalid request."
		}, 400);
	}
	const parsed = xhrSchema.safeParse(payload);
	if (!parsed.success) return json({
		ok: false,
		error: "Invalid request."
	}, 400);
	const method = (parsed.data.method ?? "GET").toUpperCase();
	if (![
		"GET",
		"POST",
		"PUT",
		"PATCH",
		"DELETE",
		"HEAD"
	].includes(method)) return json({
		ok: false,
		error: "Method not allowed."
	}, 405);
	const cfg = {
		...parsed.data.cfg,
		basePath: safeBase(parsed.data.cfg.basePath)
	};
	try {
		const url = await assertPublicUrl(parsed.data.url);
		const headerIn = parsed.data.headers ?? {};
		const contentType = headerIn["content-type"] || headerIn["Content-Type"];
		const hit = await requestOnce(url, method, parsed.data.body ?? void 0, contentType, parsed.data.jar, cfg);
		if (parsed.data.sid) touchSession(parsed.data.sid, hit.jar);
		let bytes = hit.upstream.body;
		if (bytes.byteLength > 15e5) bytes = bytes.slice(0, 15e5);
		const headers = {};
		const pass = hit.upstream.headers.get("content-type");
		if (pass) headers["content-type"] = pass;
		return json({
			ok: true,
			status: hit.upstream.status,
			headers,
			bodyB64: Buffer.from(bytes).toString("base64"),
			jar: hit.jar,
			cookieStr: cookieHeader(hit.jar, url)
		});
	} catch (error) {
		return json({
			ok: false,
			error: errText(error)
		});
	}
}
var sessionSchema = object({
	sid: string().min(8).max(80),
	jar: array(cookieSchema).max(40)
});
async function handleSession(request) {
	if (request.method !== "POST") return json({
		ok: false,
		error: "Method not allowed."
	}, 405);
	let payload;
	try {
		payload = await request.json();
	} catch {
		return json({
			ok: false,
			error: "Invalid request."
		}, 400);
	}
	const parsed = sessionSchema.safeParse(payload);
	if (!parsed.success) return json({
		ok: false,
		error: "Invalid request."
	}, 400);
	if (!sessionMap().has(parsed.data.sid)) return json({
		ok: false,
		error: "Session expired."
	}, 404);
	touchSession(parsed.data.sid, parsed.data.jar);
	return json({ ok: true });
}
async function probe(proxy) {
	try {
		const upstream = await fetchUpstream("https://api.ipify.org?format=json", "GET", void 0, {
			accept: "application/json",
			"user-agent": MOBILE_UA,
			"accept-encoding": "identity"
		}, proxy);
		const data = JSON.parse(new TextDecoder().decode(upstream.body));
		if (!data.ip) return {
			ok: false,
			error: "The egress check did not return an address."
		};
		return {
			ok: true,
			ip: data.ip,
			via: proxy ? `${proxy.kind}://${proxy.host}:${proxy.port}` : "relay"
		};
	} catch (error) {
		return {
			ok: false,
			error: errText(error)
		};
	}
}
async function handleIp(request) {
	let proxy = null;
	if (request.method === "POST") {
		let payload;
		try {
			payload = await request.json();
		} catch {
			return json({
				ok: false,
				error: "Invalid request."
			}, 400);
		}
		const parsed = object({ proxy: proxySchema.nullable() }).safeParse(payload);
		if (!parsed.success) return json({
			ok: false,
			error: "Invalid proxy."
		}, 400);
		proxy = parsed.data.proxy;
	}
	return json(await probe(proxy));
}
async function handleProxies() {
	const box = g();
	if (!(box.__cbProxyCache && Date.now() - box.__cbProxyCache.at < 6e5)) try {
		const items = (await (await fetch("https://api.proxyscrape.com/v2/?request=displayproxies&protocol=http&timeout=3000&country=all&ssl=yes&anonymity=elite", { signal: AbortSignal.timeout(6e3) })).text()).split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 40).map((line) => {
			const [host, portRaw] = line.split(":");
			return {
				host: host?.trim() ?? "",
				port: Number(portRaw)
			};
		}).filter((item) => item.host && Number.isInteger(item.port) && item.port > 0 && item.port < 65536 && !ipBlocked(item.host));
		box.__cbProxyCache = {
			at: Date.now(),
			items: items.slice(0, 20)
		};
	} catch {
		box.__cbProxyCache = {
			at: Date.now(),
			items: box.__cbProxyCache?.items ?? []
		};
	}
	return json({
		ok: true,
		warning: "Public relays can read anything you type, including passwords. Use them only on public pages.",
		proxies: box.__cbProxyCache?.items ?? []
	});
}
var Route$5 = createFileRoute("/api/asset")({ server: { handlers: { GET: ({ request }) => handleAsset(request) } } });
var Route$4 = createFileRoute("/api/ip")({ server: { handlers: { POST: ({ request }) => handleIp(request) } } });
var Route$3 = createFileRoute("/api/proxies")({ server: { handlers: { GET: () => handleProxies() } } });
var Route$2 = createFileRoute("/api/session")({ server: { handlers: { POST: ({ request }) => handleSession(request) } } });
var Route$1 = createFileRoute("/api/view")({ server: { handlers: { POST: ({ request }) => handleView(request) } } });
var Route = createFileRoute("/api/xhr")({ server: { handlers: { POST: ({ request }) => handleXhr(request) } } });
var rootRouteChildren = {
	IndexRoute: Route$6.update({
		id: "/",
		path: "/",
		getParentRoute: () => Route$7
	}),
	ApiAssetRoute: Route$5.update({
		id: "/api/asset",
		path: "/api/asset",
		getParentRoute: () => Route$7
	}),
	ApiIpRoute: Route$4.update({
		id: "/api/ip",
		path: "/api/ip",
		getParentRoute: () => Route$7
	}),
	ApiProxiesRoute: Route$3.update({
		id: "/api/proxies",
		path: "/api/proxies",
		getParentRoute: () => Route$7
	}),
	ApiSessionRoute: Route$2.update({
		id: "/api/session",
		path: "/api/session",
		getParentRoute: () => Route$7
	}),
	ApiViewRoute: Route$1.update({
		id: "/api/view",
		path: "/api/view",
		getParentRoute: () => Route$7
	}),
	ApiXhrRoute: Route.update({
		id: "/api/xhr",
		path: "/api/xhr",
		getParentRoute: () => Route$7
	})
};
var routeTree = Route$7._addFileChildren(rootRouteChildren)._addFileTypes();
var router_exports = /* @__PURE__ */ __exportAll({ getRouter: () => getRouter });
function getRouter() {
	return createRouter({
		routeTree,
		rewrite: previewPathRewrite(),
		defaultErrorComponent: AppErrorComponent
	});
}
export { applyDocumentCookie as n, previewPathPrefix as r, router_exports as t };
