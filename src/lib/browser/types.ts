export type Cookie = {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires?: number;
  secure?: boolean;
  hostOnly: boolean;
};

export type ProxyKind = "http" | "https" | "socks5";

export type ProxyEndpoint = {
  id: string;
  name: string;
  kind: ProxyKind;
  host: string;
  port: number;
  username?: string;
  password?: string;
};

export type Visit = {
  id: string;
  url: string;
  title: string;
  ts: number;
};

export type Bookmark = {
  id: string;
  url: string;
  title: string;
  ts: number;
};

export type Container = {
  id: string;
  /** UUID for WKWebsiteDataStore(forIdentifier:) */
  nativeId: string;
  name: string;
  createdAt: number;
  lastActiveAt: number;
  open: boolean;
  privateMode: boolean;
  vpn: boolean;
  /** null or "relay" = app egress. Otherwise a saved proxy id. */
  proxyId: string | null;
  desktop: boolean;
  /** null inherits the global tracking-protection setting. */
  trackingOverride: boolean | null;
  dntOverride: boolean | null;
  url: string;
  title: string;
  history: Visit[];
  bookmarks: Bookmark[];
};

export type SearchEngine = "ddg" | "bing" | "google";

export type Settings = {
  blockThirdParty: boolean;
  trackingProtection: boolean;
  doNotTrack: boolean;
  globalVpn: boolean;
  globalProxyId: string | null;
  searchEngine: SearchEngine;
  hintDismissed: boolean;
};

export type RuntimeCfg = {
  tp: boolean;
  dnt: boolean;
  desktop: boolean;
  blockThirdParty: boolean;
  basePath: string;
  proxy: {
    id: string;
    kind: ProxyKind;
    host: string;
    port: number;
    username?: string;
    password?: string;
  } | null;
};
