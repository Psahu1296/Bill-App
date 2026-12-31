import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { Button, Dialog, Field, inputClass } from "../ui";
import { addDebtToLedger } from "../../https";
import { refreshOrders } from "../../constants/queryKeys";
import { errorMessage } from "../../utils/orderGuard";

interface AddDueDialogProps {
  phone: string;
  name: string;
  onClose: () => void;
}

const AddDueDialog: React.FC<AddDueDialogProps> = ({ phone, name, onClose }) => {
  const queryClient = useQueryClient();
  const formId = useId();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const valid = Number(amount) > 0;

  const addDue = useMutation({
    mutationFn: () =>
      addDebtToLedger(phone, { amountDue: Number(amount), notes: note || "Old balance", customerName: name }),
    onSuccess: () => {
      enqueueSnackbar("Balance added!", { variant: "success" });
      refreshOrders(queryClient);
      onClose();
    },
    onError: (error) => enqueueSnackbar(errorMessage(error, "Failed to add balance."), { variant: "error" }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (valid && !addDue.isPending) addDue.mutate();
  };

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={addDue.isPending}
      title="Add old balance"
      subtitle={name}
      footer={
        <>
          <Button onClick={onClose} disabled={addDue.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={addDue.isPending} disabled={!valid}>Add balance</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <Field label="Amount due">
          <input data-autofocus type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Note">
          <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default AddDueDialog;
