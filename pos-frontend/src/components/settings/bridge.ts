export interface UpdaterEvent {
  event: string;
  version?: string;
  percent?: number;
  transferred?: number;
  total?: number;
  bytesPerSecond?: number;
  message?: string;
}

/** What the desktop app's preload puts on window.appBridge. Absent in a browser. */
export interface AppBridge {
  platform?: string;
  openExternal?: (url: string) => void;
  onUpdateStatus: (listener: (event: UpdaterEvent) => void) => () => void;
  checkForUpdates?: () => void;
  downloadUpdate: () => void;
  installUpdate: () => void;
  migrateDb?: () => Promise<{ success: boolean; message: string }>;
}

export const bridge: AppBridge | null = (typeof window !== "undefined" && (window as unknown as { appBridge?: AppBridge }).appBridge) || null;
