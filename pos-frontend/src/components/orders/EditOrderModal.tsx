import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateOrder } from "../../https";
import { enqueueSnackbar } from "notistack";
import { errorMessage } from "../../utils/orderGuard";
import type { Order, PaymentMethod } from "../../types";
import { QK, refreshOrders } from "../../constants/queryKeys";
import { PAYMENT_TABS } from "../../constants/payment";
import { rupees } from "../../utils/money";
import { balanceOf, isPaid, isWalkIn, placeOf, WALK_IN_PHONE } from "../../utils/order";
import { Button, Dialog, Field, inputClass, StatStrip, Tabs } from "../ui";

interface EditOrderModalProps {
  order: Order;
  onClose: () => void;
}

const EditOrderModal: React.FC<EditOrderModalProps> = ({ order, onClose }) => {
  const queryClient = useQueryClient();
  // The order as this form was filled; a payment taken since then must not be overwritten.
  const [opened] = useState(order);

  // Customer info
  const [name, setName]     = useState(order.customerDetails.name);
  const [phone, setPhone]   = useState(isWalkIn(order) ? "" : order.customerDetails.phone);
  const [guests, setGuests] = useState(String(order.customerDetails.guests));

  // Payment
  const [amountPaid, setAmountPaid] = useState(String((order.amountPaid || 0).toFixed(2)));
  const [payMethod, setPayMethod]   = useState<PaymentMethod>(order.paymentMethod ?? "Cash");

  const total      = order.bills.totalWithTax;
  const paid       = parseFloat(amountPaid) || 0;
  const draft      = { bills: order.bills, amountPaid: paid };
  const balance    = balanceOf(draft);
  const isFullPaid = isPaid(draft);

  const mutation = useMutation({
    mutationFn: () =>
      updateOrder({
        id: order._id,
        customerDetails: {
          name:   name.trim(),
          phone:  phone.trim() || (isWalkIn(opened) ? WALK_IN_PHONE : ""),
          guests: parseInt(guests) || 1,
        },
        amountPaid:    paid,
        paymentMethod: payMethod,
        expected: { amountPaid: opened.amountPaid || 0 },
        paymentStatus: isFullPaid ? "Paid" : "Pending",
      } as unknown as { id: string; [key: string]: unknown }),
    onSuccess: () => {
      refreshOrders(queryClient);
      enqueueSnackbar("Order updated.", { variant: "success" });
      onClose();
    },
    onError: (err) => {
      enqueueSnackbar(errorMessage(err, "Failed to update order."), { variant: "error" });
      queryClient.invalidateQueries({ queryKey: [QK.orders] });
    },
  });

  const busy = mutation.isPending;

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={busy}
      title="Edit details"
      subtitle={placeOf(order)}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" onClick={() => mutation.mutate()} loading={busy} disabled={!name.trim()}>Save changes</Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              className={inputClass}
            />
          </Field>
          <Field label="Guests">
            <input
              type="number"
              min="1"
              value={guests}
              onChange={(e) => setGuests(e.target.value.replace(/\D/g, ""))}
              className={inputClass}
            />
          </Field>
        </div>

        <StatStrip stats={[
          { label: "Total", value: rupees(total) },
          { label: "Due", value: rupees(balance), tone: isFullPaid ? "good" : "bad" },
        ]} />
        <Field label="Amount paid">
          <input
            type="number"
            min="0"
            step="0.01"
            value={amountPaid}
            onChange={(e) => setAmountPaid(e.target.value)}
            className={inputClass}
          />
        </Field>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setAmountPaid("0")}>Unpaid</Button>
          <Button size="sm" onClick={() => setAmountPaid(total.toFixed(2))}>Full</Button>
        </div>
        <Tabs label="Payment method" items={PAYMENT_TABS} value={payMethod} onChange={setPayMethod} />
      </div>
    </Dialog>
  );
};

export default EditOrderModal;
