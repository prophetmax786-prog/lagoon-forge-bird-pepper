import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Bookmark, Container, Cookie, ProxyEndpoint, Settings, Visit } from "./types";
import { makeContainer, uid } from "./model";

type BrowserState = {
  containers: Container[];
  settings: Settings;
  proxies: ProxyEndpoint[];
  activeId: string;
  jars: Record<string, Cookie[]>;
  webs: Record<string, Record<string, string>>;
  secretsReady: boolean;
  setSecrets: (jars: Record<string, Cookie[]>, webs: Record<string, Record<string, string>>) => void;
  setJar: (id: string, jar: Cookie[]) => void;
  setWeb: (id: string, web: Record<string, string>) => void;
  patchWeb: (id: string, op: "set" | "remove" | "clear", key?: string, value?: string) => void;
  createContainer: (opts?: { privateMode?: boolean; url?: string; name?: string }) => string;
  closeContainer: (id: string) => void;
  reopenContainer: (id: string) => void;
  deleteContainer: (id: string) => void;
  renameContainer: (id: string, name: string) => void;
  setActive: (id: string) => void;
  patchContainer: (id: string, patch: Partial<Container>) => void;
  recordVisit: (id: string, url: string, title: string) => void;
  toggleBookmark: (id: string) => void;
  removeBookmark: (id: string, bookmarkId: string) => void;
  clearContainerData: (id: string) => void;
  addProxy: (proxy: Omit<ProxyEndpoint, "id">) => string;
  removeProxy: (proxyId: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  clearAll: () => void;
};

const defaultSettings: Settings = {
  blockThirdParty: true,
  trackingProtection: true,
  doNotTrack: true,
  globalVpn: false,
  globalProxyId: null,
  searchEngine: "ddg",
  hintDismissed: false,
};

function withHome(): { containers: Container[]; activeId: string } {
  const home = makeContainer("Personal");
  return { containers: [home], activeId: home.id };
}

function pushVisit(history: Visit[], url: string, title: string): Visit[] {
  const last = history[history.length - 1];
  if (last && last.url === url) {
    const copy = history.slice();
    copy[copy.length - 1] = { ...last, title: title || last.title, ts: Date.now() };
    return copy;
  }
  return [...history, { id: uid("v"), url, title: title || url, ts: Date.now() }].slice(-120);
}

export const useBrowser = create<BrowserState>()(
  persist(
    (set, get) => {
      const boot = withHome();
      return {
        containers: boot.containers,
        settings: defaultSettings,
        proxies: [],
        activeId: boot.activeId,
        jars: {},
        webs: {},
        secretsReady: true,
        setSecrets: (jars, webs) => set({ jars, webs, secretsReady: true }),
        setJar: (id, jar) => set((s) => ({ jars: { ...s.jars, [id]: jar } })),
        setWeb: (id, web) => set((s) => ({ webs: { ...s.webs, [id]: web } })),
        patchWeb: (id, op, key, value) =>
          set((s) => {
            const cur = { ...(s.webs[id] ?? {}) };
            if (op === "clear") return { webs: { ...s.webs, [id]: {} } };
            if (!key) return {};
            if (op === "remove") delete cur[key];
            else cur[key] = value ?? "";
            return { webs: { ...s.webs, [id]: cur } };
          }),
        createContainer: (opts) => {
          const count = get().containers.filter((c) => c.open).length + 1;
          const name = opts?.name ?? (opts?.privateMode ? `Private ${count}` : `Container ${count}`);
          const container = makeContainer(name, {
            privateMode: Boolean(opts?.privateMode),
            ...(opts?.url ? { url: opts.url } : {}),
          });
          set((s) => ({
            containers: [...s.containers, container],
            activeId: container.id,
            jars: { ...s.jars, [container.id]: [] },
            webs: { ...s.webs, [container.id]: {} },
          }));
          return container.id;
        },
        closeContainer: (id) =>
          set((s) => {
            const target = s.containers.find((c) => c.id === id);
            let containers = s.containers.map((c) =>
              c.id === id ? { ...c, open: false, lastActiveAt: Date.now() } : c,
            );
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
              return { containers, jars, webs, activeId: fresh.id };
            }
            const activeId = open.some((c) => c.id === s.activeId) ? s.activeId : open[open.length - 1]!.id;
            return { containers, jars, webs, activeId };
          }),
        reopenContainer: (id) =>
          set((s) => ({
            containers: s.containers.map((c) =>
              c.id === id ? { ...c, open: true, lastActiveAt: Date.now() } : c,
            ),
            activeId: id,
          })),
        deleteContainer: (id) =>
          set((s) => {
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
                activeId: fresh.id,
              };
            }
            const open = containers.filter((c) => c.open);
            const activeId = open.some((c) => c.id === s.activeId)
              ? s.activeId
              : (open[0] ?? containers[0])!.id;
            if (!open.length) {
              return {
                containers: containers.map((c, i) => (i === 0 ? { ...c, open: true } : c)),
                jars,
                webs,
                activeId: containers[0]!.id,
              };
            }
            return { containers, jars, webs, activeId };
          }),
        renameContainer: (id, name) =>
          set((s) => ({
            containers: s.containers.map((c) =>
              c.id === id ? { ...c, name: name.trim().slice(0, 40) || c.name } : c,
            ),
          })),
        setActive: (id) =>
          set((s) => ({
            activeId: id,
            containers: s.containers.map((c) => (c.id === id ? { ...c, lastActiveAt: Date.now() } : c)),
          })),
        patchContainer: (id, patch) =>
          set((s) => ({
            containers: s.containers.map((c) => (c.id === id ? { ...c, ...patch, lastActiveAt: Date.now() } : c)),
          })),
        recordVisit: (id, url, title) =>
          set((s) => ({
            containers: s.containers.map((c) =>
              c.id === id
                ? {
                    ...c,
                    url,
                    title: title || c.title,
                    lastActiveAt: Date.now(),
                    history: pushVisit(c.history, url, title || url),
                  }
                : c,
            ),
          })),
        toggleBookmark: (id) =>
          set((s) => ({
            containers: s.containers.map((c) => {
              if (c.id !== id) return c;
              if (!c.url.startsWith("http")) return c;
              const existing = c.bookmarks.find((b) => b.url === c.url);
              const bookmarks: Bookmark[] = existing
                ? c.bookmarks.filter((b) => b.url !== c.url)
                : [{ id: uid("b"), url: c.url, title: c.title || c.url, ts: Date.now() }, ...c.bookmarks].slice(0, 80);
              return { ...c, bookmarks };
            }),
          })),
        removeBookmark: (id, bookmarkId) =>
          set((s) => ({
            containers: s.containers.map((c) =>
              c.id === id ? { ...c, bookmarks: c.bookmarks.filter((b) => b.id !== bookmarkId) } : c,
            ),
          })),
        clearContainerData: (id) =>
          set((s) => ({
            jars: { ...s.jars, [id]: [] },
            webs: { ...s.webs, [id]: {} },
            containers: s.containers.map((c) =>
              c.id === id ? { ...c, history: [], url: "about:start", title: c.name } : c,
            ),
          })),
        addProxy: (proxy) => {
          const id = uid("p");
          set((s) => ({ proxies: [...s.proxies, { ...proxy, id }] }));
          return id;
        },
        removeProxy: (proxyId) =>
          set((s) => ({
            proxies: s.proxies.filter((p) => p.id !== proxyId),
            containers: s.containers.map((c) => (c.proxyId === proxyId ? { ...c, proxyId: null } : c)),
            settings:
              s.settings.globalProxyId === proxyId ? { ...s.settings, globalProxyId: null } : s.settings,
          })),
        updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
        clearAll: () => {
          const home = makeContainer("Personal");
          set({
            containers: [home],
            settings: defaultSettings,
            proxies: [],
            activeId: home.id,
            jars: { [home.id]: [] },
            webs: { [home.id]: {} },
            secretsReady: true,
          });
        },
      };
    },
    {
      name: "container-browser",
      version: 1,
      partialize: (s) => ({
        containers: s.containers.filter((c) => !c.privateMode),
        settings: s.settings,
        proxies: s.proxies,
        activeId: s.activeId,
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
          state.containers = state.containers.map((c, i) => (i === 0 ? { ...c, open: true } : c));
          state.activeId = state.containers[0]!.id;
        } else if (!open.some((c) => c.id === state.activeId)) {
          state.activeId = open[0]!.id;
        }
      },
    },
  ),
);

export function activeContainer(): Container | undefined {
  const s = useBrowser.getState();
  return s.containers.find((c) => c.id === s.activeId);
}
