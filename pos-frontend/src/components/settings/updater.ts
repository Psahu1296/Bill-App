import { useCallback, useEffect, useState } from "react";
import { bridge } from "./bridge";

export type UpdateStatus = "idle" | "checking" | "available" | "downloading" | "downloaded" | "up-to-date" | "error";

export const isElectron = !!bridge?.checkForUpdates;
/** macOS unsigned builds can't auto-update (Gatekeeper signature check fails): manual download there. */
export const isMac = bridge?.platform === "darwin";
export const canAutoUpdate = isElectron && !isMac;

/** In Electron the version comes from package.json, injected at build time. */
export const CURRENT_VERSION: string = (typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : null) ?? "1.0.0";

const toMB = (bytes: number) => (bytes / 1_048_576).toFixed(1);

/** Follows the desktop app's updater and drives it. */
export function useUpdater() {
  const [status, setStatus] = useState<UpdateStatus>("idle");
  const [version, setVersion] = useState("");
  const [errorText, setErrorText] = useState("");
  const [progress, setProgress] = useState({ percent: 0, speed: "0", done: "0", total: "0" });
  const [lastChecked, setLastChecked] = useState("Never");

  useEffect(() => {
    if (!bridge || !isElectron) return;
    return bridge.onUpdateStatus((s) => {
      switch (s.event) {
        case "checking":
          setStatus("checking");
          setLastChecked(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
          break;
        case "available":
          setStatus("available");
          setVersion(s.version ?? "");
          break;
        case "not-available":
          setStatus("up-to-date");
          break;
        case "progress":
          setStatus("downloading");
          setProgress({ percent: s.percent ?? 0, speed: toMB(s.bytesPerSecond ?? 0), done: toMB(s.transferred ?? 0), total: toMB(s.total ?? 0) });
          break;
        case "downloaded":
          setStatus("downloaded");
          setVersion((prev) => s.version ?? prev);
          setProgress((prev) => ({ ...prev, percent: 100 }));
          break;
        case "error":
          setStatus("error");
          setErrorText(s.message ?? "Unknown error");
          break;
      }
    });
  }, []);

  const check = useCallback(() => {
    setStatus("checking");
    setErrorText("");
    setProgress((prev) => ({ ...prev, percent: 0 }));
    if (isElectron) bridge?.checkForUpdates?.();
    // Web-browser simulation (dev / non-Electron preview only)
    else setTimeout(() => setStatus("up-to-date"), 2000);
  }, []);

  const download = useCallback(() => {
    if (!isElectron) return;
    setStatus("downloading");
    bridge?.downloadUpdate();
  }, []);

  const install = useCallback(() => {
    if (isElectron) bridge?.installUpdate();
    else window.location.reload();
  }, []);

  const later = useCallback(() => setStatus("idle"), []);

  return { status, version, errorText, progress, lastChecked, check, download, install, later };
}
