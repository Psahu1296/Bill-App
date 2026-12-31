import React, { useState } from "react";
import { FaDownload } from "react-icons/fa";
import ResultNote, { type ActionResult } from "./ResultNote";
import { NO_MODULES_MESSAGE, type DataSelection } from "./dataModules";
import { Button, Tabs } from "../ui";
import { axiosWrapper } from "../../https/axiosWrapper";
import { isoDay } from "../../utils/dates";

const FORMATS = [
  { id: "json", label: "JSON" },
  { id: "csv", label: "CSV" },
  { id: "xlsx", label: "Excel (XLSX)" },
] as const;

const DownloadPanel: React.FC<DataSelection> = ({ modules, startDate, endDate }) => {
  const [format, setFormat] = useState<(typeof FORMATS)[number]["id"]>("json");
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);

  const download = async () => {
    if (!modules.length) {
      setResult({ type: "error", message: NO_MODULES_MESSAGE });
      return;
    }
    setProcessing(true);
    try {
      const params = new URLSearchParams({ modules: modules.join(","), startDate, endDate, format });
      const res = await axiosWrapper.get(`/api/data/export?${params.toString()}`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data as BlobPart]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `dhaba_export_${isoDay()}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      setResult({ type: "success", message: "Export downloaded successfully." });
    } catch {
      setResult({ type: "error", message: "Export failed. Please try again." });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs label="Export format" items={FORMATS} value={format} onChange={setFormat} />
        <Button variant="primary" icon={<FaDownload />} loading={processing} onClick={download}>Download</Button>
      </div>
      <ResultNote result={result} />
    </div>
  );
};

export default DownloadPanel;
