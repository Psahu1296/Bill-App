import React from "react";
import { FaEdit, FaTrash } from "react-icons/fa";
import { roleLabel } from "./constants";
import { paidThisMonth } from "./pay";
import { Button, DataTable, RowMenu, Switch, type Column } from "../ui";
import { rupees } from "../../utils/money";
import type { StaffMember } from "../../types";

interface StaffTableProps {
  rows: StaffMember[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (staff: StaffMember) => void;
  onToggle: (id: string) => void;
  onPay: (staff: StaffMember) => void;
  onEdit: (staff: StaffMember) => void;
  /** Left out for those who may not delete. */
  onDelete?: (staff: StaffMember) => void;
}

/** Controls inside a row must not also open it. */
const hold = (child: React.ReactNode) => <span onClick={(e) => e.stopPropagation()}>{child}</span>;

const StaffTable: React.FC<StaffTableProps> = ({ rows, loading, selectedId, onSelect, onToggle, onPay, onEdit, onDelete }) => {
  const columns: Column<StaffMember>[] = [
    {
      id: "name", header: "Name", width: "minmax(0,2fr)", sortBy: (s) => s.name,
      cell: (s) => <span className={`font-semibold ${s.isActive ? "text-dhaba-text" : "text-dhaba-muted"}`}>{s.name}</span>,
    },
    { id: "role", header: "Role", desktopOnly: true, sortBy: (s) => roleLabel(s.role), cell: (s) => roleLabel(s.role) },
    { id: "phone", header: "Phone", desktopOnly: true, cell: (s) => s.phone },
    { id: "pay", header: "Pay", desktopOnly: true, align: "right", sortBy: (s) => s.monthlySalary, cell: (s) => `${rupees(s.monthlySalary)}/mo` },
    { id: "paid", header: "Paid this month", desktopOnly: true, align: "right", sortBy: (s) => paidThisMonth(s.payments), cell: (s) => rupees(paidThisMonth(s.payments)) },
    { id: "active", header: "Active", width: "52px", cell: (s) => hold(<Switch checked={s.isActive} label={`${s.name} active`} onChange={() => onToggle(s._id)} />) },
    { id: "payButton", header: "", width: "60px", cell: (s) => hold(<Button size="sm" onClick={() => onPay(s)}>Pay</Button>) },
    {
      id: "actions", header: "", width: "36px",
      cell: (s) => (
        <RowMenu
          label={`Actions for ${s.name}`}
          actions={[
            { label: "Edit", icon: <FaEdit />, onSelect: () => onEdit(s) },
            ...(onDelete ? [{ label: "Delete", icon: <FaTrash />, danger: true, onSelect: () => onDelete(s) }] : []),
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable label="Staff" rows={rows} columns={columns} rowKey={(s) => s._id} onRowClick={onSelect} selectedKey={selectedId} loading={loading} empty="No staff found" />
  );
};

export default StaffTable;
