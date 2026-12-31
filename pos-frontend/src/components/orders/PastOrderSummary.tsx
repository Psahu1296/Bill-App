import React from "react";
import { Field, inputClass, Tabs } from "../ui";
import { PAYMENT_TABS } from "../../constants/payment";
import { ORDER_STATUS } from "../../constants/orderStatus";
import { rupees } from "../../utils/money";
import type { PastOrder } from "../../hooks/usePastOrder";
import type { OrderStatus } from "../../types";

const STATUS_TABS = (["Completed", "In Progress", "Ready"] satisfies OrderStatus[])
  .map((id) => ({ id, label: ORDER_STATUS[id].label }));

const PastOrderSummary: React.FC<{ order: PastOrder }> = ({ order }) => (
  <section className="surface space-y-3 rounded-xl p-3 text-sm">
    <div className="flex justify-between">
      <span className="text-dhaba-muted">Subtotal</span>
      <span className="tabular-nums text-dhaba-text">{rupees(order.subtotal)}</span>
    </div>
    <Field label="Discount (₹)">
      <input
        type="number"
        min={0}
        value={order.discount}
        onChange={(e) => order.setDiscount(Math.max(0, Number(e.target.value)))}
        className={inputClass}
      />
    </Field>
    <div className="flex items-baseline justify-between border-t border-dhaba-border/40 pt-2">
      <span className="font-bold text-dhaba-text">Total</span>
      <span className="font-display text-xl font-extrabold tabular-nums text-dhaba-accent">{rupees(order.total)}</span>
    </div>
    <Field label="Amount paid (₹)">
      <input
        type="number"
        min={0}
        value={order.amountPaid ?? order.total}
        onChange={(e) => order.setAmountPaid(Math.max(0, Number(e.target.value)))}
        className={inputClass}
      />
    </Field>
    <Tabs label="Payment method" items={PAYMENT_TABS} value={order.paymentMethod} onChange={order.setPaymentMethod} />
    <Tabs label="Order status" items={STATUS_TABS} value={order.orderStatus} onChange={order.setOrderStatus} />
  </section>
);

export default PastOrderSummary;
