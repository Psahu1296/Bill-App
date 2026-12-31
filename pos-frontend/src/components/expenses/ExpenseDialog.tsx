import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import QuantityFields from "./QuantityFields";
import { EXPENSE_TYPES, guessUnit, typeLabel } from "./constants";
import { Button, Dialog, Field, inputClass } from "../ui";
import { updateExpense } from "../../https";
import { QK } from "../../constants/queryKeys";
import { isoDay } from "../../utils/dates";
import { errorMessage } from "../../utils/orderGuard";
import type { Expense } from "../../types";

/** Changes one recorded expense. */
const ExpenseDialog: React.FC<{ expense: Expense; onClose: () => void }> = ({ expense, onClose }) => {
  const queryClient = useQueryClient();
  const formId = useId();
  const [form, setForm] = useState(() => ({
    type: expense.type,
    name: expense.name,
    amount: String(expense.amount),
    quantity: expense.quantity ? String(expense.quantity) : "",
    unit: expense.unit ?? "",
    description: expense.description ?? "",
    expenseDate: isoDay(new Date(expense.expenseDate)),
  }));
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const save = useMutation({
    mutationFn: (updates: object) => updateExpense(expense._id, updates),
    onSuccess: () => {
      enqueueSnackbar("Expense updated!", { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.expenses] });
      onClose();
    },
    onError: (err) => enqueueSnackbar(errorMessage(err, "Failed to update expense."), { variant: "error" }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    if (!form.type || !form.name || !form.amount) {
      enqueueSnackbar("Fill all required fields.", { variant: "error" });
      return;
    }
    save.mutate({
      type: form.type,
      name: form.name,
      amount: parseFloat(form.amount),
      quantity: form.quantity ? parseFloat(form.quantity) : undefined,
      unit: form.unit,
      description: form.description,
      expenseDate: form.expenseDate ? new Date(form.expenseDate) : undefined,
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      closeOnOutside={false}
      busy={save.isPending}
      title="Edit expense"
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={save.isPending}>Save</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <Field label="Type">
          <select required value={form.type} onChange={(e) => set({ type: e.target.value })} className={inputClass}>
            {EXPENSE_TYPES.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
          </select>
        </Field>
        <Field label="Name">
          <input
            required
            value={form.name}
            onChange={(e) => set({ name: e.target.value, ...(!form.unit && { unit: guessUnit(e.target.value) }) })}
            className={inputClass}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₹)">
            <input required type="number" step="0.01" min="0" value={form.amount} onChange={(e) => set({ amount: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Date">
            <input required type="date" value={form.expenseDate} onChange={(e) => set({ expenseDate: e.target.value })} className={inputClass} />
          </Field>
        </div>
        <QuantityFields quantity={form.quantity} unit={form.unit} onChange={set} />
        <Field label="Notes (optional)">
          <input value={form.description} onChange={(e) => set({ description: e.target.value })} className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default ExpenseDialog;
