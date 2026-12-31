import React from "react";
import StatusBadge from "./StatusBadge";
import { dishStatusCfg, fmtDate } from "./RequestsHelpers";
import { DataTable, type Column } from "../ui";
import type { DishRequest } from "../../types";

const COLUMNS: Column<DishRequest>[] = [
  { id: "dish", header: "Dish", width: "minmax(0,2fr)", sortBy: (r) => r.dishName, cell: (r) => <span className="font-semibold text-dhaba-text">{r.dishName}</span> },
  { id: "customer", header: "Customer", sortBy: (r) => r.customerName, cell: (r) => r.customerName },
  { id: "phone", header: "Phone", desktopOnly: true, cell: (r) => r.customerPhone },
  { id: "date", header: "Date", desktopOnly: true, sortBy: (r) => r.createdAt, cell: (r) => fmtDate(r.createdAt) },
  { id: "status", header: "Status", width: "96px", sortBy: (r) => r.status, cell: (r) => <StatusBadge config={dishStatusCfg[r.status] ?? dishStatusCfg.pending} /> },
];

interface DishRequestTableProps {
  rows: DishRequest[];
  loading: boolean;
  selected: string | null;
  onSelect: (request: DishRequest) => void;
}

const DishRequestTable: React.FC<DishRequestTableProps> = ({ rows, loading, selected, onSelect }) => (
  <DataTable label="Dish requests" rows={rows} columns={COLUMNS} rowKey={(r) => r._id} selectedKey={selected} onRowClick={onSelect} loading={loading} empty="No dish requests" />
);

export default DishRequestTable;
