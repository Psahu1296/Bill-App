import type { PaymentMethod } from "../types";

export const PAYMENT_TABS: readonly { id: PaymentMethod; label: string }[] = [
  { id: "Cash", label: "Cash" },
  { id: "Online", label: "Online" },
];
