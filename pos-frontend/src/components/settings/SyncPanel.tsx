import React, { useState } from "react";
import { FaSync } from "react-icons/fa";
import ResultNote, { type ActionResult } from "./ResultNote";
import { bridge } from "./bridge";
import { Button } from "../ui";

const SyncPanel: React.FC = () => {
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);

  const migrate = async () => {
    if (!bridge?.migrateDb) {
      setResult({ type: "error", message: "Migration can only be executed within the desktop app." });
      return;
    }
    setProcessing(true);
    setResult(null);
    try {
      const res = await bridge.migrateDb();
      setResult(res.success
        ? { type: "success", message: res.message }
        : { type: "error", message: res.message || "Cloud migration failed during topology remapping." });
    } catch (err) {
      setResult({ type: "error", message: (err instanceof Error && err.message) || "Migration process crashed." });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-dhaba-muted">Finds the old local database (dhaba-pos.db) on this computer and uploads it to the cloud.</p>
      <Button variant="primary" icon={<FaSync />} loading={processing} onClick={migrate}>Migrate local database to cloud</Button>
      <ResultNote result={result} />
    </div>
  );
};

export default SyncPanel;
