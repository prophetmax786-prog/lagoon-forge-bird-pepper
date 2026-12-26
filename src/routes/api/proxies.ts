import { createFileRoute } from "@tanstack/react-router";
import { handleProxies } from "@/lib/browser/engine.server";

export const Route = createFileRoute("/api/proxies")({
  server: {
    handlers: {
      GET: () => handleProxies(),
    },
  },
});
