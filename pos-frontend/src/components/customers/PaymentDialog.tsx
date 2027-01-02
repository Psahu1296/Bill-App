import React, { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { Button, Dialog, Field, inputClass, Tabs, useConfirm } from "../ui";
import { recordCustomerPayment } from "../../https";
import { refreshOrders } from "../../constants/queryKeys";
import { errorMessage } from "../../utils/orderGuard";
import { PAID_MARGIN } from "../../utils/order";
import { rupees } from "../../utils/money";

const METHODS = ["Cash", "UPI", "Card", "Other"].map((id) => ({ id, label: id }));

interface PaymentDialogProps {
  phone: string;
  name: string;
  due: number;
  onClose: () => void;
}

const PaymentDialog: React.FC<PaymentDialogProps> = ({ phone, name, due, onClose }) => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const formId = useId();
  const [amount, setAmount] = useState(due.toFixed(2));
  const [method, setMethod] = useState("Cash");
  const [note, setNote] = useState("");
  const paying = Number(amount) || 0;

  const pay = useMutation({
    mutationFn: (amountPaid: number) =>
      recordCustomerPayment(phone, { amountPaid, method, notes: note ? `${note} (${method})` : method }),
    onSuccess: () => {
      enqueueSnackbar("Payment recorded!", { variant: "success" });
      refreshOrders(queryClient);
      onClose();
    },
    onError: (error) => enqueueSnackbar(errorMessage(error, "Payment failed."), { variant: "error" }),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paying <= 0 || pay.isPending) return;
    if (paying <= due + PAID_MARGIN) {
      pay.mutate(paying);
      return;
    }
    // The server refuses more than the due, so only the due is booked and the rest goes back.
    const yes = await confirm({
      title: `${rupees(paying)} is more than the ${rupees(due)} due`,
      message: `Return ${rupees(paying - due)} to the customer.`,
      confirmLabel: `Record ${rupees(due)}`,
    });
    if (yes) pay.mutate(due);
  };

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={pay.isPending}
      title="Settle"
      subtitle={name}
      footer={
        <>
          <Button onClick={onClose} disabled={pay.isPending}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" loading={pay.isPending} disabled={paying <= 0}>
            Record {rupees(Math.min(paying, due))}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <Field label="Amount" hint={`Left after this: ${rupees(Math.max(0, due - paying))}`}>
          <input data-autofocus type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
        </Field>
        <Tabs label="Payment method" items={METHODS} value={method} onChange={setMethod} />
        <Field label="Note">
          <input value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default PaymentDialog;
