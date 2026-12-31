import React from "react";
import { FaEdit, FaTrash } from "react-icons/fa";
import { TYPE_COLORS, typeLabel } from "./constants";
import { DataTable, RowMenu, useConfirm, type Column } from "../ui";
import { useAppSelector } from "../../redux/hooks";
import { rupees } from "../../utils/money";
import { dateLabel } from "../../utils/order";
import type { Expense } from "../../types";

interface ExpenseTableProps {
  rows: Expense[];
  loading: boolean;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
}

const ExpenseTable: React.FC<ExpenseTableProps> = ({ rows, loading, onEdit, onDelete }) => {
  const confirm = useConfirm();
  const isAdmin = useAppSelector((state) => state.user.role) === "Admin";

  const askDelete = async (expense: Expense) => {
    const yes = await confirm({ title: `Delete ${expense.name}, ${rupees(expense.amount)}?`, confirmLabel: "Delete expense", danger: true });
    if (yes) onDelete(expense._id);
  };

  const columns: Column<Expense>[] = [
    { id: "date", header: "Date", width: "104px", sortBy: (e) => e.expenseDate, cell: (e) => dateLabel(e.expenseDate) },
    {
      id: "item", header: "Item", width: "minmax(0,2fr)", sortBy: (e) => e.name,
      cell: (e) => (
        <>
          <p className="truncate font-semibold text-dhaba-text">{e.name}</p>
          {e.description && <p className="truncate text-xs text-dhaba-muted">{e.description}</p>}
        </>
      ),
    },
    {
      id: "type", header: "Type", desktopOnly: true, sortBy: (e) => e.type,
      cell: (e) => <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${TYPE_COLORS[e.type] ?? TYPE_COLORS.other}`}>{typeLabel(e.type)}</span>,
    },
    { id: "quantity", header: "Quantity", desktopOnly: true, cell: (e) => (e.quantity ? `${e.quantity} ${e.unit ?? ""}` : "–") },
    { id: "amount", header: "Amount", width: "96px", align: "right", sortBy: (e) => e.amount, cell: (e) => <span className="font-bold">{rupees(e.amount)}</span> },
    {
      id: "actions", header: "", width: "36px",
      cell: (e) => (
        <RowMenu
          label={`Actions for ${e.name}`}
          actions={[
            { label: "Edit", icon: <FaEdit />, onSelect: () => onEdit(e) },
            ...(isAdmin ? [{ label: "Delete", icon: <FaTrash />, danger: true, onSelect: () => askDelete(e) }] : []),
          ]}
        />
      ),
    },
  ];

  return <DataTable label="Expenses" rows={rows} columns={columns} rowKey={(e) => e._id} loading={loading} empty="No expenses in this period" />;
};

export default ExpenseTable;
