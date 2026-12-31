import React, { useState } from "react";
import { FaTrashAlt } from "react-icons/fa";
import ResetDatabaseDialog from "./ResetDatabaseDialog";
import ResultNote, { type ActionResult } from "./ResultNote";
import { Button, useConfirm } from "../ui";

const DELETED = [
  "All orders and their billing history",
  "All consumable entries (tea, gutka, cigarettes)",
  "All customer ledger balances and transactions",
  "All daily earnings records",
  "All expenses and payments",
  "All staff payment history",
  "Tables reset to Available, dish order counts reset to 0",
];

/** Two questions before anything goes: the list of what is lost, then password and the word RESET. */
const DangerZoneSection: React.FC<{ onStorageStatsRefresh: () => void }> = ({ onStorageStatsRefresh }) => {
  const confirm = useConfirm();
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);

  const start = async () => {
    setResult(null);
    const yes = await confirm({
      title: "Clear the complete database?",
      message: (
        <div className="space-y-2">
          <p className="font-bold text-dhaba-danger-text">This will permanently delete:</p>
          <ul className="list-inside list-disc">{DELETED.map((line) => <li key={line}>{line}</li>)}</ul>
          <p><span className="font-bold">Kept:</span> admin and staff accounts, menu dishes, table layout, staff profiles.</p>
        </div>
      ),
      confirmLabel: "I understand, continue",
      danger: true,
    });
    if (yes) setAsking(true);
  };

  return (
    <section className="space-y-3 rounded-xl border border-dhaba-danger/40 bg-dhaba-danger/5 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h3 className="font-display text-lg font-bold text-dhaba-danger-text">Danger zone</h3>
          <p className="max-w-md text-sm text-dhaba-muted">
            Permanently deletes all orders, consumables, ledger entries, earnings, expenses and staff payments.
          </p>
        </div>
        <Button variant="danger" icon={<FaTrashAlt />} onClick={start}>Clear database</Button>
      </div>
      <ResultNote result={result} />
      {asking && (
        <ResetDatabaseDialog
          onClose={() => setAsking(false)}
          onDone={() => {
            setAsking(false);
            setResult({ type: "success", message: "Database reset complete. All operational data cleared." });
            onStorageStatsRefresh();
          }}
        />
      )}
    </section>
  );
};

export default DangerZoneSection;
