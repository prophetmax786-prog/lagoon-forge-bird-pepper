export type NativeProxy = {
  type: "HTTP" | "HTTPS" | "SOCKS";
  host: string;
  port: number;
  username?: string;
  password?: string;
};

type NativePlugin = {
  open: (options: Record<string, unknown>) => Promise<{ ok?: boolean; isolated?: boolean }>;
};

type CapacitorHost = {
  isNativePlatform?: () => boolean;
  Plugins?: { ContainerWebView?: NativePlugin };
};

export function nativeWebView(): NativePlugin | null {
  if (typeof window === "undefined") return null;
  const cap = (window as Window & { Capacitor?: CapacitorHost }).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.ContainerWebView ?? null;
}
