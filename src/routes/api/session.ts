import { createFileRoute } from "@tanstack/react-router";
import { handleSession } from "@/lib/browser/engine.server";

export const Route = createFileRoute("/api/session")({
  server: {
    handlers: {
      POST: ({ request }) => handleSession(request),
    },
  },
});
