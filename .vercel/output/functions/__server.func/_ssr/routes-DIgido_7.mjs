import { r as __toESM } from "../_runtime.mjs";
import { t as format } from "../_libs/date-fns.mjs";
import { a as Shield, c as RefreshCw, d as Layers, f as Globe, g as Bookmark, h as ChevronLeft, i as Star, l as Plus, m as EllipsisVertical, o as Settings, p as EyeOff, r as Trash2, s as Search, t as X, u as Monitor } from "../_libs/lucide-react.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { t as Drawer } from "../_libs/vaul.mjs";
import { t as clsx } from "../_libs/clsx.mjs";
import { t as twMerge } from "../_libs/tailwind-merge.mjs";
import { n as applyDocumentCookie, r as previewPathPrefix } from "./router-Aod1KiJ6.mjs";
import { n as create, t as persist } from "../_libs/zustand.mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
// node_modules/.nitro/vite/services/ssr/assets/routes-DIgido_7.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function cn(...inputs) {
	return twMerge(clsx(inputs));
}
var DB_NAME = "container-browser";
var DB_VERSION = 1;
function openDb() {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains("secrets")) db.createObjectStore("secrets");
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error ?? /* @__PURE__ */ new Error("IndexedDB failed"));
	});
}
function txDone(tx) {
	return new Promise((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error ?? /* @__PURE__ */ new Error("IndexedDB transaction failed"));
		tx.onabort = () => reject(tx.error ?? /* @__PURE__ */ new Error("IndexedDB aborted"));
	});
}
async function loadSecret(id) {
	try {
		const db = await openDb();
		const tx = db.transaction("secrets", "readonly");
		const row = await new Promise((resolve, reject) => {
			const req = tx.objectStore("secrets").get(id);
			req.onsuccess = () => resolve(req.result);
			req.onerror = () => reject(req.error);
		});
		await txDone(tx);
		db.close();
		return {
			jar: row?.jar ?? [],
			web: row?.web ?? {}
		};
	} catch {
		return {
			jar: [],
			web: {}
		};
	}
}
async function saveSecret(id, row) {
	try {
		const db = await openDb();
		const tx = db.transaction("secrets", "readwrite");
		tx.objectStore("secrets").put({
			jar: row.jar,
			web: row.web
		}, id);
		await txDone(tx);
		db.close();
	} catch {}
}
async function deleteSecret(id) {
	try {
		const db = await openDb();
		const tx = db.transaction("secrets", "readwrite");
		tx.objectStore("secrets").delete(id);
		await txDone(tx);
		db.close();
	} catch {}
}
async function deleteAllSecrets() {
	try {
		const db = await openDb();
		const tx = db.transaction("secrets", "readwrite");
		tx.objectStore("secrets").clear();
		await txDone(tx);
		db.close();
	} catch {}
}
var LAB_URL = "https://lab.container/";
var START_URL = "about:start";
function uid(prefix = "c") {
	return `${prefix}_${[...crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}
function makeContainer(name, partial) {
	const now = Date.now();
	return {
		id: uid("c"),
		nativeId: crypto.randomUUID(),
		name,
		createdAt: now,
		lastActiveAt: now,
		open: true,
		privateMode: false,
		vpn: false,
		proxyId: null,
		desktop: false,
		trackingOverride: null,
		dntOverride: null,
		url: START_URL,
		title: name,
		history: [],
		bookmarks: [],
		...partial
	};
}
function effectiveTracking(container, settings) {
	return container.trackingOverride ?? settings.trackingProtection;
}
function effectiveDnt(container, settings) {
	return container.dntOverride ?? settings.doNotTrack;
}
/** Per-tab VPN uses the tab proxy, otherwise the global fallback when that switch is on. */
function resolveProxy(container, settings, proxies) {
	if (!container.vpn) return null;
	const id = container.proxyId || (settings.globalVpn ? settings.globalProxyId : null);
	if (!id || id === "relay") return null;
	return proxies.find((p) => p.id === id) ?? null;
}
function proxyLabel(container, settings, proxies) {
	if (!container.vpn) return "Off";
	const proxy = resolveProxy(container, settings, proxies);
	if (!proxy) return settings.globalVpn && settings.globalProxyId ? "Fallback relay" : "Relay";
	return proxy.name;
}
function toNavigateUrl(input, engine) {
	const q = input.trim();
	if (!q) return START_URL;
	if (q === "about:start") return START_URL;
	if (/^container:/i.test(q)) return q;
	const hasSpace = /\s/.test(q);
	const explicit = /^[a-z][a-z0-9+.-]*:\/\//i.test(q);
	const looksHost = !hasSpace && /^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(q);
	if (explicit || looksHost) {
		if (/^https?:\/\//i.test(q)) return q;
		if (explicit) return q;
		return `https://${q}`;
	}
	const query = encodeURIComponent(q);
	if (engine === "google") return `https://www.google.com/search?q=${query}&hl=en`;
	if (engine === "bing") return `https://www.bing.com/search?q=${query}`;
	return `https://html.duckduckgo.com/html/?q=${query}`;
}
function hostnameOf(url) {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return "";
	}
}
function uniqueHosts(container) {
	const seen = /* @__PURE__ */ new Set();
	for (const visit of container.history) {
		const host = hostnameOf(visit.url);
		if (host) seen.add(host);
	}
	return [...seen];
}
function initialOf(container) {
	return (container.name.trim().charAt(0) || "C").toUpperCase();
}
var SHORTCUTS = [
	{
		title: "Accounts Lab",
		url: LAB_URL,
		blurb: "Prove two logins stay apart"
	},
	{
		title: "Wikipedia",
		url: "https://en.wikipedia.org/wiki/Main_Page",
		blurb: "Open encyclopedia"
	},
	{
		title: "DuckDuckGo",
		url: "https://html.duckduckgo.com/html/",
		blurb: "Search that loads cleanly"
	},
	{
		title: "MDN",
		url: "https://developer.mozilla.org/en-US/",
		blurb: "Web docs"
	},
	{
		title: "BBC",
		url: "https://www.bbc.com/news",
		blurb: "World news"
	},
	{
		title: "Example",
		url: "https://example.com/",
		blurb: "Tiny test page"
	}
];
function previewBasePath() {
	if (typeof window === "undefined") return "";
	return previewPathPrefix(window.location.hostname, window.location.pathname) ?? "";
}
function appPath(path) {
	const base = previewBasePath();
	if (!path.startsWith("/")) return `${base}/${path}`;
	return `${base}${path}`;
}
function nativeWebView() {
	if (typeof window === "undefined") return null;
	const cap = window.Capacitor;
	if (!cap?.isNativePlatform?.()) return null;
	return cap.Plugins?.ContainerWebView ?? null;
}
var defaultSettings = {
	blockThirdParty: true,
	trackingProtection: true,
	doNotTrack: true,
	globalVpn: false,
	globalProxyId: null,
	searchEngine: "ddg",
	hintDismissed: false
};
function withHome() {
	const home = makeContainer("Personal");
	return {
		containers: [home],
		activeId: home.id
	};
}
function pushVisit(history, url, title) {
	const last = history[history.length - 1];
	if (last && last.url === url) {
		const copy = history.slice();
		copy[copy.length - 1] = {
			...last,
			title: title || last.title,
			ts: Date.now()
		};
		return copy;
	}
	return [...history, {
		id: uid("v"),
		url,
		title: title || url,
		ts: Date.now()
	}].slice(-120);
}
var useBrowser = create()(persist((set, get) => {
	const boot = withHome();
	return {
		containers: boot.containers,
		settings: defaultSettings,
		proxies: [],
		activeId: boot.activeId,
		jars: {},
		webs: {},
		secretsReady: true,
		setSecrets: (jars, webs) => set({
			jars,
			webs,
			secretsReady: true
		}),
		setJar: (id, jar) => set((s) => ({ jars: {
			...s.jars,
			[id]: jar
		} })),
		setWeb: (id, web) => set((s) => ({ webs: {
			...s.webs,
			[id]: web
		} })),
		patchWeb: (id, op, key, value) => set((s) => {
			const cur = { ...s.webs[id] ?? {} };
			if (op === "clear") return { webs: {
				...s.webs,
				[id]: {}
			} };
			if (!key) return {};
			if (op === "remove") delete cur[key];
			else cur[key] = value ?? "";
			return { webs: {
				...s.webs,
				[id]: cur
			} };
		}),
		createContainer: (opts) => {
			const count = get().containers.filter((c) => c.open).length + 1;
			const container = makeContainer(opts?.name ?? (opts?.privateMode ? `Private ${count}` : `Container ${count}`), {
				privateMode: Boolean(opts?.privateMode),
				...opts?.url ? { url: opts.url } : {}
			});
			set((s) => ({
				containers: [...s.containers, container],
				activeId: container.id,
				jars: {
					...s.jars,
					[container.id]: []
				},
				webs: {
					...s.webs,
					[container.id]: {}
				}
			}));
			return container.id;
		},
		closeContainer: (id) => set((s) => {
			const target = s.containers.find((c) => c.id === id);
			let containers = s.containers.map((c) => c.id === id ? {
				...c,
				open: false,
				lastActiveAt: Date.now()
			} : c);
			const jars = { ...s.jars };
			const webs = { ...s.webs };
			if (target?.privateMode) {
				containers = containers.filter((c) => c.id !== id);
				delete jars[id];
				delete webs[id];
			}
			const open = containers.filter((c) => c.open);
			if (!open.length) {
				const fresh = makeContainer("Personal");
				containers = [...containers, fresh];
				jars[fresh.id] = [];
				webs[fresh.id] = {};
				return {
					containers,
					jars,
					webs,
					activeId: fresh.id
				};
			}
			const activeId = open.some((c) => c.id === s.activeId) ? s.activeId : open[open.length - 1].id;
			return {
				containers,
				jars,
				webs,
				activeId
			};
		}),
		reopenContainer: (id) => set((s) => ({
			containers: s.containers.map((c) => c.id === id ? {
				...c,
				open: true,
				lastActiveAt: Date.now()
			} : c),
			activeId: id
		})),
		deleteContainer: (id) => set((s) => {
			const containers = s.containers.filter((c) => c.id !== id);
			const jars = { ...s.jars };
			const webs = { ...s.webs };
			delete jars[id];
			delete webs[id];
			if (!containers.length) {
				const fresh = makeContainer("Personal");
				return {
					containers: [fresh],
					jars: { [fresh.id]: [] },
					webs: { [fresh.id]: {} },
					activeId: fresh.id
				};
			}
			const open = containers.filter((c) => c.open);
			const activeId = open.some((c) => c.id === s.activeId) ? s.activeId : (open[0] ?? containers[0]).id;
			if (!open.length) return {
				containers: containers.map((c, i) => i === 0 ? {
					...c,
					open: true
				} : c),
				jars,
				webs,
				activeId: containers[0].id
			};
			return {
				containers,
				jars,
				webs,
				activeId
			};
		}),
		renameContainer: (id, name) => set((s) => ({ containers: s.containers.map((c) => c.id === id ? {
			...c,
			name: name.trim().slice(0, 40) || c.name
		} : c) })),
		setActive: (id) => set((s) => ({
			activeId: id,
			containers: s.containers.map((c) => c.id === id ? {
				...c,
				lastActiveAt: Date.now()
			} : c)
		})),
		patchContainer: (id, patch) => set((s) => ({ containers: s.containers.map((c) => c.id === id ? {
			...c,
			...patch,
			lastActiveAt: Date.now()
		} : c) })),
		recordVisit: (id, url, title) => set((s) => ({ containers: s.containers.map((c) => c.id === id ? {
			...c,
			url,
			title: title || c.title,
			lastActiveAt: Date.now(),
			history: pushVisit(c.history, url, title || url)
		} : c) })),
		toggleBookmark: (id) => set((s) => ({ containers: s.containers.map((c) => {
			if (c.id !== id) return c;
			if (!c.url.startsWith("http")) return c;
			const bookmarks = c.bookmarks.find((b) => b.url === c.url) ? c.bookmarks.filter((b) => b.url !== c.url) : [{
				id: uid("b"),
				url: c.url,
				title: c.title || c.url,
				ts: Date.now()
			}, ...c.bookmarks].slice(0, 80);
			return {
				...c,
				bookmarks
			};
		}) })),
		removeBookmark: (id, bookmarkId) => set((s) => ({ containers: s.containers.map((c) => c.id === id ? {
			...c,
			bookmarks: c.bookmarks.filter((b) => b.id !== bookmarkId)
		} : c) })),
		clearContainerData: (id) => set((s) => ({
			jars: {
				...s.jars,
				[id]: []
			},
			webs: {
				...s.webs,
				[id]: {}
			},
			containers: s.containers.map((c) => c.id === id ? {
				...c,
				history: [],
				url: "about:start",
				title: c.name
			} : c)
		})),
		addProxy: (proxy) => {
			const id = uid("p");
			set((s) => ({ proxies: [...s.proxies, {
				...proxy,
				id
			}] }));
			return id;
		},
		removeProxy: (proxyId) => set((s) => ({
			proxies: s.proxies.filter((p) => p.id !== proxyId),
			containers: s.containers.map((c) => c.proxyId === proxyId ? {
				...c,
				proxyId: null
			} : c),
			settings: s.settings.globalProxyId === proxyId ? {
				...s.settings,
				globalProxyId: null
			} : s.settings
		})),
		updateSettings: (patch) => set((s) => ({ settings: {
			...s.settings,
			...patch
		} })),
		clearAll: () => {
			const home = makeContainer("Personal");
			set({
				containers: [home],
				settings: defaultSettings,
				proxies: [],
				activeId: home.id,
				jars: { [home.id]: [] },
				webs: { [home.id]: {} },
				secretsReady: true
			});
		}
	};
}, {
	name: "container-browser",
	version: 1,
	partialize: (s) => ({
		containers: s.containers.filter((c) => !c.privateMode),
		settings: s.settings,
		proxies: s.proxies,
		activeId: s.activeId
	}),
	onRehydrateStorage: () => (state) => {
		if (!state) return;
		if (!state.containers?.length) {
			const boot = withHome();
			state.containers = boot.containers;
			state.activeId = boot.activeId;
		}
		const open = state.containers.filter((c) => c.open);
		if (!open.length) {
			state.containers = state.containers.map((c, i) => i === 0 ? {
				...c,
				open: true
			} : c);
			state.activeId = state.containers[0].id;
		} else if (!open.some((c) => c.id === state.activeId)) state.activeId = open[0].id;
	}
}));
var LAB_NAMES = {
	ava: "Ava",
	ravi: "Ravi"
};
function BootScreen() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-dvh flex-col items-center justify-center gap-4 bg-bg text-fg",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mark, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "text-center",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg font-semibold tracking-tight",
				children: "Container Browser"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-muted",
				children: "Separate logins. Separate tabs."
			})]
		})]
	});
}
function Mark() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "relative block h-11 w-11 rounded-xl border border-primary",
		"aria-hidden": "true",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute inset-2 rounded-md bg-primary" })
	});
}
function buildCfg(container, settings, proxies) {
	const proxy = resolveProxy(container, settings, proxies);
	return {
		tp: effectiveTracking(container, settings),
		dnt: effectiveDnt(container, settings),
		desktop: container.desktop,
		blockThirdParty: settings.blockThirdParty,
		basePath: previewBasePath(),
		proxy: proxy ? {
			id: proxy.id,
			kind: proxy.kind,
			host: proxy.host,
			port: proxy.port,
			username: proxy.username,
			password: proxy.password
		} : null
	};
}
function labWho(jar) {
	const hit = jar?.find((cookie) => cookie.name === "nw_session" && cookie.domain === "lab.container" && cookie.value);
	return hit ? LAB_NAMES[hit.value] ?? hit.value : null;
}
function BrowserApp() {
	const containers = useBrowser((s) => s.containers);
	const settings = useBrowser((s) => s.settings);
	const proxies = useBrowser((s) => s.proxies);
	const activeId = useBrowser((s) => s.activeId);
	const jars = useBrowser((s) => s.jars);
	const webs = useBrowser((s) => s.webs);
	const secretsReady = useBrowser((s) => s.secretsReady);
	const [screen, setScreen] = (0, import_react.useState)("browser");
	const [menuId, setMenuId] = (0, import_react.useState)(null);
	const [detailId, setDetailId] = (0, import_react.useState)(null);
	const [draft, setDraft] = (0, import_react.useState)("");
	const [focused, setFocused] = (0, import_react.useState)(false);
	const [loading, setLoading] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)("");
	const [pages, setPages] = (0, import_react.useState)({});
	const [toast, setToast] = (0, import_react.useState)("");
	const [frameSize, setFrameSize] = (0, import_react.useState)({
		w: 390,
		h: 700
	});
	const frameRef = (0, import_react.useRef)(null);
	const appliedPage = (0, import_react.useRef)("");
	const stageRef = (0, import_react.useRef)(null);
	const sidRef = (0, import_react.useRef)({});
	const activeRef = (0, import_react.useRef)(activeId);
	activeRef.current = activeId;
	const active = containers.find((container) => container.id === activeId) ?? containers.find((c) => c.open);
	const openTabs = containers.filter((container) => container.open);
	(0, import_react.useEffect)(() => {
		let cancel = false;
		async function load() {
			const rows = useBrowser.getState().containers.filter((container) => !container.privateMode);
			const nextJars = {};
			const nextWebs = {};
			await Promise.all(rows.map(async (container) => {
				const secret = await loadSecret(container.id);
				nextJars[container.id] = secret.jar;
				nextWebs[container.id] = secret.web;
			}));
			if (!cancel) useBrowser.getState().setSecrets(nextJars, nextWebs);
		}
		const unsub = useBrowser.persist.onFinishHydration(() => {
			load();
		});
		if (useBrowser.persist.hasHydrated()) load();
		const backup = window.setTimeout(() => {
			if (!useBrowser.getState().secretsReady) useBrowser.getState().setSecrets({}, {});
		}, 1600);
		return () => {
			cancel = true;
			unsub();
			window.clearTimeout(backup);
		};
	}, []);
	(0, import_react.useEffect)(() => {
		if (!secretsReady) return;
		const timer = window.setTimeout(() => {
			const state = useBrowser.getState();
			for (const container of state.containers) {
				if (container.privateMode) continue;
				saveSecret(container.id, {
					jar: state.jars[container.id] ?? [],
					web: state.webs[container.id] ?? {}
				});
			}
		}, 200);
		return () => window.clearTimeout(timer);
	}, [
		jars,
		webs,
		containers,
		secretsReady
	]);
	(0, import_react.useEffect)(() => {
		if (!toast) return;
		const timer = window.setTimeout(() => setToast(""), 2400);
		return () => window.clearTimeout(timer);
	}, [toast]);
	(0, import_react.useEffect)(() => {
		const node = stageRef.current;
		if (!node) return;
		const measure = () => setFrameSize({
			w: node.clientWidth,
			h: node.clientHeight
		});
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	}, [
		secretsReady,
		screen,
		active?.url
	]);
	async function navigate(id, rawUrl, opts) {
		const state = useBrowser.getState();
		const container = state.containers.find((item) => item.id === id);
		if (!container) return;
		if (!rawUrl || rawUrl === "about:start") {
			state.patchContainer(id, {
				url: START_URL,
				title: container.name
			});
			setPages((current) => ({
				...current,
				[id]: ""
			}));
			setError("");
			return;
		}
		const native = nativeWebView();
		if (native && rawUrl.startsWith("http") && (opts?.method ?? "GET") === "GET") {
			const stage = stageRef.current?.getBoundingClientRect();
			const proxy = resolveProxy(container, state.settings, state.proxies);
			try {
				if ((await native.open({
					containerId: container.id,
					dataStoreId: container.nativeId,
					url: rawUrl,
					desktop: container.desktop,
					privateMode: container.privateMode,
					acceptThirdPartyCookies: !state.settings.blockThirdParty,
					userAgent: container.desktop ? "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" : "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
					proxy: proxy ? {
						type: proxy.kind === "socks5" ? "SOCKS" : proxy.kind === "https" ? "HTTPS" : "HTTP",
						host: proxy.host,
						port: proxy.port,
						username: proxy.username,
						password: proxy.password
					} : null,
					x: stage?.left ?? 0,
					y: stage?.top ?? 0,
					width: stage?.width ?? window.innerWidth,
					height: stage?.height ?? window.innerHeight
				}))?.isolated) {
					state.recordVisit(id, rawUrl, hostnameOf(rawUrl));
					setDraft(rawUrl);
					setScreen("browser");
					return;
				}
			} catch {}
		}
		setLoading(true);
		setError("");
		setScreen("browser");
		try {
			const data = await (await fetch(appPath("/api/view"), {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					url: rawUrl,
					containerId: id,
					jar: state.jars[id] ?? [],
					storage: state.webs[id] ?? {},
					cfg: buildCfg(container, state.settings, state.proxies),
					method: opts?.method ?? "GET",
					body: opts?.body,
					contentType: opts?.contentType
				})
			})).json();
			if (!data.ok || !data.html || !data.finalUrl || !data.sid) {
				setError(data.error || "Could not open that page.");
				return;
			}
			useBrowser.getState().setJar(id, data.jar ?? []);
			useBrowser.getState().recordVisit(id, data.finalUrl, data.title || hostnameOf(data.finalUrl));
			sidRef.current[id] = data.sid;
			setPages((current) => ({
				...current,
				[id]: data.html
			}));
			if (id === activeRef.current) setDraft(data.finalUrl);
		} catch {
			setError("The container engine did not respond.");
		} finally {
			setLoading(false);
		}
	}
	(0, import_react.useEffect)(() => {
		if (!secretsReady || !active) return;
		if (!active.url.startsWith("http")) return;
		if (pages[active.id]) return;
		navigate(active.id, active.url);
	}, [
		secretsReady,
		active?.id,
		active?.url,
		pages[active?.id ?? ""]
	]);
	(0, import_react.useEffect)(() => {
		const frame = frameRef.current;
		if (!frame || !active) return;
		const html = active.url.startsWith("http") ? pages[active.id] ?? "" : "";
		const token = `${active.id}:${active.url}:${html.length}:${html.slice(0, 32)}`;
		if (appliedPage.current === token) return;
		appliedPage.current = token;
		frame.srcdoc = html || "<!doctype html><title>Container</title>";
	}, [
		pages,
		active?.id,
		active?.url
	]);
	(0, import_react.useEffect)(() => {
		if (active) setDraft(active.url === "about:start" ? "" : active.url);
	}, [active?.id, active?.url]);
	(0, import_react.useEffect)(() => {
		function onMessage(event) {
			const frame = frameRef.current;
			if (!frame || event.source !== frame.contentWindow) return;
			const data = event.data;
			if (!data || typeof data.t !== "string") return;
			const id = activeRef.current;
			const state = useBrowser.getState();
			const container = state.containers.find((item) => item.id === id);
			if (!container) return;
			if (data.t === "nav" && data.url) {
				if (data.newTab) {
					navigate(state.createContainer({
						name: hostnameOf(data.url) || "Tab",
						url: data.url
					}), data.url, {
						method: data.method === "POST" ? "POST" : "GET",
						body: data.body,
						contentType: data.contentType
					});
					return;
				}
				navigate(id, data.url, {
					method: data.method === "POST" ? "POST" : "GET",
					body: data.body,
					contentType: data.contentType
				});
			} else if (data.t === "meta" && data.title && data.title !== container.title) state.patchContainer(id, { title: data.title.slice(0, 180) });
			else if (data.t === "cookie" && data.set) {
				const jar = applyDocumentCookie(state.jars[id] ?? [], data.set, container.url);
				state.setJar(id, jar);
				const sid = sidRef.current[id];
				if (sid) fetch(appPath("/api/session"), {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						sid,
						jar
					})
				});
			} else if (data.t === "storage" && data.op) state.patchWeb(id, data.op, data.key, data.value);
			else if (data.t === "refresh") navigate(id, container.url);
			else if (data.t === "fetch" && data.id && data.url) (async () => {
				const latest = useBrowser.getState();
				const current = latest.containers.find((item) => item.id === id);
				if (!current) return;
				try {
					const payload = await (await fetch(appPath("/api/xhr"), {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({
							url: data.url,
							method: data.method ?? "GET",
							headers: data.headers ?? {},
							body: data.body ?? null,
							jar: latest.jars[id] ?? [],
							cfg: buildCfg(current, latest.settings, latest.proxies),
							sid: sidRef.current[id]
						})
					})).json();
					if (payload.jar) latest.setJar(id, payload.jar);
					frame.contentWindow?.postMessage({
						t: "fetch-result",
						id: data.id,
						status: payload.status ?? 502,
						headers: payload.headers ?? {},
						bodyB64: payload.bodyB64 ?? "",
						cookieStr: payload.cookieStr ?? "",
						error: payload.ok ? void 0 : payload.error
					}, "*");
				} catch {
					frame.contentWindow?.postMessage({
						t: "fetch-result",
						id: data.id,
						error: "Container fetch failed"
					}, "*");
				}
			})();
		}
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);
	function forgetPage(id) {
		setPages((current) => {
			const next = { ...current };
			delete next[id];
			return next;
		});
		delete sidRef.current[id];
	}
	function submitOmnibox() {
		if (!active) return;
		const target = toNavigateUrl(draft, settings.searchEngine);
		forgetPage(active.id);
		navigate(active.id, target);
		setFocused(false);
	}
	function reload() {
		if (!active) return;
		forgetPage(active.id);
		navigate(active.id, active.url);
	}
	if (!active) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BootScreen, {});
	const showStart = screen === "browser" && active.url === "about:start";
	const who = labWho(jars[active.id]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-dvh w-full overflow-hidden bg-bg text-fg",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
				className: "hidden w-80 shrink-0 flex-col border-r border-line bg-surface lg:flex",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3 px-4 py-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mark, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-semibold leading-tight",
							children: "Container Browser"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted",
							children: "One login per tab"
						})] })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "px-3 pb-2",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-fg",
							onClick: () => useBrowser.getState().createContainer(),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "size-4" }), "New container"]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "min-h-0 flex-1 space-y-1 overflow-y-auto px-2",
						children: openTabs.map((container) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TabButton, {
							container,
							active: container.id === active.id,
							who: labWho(jars[container.id]),
							onOpen: () => {
								useBrowser.getState().setActive(container.id);
								setScreen("browser");
							},
							onMenu: () => setMenuId(container.id)
						}, container.id))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SideNav, {
						screen,
						onChange: setScreen
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "flex min-w-0 flex-1 flex-col",
				children: [
					screen === "browser" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 border-b border-line px-2 py-2 lg:hidden",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto",
								children: openTabs.map((container) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TabButton, {
									container,
									active: container.id === active.id,
									who: labWho(jars[container.id]),
									compact: true,
									onOpen: () => useBrowser.getState().setActive(container.id),
									onMenu: () => setMenuId(container.id)
								}, container.id))
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								"aria-label": "New container",
								className: "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg",
								onClick: () => useBrowser.getState().createContainer(),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "size-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
							className: "flex items-center gap-2 border-b border-line px-3 py-2",
							onSubmit: (event) => {
								event.preventDefault();
								submitOmnibox();
							},
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-label": "Back",
									className: "flex h-11 w-11 items-center justify-center rounded-xl text-muted",
									onClick: () => {
										const previous = [...active.history].reverse().find((visit) => visit.url !== active.url);
										forgetPage(active.id);
										navigate(active.id, previous?.url ?? "about:start");
									},
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronLeft, { className: "size-5" })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative min-w-0 flex-1",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										value: draft,
										onChange: (event) => setDraft(event.target.value),
										onFocus: () => setFocused(true),
										onBlur: () => window.setTimeout(() => setFocused(false), 160),
										placeholder: "Search or enter a URL",
										"aria-label": "Address",
										className: "h-11 w-full rounded-xl border border-line bg-surface-2 pr-3 pl-9 font-mono text-sm text-fg outline-none placeholder:text-faint focus:border-primary"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-label": active.bookmarks.some((bookmark) => bookmark.url === active.url) ? "Remove bookmark" : "Bookmark",
									className: "flex h-11 w-11 items-center justify-center rounded-xl text-muted",
									onClick: () => useBrowser.getState().toggleBookmark(active.id),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Star, { className: cn("size-5", active.bookmarks.some((bookmark) => bookmark.url === active.url) && "fill-primary text-primary") })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-label": "Reload",
									className: "flex h-11 w-11 items-center justify-center rounded-xl text-muted",
									onClick: reload,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: cn("size-5", loading && "animate-spin") })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-label": "Container menu",
									className: "flex h-11 w-11 items-center justify-center rounded-xl text-fg",
									onClick: () => setMenuId(active.id),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EllipsisVertical, { className: "size-5" })
								})
							]
						}),
						loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "h-0.5 overflow-hidden bg-surface-3",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "loadbar h-full w-1/3 bg-primary" })
						}) : null,
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 px-4 py-1.5 text-xs text-muted",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, { className: "size-3.5 text-primary" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "truncate",
								children: [
									active.privateMode ? "Private · " : "",
									active.vpn ? `VPN ${proxyLabel(active, settings, proxies)}` : "VPN off",
									active.desktop ? " · Desktop" : "",
									who ? ` · Northwind ${who}` : ""
								]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							ref: stageRef,
							className: "relative min-h-0 flex-1 bg-bg",
							children: [showStart ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StartPage, {
								container: active,
								dismissed: settings.hintDismissed,
								onDismiss: () => useBrowser.getState().updateSettings({ hintDismissed: true }),
								onOpen: (url) => {
									forgetPage(active.id);
									navigate(active.id, url);
								},
								onPrivate: () => useBrowser.getState().createContainer({ privateMode: true })
							}) : error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ErrorPane, {
								message: error,
								onRetry: reload,
								onHome: () => {
									setError("");
									navigate(active.id, START_URL);
								}
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("iframe", {
								ref: frameRef,
								title: active.title,
								sandbox: "allow-scripts allow-forms allow-modals",
								referrerPolicy: "no-referrer",
								className: "border-0 bg-surface",
								style: active.desktop ? {
									width: 1280,
									height: Math.max(frameSize.h, 1) / Math.max(frameSize.w / 1280, .2),
									transform: `scale(${Math.max(frameSize.w / 1280, .2)})`,
									transformOrigin: "top left"
								} : {
									width: "100%",
									height: "100%"
								}
							}), focused && active.bookmarks.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute inset-x-3 top-2 z-10 overflow-hidden rounded-xl border border-line bg-surface shadow-lg",
								children: active.bookmarks.slice(0, 5).map((bookmark) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-surface-2",
									onMouseDown: (event) => event.preventDefault(),
									onClick: () => {
										forgetPage(active.id);
										navigate(active.id, bookmark.url);
										setFocused(false);
									},
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bookmark, { className: "size-4 shrink-0 text-primary" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block truncate text-sm",
											children: bookmark.title
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block truncate font-mono text-xs text-faint",
											children: bookmark.url
										})]
									})]
								}, bookmark.id))
							}) : null]
						})
					] }) : null,
					screen === "containers" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ContainersScreen, {
						detailId,
						onDetail: setDetailId,
						onOpen: (id) => {
							const container = containers.find((item) => item.id === id);
							if (!container) return;
							if (!container.open) useBrowser.getState().reopenContainer(id);
							else useBrowser.getState().setActive(id);
							setScreen("browser");
							setDetailId(null);
						},
						onToast: setToast
					}) : null,
					screen === "settings" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SettingsScreen, {
						onToast: setToast,
						onCleared: () => {
							setPages({});
							sidRef.current = {};
						}
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("nav", {
						className: "nav-safe grid grid-cols-3 border-t border-line bg-surface lg:hidden",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
								label: "Browser",
								active: screen === "browser",
								onClick: () => setScreen("browser"),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Globe, { className: "size-5" })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
								label: "Containers",
								active: screen === "containers",
								onClick: () => setScreen("containers"),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "size-5" })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
								label: "Settings",
								active: screen === "settings",
								onClick: () => setScreen("settings"),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, { className: "size-5" })
							})
						]
					})
				]
			}),
			toast ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "rounded-full bg-surface-3 px-4 py-2 text-sm text-fg",
					children: toast
				})
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ContainerMenu, {
				container: containers.find((item) => item.id === menuId) ?? null,
				onClose: () => setMenuId(null),
				onReload: (id) => {
					forgetPage(id);
					navigate(id, useBrowser.getState().containers.find((item) => item.id === id)?.url ?? "about:start");
				},
				onCloseTab: (id) => {
					const container = containers.find((item) => item.id === id);
					useBrowser.getState().closeContainer(id);
					if (container?.privateMode) deleteSecret(id);
					forgetPage(id);
					setMenuId(null);
				},
				onClear: (id) => {
					useBrowser.getState().clearContainerData(id);
					saveSecret(id, {
						jar: [],
						web: {}
					});
					forgetPage(id);
					setToast("Container data cleared");
					setMenuId(null);
				}
			})
		]
	});
}
function TabButton({ container, active, who, compact, onOpen, onMenu }) {
	const timer = (0, import_react.useRef)(0);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cn("flex h-11 items-center gap-2 rounded-xl border px-2", compact ? "max-w-44 min-w-32 shrink-0" : "w-full", active ? "border-line bg-surface-2" : "border-transparent bg-transparent", container.privateMode && "border-dashed"),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "flex min-w-0 flex-1 items-center gap-2 text-left",
				onClick: onOpen,
				onPointerDown: () => {
					timer.current = window.setTimeout(onMenu, 480);
				},
				onPointerUp: () => window.clearTimeout(timer.current),
				onPointerLeave: () => window.clearTimeout(timer.current),
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-xs font-semibold text-primary",
					children: initialOf(container)
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block truncate text-sm font-medium",
						children: who ? `${container.name} · ${who}` : container.name
					}), !compact ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block truncate text-xs text-faint",
						children: container.title
					}) : null]
				})]
			}),
			container.vpn ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shield, {
				className: "size-3.5 shrink-0 text-primary",
				"aria-label": "VPN on"
			}) : null,
			container.desktop ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Monitor, {
				className: "size-3.5 shrink-0 text-muted",
				"aria-label": "Desktop mode"
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				"aria-label": `Menu for ${container.name}`,
				className: "flex h-9 w-8 items-center justify-center text-muted",
				onClick: onMenu,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EllipsisVertical, { className: "size-4" })
			})
		]
	});
}
function SideNav({ screen, onChange }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid grid-cols-3 gap-1 border-t border-line p-2",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
				label: "Browser",
				active: screen === "browser",
				onClick: () => onChange("browser"),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Globe, { className: "size-4" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
				label: "Containers",
				active: screen === "containers",
				onClick: () => onChange("containers"),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Layers, { className: "size-4" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
				label: "Settings",
				active: screen === "settings",
				onClick: () => onChange("settings"),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, { className: "size-4" })
			})
		]
	});
}
function NavButton({ label, active, onClick, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		onClick,
		className: cn("flex h-14 flex-col items-center justify-center gap-1 text-xs", active ? "text-primary" : "text-muted"),
		children: [children, label]
	});
}
function StartPage({ container, dismissed, onDismiss, onOpen, onPrivate }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "h-full overflow-y-auto px-4 py-6",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mx-auto flex max-w-xl flex-col gap-5",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted",
						children: container.privateMode ? "Private container" : "Container"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-3xl font-semibold tracking-tight",
						children: container.name
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 max-w-md text-sm leading-relaxed text-muted",
						children: "Cookies, site storage, and proxy choice stay inside this container. Another tab can be signed into the same site as someone else."
					})
				] }),
				!dismissed ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-2xl border border-line bg-surface p-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-medium",
							children: "Try the isolation check"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ol", {
							className: "mt-2 list-decimal space-y-1 pl-5 text-sm text-muted",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "Open Accounts Lab and continue as Ava." }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "Create a new container and continue as Ravi." }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "Switch tabs. Each inbox stays signed in." })
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-3 flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "h-11 rounded-xl bg-primary px-4 font-semibold text-primary-fg",
								onClick: () => onOpen(LAB_URL),
								children: "Open Accounts Lab"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "h-11 rounded-xl px-3 text-sm text-muted",
								onClick: onDismiss,
								children: "Dismiss"
							})]
						})
					]
				}) : null,
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-2 gap-2",
					children: SHORTCUTS.map((shortcut) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => onOpen(shortcut.url),
						className: "rounded-2xl border border-line bg-surface px-3 py-3 text-left",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block font-medium",
							children: shortcut.title
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "mt-1 block text-sm text-muted",
							children: shortcut.blurb
						})]
					}, shortcut.url))
				}),
				container.bookmarks.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mb-2 text-sm text-muted",
					children: "Bookmarks in this container"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "space-y-1",
					children: container.bookmarks.map((bookmark) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => onOpen(bookmark.url),
						className: "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bookmark, { className: "size-4 text-primary" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block truncate text-sm",
								children: bookmark.title
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block truncate font-mono text-xs text-faint",
								children: hostnameOf(bookmark.url)
							})]
						})]
					}, bookmark.id))
				})] }) : null,
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "flex h-11 items-center gap-2 self-start text-sm text-muted",
					onClick: onPrivate,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EyeOff, { className: "size-4" }), "New private container"]
				})
			]
		})
	});
}
function ErrorPane({ message, onRetry, onHome }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col items-center justify-center gap-3 px-6 text-center",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-lg font-semibold",
				children: "This page stayed closed"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-sm text-sm text-muted",
				children: message
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "h-11 rounded-xl bg-primary px-4 font-semibold text-primary-fg",
					onClick: onRetry,
					children: "Try again"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "h-11 rounded-xl bg-surface-2 px-4",
					onClick: onHome,
					children: "Start page"
				})]
			})
		]
	});
}
function ContainerMenu({ container, onClose, onReload, onCloseTab, onClear }) {
	const settings = useBrowser((s) => s.settings);
	const proxies = useBrowser((s) => s.proxies);
	const [name, setName] = (0, import_react.useState)("");
	const [confirmClear, setConfirmClear] = (0, import_react.useState)(false);
	const [free, setFree] = (0, import_react.useState)([]);
	const [freeWarning, setFreeWarning] = (0, import_react.useState)("");
	const [ip, setIp] = (0, import_react.useState)("");
	const [ipError, setIpError] = (0, import_react.useState)("");
	const [custom, setCustom] = (0, import_react.useState)({
		name: "",
		kind: "http",
		host: "",
		port: "8080",
		username: "",
		password: ""
	});
	(0, import_react.useEffect)(() => {
		if (!container) return;
		setName(container.name);
		setConfirmClear(false);
		setIp("");
		setIpError("");
	}, [container?.id]);
	async function refreshIp(current) {
		setIp("");
		setIpError("");
		const proxy = resolveProxy(current, useBrowser.getState().settings, useBrowser.getState().proxies);
		const data = await (await fetch(appPath("/api/ip"), {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ proxy: proxy ? {
				id: proxy.id,
				kind: proxy.kind,
				host: proxy.host,
				port: proxy.port,
				username: proxy.username,
				password: proxy.password
			} : null })
		})).json();
		if (data.ok && data.ip) setIp(`${data.ip} · ${data.via}`);
		else setIpError(data.error || "Could not check egress.");
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Drawer.Root, {
		open: Boolean(container),
		onOpenChange: (open) => !open && onClose(),
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Drawer.Portal, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Drawer.Overlay, { className: "fixed inset-0 z-40 bg-bg/80" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Drawer.Content, {
			className: "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] rounded-t-2xl border border-line bg-surface outline-none",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mx-auto mt-3 h-1.5 w-12 rounded-full bg-surface-3" }), container ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "max-h-[78dvh] overflow-y-auto px-4 pt-4 pb-8",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Drawer.Title, {
						className: "text-lg font-semibold",
						children: container.name
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Drawer.Description, {
						className: "text-sm text-muted",
						children: "These controls apply only to this container."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						className: "mt-4 block text-sm text-muted",
						htmlFor: "rename",
						children: "Name"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-1 flex gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: "rename",
							value: name,
							onChange: (event) => setName(event.target.value),
							className: "h-11 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 outline-none"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "h-11 rounded-xl bg-surface-3 px-3",
							onClick: () => useBrowser.getState().renameContainer(container.id, name),
							children: "Save"
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toggle, {
						label: "VPN / proxy",
						hint: proxyLabel(container, settings, proxies),
						on: container.vpn,
						onChange: (vpn) => useBrowser.getState().patchContainer(container.id, { vpn })
					}),
					container.vpn ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "rounded-xl border border-line p-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm text-muted",
								children: "Egress for this tab"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-2 flex flex-wrap gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Choice, {
									label: "Relay",
									active: !resolveProxy(container, settings, proxies),
									onClick: () => useBrowser.getState().patchContainer(container.id, { proxyId: "relay" })
								}), proxies.map((proxy) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Choice, {
									label: proxy.name,
									active: container.proxyId === proxy.id,
									onClick: () => useBrowser.getState().patchContainer(container.id, { proxyId: proxy.id })
								}, proxy.id))]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "mt-3 text-sm text-primary",
								onClick: () => {
									const current = useBrowser.getState().containers.find((item) => item.id === container.id);
									if (current) refreshIp(current);
								},
								children: "Show website-facing IP"
							}),
							ip ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-1 font-mono text-xs text-fg",
								children: ip
							}) : null,
							ipError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-1 text-xs text-danger",
								children: ipError
							}) : null,
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "mt-3 text-sm text-muted",
								onClick: () => {
									(async () => {
										const data = await (await fetch(appPath("/api/proxies"))).json();
										setFree(data.proxies ?? []);
										setFreeWarning(data.warning ?? "");
									})();
								},
								children: "Load free public relays"
							}),
							freeWarning ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-1 text-xs text-muted",
								children: freeWarning
							}) : null,
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-2 max-h-36 space-y-1 overflow-y-auto",
								children: free.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "flex w-full items-center justify-between rounded-lg px-2 py-2 text-left font-mono text-xs hover:bg-surface-2",
									onClick: () => {
										const id = useBrowser.getState().addProxy({
											name: `${item.host}:${item.port}`,
											kind: "http",
											host: item.host,
											port: item.port
										});
										useBrowser.getState().patchContainer(container.id, {
											vpn: true,
											proxyId: id
										});
									},
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										item.host,
										":",
										item.port
									] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-primary",
										children: "Use"
									})]
								}, `${item.host}:${item.port}`))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-3 grid grid-cols-2 gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										placeholder: "Name",
										value: custom.name,
										onChange: (event) => setCustom({
											...custom,
											name: event.target.value
										}),
										className: "h-11 rounded-xl border border-line bg-bg px-3 text-sm outline-none"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
										value: custom.kind,
										onChange: (event) => setCustom({
											...custom,
											kind: event.target.value
										}),
										className: "h-11 rounded-xl border border-line bg-bg px-3 text-sm",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "http",
												children: "HTTP"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "https",
												children: "HTTPS"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "socks5",
												children: "SOCKS5"
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										placeholder: "Host",
										value: custom.host,
										onChange: (event) => setCustom({
											...custom,
											host: event.target.value
										}),
										className: "h-11 rounded-xl border border-line bg-bg px-3 text-sm outline-none"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										placeholder: "Port",
										inputMode: "numeric",
										value: custom.port,
										onChange: (event) => setCustom({
											...custom,
											port: event.target.value
										}),
										className: "h-11 rounded-xl border border-line bg-bg px-3 text-sm outline-none"
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "mt-2 h-11 w-full rounded-xl bg-surface-3 text-sm font-medium",
								onClick: () => {
									const port = Number(custom.port);
									if (!custom.host || !Number.isInteger(port)) return;
									const id = useBrowser.getState().addProxy({
										name: custom.name || `${custom.host}:${port}`,
										kind: custom.kind,
										host: custom.host.trim(),
										port,
										username: custom.username || void 0,
										password: custom.password || void 0
									});
									useBrowser.getState().patchContainer(container.id, {
										vpn: true,
										proxyId: id
									});
									setCustom({
										name: "",
										kind: "http",
										host: "",
										port: "8080",
										username: "",
										password: ""
									});
								},
								children: "Add custom proxy"
							})
						]
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toggle, {
						label: "Desktop mode",
						hint: "Desktop user agent and width",
						on: container.desktop,
						onChange: (desktop) => {
							useBrowser.getState().patchContainer(container.id, { desktop });
							onReload(container.id);
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toggle, {
						label: "Tracking protection",
						hint: container.trackingOverride == null ? "Following global setting" : "Set for this container",
						on: effectiveTracking(container, settings),
						onChange: (value) => useBrowser.getState().patchContainer(container.id, { trackingOverride: value })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toggle, {
						label: "Do Not Track",
						hint: "Sends the DNT header from this container",
						on: effectiveDnt(container, settings),
						onChange: (value) => useBrowser.getState().patchContainer(container.id, { dntOverride: value })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toggle, {
						label: "Private container",
						hint: "Clears cookies and storage when closed",
						on: container.privateMode,
						onChange: (privateMode) => useBrowser.getState().patchContainer(container.id, { privateMode })
					}),
					confirmClear ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 rounded-xl border border-danger/40 p-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm",
							children: "Clear cookies, storage, and history for this container only?"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-2 flex gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "h-11 rounded-xl bg-danger px-4 text-bg",
								onClick: () => onClear(container.id),
								children: "Clear data"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "h-11 rounded-xl px-3 text-muted",
								onClick: () => setConfirmClear(false),
								children: "Cancel"
							})]
						})]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "mt-3 flex h-11 items-center gap-2 text-sm text-danger",
						onClick: () => setConfirmClear(true),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "size-4" }), "Clear cookies, cache, and history"]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "flex h-11 items-center gap-2 text-sm",
						onClick: () => onCloseTab(container.id),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "size-4" }), "Close container"]
					})
				]
			}) : null]
		})] })
	});
}
function Toggle({ label, hint, on, onChange }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		role: "switch",
		"aria-checked": on,
		onClick: () => onChange(!on),
		className: "flex w-full items-center gap-3 py-3 text-left",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "min-w-0 flex-1",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "block text-sm font-medium",
				children: label
			}), hint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "block text-xs text-muted",
				children: hint
			}) : null]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: cn("flex h-7 w-12 shrink-0 items-center rounded-full p-1", on ? "bg-primary" : "bg-surface-3"),
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: cn("h-5 w-5 rounded-full bg-fg transition-transform", on && "translate-x-5 bg-primary-fg") })
		})]
	});
}
function Choice({ label, active, onClick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		onClick,
		className: cn("h-9 rounded-full border px-3 text-sm", active ? "border-primary bg-primary text-primary-fg" : "border-line text-muted"),
		children: label
	});
}
function ContainersScreen({ detailId, onDetail, onOpen, onToast }) {
	const containers = useBrowser((s) => s.containers);
	const settings = useBrowser((s) => s.settings);
	const proxies = useBrowser((s) => s.proxies);
	const [query, setQuery] = (0, import_react.useState)("");
	const [confirmDelete, setConfirmDelete] = (0, import_react.useState)(false);
	const detail = containers.find((container) => container.id === detailId) ?? null;
	const filtered = containers.filter((container) => {
		return `${container.name} ${container.history.map((visit) => visit.url).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
	});
	if (detail) {
		const hosts = uniqueHosts(detail);
		return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-h-0 flex-1 overflow-y-auto px-4 py-4",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "flex h-11 items-center gap-1 text-sm text-muted",
					onClick: () => onDetail(null),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronLeft, { className: "size-4" }), "All containers"]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "mt-2 text-2xl font-semibold tracking-tight",
					children: detail.name
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-1 font-mono text-xs text-faint",
					children: detail.id
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-3 flex flex-wrap gap-2 text-xs",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "rounded-full bg-surface-2 px-3 py-1",
							children: [hosts.length, " sites"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "rounded-full bg-surface-2 px-3 py-1",
							children: ["VPN ", proxyLabel(detail, settings, proxies)]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "rounded-full bg-surface-2 px-3 py-1",
							children: detail.desktop ? "Desktop" : "Mobile"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "rounded-full bg-surface-2 px-3 py-1",
							children: detail.open ? "Open" : "Closed"
						}),
						detail.privateMode ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "rounded-full bg-surface-2 px-3 py-1",
							children: "Private"
						}) : null
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-4 flex gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "h-11 rounded-xl bg-primary px-4 font-semibold text-primary-fg",
						onClick: () => onOpen(detail.id),
						children: detail.open ? "Switch to tab" : "Reopen"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "h-11 rounded-xl bg-surface-2 px-4",
						onClick: () => {
							useBrowser.getState().clearContainerData(detail.id);
							saveSecret(detail.id, {
								jar: [],
								web: {}
							});
							onToast("Container data cleared");
						},
						children: "Clear data"
					})]
				}),
				confirmDelete ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-3 flex gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "h-11 rounded-xl bg-danger px-4 text-bg",
						onClick: () => {
							useBrowser.getState().deleteContainer(detail.id);
							deleteSecret(detail.id);
							onDetail(null);
							onToast("Container deleted");
						},
						children: "Delete forever"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						className: "h-11 px-3 text-muted",
						onClick: () => setConfirmDelete(false),
						children: "Cancel"
					})]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "mt-3 text-sm text-danger",
					onClick: () => setConfirmDelete(true),
					children: "Delete container"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "mt-6 text-sm font-medium text-muted",
					children: "Websites"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-2 divide-y divide-line",
					children: [detail.history.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "py-6 text-sm text-muted",
						children: "No pages yet."
					}) : null, [...detail.history].reverse().map((visit) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "py-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "truncate text-sm",
								children: visit.title
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "truncate font-mono text-xs text-faint",
								children: visit.url
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-muted",
								children: format(visit.ts, "MMM d, HH:mm")
							})
						]
					}, visit.id))]
				})
			]
		});
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-0 flex-1 overflow-y-auto px-4 py-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "text-2xl font-semibold tracking-tight",
				children: "Containers"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 text-sm text-muted",
				children: "Open tabs and closed sessions, with the sites each one visited."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				value: query,
				onChange: (event) => setQuery(event.target.value),
				placeholder: "Filter by name or site",
				className: "mt-4 h-11 w-full rounded-xl border border-line bg-surface px-3 outline-none"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-3 space-y-2",
				children: filtered.map((container) => {
					const hosts = uniqueHosts(container);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => {
							setConfirmDelete(false);
							onDetail(container.id);
						},
						className: "w-full rounded-2xl border border-line bg-surface p-3 text-left",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "font-medium",
									children: container.name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs text-muted",
									children: container.open ? "Open" : "Closed"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "mt-1 block text-sm text-muted",
								children: [
									hosts.length,
									" sites · VPN ",
									proxyLabel(container, settings, proxies),
									" · ",
									container.desktop ? "Desktop" : "Mobile"
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "mt-1 block truncate font-mono text-xs text-faint",
								children: hosts.slice(0, 3).join(" · ") || "No history"
							})
						]
					}, container.id);
				})
			})
		]
	});
}
function SettingsScreen({ onToast, onCleared }) {
	const settings = useBrowser((s) => s.settings);
	const proxies = useBrowser((s) => s.proxies);
	const update = useBrowser((s) => s.updateSettings);
	const [confirm, setConfirm] = (0, import_react.useState)(false);
	const engines = (0, import_react.useMemo)(() => [
		{
			id: "ddg",
			label: "DuckDuckGo"
		},
		{
			id: "bing",
			label: "Bing"
		},
		{
			id: "google",
			label: "Google"
		}
	], []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-0 flex-1 overflow-y-auto px-4 py-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "text-2xl font-semibold tracking-tight",
				children: "Settings"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-4 rounded-2xl border border-line bg-surface px-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toggle, {
						label: "Block third-party cookies",
						on: settings.blockThirdParty,
						onChange: (blockThirdParty) => update({ blockThirdParty })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toggle, {
						label: "Tracking protection",
						hint: "Strips tracker parameters and blocks common tracker hosts",
						on: settings.trackingProtection,
						onChange: (trackingProtection) => update({ trackingProtection })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toggle, {
						label: "Do Not Track header",
						on: settings.doNotTrack,
						onChange: (doNotTrack) => update({ doNotTrack })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Toggle, {
						label: "Global VPN fallback",
						hint: "Used when a tab's VPN is on but it has no proxy of its own",
						on: settings.globalVpn,
						onChange: (globalVpn) => update({ globalVpn })
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm text-muted",
					children: "Fallback proxy"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-2 flex flex-wrap gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Choice, {
						label: "Relay",
						active: !settings.globalProxyId,
						onClick: () => update({ globalProxyId: null })
					}), proxies.map((proxy) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Choice, {
						label: proxy.name,
						active: settings.globalProxyId === proxy.id,
						onClick: () => update({ globalProxyId: proxy.id })
					}, proxy.id))]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm text-muted",
					children: "Search"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-2 flex flex-wrap gap-2",
					children: engines.map((engine) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Choice, {
						label: engine.label,
						active: settings.searchEngine === engine.id,
						onClick: () => update({ searchEngine: engine.id })
					}, engine.id))
				})]
			}),
			proxies.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm text-muted",
					children: "Saved proxies"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-2 divide-y divide-line rounded-2xl border border-line",
					children: proxies.map((proxy) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-3 px-3 py-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block text-sm",
							children: proxy.name
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "font-mono text-xs text-faint",
							children: [
								proxy.kind,
								"://",
								proxy.host,
								":",
								proxy.port
							]
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"aria-label": `Remove ${proxy.name}`,
							className: "text-danger",
							onClick: () => useBrowser.getState().removeProxy(proxy.id),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "size-4" })
						})]
					}, proxy.id))
				})]
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-6 rounded-2xl border border-line bg-surface p-4 text-sm leading-relaxed text-muted",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-medium text-fg",
						children: "How isolation works"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2",
						children: "In this app each container keeps its own cookie jar and site storage. Pages load through that jar, so a login in one tab is not sent with another tab. Private containers drop that data when you close them."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2",
						children: "The Android and iOS projects go further: each container is a real WebView profile, so cookies, IndexedDB, cache, and HTTP auth cannot cross tabs. Build notes are in the project README."
					})
				]
			}),
			confirm ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 flex gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "h-11 rounded-xl bg-danger px-4 text-bg",
					onClick: () => {
						useBrowser.getState().clearAll();
						deleteAllSecrets();
						onCleared();
						setConfirm(false);
						onToast("All container data cleared");
					},
					children: "Clear everything"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "h-11 px-3 text-muted",
					onClick: () => setConfirm(false),
					children: "Cancel"
				})]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				className: "mt-4 h-11 text-sm text-danger",
				onClick: () => setConfirm(true),
				children: "Clear all data"
			})
		]
	});
}
var SplitComponent = BrowserApp;
export { SplitComponent as component };
