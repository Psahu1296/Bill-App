import React, { useId, useState } from "react";
import { usePayStaff } from "./useStaff";
import { Button, Dialog, Field, inputClass } from "../ui";
import { isoDay } from "../../utils/dates";
import type { StaffMember, StaffPayment } from "../../types";

export const PAYMENT_TYPES: Record<StaffPayment["type"], string> = {
  daily: "Daily", monthly: "Monthly", advance: "Advance", bonus: "Bonus", deduction: "Deduction",
};

const StaffPaymentModal: React.FC<{ staff: StaffMember; onClose: () => void }> = ({ staff, onClose }) => {
  const formId = useId();
  const [form, setForm] = useState(() => ({ amount: "", type: "daily" as StaffPayment["type"], note: "", date: isoDay() }));
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const pay = usePayStaff(staff._id, onClose);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.amount || pay.isPending) return;
    pay.mutate({ amount: Number(form.amount), type: form.type, note: form.note || form.type, date: form.date });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      closeOnOutside={false}
      busy={pay.isPending}
      title={`Pay ${staff.name}`}
      footer={
        <>
          <Button onClick={onClose} disabled={pay.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" disabled={!form.amount} loading={pay.isPending}>Record payment</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <Field label="Amount (₹)">
          <input required type="number" value={form.amount} onChange={(e) => set({ amount: e.target.value })} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <select value={form.type} onChange={(e) => set({ type: e.target.value as StaffPayment["type"] })} className={inputClass}>
              {Object.entries(PAYMENT_TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </Field>
          <Field label="Date">
            <input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} className={inputClass} />
          </Field>
        </div>
        <Field label="Note (optional)">
          <input value={form.note} onChange={(e) => set({ note: e.target.value })} className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default StaffPaymentModal;
