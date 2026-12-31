import React, { lazy, Suspense, useState } from "react";
import { FaPlus } from "react-icons/fa";
import AddExpenseDialog from "../components/expenses/AddExpenseDialog";
import ExpenseDialog from "../components/expenses/ExpenseDialog";
import ExpenseTable from "../components/expenses/ExpenseTable";
import { useExpenses } from "../components/expenses/useExpenses";
import { ALL_TYPES, EXPENSE_TYPES, PERIODS, typeLabel } from "../components/expenses/constants";
import { Button, inputClass, Page, StatStrip, Tabs } from "../components/ui";
import type { Period } from "../utils/dates";
import { rupees } from "../utils/money";
import { getErrorMessage } from "../utils";
import type { Expense } from "../types";

const ExpenseCharts = lazy(() => import("../components/expenses/ExpenseCharts"));

const VIEWS = [{ id: "entries", label: "Entries" }, { id: "charts", label: "Charts" }] as const;

/** The type that took the most money. */
const biggestType = (expenses: Expense[]) => {
  const totals: Record<string, number> = {};
  expenses.forEach((e) => { totals[e.type] = (totals[e.type] || 0) + e.amount; });
  const top = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
  return top ? typeLabel(top[0]) : "–";
};

const Expenses: React.FC = () => {
  const [period, setPeriod] = useState<Period>("month");
  const [search, setSearch] = useState("");
  const [type, setType] = useState(ALL_TYPES);
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("entries");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const { expenses, isLoading, error, remove } = useExpenses(period);

  const term = search.trim().toLowerCase();
  const rows = expenses.filter((e) => e.name.toLowerCase().includes(term) && (type === ALL_TYPES || e.type === type));
  const spent = rows.reduce((sum, e) => sum + e.amount, 0);

  return (
    <Page
      title="Expenses"
      actions={<Button variant="primary" icon={<FaPlus />} onClick={() => setAdding(true)}>Add expense</Button>}
      toolbar={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Tabs label="Period" items={PERIODS} value={period} onChange={setPeriod} />
            <input type="search" aria-label="Search expenses" placeholder="Search expenses" value={search} onChange={(e) => setSearch(e.target.value)} className={`${inputClass} sm:!w-64`} />
            <select aria-label="Expense type" value={type} onChange={(e) => setType(e.target.value)} className={`${inputClass} sm:!w-52`}>
              <option value={ALL_TYPES}>All types</option>
              {EXPENSE_TYPES.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
            </select>
          </div>
          <StatStrip stats={[
            { label: "Spent", value: rupees(spent) },
            { label: "Entries", value: rows.length },
            { label: "Biggest type", value: biggestType(rows) },
          ]} />
          <Tabs label="View" items={VIEWS} value={view} onChange={setView} />
        </div>
      }
    >
      {error ? (
        <p role="alert" className="text-sm font-bold text-dhaba-danger-text">{getErrorMessage(error, "Failed to load expenses.")}</p>
      ) : view === "entries" ? (
        <ExpenseTable rows={rows} loading={isLoading} onEdit={setEditing} onDelete={remove} />
      ) : (
        <Suspense fallback={<p className="text-sm text-dhaba-muted">Loading charts…</p>}>
          <ExpenseCharts expenses={rows} />
        </Suspense>
      )}
      {adding && <AddExpenseDialog onClose={() => setAdding(false)} />}
      {editing && <ExpenseDialog expense={editing} onClose={() => setEditing(null)} />}
    </Page>
  );
};

export default Expenses;
