import React from "react";
import DaysTag from "./DaysTag";
import { daysLeftOrder, lastBoughtLabel, PLAN_DAYS, restockQty } from "./stock";
import { DataTable, type Column } from "../ui";
import type { InventoryItem } from "../../types";

interface InventoryTableProps {
  items: InventoryItem[];
  loading: boolean;
  selected: string | null;
  onSelect: (item: InventoryItem) => void;
}

const buyLabel = (item: InventoryItem) => {
  const qty = restockQty(item, PLAN_DAYS);
  return qty === null ? "–" : `${qty} ${item.stockUnit}`;
};

const COLUMNS: Column<InventoryItem>[] = [
  { id: "item", header: "Item", width: "minmax(0,2fr)", sortBy: (i) => i.rawMaterial, cell: (i) => <span className="font-semibold text-dhaba-text">{i.rawMaterial}</span> },
  { id: "stock", header: "Last bought", sortBy: (i) => i.activeCycle?.quantityKg ?? 0, cell: lastBoughtLabel },
  { id: "lasts", header: "Lasts", sortBy: daysLeftOrder, cell: (i) => <DaysTag days={i.prediction.daysRemaining} /> },
  {
    id: "used", header: "Used per day", desktopOnly: true,
    cell: (i) => (i.trackingMode === "time-linked" ? "–" : `${i.dailyUnitRate.toFixed(1)} ${i.consumptionUnit}`),
  },
  { id: "buy", header: `Buy for ${PLAN_DAYS} days`, desktopOnly: true, align: "right", cell: buyLabel },
];

const InventoryTable: React.FC<InventoryTableProps> = ({ items, loading, selected, onSelect }) => (
  <DataTable
    label="Stock"
    // Soonest to run out first until a column header is picked.
    rows={[...items].sort((a, b) => daysLeftOrder(a) - daysLeftOrder(b))}
    columns={COLUMNS}
    rowKey={(i) => i.rawMaterial}
    selectedKey={selected}
    onRowClick={onSelect}
    loading={loading}
    empty="Nothing tracked yet"
  />
);

export default InventoryTable;
