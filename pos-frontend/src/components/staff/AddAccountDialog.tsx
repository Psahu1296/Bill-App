import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { MIN_PASSWORD_LENGTH, showAccountError } from "./accounts";
import { Button, Dialog, Field, inputClass } from "../ui";
import { register } from "../../https";
import { QK } from "../../constants/queryKeys";

const ACCOUNT_ROLES = ["Waiter", "Cashier"];
const FIELDS = [
  { key: "name", type: "text", label: "Name" },
  { key: "email", type: "email", label: "Email" },
  { key: "phone", type: "tel", label: "Phone" },
  { key: "password", type: "password", label: "Password (8+ characters)" },
] as const;

const AddAccountDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const queryClient = useQueryClient();
  const formId = useId();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", role: ACCOUNT_ROLES[0] });

  const add = useMutation({
    mutationFn: register,
    onSuccess: () => {
      enqueueSnackbar("Account created.", { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.accounts] });
      onClose();
    },
    onError: (error) => showAccountError(error, "Failed to create the account."),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!add.isPending) add.mutate(form);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      closeOnOutside={false}
      busy={add.isPending}
      title="Add account"
      footer={
        <>
          <Button onClick={onClose} disabled={add.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={add.isPending}>Add account</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        {FIELDS.map(({ key, type, label }) => (
          <Field key={key} label={label}>
            <input
              required
              type={type}
              value={form[key]}
              minLength={key === "password" ? MIN_PASSWORD_LENGTH : undefined}
              autoComplete={key === "password" ? "new-password" : "off"}
              onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
              className={inputClass}
            />
          </Field>
        ))}
        <Field label="Role">
          <select value={form.role} onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value }))} className={inputClass}>
            {ACCOUNT_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
          </select>
        </Field>
      </form>
    </Dialog>
  );
};

export default AddAccountDialog;
