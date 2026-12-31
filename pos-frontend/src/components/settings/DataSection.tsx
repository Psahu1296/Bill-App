import React, { useCallback, useEffect, useState } from "react";
import BackupRestoreSection from "./BackupRestoreSection";
import DangerZoneSection from "./DangerZoneSection";
import DeletePanel from "./DeletePanel";
import DownloadPanel from "./DownloadPanel";
import ModulePicker from "./ModulePicker";
import SyncPanel from "./SyncPanel";
import { ALL_MODULE_IDS } from "./dataModules";
import { Button, Field, inputClass, StatStrip, Tabs } from "../ui";
import { axiosWrapper } from "../../https/axiosWrapper";
import { daysAgo, isoDay, oldOrdersRange } from "../../utils/dates";

const ACTIONS = [
  { id: "download", label: "Download" },
  { id: "backup", label: "Backup" },
  { id: "sync", label: "Sync" },
  { id: "delete", label: "Delete" },
] as const;

interface StorageStats {
  totalRecords: number;
  dbSize: string;
}

/** Admin only: Settings leaves this section out for everyone else. */
const DataSection: React.FC = () => {
  const [action, setAction] = useState<(typeof ACTIONS)[number]["id"]>("download");
  const [modules, setModules] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(() => daysAgo(30));
  const [endDate, setEndDate] = useState(() => isoDay());
  const [stats, setStats] = useState<StorageStats>({ totalRecords: 0, dbSize: "—" });

  const refreshStats = useCallback(() => {
    axiosWrapper
      .get<{ success: boolean; data: StorageStats }>("/api/data/stats")
      .then((res) => setStats(res.data.data))
      .catch((err) => console.error("Could not load storage stats", err));
  }, []);

  useEffect(refreshStats, [refreshStats]);

  const clearOldOrders = () => {
    const range = oldOrdersRange();
    setModules(["orders"]);
    setAction("delete");
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  };

  const selection = { modules, startDate, endDate };

  return (
    <div className="space-y-4">
      <StatStrip stats={[
        { label: "Records", value: stats.totalRecords.toLocaleString("en-IN") },
        { label: "Database size", value: stats.dbSize },
      ]} />
      <Tabs label="Data action" items={ACTIONS} value={action} onChange={setAction} />
      <ModulePicker selected={modules} onChange={setModules} />

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => { setModules(ALL_MODULE_IDS); setAction("download"); }}>Full backup (all data)</Button>
        <Button size="sm" onClick={clearOldOrders}>Clear orders older than 30 days</Button>
        <Button size="sm" onClick={() => { setModules(ALL_MODULE_IDS); setAction("sync"); }}>Sync everything</Button>
      </div>

      {(action === "download" || action === "delete") && (
        <div className="grid max-w-md grid-cols-2 gap-3">
          <Field label="From">
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
          </Field>
          <Field label="To">
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
          </Field>
        </div>
      )}

      {action === "download" && <DownloadPanel {...selection} />}
      {action === "backup" && <BackupRestoreSection {...selection} onStorageStatsRefresh={refreshStats} />}
      {action === "sync" && <SyncPanel />}
      {action === "delete" && <DeletePanel {...selection} onDeleted={refreshStats} />}

      <DangerZoneSection onStorageStatsRefresh={refreshStats} />
    </div>
  );
};

export default DataSection;
