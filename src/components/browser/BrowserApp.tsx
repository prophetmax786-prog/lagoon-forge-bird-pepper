import { format } from "date-fns";
import {
  Bookmark,
  ChevronLeft,
  EyeOff,
  Globe,
  Layers,
  Monitor,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  Shield,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Drawer } from "vaul";
import { cn } from "@/lib/cn";
import { applyDocumentCookie } from "@/lib/browser/cookies";
import { deleteAllSecrets, deleteSecret, loadSecret, saveSecret } from "@/lib/browser/idb";
import {
  LAB_URL,
  SHORTCUTS,
  START_URL,
  effectiveDnt,
  effectiveTracking,
  hostnameOf,
  initialOf,
  proxyLabel,
  resolveProxy,
  toNavigateUrl,
  uniqueHosts,
} from "@/lib/browser/model";
import { appPath, previewBasePath } from "@/lib/browser/paths";
import { nativeWebView } from "@/lib/browser/native";
import { useBrowser } from "@/lib/browser/store";
import type { Container, Cookie, ProxyEndpoint, ProxyKind, RuntimeCfg, Settings } from "@/lib/browser/types";

type Screen = "browser" | "containers" | "settings";

type ChildMsg = {
  t: string;
  url?: string;
  newTab?: boolean;
  method?: string;
  body?: string;
  contentType?: string;
  title?: string;
  set?: string;
  op?: "set" | "remove" | "clear";
  key?: string;
  value?: string;
  id?: string;
  headers?: Record<string, string>;
};

type PageMap = Record<string, string>;

const LAB_NAMES: Record<string, string> = { ava: "Ava", ravi: "Ravi" };

export function BootScreen() {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-bg text-fg">
      <Mark />
      <div className="text-center">
        <p className="text-lg font-semibold tracking-tight">Container Browser</p>
        <p className="text-sm text-muted">Separate logins. Separate tabs.</p>
      </div>
    </div>
  );
}

function Mark() {
  return (
    <span className="relative block h-11 w-11 rounded-xl border border-primary" aria-hidden="true">
      <span className="absolute inset-2 rounded-md bg-primary" />
    </span>
  );
}

function buildCfg(container: Container, settings: Settings, proxies: ProxyEndpoint[]): RuntimeCfg {
  const proxy = resolveProxy(container, settings, proxies);
  return {
    tp: effectiveTracking(container, settings),
    dnt: effectiveDnt(container, settings),
    desktop: container.desktop,
    blockThirdParty: settings.blockThirdParty,
    basePath: previewBasePath(),
    proxy: proxy
      ? {
          id: proxy.id,
          kind: proxy.kind,
          host: proxy.host,
          port: proxy.port,
          username: proxy.username,
          password: proxy.password,
        }
      : null,
  };
}

function labWho(jar: Cookie[] | undefined): string | null {
  const hit = jar?.find((cookie) => cookie.name === "nw_session" && cookie.domain === "lab.container" && cookie.value);
  return hit ? (LAB_NAMES[hit.value] ?? hit.value) : null;
}

