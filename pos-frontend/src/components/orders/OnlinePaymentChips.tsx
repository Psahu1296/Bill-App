import React from "react";
import type { Order } from "../../types";
import { paymentWarnings } from "../../utils/order";

const OnlinePaymentChips: React.FC<{ order: Order }> = ({ order }) => (
  <>
    {paymentWarnings(order).map((label) => (
      <span
        key={label}
        className="inline-flex items-center text-xs font-bold px-2 py-0.5 rounded-lg bg-dhaba-danger/15 text-dhaba-danger-text"
      >
        {label}
      </span>
    ))}
  </>
);

export default OnlinePaymentChips;
