import React from "react";
import StatusBadge from "./StatusBadge";
import { fmtScheduled, preOrderStatusCfg } from "./RequestsHelpers";
import { DataTable, type Column } from "../ui";
import { rupees } from "../../utils/money";
import type { PreOrder } from "../../types";

const COLUMNS: Column<PreOrder>[] = [
  { id: "customer", header: "Customer", sortBy: (r) => r.customerName, cell: (r) => <span className="font-semibold text-dhaba-text">{r.customerName}</span> },
  { id: "for", header: "For", width: "minmax(0,1.3fr)", sortBy: (r) => r.scheduledFor, cell: (r) => fmtScheduled(r.scheduledFor) },
  { id: "items", header: "Items", width: "minmax(0,2fr)", desktopOnly: true, cell: (r) => r.items.map((i) => `${i.name} × ${i.quantity}`).join(", ") },
  { id: "type", header: "Type", desktopOnly: true, cell: (r) => <span className="capitalize">{r.orderType}</span> },
  { id: "advance", header: "Advance", desktopOnly: true, align: "right", cell: (r) => (r.depositPaid ? rupees(r.depositAmount) : "–") },
  { id: "status", header: "Status", width: "104px", sortBy: (r) => r.status, cell: (r) => <StatusBadge config={preOrderStatusCfg[r.status] ?? preOrderStatusCfg.pending} /> },
];

interface PreOrderTableProps {
  rows: PreOrder[];
  loading: boolean;
  selected: string | null;
  onSelect: (preOrder: PreOrder) => void;
}

const PreOrderTable: React.FC<PreOrderTableProps> = ({ rows, loading, selected, onSelect }) => (
  <DataTable label="Pre-orders" rows={rows} columns={COLUMNS} rowKey={(r) => r._id} selectedKey={selected} onRowClick={onSelect} loading={loading} empty="No pre-orders" />
);

export default PreOrderTable;
