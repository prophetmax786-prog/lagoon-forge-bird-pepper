/**
 * Optional edge relay for Container Browser.
 * The app server in this repo is the one the preview uses.
 * Deploy this worker only if you want a separate egress IP:
 *   npx wrangler deploy
 * Then point a saved HTTP proxy at the worker host, path /fetch.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return Response.json({ ok: true, service: "container-browser-relay" });
    }
    if (url.pathname !== "/fetch") {
      return Response.json({ ok: false, error: "Use /fetch?u=" }, { status: 404 });
    }
    const token = (globalThis as { RELAY_TOKEN?: string }).RELAY_TOKEN;
    if (token && request.headers.get("x-relay-token") !== token) {
      return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
    const target = url.searchParams.get("u");
    if (!target) return Response.json({ ok: false, error: "Missing u" }, { status: 400 });
    let parsed: URL;
    try {
      parsed = new URL(target);
    } catch {
      return Response.json({ ok: false, error: "Bad url" }, { status: 400 });
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return Response.json({ ok: false, error: "Only http(s)" }, { status: 400 });
    }
    const upstream = await fetch(parsed.href, {
      method: "GET",
      redirect: "follow",
      headers: {
        "user-agent": request.headers.get("user-agent") || "ContainerBrowserRelay/1.0",
        accept: request.headers.get("accept") || "*/*",
      },
    });
    const headers = new Headers(upstream.headers);
    headers.set("access-control-allow-origin", "*");
    headers.delete("content-security-policy");
    headers.delete("x-frame-options");
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
