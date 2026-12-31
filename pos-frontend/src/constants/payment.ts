import type { PaymentMethod } from "../types";

export const PAYMENT_TABS: readonly { id: PaymentMethod; label: string }[] = [
  { id: "Cash", label: "Cash" },
  { id: "Online", label: "Online" },
];

/** The dhaba's own UPI account: PhonePe Business app → Settings → Business Profile → UPI ID. */
export const MERCHANT_UPI_ID = "Q69742875@ybl";
export const MERCHANT_NAME = "Sahu Dhaba";
