import React from "react";
import { FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";

export interface ActionResult {
  type: "success" | "error";
  message: string;
}

/** How the last action went. */
const ResultNote: React.FC<{ result: ActionResult | null }> = ({ result }) =>
  result && (
    <p
      role="status"
      className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${result.type === "success" ? "border-dhaba-success/30 bg-dhaba-success/10 text-dhaba-success" : "border-dhaba-danger/30 bg-dhaba-danger/10 text-dhaba-danger-text"}`}
    >
      {result.type === "success" ? <FaCheckCircle className="shrink-0" /> : <FaExclamationTriangle className="shrink-0" />}
      {result.message}
    </p>
  );

export default ResultNote;
