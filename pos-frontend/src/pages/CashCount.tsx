import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FaCashRegister } from "react-icons/fa";
import CountDialog from "../components/cashCount/CountDialog";
import CountSheet from "../components/cashCount/CountSheet";
import { countColumns } from "../components/cashCount/countColumns";
import { Button, DataTable, EmptyState, Page, StatStrip } from "../components/ui";
import { getCashCounts } from "../https";
import { QK } from "../constants/queryKeys";
import { useAppSelector } from "../redux/hooks";
import { errorMessage } from "../utils/orderGuard";
import { rupees } from "../utils/money";
import { clockLabel } from "../utils/order";
import type { CashCount as Count, CashCountSummary } from "../types";

/** Staff see only what they typed: knowing the gap would let it be hidden. */
const LastCount: React.FC<{ last?: CashCountSummary; loading: boolean }> = ({ last, loading }) => {
  if (loading) return <p className="text-sm text-dhaba-muted">Loading…</p>;
  if (!last) return <EmptyState icon={<FaCashRegister />} title="No count yet" />;
  return (
    <StatStrip stats={[
      { label: "Last count", value: clockLabel(last.at) },
      { label: "Counted by", value: last.countedBy },
      { label: "Cash", value: rupees(last.counted) },
      { label: "Left in the drawer", value: rupees(last.left) },
    ]} />
  );
};

const CashCount: React.FC = () => {
  const isAdmin = useAppSelector((state) => state.user.role) === "Admin";
  const [counting, setCounting] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data = [], isLoading, error } = useQuery({
    // By role: the two get different answers from the same address.
    queryKey: [QK.cashCounts, isAdmin],
    queryFn: () => getCashCounts().then((r) => r.data.data as CashCountSummary[]),
  });
  const counts = isAdmin ? (data as Count[]) : [];

  return (
    <Page
      title="Cash count"
      actions={<Button variant="primary" icon={<FaCashRegister />} onClick={() => setCounting(true)}>Count the cash</Button>}
    >
      {error ? (
        <p role="alert" className="text-sm font-bold text-dhaba-danger-text">{errorMessage(error, "Failed to load the counts.")}</p>
      ) : isAdmin ? (
        <DataTable
          label="Cash counts"
          rows={counts}
          columns={countColumns}
          rowKey={(c) => c._id}
          onRowClick={(c) => setSelectedId(c._id)}
          selectedKey={selectedId}
          loading={isLoading}
          empty="No count yet"
        />
      ) : (
        <LastCount last={data[0]} loading={isLoading} />
      )}
      <CountSheet count={counts.find((c) => c._id === selectedId) ?? null} onClose={() => setSelectedId(null)} />
      {counting && <CountDialog onClose={() => setCounting(false)} />}
    </Page>
  );
};

export default CashCount;
