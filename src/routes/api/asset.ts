import { createFileRoute } from "@tanstack/react-router";
import { handleAsset } from "@/lib/browser/engine.server";

export const Route = createFileRoute("/api/asset")({
  server: {
    handlers: {
      GET: ({ request }) => handleAsset(request),
    },
  },
});
