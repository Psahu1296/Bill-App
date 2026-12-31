import React from "react";
import type { Order } from "../../types";

/** What staff must check on an online order before trusting "Paid". */
const OnlinePaymentChips: React.FC<{ order: Order }> = ({ order }) => {
  const { state, checkBill } = order.paymentData ?? {};
  const labels = [
    state === "UNCONFIRMED" && "Online payment not confirmed",
    state === "FAILED" && "Online payment failed",
    checkBill && "Check the bill",
  ].filter(Boolean);

  return (
    <>
      {labels.map(label => (
        <span
          key={label as string}
          className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-lg bg-dhaba-danger/15 text-dhaba-danger"
        >
          {label}
        </span>
      ))}
    </>
  );
};

export default OnlinePaymentChips;
