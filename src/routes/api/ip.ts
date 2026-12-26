import { createFileRoute } from "@tanstack/react-router";
import { handleIp } from "@/lib/browser/engine.server";

export const Route = createFileRoute("/api/ip")({
  server: {
    handlers: {
      POST: ({ request }) => handleIp(request),
    },
  },
});
