import React, { useId, useState } from "react";
import { ROLES, roleLabel } from "./constants";
import { useSaveStaff } from "./useStaff";
import { Button, Dialog, Field, inputClass } from "../ui";
import type { StaffMember, StaffRole } from "../../types";

/** Adds a staff member, or changes the one given. */
const AddStaffModal: React.FC<{ staff: StaffMember | null; onClose: () => void }> = ({ staff, onClose }) => {
  const formId = useId();
  const [form, setForm] = useState(() => ({
    name: staff?.name ?? "",
    phone: staff?.phone ?? "",
    role: (staff?.role ?? "cook") as StaffRole,
    monthlySalary: staff ? String(staff.monthlySalary) : "",
  }));
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const save = useSaveStaff(staff?._id, onClose);
  const complete = Boolean(form.name.trim() && form.phone.trim());

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!complete || save.isPending) return;
    save.mutate({
      name: form.name.trim(),
      phone: form.phone.trim(),
      role: form.role,
      monthlySalary: Number(form.monthlySalary) || 0,
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      closeOnOutside={false}
      busy={save.isPending}
      title={staff ? "Edit staff" : "Add staff"}
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" disabled={!complete} loading={save.isPending}>{staff ? "Save" : "Add staff"}</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <Field label="Name">
          <input required value={form.name} onChange={(e) => set({ name: e.target.value })} className={inputClass} />
        </Field>
        <Field label="Phone">
          <input required type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Role">
            <select value={form.role} onChange={(e) => set({ role: e.target.value as StaffRole })} className={inputClass}>
              {ROLES.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
            </select>
          </Field>
          <Field label="Monthly pay (₹)">
            <input type="number" value={form.monthlySalary} onChange={(e) => set({ monthlySalary: e.target.value })} className={inputClass} />
          </Field>
        </div>
      </form>
    </Dialog>
  );
};

export default AddStaffModal;
