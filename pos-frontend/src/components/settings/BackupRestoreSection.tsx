import React, { useState } from "react";
import {
  FaFolderOpen, FaSave, FaUpload,
} from "react-icons/fa";
import { MdRestore } from "react-icons/md";
import { isAxiosError } from "axios";
import ResultNote, { type ActionResult } from "./ResultNote";
import { ALL_MODULE_IDS, type DataSelection } from "./dataModules";
import { Button } from "../ui";
import { axiosWrapper } from "../../https/axiosWrapper";

interface BackupRestoreSectionProps extends DataSelection {
  onStorageStatsRefresh: () => void;
}

const isFileSystemAPIAvailable = "showDirectoryPicker" in window;

const BackupRestoreSection: React.FC<BackupRestoreSectionProps> = ({
  modules: selectedModules,
  startDate,
  endDate,
  onStorageStatsRefresh,
}) => {
  const [dirHandle, setDirHandle]               = useState<FileSystemDirectoryHandle | null>(null);
  const [backupProcessing, setBackupProcessing] = useState(false);
  const [restoreFile, setRestoreFile]           = useState<File | null>(null);
  const [restoreProcessing, setRestoreProcessing] = useState(false);
  const [result, setResult]                     = useState<ActionResult | null>(null);

  const handleChooseFolder = async () => {
    try {
      const handle = await (window as unknown as { showDirectoryPicker: (opts?: object) => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker({ mode: "readwrite" });
      setDirHandle(handle);
      setResult(null);
    } catch {
      // User cancelled — do nothing
    }
  };

  const handleBackup = async () => {
    if (!dirHandle) {
      setResult({ type: "error", message: "Please choose a folder first." });
      return;
    }
    const modules = selectedModules.length ? selectedModules : ALL_MODULE_IDS;
    setBackupProcessing(true);
    setResult(null);
    try {
      const params = new URLSearchParams({ modules: modules.join(","), startDate, endDate, format: "json" });
      const res = await axiosWrapper.get<Blob>(`/api/data/export?${params.toString()}`, { responseType: "blob" });
      const date = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const filename = `dhaba_backup_${date}.json`;
      const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(res.data);
      await writable.close();
      setResult({ type: "success", message: `Saved "${filename}" to "${dirHandle.name}"` });
    } catch (err: unknown) {
      const msg = isAxiosError(err) ? (err.response?.data as { message?: string })?.message : null;
      setResult({ type: "error", message: msg ?? "Backup failed." });
    } finally {
      setBackupProcessing(false);
    }
  };

  const handleRestore = async () => {
    if (!restoreFile) return;
    setRestoreProcessing(true);
    setResult(null);
    try {
      const text = await restoreFile.text();
      const data = JSON.parse(text) as unknown;
      await axiosWrapper.post("/api/data/import", data);
      setResult({ type: "success", message: "Data restored successfully from backup." });
      setRestoreFile(null);
      onStorageStatsRefresh();
    } catch {
      setResult({ type: "error", message: "Restore failed. Ensure the file is a valid backup." });
    } finally {
      setRestoreProcessing(false);
    }
  };

  const handleRestoreFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreFile(e.target.files?.[0] ?? null);
    setResult(null);
  };

  return (
    <div className="space-y-4">
      <div className="surface space-y-3 rounded-xl p-4">
        <h3 className="text-sm font-bold text-dhaba-text">Save backup</h3>
        {!isFileSystemAPIAvailable ? (
          <p className="text-sm text-dhaba-muted">Your browser does not support folder picking. Use the Download tab instead.</p>
        ) : (
          <>
            {dirHandle && <p className="text-xs text-dhaba-muted">Includes {selectedModules.length ? selectedModules.join(", ") : "all data"} · JSON</p>}
            <div className="flex flex-wrap gap-2">
              <Button icon={<FaFolderOpen />} onClick={handleChooseFolder}>{dirHandle ? dirHandle.name : "Choose folder…"}</Button>
              <Button variant="primary" icon={<FaSave />} disabled={!dirHandle} loading={backupProcessing} onClick={handleBackup}>Create backup</Button>
            </div>
          </>
        )}
      </div>

      <div className="surface space-y-3 rounded-xl p-4">
        <h3 className="text-sm font-bold text-dhaba-text">Restore from backup</h3>
        <div className="flex flex-wrap gap-2">
          <label className="press inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dhaba-border bg-dhaba-surface-hover px-4 text-sm font-bold text-dhaba-text">
            <FaUpload />
            {restoreFile ? restoreFile.name : "Choose backup file…"}
            <input type="file" accept=".json" className="sr-only" onChange={handleRestoreFileChange} />
          </label>
          <Button icon={<MdRestore />} disabled={!restoreFile} loading={restoreProcessing} onClick={handleRestore}>Restore data</Button>
        </div>
      </div>

      <ResultNote result={result} />
    </div>
  );
};

export default BackupRestoreSection;
