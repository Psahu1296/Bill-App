import React, { useId, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import PresetPicker from "./PresetPicker";
import QuantityFields from "./QuantityFields";
import { useActiveStaff, useExpensePresets } from "./useExpenses";
import { EXPENSE_TYPES, guessUnit, presetCategory, typeLabel } from "./constants";
import { Button, Dialog, Field, inputClass } from "../ui";
import { addExpense, addStaffPayment, createExpensePreset } from "../../https";
import { QK } from "../../constants/queryKeys";
import { isoDay } from "../../utils/dates";
import { rupees } from "../../utils/money";
import { errorMessage } from "../../utils/orderGuard";
import type { ExpensePreset } from "../../types";

const presetValues = (preset: ExpensePreset | null) => ({
  name: preset?.name ?? "",
  type: preset?.type ?? "other",
  amount: preset && preset.lastPrice > 0 ? String(preset.lastPrice) : "",
});

const AddExpenseDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const queryClient = useQueryClient();
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const presets = useExpensePresets();
  const staff = useActiveStaff();

  const [preset, setPreset] = useState<ExpensePreset | null>(null);
  const [editingPresets, setEditingPresets] = useState(false);
  const [presetDraft, setPresetDraft] = useState<{ name?: string } | null>(null);
  const [saveForNextTime, setSaveForNextTime] = useState(false);
  const [form, setForm] = useState(() => ({
    ...presetValues(null), quantity: "", unit: "", description: "", expenseDate: isoDay(), staffId: "",
  }));
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const isCustom = preset === null;
  const isStaffLinked = preset?.isStaffLinked ?? false;
  const lastThree = preset?.priceHistory?.slice(-3).reverse() ?? [];
  const name = form.name.trim();
  const canSaveAsPreset = isCustom && name !== "" && !presets.some((p) => p.name.toLowerCase() === name.toLowerCase());

  const selectPreset = (next: ExpensePreset | null) => {
    setPreset(next);
    set(presetValues(next));
    setTimeout(() => amountRef.current?.focus(), 100);
  };

  // Its own request after the expense: if it fails, the expense stays saved.
  const savePreset = useMutation({
    mutationFn: () => createExpensePreset({ name, type: form.type, category: presetCategory(form.type), isStaffLinked: false }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QK.expenses, "presets"] }),
    onError: (err) => enqueueSnackbar(errorMessage(err, "Expense saved, but the preset was not."), { variant: "error" }),
  });

  const expense = useMutation({
    mutationFn: () => addExpense({
      type: form.type,
      name: form.name.trim(),
      amount: parseFloat(form.amount),
      quantity: form.quantity ? parseFloat(form.quantity) : undefined,
      unit: form.unit,
      description: form.description,
      expenseDate: new Date(form.expenseDate).toISOString(),
      ...(preset?._id ? { presetId: preset._id } : {}),
    }),
    onSuccess: () => {
      enqueueSnackbar("Expense added!", { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.expenses] });
      if (saveForNextTime && canSaveAsPreset) savePreset.mutate();
      onClose();
    },
    onError: (err) => enqueueSnackbar(errorMessage(err, "Failed to add expense."), { variant: "error" }),
  });

  const staffPayment = useMutation({
    mutationFn: () => addStaffPayment(form.staffId, {
      amount: parseFloat(form.amount),
      type: "monthly",
      note: form.description || "Expense tracker payment",
      date: form.expenseDate,
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QK.staff] }),
    onError: (err) => enqueueSnackbar(errorMessage(err, "Failed to record the staff payment."), { variant: "error" }),
  });

  const busy = expense.isPending || staffPayment.isPending;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!form.name.trim()) { enqueueSnackbar("Name is required.", { variant: "error" }); return; }
    if (!form.amount || parseFloat(form.amount) < 0) { enqueueSnackbar("Enter a valid amount.", { variant: "error" }); return; }
    if (isStaffLinked && !form.staffId) { enqueueSnackbar("Please select a staff member.", { variant: "error" }); return; }

    if (isStaffLinked) {
      // Without the payment the expense must not be recorded either; onError has said why.
      try { await staffPayment.mutateAsync(); } catch { return; }
    }
    expense.mutate();
  };

  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      closeOnOutside={false}
      busy={busy}
      title="Add expense"
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={busy}>Add expense</Button>
        </>
      }
    >
      <div className="space-y-4">
        <PresetPicker
          presets={presets}
          selectedId={preset?._id ?? null}
          onSelect={selectPreset}
          editing={editingPresets}
          onEditingChange={setEditingPresets}
          draft={presetDraft}
          onDraftChange={setPresetDraft}
        />
        <form id={formId} onSubmit={submit} className="space-y-4">
          {isCustom ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <input
                  required
                  data-autofocus
                  value={form.name}
                  onChange={(e) => set({ name: e.target.value, ...(!form.unit && { unit: guessUnit(e.target.value) }) })}
                  className={inputClass}
                  placeholder="e.g. Mustard oil"
                />
              </Field>
              <Field label="Type">
                <select required value={form.type} onChange={(e) => set({ type: e.target.value })} className={inputClass}>
                  {EXPENSE_TYPES.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
                </select>
              </Field>
            </div>
          ) : (
            <p className="text-sm font-bold text-dhaba-text">{preset.name} <span className="font-semibold text-dhaba-muted">{typeLabel(preset.type)}</span></p>
          )}
          {isStaffLinked && (
            <Field label="Staff member">
              <select required value={form.staffId} onChange={(e) => set({ staffId: e.target.value })} className={inputClass}>
                <option value="" disabled>Select staff</option>
                {staff.filter((s) => s.isActive).map((s) => <option key={s._id} value={s._id}>{s.name} ({s.role})</option>)}
              </select>
            </Field>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₹)" hint={lastThree.length > 0 ? `Last: ${lastThree.map((h) => rupees(h.amount)).join(", ")}` : undefined}>
              <input ref={amountRef} required type="number" step="0.01" min="0" value={form.amount} onChange={(e) => set({ amount: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Date">
              <input required type="date" value={form.expenseDate} onChange={(e) => set({ expenseDate: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <QuantityFields quantity={form.quantity} unit={form.unit} onChange={set} />
          <Field label="Notes (optional)">
            <input value={form.description} onChange={(e) => set({ description: e.target.value })} className={inputClass} />
          </Field>
          {canSaveAsPreset && (
            <label className="flex h-9 items-center gap-2 text-sm font-semibold text-dhaba-muted">
              <input type="checkbox" checked={saveForNextTime} onChange={(e) => setSaveForNextTime(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--dhaba-accent))]" />
              Save for next time
            </label>
          )}
        </form>
      </div>
    </Dialog>
  );
};

export default AddExpenseDialog;
