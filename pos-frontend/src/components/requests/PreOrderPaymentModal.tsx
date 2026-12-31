import React, { useId, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { Button, Dialog, Field, inputClass, Tabs } from "../ui";
import { rupees } from "../../utils/money";
import type { PreOrder } from "../../types";

const METHODS = [{ id: "Cash", label: "Cash" }, { id: "Online", label: "Online" }] as const;

interface PreOrderPaymentModalProps {
  onClose: () => void;
  item: PreOrder;
  onConfirm: (amountPaid: number, method: string) => Promise<void>;
}

const PreOrderPaymentModal: React.FC<PreOrderPaymentModalProps> = ({ onClose, item, onConfirm }) => {
  const formId = useId();
  const [payMethod, setPayMethod] = useState<(typeof METHODS)[number]["id"]>("Cash");
  const estimated = item.estimatedAmount || item.estimatedTotal || 0;
  const deposit = item.depositAmount || 0;
  const balanceDue = Math.max(0, estimated - deposit);

  const [amount, setAmount] = useState<string>(balanceDue > 0 ? balanceDue.toString() : "0");
  const [processing, setProcessing] = useState(false);

  const payingRaw = parseFloat(amount);
  const paying = isNaN(payingRaw) ? 0 : payingRaw;
  const hasInput = amount.trim() !== "";
  const remaining = Math.max(0, balanceDue - paying);
  // Only the balance is income; the rest goes back to the customer.
  const change = estimated > 0 ? Math.max(0, paying - balanceDue) : 0;
  const hint = change > 0 ? `Return ${rupees(change)}` : remaining > 0 ? `${rupees(remaining)} will remain outstanding` : "Full balance will be cleared";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (processing) return;
    if (!hasInput || paying < 0) {
      enqueueSnackbar("Enter a valid amount.", { variant: "warning" });
      return;
    }
    setProcessing(true);
    await onConfirm(paying - change, payMethod);
  };

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={processing}
      title="Complete order"
      subtitle={item.customerName}
      footer={
        <>
          <Button onClick={onClose} disabled={processing}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" disabled={!hasInput || paying < 0} loading={processing}>Mark completed</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <p className="text-sm text-dhaba-muted">
          Estimate {rupees(estimated)} · Deposit {rupees(deposit)} · <span className="font-bold text-dhaba-warning">Balance {rupees(balanceDue)}</span>
        </p>
        <Field
          label="Received (₹)"
          hint={hasInput ? hint : undefined}
        >
          <input type="number" step="1" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs label="Payment method" items={METHODS} value={payMethod} onChange={setPayMethod} />
          <Button size="sm" variant="ghost" onClick={() => setAmount(balanceDue.toString())}>Full amount</Button>
        </div>
      </form>
    </Dialog>
  );
};

export default PreOrderPaymentModal;