export function BrowserApp() {
  const containers = useBrowser((s) => s.containers);
  const settings = useBrowser((s) => s.settings);
  const proxies = useBrowser((s) => s.proxies);
  const activeId = useBrowser((s) => s.activeId);
  const jars = useBrowser((s) => s.jars);
  const webs = useBrowser((s) => s.webs);
  const secretsReady = useBrowser((s) => s.secretsReady);

  const [screen, setScreen] = useState<Screen>("browser");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pages, setPages] = useState<PageMap>({});
  const [toast, setToast] = useState("");
  const [frameSize, setFrameSize] = useState({ w: 390, h: 700 });

  const frameRef = useRef<HTMLIFrameElement>(null);
  const appliedPage = useRef("");
  const stageRef = useRef<HTMLDivElement>(null);
  const sidRef = useRef<Record<string, string>>({});
  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  const active = containers.find((container) => container.id === activeId) ?? containers.find((c) => c.open);
  const openTabs = containers.filter((container) => container.open);

  useEffect(() => {
    let cancel = false;
    async function load() {
      const rows = useBrowser.getState().containers.filter((container) => !container.privateMode);
      const nextJars: Record<string, Cookie[]> = {};
      const nextWebs: Record<string, Record<string, string>> = {};
      await Promise.all(
        rows.map(async (container) => {
          const secret = await loadSecret(container.id);
          nextJars[container.id] = secret.jar;
          nextWebs[container.id] = secret.web;
        }),
      );
      if (!cancel) useBrowser.getState().setSecrets(nextJars, nextWebs);
    }
    const unsub = useBrowser.persist.onFinishHydration(() => {
      void load();
    });
    if (useBrowser.persist.hasHydrated()) void load();
    const backup = window.setTimeout(() => {
      if (!useBrowser.getState().secretsReady) useBrowser.getState().setSecrets({}, {});
    }, 1600);
    return () => {
      cancel = true;
      unsub();
      window.clearTimeout(backup);
    };
  }, []);

  useEffect(() => {
    if (!secretsReady) return;
    const timer = window.setTimeout(() => {
      const state = useBrowser.getState();
      for (const container of state.containers) {
        if (container.privateMode) continue;
        void saveSecret(container.id, {
          jar: state.jars[container.id] ?? [],
          web: state.webs[container.id] ?? {},
        });
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [jars, webs, containers, secretsReady]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => setFrameSize({ w: node.clientWidth, h: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [secretsReady, screen, active?.url]);

  async function navigate(
    id: string,
    rawUrl: string,
    opts?: { method?: "GET" | "POST"; body?: string; contentType?: string },
  ) {
    const state = useBrowser.getState();
    const container = state.containers.find((item) => item.id === id);
    if (!container) return;
    if (!rawUrl || rawUrl === START_URL) {
      state.patchContainer(id, { url: START_URL, title: container.name });
      setPages((current) => ({ ...current, [id]: "" }));
      setError("");
      return;
    }
    const native = nativeWebView();
    if (native && rawUrl.startsWith("http") && (opts?.method ?? "GET") === "GET") {
      const stage = stageRef.current?.getBoundingClientRect();
      const proxy = resolveProxy(container, state.settings, state.proxies);
      try {
        const opened = await native.open({
          containerId: container.id,
          dataStoreId: container.nativeId,
          url: rawUrl,
          desktop: container.desktop,
          privateMode: container.privateMode,
          acceptThirdPartyCookies: !state.settings.blockThirdParty,
          userAgent: container.desktop
            ? "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            : "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
          proxy: proxy
            ? {
                type: proxy.kind === "socks5" ? "SOCKS" : proxy.kind === "https" ? "HTTPS" : "HTTP",
                host: proxy.host,
                port: proxy.port,
                username: proxy.username,
                password: proxy.password,
              }
            : null,
          x: stage?.left ?? 0,
          y: stage?.top ?? 0,
          width: stage?.width ?? window.innerWidth,
          height: stage?.height ?? window.innerHeight,
        });
        if (opened?.isolated) {
          state.recordVisit(id, rawUrl, hostnameOf(rawUrl));
          setDraft(rawUrl);
          setScreen("browser");
          return;
        }
      } catch {
        /* The partitioned page engine below is the web path. */
      }
    }
    setLoading(true);
    setError("");
    setScreen("browser");
    try {
      const res = await fetch(appPath("/api/view"), {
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
          contentType: opts?.contentType,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        html?: string;
        jar?: Cookie[];
        finalUrl?: string;
        title?: string;
        sid?: string;
      };
      if (!data.ok || !data.html || !data.finalUrl || !data.sid) {
        setError(data.error || "Could not open that page.");
        return;
      }
      useBrowser.getState().setJar(id, data.jar ?? []);
      useBrowser.getState().recordVisit(id, data.finalUrl, data.title || hostnameOf(data.finalUrl));
      sidRef.current[id] = data.sid;
      setPages((current) => ({ ...current, [id]: data.html! }));
      if (id === activeRef.current) setDraft(data.finalUrl);
    } catch {
      setError("The container engine did not respond.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!secretsReady || !active) return;
    if (!active.url.startsWith("http")) return;
    if (pages[active.id]) return;
    void navigate(active.id, active.url);
    // Reload only when the active container has no rendered document yet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secretsReady, active?.id, active?.url, pages[active?.id ?? ""]]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !active) return;
    const html = active.url.startsWith("http") ? (pages[active.id] ?? "") : "";
    const token = `${active.id}:${active.url}:${html.length}:${html.slice(0, 32)}`;
    if (appliedPage.current === token) return;
    appliedPage.current = token;
    frame.srcdoc = html || "<!doctype html><title>Container</title>";
  }, [pages, active?.id, active?.url]);

  useEffect(() => {
    if (active) setDraft(active.url === START_URL ? "" : active.url);
  }, [active?.id, active?.url]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = frameRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as ChildMsg;
      if (!data || typeof data.t !== "string") return;
      const id = activeRef.current;
      const state = useBrowser.getState();
      const container = state.containers.find((item) => item.id === id);
      if (!container) return;
      if (data.t === "nav" && data.url) {
        if (data.newTab) {
          const next = state.createContainer({ name: hostnameOf(data.url) || "Tab", url: data.url });
          void navigate(next, data.url, {
            method: data.method === "POST" ? "POST" : "GET",
            body: data.body,
            contentType: data.contentType,
          });
          return;
        }
        void navigate(id, data.url, {
          method: data.method === "POST" ? "POST" : "GET",
          body: data.body,
          contentType: data.contentType,
        });
      } else if (data.t === "meta" && data.title && data.title !== container.title) {
        state.patchContainer(id, { title: data.title.slice(0, 180) });
      } else if (data.t === "cookie" && data.set) {
        const jar = applyDocumentCookie(state.jars[id] ?? [], data.set, container.url);
        state.setJar(id, jar);
        const sid = sidRef.current[id];
        if (sid) {
          void fetch(appPath("/api/session"), {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ sid, jar }),
          });
        }
      } else if (data.t === "storage" && data.op) {
        state.patchWeb(id, data.op, data.key, data.value);
      } else if (data.t === "refresh") {
        void navigate(id, container.url);
      } else if (data.t === "fetch" && data.id && data.url) {
        void (async () => {
          const latest = useBrowser.getState();
          const current = latest.containers.find((item) => item.id === id);
          if (!current) return;
          try {
            const res = await fetch(appPath("/api/xhr"), {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                url: data.url,
                method: data.method ?? "GET",
                headers: data.headers ?? {},
                body: data.body ?? null,
                jar: latest.jars[id] ?? [],
                cfg: buildCfg(current, latest.settings, latest.proxies),
                sid: sidRef.current[id],
              }),
            });
            const payload = (await res.json()) as {
              ok: boolean;
              error?: string;
              status?: number;
              headers?: Record<string, string>;
              bodyB64?: string;
              jar?: Cookie[];
              cookieStr?: string;
            };
            if (payload.jar) latest.setJar(id, payload.jar);
            frame.contentWindow?.postMessage(
              {
                t: "fetch-result",
                id: data.id,
                status: payload.status ?? 502,
                headers: payload.headers ?? {},
                bodyB64: payload.bodyB64 ?? "",
                cookieStr: payload.cookieStr ?? "",
                error: payload.ok ? undefined : payload.error,
              },
              "*",
            );
          } catch {
            frame.contentWindow?.postMessage(
              { t: "fetch-result", id: data.id, error: "Container fetch failed" },
              "*",
            );
          }
        })();
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function forgetPage(id: string) {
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
    void navigate(active.id, target);
    setFocused(false);
  }

  function reload() {
    if (!active) return;
    forgetPage(active.id);
    void navigate(active.id, active.url);
  }

  if (!active) return <BootScreen />;

  const showStart = screen === "browser" && active.url === START_URL;
  const who = labWho(jars[active.id]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-bg text-fg">
      <aside className="hidden w-80 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex items-center gap-3 px-4 py-4">
          <Mark />
          <div>
            <p className="font-semibold leading-tight">Container Browser</p>
            <p className="text-sm text-muted">One login per tab</p>
          </div>
        </div>
        <div className="px-3 pb-2">
          <button
            type="button"
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-fg"
            onClick={() => useBrowser.getState().createContainer()}
          >
            <Plus className="size-4" />
            New container
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2">
          {openTabs.map((container) => (
            <TabButton
              key={container.id}
              container={container}
              active={container.id === active.id}
              who={labWho(jars[container.id])}
              onOpen={() => {
                useBrowser.getState().setActive(container.id);
                setScreen("browser");
              }}
              onMenu={() => setMenuId(container.id)}
            />
          ))}
        </div>
        <SideNav screen={screen} onChange={setScreen} />
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        {screen === "browser" ? (
          <>
            <div className="flex items-center gap-2 border-b border-line px-2 py-2 lg:hidden">
              <div className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto">
                {openTabs.map((container) => (
                  <TabButton
                    key={container.id}
                    container={container}
                    active={container.id === active.id}
                    who={labWho(jars[container.id])}
                    compact
                    onOpen={() => useBrowser.getState().setActive(container.id)}
                    onMenu={() => setMenuId(container.id)}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="New container"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg"
                onClick={() => useBrowser.getState().createContainer()}
              >
                <Plus className="size-5" />
              </button>
            </div>

            <form
              className="flex items-center gap-2 border-b border-line px-3 py-2"
              onSubmit={(event) => {
                event.preventDefault();
                submitOmnibox();
              }}
            >
              <button
                type="button"
                aria-label="Back"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-muted"
                onClick={() => {
                  const previous = [...active.history].reverse().find((visit) => visit.url !== active.url);
                  forgetPage(active.id);
                  void navigate(active.id, previous?.url ?? START_URL);
                }}
              >
                <ChevronLeft className="size-5" />
              </button>
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onFocus={() => setFocused(true)}
                  onBlur={() => window.setTimeout(() => setFocused(false), 160)}
                  placeholder="Search or enter a URL"
                  aria-label="Address"
                  className="h-11 w-full rounded-xl border border-line bg-surface-2 pr-3 pl-9 font-mono text-sm text-fg outline-none placeholder:text-faint focus:border-primary"
                />
              </div>
              <button
                type="button"
                aria-label={active.bookmarks.some((bookmark) => bookmark.url === active.url) ? "Remove bookmark" : "Bookmark"}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-muted"
                onClick={() => useBrowser.getState().toggleBookmark(active.id)}
              >
                <Star
                  className={cn(
                    "size-5",
                    active.bookmarks.some((bookmark) => bookmark.url === active.url) && "fill-primary text-primary",
                  )}
                />
              </button>
              <button type="button" aria-label="Reload" className="flex h-11 w-11 items-center justify-center rounded-xl text-muted" onClick={reload}>
                <RefreshCw className={cn("size-5", loading && "animate-spin")} />
              </button>
              <button
                type="button"
                aria-label="Container menu"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-fg"
                onClick={() => setMenuId(active.id)}
              >
                <MoreVertical className="size-5" />
              </button>
            </form>
            {loading ? (
              <div className="h-0.5 overflow-hidden bg-surface-3">
                <div className="loadbar h-full w-1/3 bg-primary" />
              </div>
            ) : null}
            <div className="flex items-center gap-2 px-4 py-1.5 text-xs text-muted">
              <Shield className="size-3.5 text-primary" />
              <span className="truncate">
                {active.privateMode ? "Private · " : ""}
                {active.vpn ? `VPN ${proxyLabel(active, settings, proxies)}` : "VPN off"}
                {active.desktop ? " · Desktop" : ""}
                {who ? ` · Northwind ${who}` : ""}
              </span>
            </div>

            <div ref={stageRef} className="relative min-h-0 flex-1 bg-bg">
              {showStart ? (
                <StartPage
                  container={active}
                  dismissed={settings.hintDismissed}
                  onDismiss={() => useBrowser.getState().updateSettings({ hintDismissed: true })}
                  onOpen={(url) => {
                    forgetPage(active.id);
                    void navigate(active.id, url);
                  }}
                  onPrivate={() => useBrowser.getState().createContainer({ privateMode: true })}
                />
              ) : error ? (
                <ErrorPane
                  message={error}
                  onRetry={reload}
                  onHome={() => {
                    setError("");
                    void navigate(active.id, START_URL);
                  }}
                />
              ) : (
                <iframe
                  ref={frameRef}
                  title={active.title}
                  sandbox="allow-scripts allow-forms allow-modals"
                  referrerPolicy="no-referrer"
                  className="border-0 bg-surface"
                  style={
                    active.desktop
                      ? {
                          width: 1280,
                          height: Math.max(frameSize.h, 1) / Math.max(frameSize.w / 1280, 0.2),
                          transform: `scale(${Math.max(frameSize.w / 1280, 0.2)})`,
                          transformOrigin: "top left",
                        }
                      : { width: "100%", height: "100%" }
                  }
                />
              )}
              {focused && active.bookmarks.length > 0 ? (
                <div className="absolute inset-x-3 top-2 z-10 overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
                  {active.bookmarks.slice(0, 5).map((bookmark) => (
                    <button
                      key={bookmark.id}
                      type="button"
                      className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-surface-2"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        forgetPage(active.id);
                        void navigate(active.id, bookmark.url);
                        setFocused(false);
                      }}
                    >
                      <Bookmark className="size-4 shrink-0 text-primary" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm">{bookmark.title}</span>
                        <span className="block truncate font-mono text-xs text-faint">{bookmark.url}</span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </>
        ) : null}

        {screen === "containers" ? (
          <ContainersScreen
            detailId={detailId}
            onDetail={setDetailId}
            onOpen={(id) => {
              const container = containers.find((item) => item.id === id);
              if (!container) return;
              if (!container.open) useBrowser.getState().reopenContainer(id);
              else useBrowser.getState().setActive(id);
              setScreen("browser");
              setDetailId(null);
            }}
            onToast={setToast}
          />
        ) : null}

        {screen === "settings" ? (
          <SettingsScreen
            onToast={setToast}
            onCleared={() => {
              setPages({});
              sidRef.current = {};
            }}
          />
        ) : null}

        <nav className="nav-safe grid grid-cols-3 border-t border-line bg-surface lg:hidden">
          <NavButton label="Browser" active={screen === "browser"} onClick={() => setScreen("browser")}>
            <Globe className="size-5" />
          </NavButton>
          <NavButton label="Containers" active={screen === "containers"} onClick={() => setScreen("containers")}>
            <Layers className="size-5" />
          </NavButton>
          <NavButton label="Settings" active={screen === "settings"} onClick={() => setScreen("settings")}>
            <SettingsIcon className="size-5" />
          </NavButton>
        </nav>
      </section>

      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4">
          <p className="rounded-full bg-surface-3 px-4 py-2 text-sm text-fg">{toast}</p>
        </div>
      ) : null}

      <ContainerMenu
        container={containers.find((item) => item.id === menuId) ?? null}
        onClose={() => setMenuId(null)}
        onReload={(id) => {
          forgetPage(id);
          void navigate(id, useBrowser.getState().containers.find((item) => item.id === id)?.url ?? START_URL);
        }}
        onCloseTab={(id) => {
          const container = containers.find((item) => item.id === id);
          useBrowser.getState().closeContainer(id);
          if (container?.privateMode) void deleteSecret(id);
          forgetPage(id);
          setMenuId(null);
        }}
        onClear={(id) => {
          useBrowser.getState().clearContainerData(id);
          void saveSecret(id, { jar: [], web: {} });
          forgetPage(id);
          setToast("Container data cleared");
          setMenuId(null);
        }}
      />
    </div>
  );
}

function TabButton({
  container,
  active,
  who,
  compact,
  onOpen,
  onMenu,
}: {
  container: Container;
  active: boolean;
  who: string | null;
  compact?: boolean;
  onOpen: () => void;
  onMenu: () => void;
}) {
  const timer = useRef<number>(0);
  return (
    <div
      className={cn(
        "flex h-11 items-center gap-2 rounded-xl border px-2",
        compact ? "max-w-44 min-w-32 shrink-0" : "w-full",
        active ? "border-line bg-surface-2" : "border-transparent bg-transparent",
        container.privateMode && "border-dashed",
      )}
    >
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
        onClick={onOpen}
        onPointerDown={() => {
          timer.current = window.setTimeout(onMenu, 480);
        }}
        onPointerUp={() => window.clearTimeout(timer.current)}
        onPointerLeave={() => window.clearTimeout(timer.current)}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-xs font-semibold text-primary">
          {initialOf(container)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{who ? `${container.name} · ${who}` : container.name}</span>
          {!compact ? (
            <span className="block truncate text-xs text-faint">{container.title}</span>
          ) : null}
        </span>
      </button>
      {container.vpn ? <Shield className="size-3.5 shrink-0 text-primary" aria-label="VPN on" /> : null}
      {container.desktop ? <Monitor className="size-3.5 shrink-0 text-muted" aria-label="Desktop mode" /> : null}
      <button type="button" aria-label={`Menu for ${container.name}`} className="flex h-9 w-8 items-center justify-center text-muted" onClick={onMenu}>
        <MoreVertical className="size-4" />
      </button>
    </div>
  );
}

function SideNav({ screen, onChange }: { screen: Screen; onChange: (screen: Screen) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1 border-t border-line p-2">
      <NavButton label="Browser" active={screen === "browser"} onClick={() => onChange("browser")}>
        <Globe className="size-4" />
      </NavButton>
      <NavButton label="Containers" active={screen === "containers"} onClick={() => onChange("containers")}>
        <Layers className="size-4" />
      </NavButton>
      <NavButton label="Settings" active={screen === "settings"} onClick={() => onChange("settings")}>
        <SettingsIcon className="size-4" />
      </NavButton>
    </div>
  );
}

function NavButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex h-14 flex-col items-center justify-center gap-1 text-xs", active ? "text-primary" : "text-muted")}
    >
      {children}
      {label}
    </button>
  );
}

function StartPage({
  container,
  dismissed,
  onDismiss,
  onOpen,
  onPrivate,
}: {
  container: Container;
  dismissed: boolean;
  onDismiss: () => void;
  onOpen: (url: string) => void;
  onPrivate: () => void;
}) {
  return (
    <div className="h-full overflow-y-auto px-4 py-6">
      <div className="mx-auto flex max-w-xl flex-col gap-5">
        <div>
          <p className="text-sm text-muted">{container.privateMode ? "Private container" : "Container"}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{container.name}</h1>
          <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">
            Cookies, site storage, and proxy choice stay inside this container. Another tab can be signed into the same
            site as someone else.
          </p>
        </div>
        {!dismissed ? (
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-medium">Try the isolation check</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>Open Accounts Lab and continue as Ava.</li>
              <li>Create a new container and continue as Ravi.</li>
              <li>Switch tabs. Each inbox stays signed in.</li>
            </ol>
            <div className="mt-3 flex gap-2">
              <button type="button" className="h-11 rounded-xl bg-primary px-4 font-semibold text-primary-fg" onClick={() => onOpen(LAB_URL)}>
                Open Accounts Lab
              </button>
              <button type="button" className="h-11 rounded-xl px-3 text-sm text-muted" onClick={onDismiss}>
                Dismiss
              </button>
            </div>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          {SHORTCUTS.map((shortcut) => (
            <button
              key={shortcut.url}
              type="button"
              onClick={() => onOpen(shortcut.url)}
              className="rounded-2xl border border-line bg-surface px-3 py-3 text-left"
            >
              <span className="block font-medium">{shortcut.title}</span>
              <span className="mt-1 block text-sm text-muted">{shortcut.blurb}</span>
            </button>
          ))}
        </div>
        {container.bookmarks.length > 0 ? (
          <div>
            <p className="mb-2 text-sm text-muted">Bookmarks in this container</p>
            <div className="space-y-1">
              {container.bookmarks.map((bookmark) => (
                <button
                  key={bookmark.id}
                  type="button"
                  onClick={() => onOpen(bookmark.url)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface"
                >
                  <Bookmark className="size-4 text-primary" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{bookmark.title}</span>
                    <span className="block truncate font-mono text-xs text-faint">{hostnameOf(bookmark.url)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <button type="button" className="flex h-11 items-center gap-2 self-start text-sm text-muted" onClick={onPrivate}>
          <EyeOff className="size-4" />
          New private container
        </button>
      </div>
    </div>
  );
}

function ErrorPane({ message, onRetry, onHome }: { message: string; onRetry: () => void; onHome: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-lg font-semibold">This page stayed closed</p>
      <p className="max-w-sm text-sm text-muted">{message}</p>
      <div className="flex gap-2">
        <button type="button" className="h-11 rounded-xl bg-primary px-4 font-semibold text-primary-fg" onClick={onRetry}>
          Try again
        </button>
        <button type="button" className="h-11 rounded-xl bg-surface-2 px-4" onClick={onHome}>
          Start page
        </button>
      </div>
    </div>
  );
}

function ContainerMenu({
  container,
  onClose,
  onReload,
  onCloseTab,
  onClear,
}: {
  container: Container | null;
  onClose: () => void;
  onReload: (id: string) => void;
  onCloseTab: (id: string) => void;
  onClear: (id: string) => void;
}) {
  const settings = useBrowser((s) => s.settings);
  const proxies = useBrowser((s) => s.proxies);
  const [name, setName] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [free, setFree] = useState<{ host: string; port: number }[]>([]);
  const [freeWarning, setFreeWarning] = useState("");
  const [ip, setIp] = useState("");
  const [ipError, setIpError] = useState("");
  const [custom, setCustom] = useState({ name: "", kind: "http" as ProxyKind, host: "", port: "8080", username: "", password: "" });

  useEffect(() => {
    if (!container) return;
    setName(container.name);
    setConfirmClear(false);
    setIp("");
    setIpError("");
  }, [container?.id]);

  async function refreshIp(current: Container) {
    setIp("");
    setIpError("");
    const proxy = resolveProxy(current, useBrowser.getState().settings, useBrowser.getState().proxies);
    const res = await fetch(appPath("/api/ip"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        proxy: proxy
          ? { id: proxy.id, kind: proxy.kind, host: proxy.host, port: proxy.port, username: proxy.username, password: proxy.password }
          : null,
      }),
    });
    const data = (await res.json()) as { ok: boolean; ip?: string; via?: string; error?: string };
    if (data.ok && data.ip) setIp(`${data.ip} · ${data.via}`);
    else setIpError(data.error || "Could not check egress.");
  }

  return (
    <Drawer.Root open={Boolean(container)} onOpenChange={(open) => !open && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-bg/80" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] rounded-t-2xl border border-line bg-surface outline-none">
          <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-surface-3" />
          {container ? (
            <div className="max-h-[78dvh] overflow-y-auto px-4 pt-4 pb-8">
              <Drawer.Title className="text-lg font-semibold">{container.name}</Drawer.Title>
              <Drawer.Description className="text-sm text-muted">
                These controls apply only to this container.
              </Drawer.Description>
              <label className="mt-4 block text-sm text-muted" htmlFor="rename">
                Name
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="rename"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 outline-none"
                />
                <button
                  type="button"
                  className="h-11 rounded-xl bg-surface-3 px-3"
                  onClick={() => useBrowser.getState().renameContainer(container.id, name)}
                >
                  Save
                </button>
              </div>

              <Toggle
                label="VPN / proxy"
                hint={proxyLabel(container, settings, proxies)}
                on={container.vpn}
                onChange={(vpn) => useBrowser.getState().patchContainer(container.id, { vpn })}
              />
              {container.vpn ? (
                <div className="rounded-xl border border-line p-3">
                  <p className="text-sm text-muted">Egress for this tab</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Choice
                      label="Relay"
                      active={!resolveProxy(container, settings, proxies)}
                      onClick={() => useBrowser.getState().patchContainer(container.id, { proxyId: "relay" })}
                    />
                    {proxies.map((proxy) => (
                      <Choice
                        key={proxy.id}
                        label={proxy.name}
                        active={container.proxyId === proxy.id}
                        onClick={() => useBrowser.getState().patchContainer(container.id, { proxyId: proxy.id })}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    className="mt-3 text-sm text-primary"
                    onClick={() => {
                      const current = useBrowser.getState().containers.find((item) => item.id === container.id);
                      if (current) void refreshIp(current);
                    }}
                  >
                    Show website-facing IP
                  </button>
                  {ip ? <p className="mt-1 font-mono text-xs text-fg">{ip}</p> : null}
                  {ipError ? <p className="mt-1 text-xs text-danger">{ipError}</p> : null}
                  <button
                    type="button"
                    className="mt-3 text-sm text-muted"
                    onClick={() => {
                      void (async () => {
                        const res = await fetch(appPath("/api/proxies"));
                        const data = (await res.json()) as {
                          proxies?: { host: string; port: number }[];
                          warning?: string;
                        };
                        setFree(data.proxies ?? []);
                        setFreeWarning(data.warning ?? "");
                      })();
                    }}
                  >
                    Load free public relays
                  </button>
                  {freeWarning ? <p className="mt-1 text-xs text-muted">{freeWarning}</p> : null}
                  <div className="mt-2 max-h-36 space-y-1 overflow-y-auto">
                    {free.map((item) => (
                      <button
                        key={`${item.host}:${item.port}`}
                        type="button"
                        className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left font-mono text-xs hover:bg-surface-2"
                        onClick={() => {
                          const id = useBrowser.getState().addProxy({
                            name: `${item.host}:${item.port}`,
                            kind: "http",
                            host: item.host,
                            port: item.port,
                          });
                          useBrowser.getState().patchContainer(container.id, { vpn: true, proxyId: id });
                        }}
                      >
                        <span>
                          {item.host}:{item.port}
                        </span>
                        <span className="text-primary">Use</span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <input
                      placeholder="Name"
                      value={custom.name}
                      onChange={(event) => setCustom({ ...custom, name: event.target.value })}
                      className="h-11 rounded-xl border border-line bg-bg px-3 text-sm outline-none"
                    />
                    <select
                      value={custom.kind}
                      onChange={(event) => setCustom({ ...custom, kind: event.target.value as ProxyKind })}
                      className="h-11 rounded-xl border border-line bg-bg px-3 text-sm"
                    >
                      <option value="http">HTTP</option>
                      <option value="https">HTTPS</option>
                      <option value="socks5">SOCKS5</option>
                    </select>
                    <input
                      placeholder="Host"
                      value={custom.host}
                      onChange={(event) => setCustom({ ...custom, host: event.target.value })}
                      className="h-11 rounded-xl border border-line bg-bg px-3 text-sm outline-none"
                    />
                    <input
                      placeholder="Port"
                      inputMode="numeric"
                      value={custom.port}
                      onChange={(event) => setCustom({ ...custom, port: event.target.value })}
                      className="h-11 rounded-xl border border-line bg-bg px-3 text-sm outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    className="mt-2 h-11 w-full rounded-xl bg-surface-3 text-sm font-medium"
                    onClick={() => {
                      const port = Number(custom.port);
                      if (!custom.host || !Number.isInteger(port)) return;
                      const id = useBrowser.getState().addProxy({
                        name: custom.name || `${custom.host}:${port}`,
                        kind: custom.kind,
                        host: custom.host.trim(),
                        port,
                        username: custom.username || undefined,
                        password: custom.password || undefined,
                      });
                      useBrowser.getState().patchContainer(container.id, { vpn: true, proxyId: id });
                      setCustom({ name: "", kind: "http", host: "", port: "8080", username: "", password: "" });
                    }}
                  >
                    Add custom proxy
                  </button>
                </div>
              ) : null}

              <Toggle
                label="Desktop mode"
                hint="Desktop user agent and width"
                on={container.desktop}
                onChange={(desktop) => {
                  useBrowser.getState().patchContainer(container.id, { desktop });
                  onReload(container.id);
                }}
              />
              <Toggle
                label="Tracking protection"
                hint={container.trackingOverride == null ? "Following global setting" : "Set for this container"}
                on={effectiveTracking(container, settings)}
                onChange={(value) => useBrowser.getState().patchContainer(container.id, { trackingOverride: value })}
              />
              <Toggle
                label="Do Not Track"
                hint="Sends the DNT header from this container"
                on={effectiveDnt(container, settings)}
                onChange={(value) => useBrowser.getState().patchContainer(container.id, { dntOverride: value })}
              />
              <Toggle
                label="Private container"
                hint="Clears cookies and storage when closed"
                on={container.privateMode}
                onChange={(privateMode) => useBrowser.getState().patchContainer(container.id, { privateMode })}
              />

              {confirmClear ? (
                <div className="mt-3 rounded-xl border border-danger/40 p-3">
                  <p className="text-sm">Clear cookies, storage, and history for this container only?</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" className="h-11 rounded-xl bg-danger px-4 text-bg" onClick={() => onClear(container.id)}>
                      Clear data
                    </button>
                    <button type="button" className="h-11 rounded-xl px-3 text-muted" onClick={() => setConfirmClear(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="mt-3 flex h-11 items-center gap-2 text-sm text-danger" onClick={() => setConfirmClear(true)}>
                  <Trash2 className="size-4" />
                  Clear cookies, cache, and history
                </button>
              )}
              <button type="button" className="flex h-11 items-center gap-2 text-sm" onClick={() => onCloseTab(container.id)}>
                <X className="size-4" />
                Close container
              </button>
            </div>
          ) : null}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function Toggle({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint?: string;
  on: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
      </span>
      <span className={cn("flex h-7 w-12 shrink-0 items-center rounded-full p-1", on ? "bg-primary" : "bg-surface-3")}>
        <span className={cn("h-5 w-5 rounded-full bg-fg transition-transform", on && "translate-x-5 bg-primary-fg")} />
      </span>
    </button>
  );
}

function Choice({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-9 rounded-full border px-3 text-sm",
        active ? "border-primary bg-primary text-primary-fg" : "border-line text-muted",
      )}
    >
      {label}
    </button>
  );
}

function ContainersScreen({
  detailId,
  onDetail,
  onOpen,
  onToast,
}: {
  detailId: string | null;
  onDetail: (id: string | null) => void;
  onOpen: (id: string) => void;
  onToast: (message: string) => void;
}) {
  const containers = useBrowser((s) => s.containers);
  const settings = useBrowser((s) => s.settings);
  const proxies = useBrowser((s) => s.proxies);
  const [query, setQuery] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const detail = containers.find((container) => container.id === detailId) ?? null;
  const filtered = containers.filter((container) => {
    const blob = `${container.name} ${container.history.map((visit) => visit.url).join(" ")}`.toLowerCase();
    return blob.includes(query.trim().toLowerCase());
  });

  if (detail) {
    const hosts = uniqueHosts(detail);
    return (
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <button type="button" className="flex h-11 items-center gap-1 text-sm text-muted" onClick={() => onDetail(null)}>
          <ChevronLeft className="size-4" />
          All containers
        </button>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{detail.name}</h1>
        <p className="mt-1 font-mono text-xs text-faint">{detail.id}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-surface-2 px-3 py-1">{hosts.length} sites</span>
          <span className="rounded-full bg-surface-2 px-3 py-1">VPN {proxyLabel(detail, settings, proxies)}</span>
          <span className="rounded-full bg-surface-2 px-3 py-1">{detail.desktop ? "Desktop" : "Mobile"}</span>
          <span className="rounded-full bg-surface-2 px-3 py-1">{detail.open ? "Open" : "Closed"}</span>
          {detail.privateMode ? <span className="rounded-full bg-surface-2 px-3 py-1">Private</span> : null}
        </div>
        <div className="mt-4 flex gap-2">
          <button type="button" className="h-11 rounded-xl bg-primary px-4 font-semibold text-primary-fg" onClick={() => onOpen(detail.id)}>
            {detail.open ? "Switch to tab" : "Reopen"}
          </button>
          <button
            type="button"
            className="h-11 rounded-xl bg-surface-2 px-4"
            onClick={() => {
              useBrowser.getState().clearContainerData(detail.id);
              void saveSecret(detail.id, { jar: [], web: {} });
              onToast("Container data cleared");
            }}
          >
            Clear data
          </button>
        </div>
        {confirmDelete ? (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="h-11 rounded-xl bg-danger px-4 text-bg"
              onClick={() => {
                useBrowser.getState().deleteContainer(detail.id);
                void deleteSecret(detail.id);
                onDetail(null);
                onToast("Container deleted");
              }}
            >
              Delete forever
            </button>
            <button type="button" className="h-11 px-3 text-muted" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="mt-3 text-sm text-danger" onClick={() => setConfirmDelete(true)}>
            Delete container
          </button>
        )}
        <h2 className="mt-6 text-sm font-medium text-muted">Websites</h2>
        <div className="mt-2 divide-y divide-line">
          {detail.history.length === 0 ? <p className="py-6 text-sm text-muted">No pages yet.</p> : null}
          {[...detail.history].reverse().map((visit) => (
            <div key={visit.id} className="py-3">
              <p className="truncate text-sm">{visit.title}</p>
              <p className="truncate font-mono text-xs text-faint">{visit.url}</p>
              <p className="text-xs text-muted">{format(visit.ts, "MMM d, HH:mm")}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
      <h1 className="text-2xl font-semibold tracking-tight">Containers</h1>
      <p className="mt-1 text-sm text-muted">Open tabs and closed sessions, with the sites each one visited.</p>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Filter by name or site"
        className="mt-4 h-11 w-full rounded-xl border border-line bg-surface px-3 outline-none"
      />
      <div className="mt-3 space-y-2">
        {filtered.map((container) => {
          const hosts = uniqueHosts(container);
          return (
            <button
              key={container.id}
              type="button"
              onClick={() => {
                setConfirmDelete(false);
                onDetail(container.id);
              }}
              className="w-full rounded-2xl border border-line bg-surface p-3 text-left"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="font-medium">{container.name}</span>
                <span className="text-xs text-muted">{container.open ? "Open" : "Closed"}</span>
              </span>
              <span className="mt-1 block text-sm text-muted">
                {hosts.length} sites · VPN {proxyLabel(container, settings, proxies)} · {container.desktop ? "Desktop" : "Mobile"}
              </span>
              <span className="mt-1 block truncate font-mono text-xs text-faint">{hosts.slice(0, 3).join(" · ") || "No history"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SettingsScreen({ onToast, onCleared }: { onToast: (message: string) => void; onCleared: () => void }) {
  const settings = useBrowser((s) => s.settings);
  const proxies = useBrowser((s) => s.proxies);
  const update = useBrowser((s) => s.updateSettings);
  const [confirm, setConfirm] = useState(false);

  const engines = useMemo(
    () => [
      { id: "ddg" as const, label: "DuckDuckGo" },
      { id: "bing" as const, label: "Bing" },
      { id: "google" as const, label: "Google" },
    ],
    [],
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <section className="mt-4 rounded-2xl border border-line bg-surface px-3">
        <Toggle label="Block third-party cookies" on={settings.blockThirdParty} onChange={(blockThirdParty) => update({ blockThirdParty })} />
        <Toggle
          label="Tracking protection"
          hint="Strips tracker parameters and blocks common tracker hosts"
          on={settings.trackingProtection}
          onChange={(trackingProtection) => update({ trackingProtection })}
        />
        <Toggle label="Do Not Track header" on={settings.doNotTrack} onChange={(doNotTrack) => update({ doNotTrack })} />
        <Toggle
          label="Global VPN fallback"
          hint="Used when a tab's VPN is on but it has no proxy of its own"
          on={settings.globalVpn}
          onChange={(globalVpn) => update({ globalVpn })}
        />
      </section>
      <section className="mt-4">
        <p className="text-sm text-muted">Fallback proxy</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Choice label="Relay" active={!settings.globalProxyId} onClick={() => update({ globalProxyId: null })} />
          {proxies.map((proxy) => (
            <Choice
              key={proxy.id}
              label={proxy.name}
              active={settings.globalProxyId === proxy.id}
              onClick={() => update({ globalProxyId: proxy.id })}
            />
          ))}
        </div>
      </section>
      <section className="mt-4">
        <p className="text-sm text-muted">Search</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {engines.map((engine) => (
            <Choice
              key={engine.id}
              label={engine.label}
              active={settings.searchEngine === engine.id}
              onClick={() => update({ searchEngine: engine.id })}
            />
          ))}
        </div>
      </section>
      {proxies.length > 0 ? (
        <section className="mt-4">
          <p className="text-sm text-muted">Saved proxies</p>
          <div className="mt-2 divide-y divide-line rounded-2xl border border-line">
            {proxies.map((proxy) => (
              <div key={proxy.id} className="flex items-center justify-between gap-3 px-3 py-3">
                <span>
                  <span className="block text-sm">{proxy.name}</span>
                  <span className="font-mono text-xs text-faint">
                    {proxy.kind}://{proxy.host}:{proxy.port}
                  </span>
                </span>
                <button type="button" aria-label={`Remove ${proxy.name}`} className="text-danger" onClick={() => useBrowser.getState().removeProxy(proxy.id)}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <section className="mt-6 rounded-2xl border border-line bg-surface p-4 text-sm leading-relaxed text-muted">
        <p className="font-medium text-fg">How isolation works</p>
        <p className="mt-2">
          In this app each container keeps its own cookie jar and site storage. Pages load through that jar, so a login
          in one tab is not sent with another tab. Private containers drop that data when you close them.
        </p>
        <p className="mt-2">
          The Android and iOS projects go further: each container is a real WebView profile, so cookies, IndexedDB,
          cache, and HTTP auth cannot cross tabs. Build notes are in the project README.
        </p>
      </section>
      {confirm ? (
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className="h-11 rounded-xl bg-danger px-4 text-bg"
            onClick={() => {
              useBrowser.getState().clearAll();
              void deleteAllSecrets();
              onCleared();
              setConfirm(false);
              onToast("All container data cleared");
            }}
          >
            Clear everything
          </button>
          <button type="button" className="h-11 px-3 text-muted" onClick={() => setConfirm(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" className="mt-4 h-11 text-sm text-danger" onClick={() => setConfirm(true)}>
          Clear all data
        </button>
      )}
    </div>
  );
}
