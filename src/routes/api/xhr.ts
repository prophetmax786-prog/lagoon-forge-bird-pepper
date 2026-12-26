import { createFileRoute } from "@tanstack/react-router";
import { handleXhr } from "@/lib/browser/engine.server";

export const Route = createFileRoute("/api/xhr")({
  server: {
    handlers: {
      POST: ({ request }) => handleXhr(request),
    },
  },
});
