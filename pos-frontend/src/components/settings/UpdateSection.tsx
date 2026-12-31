import React from "react";
import ReleaseNotes from "./ReleaseNotes";
import UpdateStatusPanel from "./UpdateStatusPanel";
import { CURRENT_VERSION, isElectron, useUpdater } from "./updater";
import { bridge } from "./bridge";
import { StatStrip } from "../ui";

const UpdateSection: React.FC = () => {
  const updater = useUpdater();

  return (
    <div className="max-w-3xl space-y-4">
      {!isElectron && (
        <p className="text-sm font-semibold text-dhaba-warning">Running in web browser — update controls are only available in the desktop app.</p>
      )}
      <StatStrip stats={[
        { label: "Current version", value: `v${CURRENT_VERSION}` },
        { label: "Platform", value: isElectron ? `Desktop (${bridge?.platform ?? "unknown"})` : "Web browser" },
        { label: "Last checked", value: updater.lastChecked },
      ]} />
      <UpdateStatusPanel updater={updater} />
      <ReleaseNotes />
    </div>
  );
};

export default UpdateSection;
