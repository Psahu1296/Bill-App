import React from "react";
import { FaDownload, FaRedo } from "react-icons/fa";
import DownloadLink from "./DownloadLink";
import { canAutoUpdate, CURRENT_VERSION, isMac, type useUpdater } from "./updater";
import { Button } from "../ui";

/** Make the electron-updater error human-readable. */
function friendlyError(msg: string): string {
  if (msg.includes("404")) return "Update file not found on GitHub release (latest.yml missing). Download manually below.";
  if (msg.includes("Please check update first")) return 'Please click "Check now" before downloading.';
  if (msg.includes("ENOTFOUND") || msg.includes("ECONNREFUSED")) return "No internet connection — could not reach update server.";
  if (msg.includes("signature") || msg.includes("Code sign")) return "Code signature check failed — use manual download instead.";
  return msg;
}

const Panel: React.FC<{ title: string; text?: React.ReactNode; children?: React.ReactNode }> = ({ title, text, children }) => (
  <div className="surface space-y-3 rounded-xl p-5">
    <div>
      <h2 className="font-display text-lg font-bold text-dhaba-text">{title}</h2>
      {text && <p className="text-sm text-dhaba-muted">{text}</p>}
    </div>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </div>
);

const UpdateStatusPanel: React.FC<{ updater: ReturnType<typeof useUpdater> }> = ({ updater }) => {
  const { status, version, errorText, progress, check, download, install, later } = updater;

  switch (status) {
    case "idle":
      return (
        <Panel title="Check for updates">
          <Button variant="primary" onClick={check}>Check now</Button>
        </Panel>
      );
    case "checking":
      return <Panel title="Checking for updates…" />;
    case "available":
      return (
        <Panel title={`Version ${version} is available`} text={isMac ? "macOS auto-update requires a signed build — use manual download." : undefined}>
          <Button onClick={later}>Later</Button>
          {canAutoUpdate ? (
            <Button variant="primary" icon={<FaDownload />} onClick={download}>Download and install</Button>
          ) : (
            <DownloadLink>Download from GitHub</DownloadLink>
          )}
        </Panel>
      );
    case "downloading":
      return (
        <Panel title={`Downloading v${version}…`} text={`${progress.done} / ${progress.total} MB at ${progress.speed} MB/s`}>
          <div role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} className="h-2.5 flex-1 overflow-hidden rounded-full bg-dhaba-border/40">
            <div className="h-full rounded-full bg-gradient-warm transition-all duration-300" style={{ width: `${progress.percent}%` }} />
          </div>
          <span className="text-sm font-bold tabular-nums text-dhaba-accent">{progress.percent}%</span>
        </Panel>
      );
    case "downloaded":
      return (
        <Panel title="Ready to install" text={`v${version} has been downloaded. Restart to apply.`}>
          <Button variant="primary" icon={<FaRedo />} onClick={install}>Restart and install</Button>
        </Panel>
      );
    case "up-to-date":
      return (
        <Panel title="You're up to date" text={`v${CURRENT_VERSION} is the latest version`}>
          <Button onClick={check}>Check again</Button>
        </Panel>
      );
    case "error":
      return (
        <Panel title="Update failed" text={friendlyError(errorText || "Could not connect to update server")}>
          <Button onClick={check}>Retry</Button>
          <DownloadLink>Manual download</DownloadLink>
        </Panel>
      );
  }
};

export default UpdateStatusPanel;
