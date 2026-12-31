import type { StaffPayment } from "../../types";

type Payment = Pick<StaffPayment, "amount" | "type" | "date">;

/** What was handed over: deductions come off. */
export const netPaid = (payments: Payment[]) =>
  payments.reduce((sum, p) => sum + (p.type === "deduction" ? -p.amount : p.amount), 0);

export const paidThisMonth = (payments: Payment[], now: Date = new Date()) =>
  netPaid(payments.filter((p) => {
    const date = new Date(p.date);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }));
