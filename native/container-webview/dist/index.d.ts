export interface ContainerProxy {
  type: "HTTP" | "HTTPS" | "SOCKS";
  host: string;
  port: number;
  username?: string;
  password?: string;
}

export interface ContainerShowOptions {
  containerId: string;
  dataStoreId: string;
  url: string;
  desktop: boolean;
  userAgent: string;
  privateMode: boolean;
  acceptThirdPartyCookies: boolean;
  proxy: ContainerProxy | null;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ContainerWebViewPlugin {
  open(options: ContainerShowOptions): Promise<{ ok: boolean; profile: string; isolated: boolean }>;
  hide(): Promise<void>;
  clear(options: { containerId: string; dataStoreId: string }): Promise<void>;
  close(options: { containerId: string; dataStoreId: string }): Promise<void>;
}
