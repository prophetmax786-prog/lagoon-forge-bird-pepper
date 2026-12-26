import type { Container, ProxyEndpoint, SearchEngine, Settings } from "./types";

export const LAB_URL = "https://lab.container/";
export const START_URL = "about:start";

export function uid(prefix = "c"): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `${prefix}_${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function makeContainer(name: string, partial?: Partial<Container>): Container {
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
    ...partial,
  };
}

export function effectiveTracking(container: Container, settings: Settings): boolean {
  return container.trackingOverride ?? settings.trackingProtection;
}

export function effectiveDnt(container: Container, settings: Settings): boolean {
  return container.dntOverride ?? settings.doNotTrack;
}

/** Per-tab VPN uses the tab proxy, otherwise the global fallback when that switch is on. */
export function resolveProxy(
  container: Container,
  settings: Settings,
  proxies: ProxyEndpoint[],
): ProxyEndpoint | null {
  if (!container.vpn) return null;
  const id = container.proxyId || (settings.globalVpn ? settings.globalProxyId : null);
  if (!id || id === "relay") return null;
  return proxies.find((p) => p.id === id) ?? null;
}

export function proxyLabel(
  container: Container,
  settings: Settings,
  proxies: ProxyEndpoint[],
): string {
  if (!container.vpn) return "Off";
  const proxy = resolveProxy(container, settings, proxies);
  if (!proxy) return settings.globalVpn && settings.globalProxyId ? "Fallback relay" : "Relay";
  return proxy.name;
}

export function toNavigateUrl(input: string, engine: SearchEngine): string {
  const q = input.trim();
  if (!q) return START_URL;
  if (q === START_URL) return START_URL;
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

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function uniqueHosts(container: Container): string[] {
  const seen = new Set<string>();
  for (const visit of container.history) {
    const host = hostnameOf(visit.url);
    if (host) seen.add(host);
  }
  return [...seen];
}

export function initialOf(container: Container): string {
  const ch = container.name.trim().charAt(0);
  return (ch || "C").toUpperCase();
}

export const SHORTCUTS: { title: string; url: string; blurb: string }[] = [
  { title: "Accounts Lab", url: LAB_URL, blurb: "Prove two logins stay apart" },
  { title: "Wikipedia", url: "https://en.wikipedia.org/wiki/Main_Page", blurb: "Open encyclopedia" },
  { title: "DuckDuckGo", url: "https://html.duckduckgo.com/html/", blurb: "Search that loads cleanly" },
  { title: "MDN", url: "https://developer.mozilla.org/en-US/", blurb: "Web docs" },
  { title: "BBC", url: "https://www.bbc.com/news", blurb: "World news" },
  { title: "Example", url: "https://example.com/", blurb: "Tiny test page" },
];
