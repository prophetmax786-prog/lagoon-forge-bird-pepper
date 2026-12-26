import { createFileRoute } from "@tanstack/react-router";
import { BrowserApp } from "@/components/browser/BrowserApp";

export const Route = createFileRoute("/")({
  component: BrowserApp,
});
