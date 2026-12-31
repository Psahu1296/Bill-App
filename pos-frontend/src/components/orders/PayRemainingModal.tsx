import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateOrder } from "../../https";
import { enqueueSnackbar } from "notistack";
import { errorMessage, seen } from "../../utils/orderGuard";
import type { Order, PaymentMethod, OrderStatus } from "../../types";
import { QK, refreshOrders } from "../../constants/queryKeys";
import { PAYMENT_TABS } from "../../constants/payment";
import { rupees } from "../../utils/money";
import { PAID_MARGIN, placeOf, quickAmounts } from "../../utils/order";
import UpiQr from "./UpiQr";
import { Button, Dialog, Field, inputClass, Tabs } from "../ui";

interface PayRemainingModalProps {
  onClose: () => void;
  order: Order;
  balanceDue: number;
  onSuccess: () => void;
}

const PayRemainingModal: React.FC<PayRemainingModalProps> = ({
  onClose,
  order,
  balanceDue,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const [payMethod, setPayMethod] = useState<PaymentMethod>("Cash");
  const [amount, setAmount] = useState<string>(balanceDue.toFixed(2));

  const payingRaw = parseFloat(amount);
  const paying    = isNaN(payingRaw) ? 0 : payingRaw;
  const hasInput  = amount.trim() !== "";
  // Notes handed over can be more than the bill: only the bill is booked, the rest goes back.
  const booked    = Math.min(paying, balanceDue);
  const change    = paying - booked;
  const remaining = Math.max(0, balanceDue - paying);
  const isOverpay = hasInput && paying > balanceDue + 0.01;
  const isFullPay = hasInput && paying >= balanceDue - 0.01;

  const paymentMutation = useMutation({
    mutationFn: (updates: Partial<Order> & { id: string; expected: ReturnType<typeof seen> }) =>
      updateOrder(updates as unknown as { id: string; [key: string]: unknown }),
    onSuccess: () => {
      refreshOrders(queryClient);
      enqueueSnackbar("Payment recorded successfully!", { variant: "success" });
      onSuccess();
    },
    onError: (error) => {
      enqueueSnackbar(errorMessage(error, "Failed to process payment."), { variant: "error" });
      queryClient.invalidateQueries({ queryKey: [QK.orders] });
    },
  });

  const busy = paymentMutation.isPending;

  // A round added, or a payment taken on another screen, changes what is owed while this is open.
  const shownDue = useRef(balanceDue);
  useEffect(() => {
    if (busy || shownDue.current === balanceDue) return; // busy: it may be this payment
    shownDue.current = balanceDue;
    if (balanceDue <= PAID_MARGIN) {
      enqueueSnackbar("Nothing left to pay on this order.", { variant: "warning" });
      onClose();
      return;
    }
    setAmount(balanceDue.toFixed(2));
    enqueueSnackbar(`Bill changed, now ${rupees(balanceDue)} due`, { variant: "warning" });
  }, [balanceDue, busy, onClose]);

  const handlePayLater = () => {
    paymentMutation.mutate({
      id: order._id,
      orderStatus: "Completed" as OrderStatus,
      amountPaid: order.amountPaid || 0,
      paymentStatus: "Pending" as typeof order.paymentStatus,
      expected: seen(order),
    });
  };

  const handlePay = () => {
    if (!hasInput || isNaN(payingRaw) || paying < 0) {
      enqueueSnackbar("Enter a valid amount.", { variant: "warning" });
      return;
    }
    if (paying === 0) {
      handlePayLater();
      return;
    }

    const newAmountPaid = (order.amountPaid || 0) + booked;
    const fullyPaid = newAmountPaid >= order.bills.totalWithTax - 0.01;

    paymentMutation.mutate({
      id: order._id,
      amountPaid: newAmountPaid,
      paymentMethod: payMethod,
      paymentStatus: (fullyPaid ? "Paid" : "Pending") as typeof order.paymentStatus,
      orderStatus: "Completed" as OrderStatus,
      expected: seen(order),
    });
  };

  const quick = [
    { label: "Full", value: balanceDue.toFixed(2) },
    ...quickAmounts(balanceDue).map((note) => ({ label: rupees(note), value: String(note) })),
  ];

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={busy}
      title="Take payment"
      subtitle={placeOf(order)}
      footer={
        <>
          <Button onClick={handlePayLater} disabled={busy}>Pay later</Button>
          <Button variant="primary" onClick={handlePay} loading={busy} disabled={!hasInput || paying < 0}>
            Take {rupees(booked)}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="text-center">
          <p className="text-xs font-semibold text-dhaba-muted">Due</p>
          <p className="font-display text-4xl font-extrabold tabular-nums text-dhaba-accent">{rupees(balanceDue)}</p>
        </div>

        <Field label="Amount received">
          <input
            data-autofocus
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={inputClass}
            step="0.01"
            min="0"
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          {quick.map(({ label, value }) => (
            <Button key={label} size="sm" onClick={() => setAmount(value)}>{label}</Button>
          ))}
        </div>
        {hasInput && (isOverpay || !isFullPay) && (
          <p className={`text-sm font-semibold ${isOverpay ? "text-dhaba-success" : "text-dhaba-warning"}`}>
            {isOverpay ? `Return ${rupees(change)}` : `${rupees(remaining)} will remain due`}
          </p>
        )}

        <Tabs label="Payment method" items={PAYMENT_TABS} value={payMethod} onChange={setPayMethod} />
        {payMethod === "Online" && booked > 0 && <UpiQr amount={booked} orderRef={order._id.slice(-6)} />}
      </div>
    </Dialog>
  );
};

export default PayRemainingModal;
