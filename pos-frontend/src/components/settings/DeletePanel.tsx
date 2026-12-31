import React, { useState } from "react";
import { FaTrashAlt } from "react-icons/fa";
import { isAxiosError } from "axios";
import DeletePreview, { type Preview } from "./DeletePreview";
import ResultNote, { type ActionResult } from "./ResultNote";
import { NO_MODULES_MESSAGE, type DataSelection } from "./dataModules";
import { Button, useConfirm } from "../ui";
import { axiosWrapper } from "../../https/axiosWrapper";

const DeletePanel: React.FC<DataSelection & { onDeleted: () => void }> = ({ modules, startDate, endDate, onDeleted }) => {
  const confirm = useConfirm();
  const [previewing, setPreviewing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);

  const remove = async () => {
    setDeleting(true);
    try {
      const res = await axiosWrapper.delete<{ success: boolean; message: string; data: Record<string, number> }>(
        "/api/data/delete",
        { data: { modules, startDate, endDate } },
      );
      const summary = Object.entries(res.data.data).map(([mod, n]) => `${mod}: ${n}`).join(", ");
      setResult({ type: "success", message: `Deleted — ${summary}` });
      onDeleted();
    } catch (err: unknown) {
      const msg = isAxiosError(err) ? (err.response?.data as { message?: string })?.message : "Delete failed.";
      setResult({ type: "error", message: msg ?? "Delete failed." });
    } finally {
      setDeleting(false);
    }
  };

  /** Shows what would go, then asks; nothing is deleted before the answer. */
  const ask = async () => {
    if (!modules.length) {
      setResult({ type: "error", message: NO_MODULES_MESSAGE });
      return;
    }
    setPreviewing(true);
    setResult(null);
    let preview: Preview;
    try {
      const params = new URLSearchParams({ modules: modules.join(","), startDate, endDate });
      const res = await axiosWrapper.get<{ success: boolean; data: Preview }>(`/api/data/delete-preview?${params.toString()}`);
      preview = res.data.data;
    } catch {
      setResult({ type: "error", message: "Failed to fetch preview." });
      return;
    } finally {
      setPreviewing(false);
    }
    const yes = await confirm({
      title: `Delete data from ${startDate} to ${endDate}?`,
      message: <DeletePreview preview={preview} />,
      confirmLabel: `Delete ${preview.total} record${preview.total !== 1 ? "s" : ""}`,
      danger: true,
    });
    if (yes) await remove();
  };

  return (
    <div className="space-y-3">
      <Button variant="danger" icon={<FaTrashAlt />} loading={previewing || deleting} onClick={ask}>Delete selected data</Button>
      <ResultNote result={result} />
    </div>
  );
};

export default DeletePanel;
