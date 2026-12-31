import React, { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { Button, Dialog, Field, inputClass } from "../ui";
import { updateLedgerEntry } from "../../https";
import { refreshOrders } from "../../constants/queryKeys";
import { errorMessage } from "../../utils/orderGuard";

interface EditCustomerDialogProps {
  phone: string;
  name: string;
  onClose: () => void;
}

const EditCustomerDialog: React.FC<EditCustomerDialogProps> = ({ phone, name, onClose }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const formId = useId();
  const [editName, setEditName] = useState(name);
  const [editPhone, setEditPhone] = useState(phone);
  const moved = editPhone.trim() !== "" && editPhone.trim() !== phone;
  const unchanged = !editName.trim() && editPhone.trim() === phone;

  const edit = useMutation({
    mutationFn: () =>
      updateLedgerEntry(phone, {
        customerName: editName.trim() || undefined,
        customerPhone: editPhone.trim() || undefined,
      }),
    onSuccess: () => {
      enqueueSnackbar("Customer updated!", { variant: "success" });
      onClose();
      if (moved) navigate(`/customers/${editPhone.trim()}`, { replace: true });
      refreshOrders(queryClient);
    },
    onError: (error) => enqueueSnackbar(errorMessage(error, "Update failed."), { variant: "error" }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unchanged && !edit.isPending) edit.mutate();
  };

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={edit.isPending}
      title="Edit customer"
      footer={
        <>
          <Button onClick={onClose} disabled={edit.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={edit.isPending} disabled={unchanged}>Save</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <Field label="Name">
          <input value={editName} onChange={(e) => setEditName(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Phone" hint={moved ? "The page moves to the new number" : undefined}>
          <input type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default EditCustomerDialog;
