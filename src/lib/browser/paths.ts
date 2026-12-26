import { previewPathPrefix } from "@/lib/preview-path-prefix";

export function previewBasePath(): string {
  if (typeof window === "undefined") return "";
  return previewPathPrefix(window.location.hostname, window.location.pathname) ?? "";
}

export function appPath(path: string): string {
  const base = previewBasePath();
  if (!path.startsWith("/")) return `${base}/${path}`;
  return `${base}${path}`;
}
