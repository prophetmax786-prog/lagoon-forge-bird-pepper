import { createFileRoute } from "@tanstack/react-router";
import { handleView } from "@/lib/browser/engine.server";

export const Route = createFileRoute("/api/view")({
  server: {
    handlers: {
      POST: ({ request }) => handleView(request),
    },
  },
});
