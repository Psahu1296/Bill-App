import React from "react";
import { useQuery } from "@tanstack/react-query";
import { getTables } from "../../https";
import type { Table } from "../../types";
import { QK } from "../../constants/queryKeys";

interface Props {
  value: string;
  onChange: (tableId: string) => void;
}

const TablePicker: React.FC<Props> = ({ value, onChange }) => {
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: [QK.tables], queryFn: getTables });
  const tables: Table[] = data?.data?.data ?? [];
  const sorted = [...tables].sort((a, b) => Number(Boolean(b.isVirtual)) - Number(Boolean(a.isVirtual)));
  const selected = tables.find((t) => t._id === value);

  if (isLoading) return <p className="text-sm text-dhaba-muted">Loading tables…</p>;
  if (isError && tables.length === 0) {
    return (
      <p className="text-sm text-dhaba-danger-text">
        Could not load tables.{" "}
        <button type="button" onClick={() => refetch()} className="underline font-bold">Retry</button>
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {sorted.map((t) => (
          <button
            key={t._id}
            type="button"
            aria-pressed={value === t._id}
            onClick={() => onChange(t._id)}
            className={`rounded-xl px-3 py-2 text-xs font-bold border ${
              value === t._id
                ? "bg-dhaba-accent text-dhaba-bg border-dhaba-accent"
                : "bg-dhaba-card text-dhaba-text border-dhaba-border/40 hover:bg-dhaba-surface"
            }`}
          >
            {t.isVirtual ? "Parcel" : `T-${t.tableNo}`}
            {!t.isVirtual && t.status === "Booked" && t.currentOrder && (
              <span className="ml-1 font-normal opacity-70">open</span>
            )}
          </button>
        ))}
      </div>
      {selected && !selected.isVirtual && selected.status === "Booked" && selected.currentOrder && (
        <p className="text-xs text-dhaba-accent">Adds to Table {selected.tableNo}'s open order</p>
      )}
    </div>
  );
};

export default TablePicker;
