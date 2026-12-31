import React from "react";
import { balanceOf, isPaid } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { Order } from "../../types";

const OrderBill: React.FC<{ order: Order }> = ({ order }) => {
  const { total, discount, roundOff, totalWithTax } = order.bills;
  const lines = [
    { label: "Subtotal", value: rupees(total) },
    ...(discount ? [{ label: "Discount", value: rupees(-discount) }] : []),
    ...(roundOff ? [{ label: "Round off", value: `${roundOff > 0 ? "+" : ""}${rupees(roundOff)}` }] : []),
    { label: "Total", value: rupees(totalWithTax), className: "font-display text-lg font-extrabold text-dhaba-text" },
    { label: "Paid", value: rupees(order.amountPaid), className: "text-dhaba-success" },
    ...(isPaid(order) ? [] : [{ label: "Due", value: rupees(balanceOf(order)), className: "font-bold text-red-400" }]),
  ];

  return (
    <dl className="surface space-y-1.5 rounded-xl px-4 py-3 text-sm">
      {lines.map(({ label, value, className = "text-dhaba-text" }) => (
        <div key={label} className="flex items-baseline justify-between">
          <dt className="text-dhaba-muted">{label}</dt>
          <dd className={`tabular-nums ${className}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

export default OrderBill;
