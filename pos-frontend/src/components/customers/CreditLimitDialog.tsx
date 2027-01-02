import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { Button, Dialog, Field, inputClass } from "../ui";
import { setCreditLimit } from "../../https";
import { refreshOrders } from "../../constants/queryKeys";
import { typedAmount } from "../../utils/cashCount";
import { errorMessage } from "../../utils/orderGuard";
import { rupees } from "../../utils/money";

interface CreditLimitDialogProps {
  phone: string;
  name: string;
  limit: number | null;
  defaultLimit: number | null;
  onClose: () => void;
}

const CreditLimitDialog: React.FC<CreditLimitDialogProps> = ({ phone, name, limit, defaultLimit, onClose }) => {
  const queryClient = useQueryClient();
  const formId = useId();
  const [text, setText] = useState(limit === null ? "" : String(limit));
  const typed = typedAmount(text);
  const invalid = Number.isNaN(typed);

  const save = useMutation({
    mutationFn: () => setCreditLimit(phone, { limit: typed, customerName: name }),
    onSuccess: () => {
      enqueueSnackbar("Credit limit saved", { variant: "success" });
      refreshOrders(queryClient);
      onClose();
    },
    onError: (error) => enqueueSnackbar(errorMessage(error, "Failed to save."), { variant: "error" }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invalid && !save.isPending) save.mutate();
  };

  const everyone = defaultLimit === null ? "no limit" : rupees(defaultLimit);
  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={save.isPending}
      title="Credit limit"
      subtitle={name}
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={save.isPending} disabled={invalid}>Save</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit}>
        <Field label="Most they may owe" hint={`0 stops credit. Empty follows the setting for everyone: ${everyone}.`} error={invalid ? "Enter an amount" : undefined}>
          <input data-autofocus inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default CreditLimitDialog;
