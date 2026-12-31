import { subtotalOf } from "./orderEdit";
import { WALK_IN_PHONE } from "./order";
import type { AddOrderPayload, CartItem, OrderStatus, PaymentMethod } from "../types";

export type PastOrderType = NonNullable<AddOrderPayload["orderType"]>;

/** Who a walk-in or a delivery driver is saved as. */
export const DRIVER = { name: "Driver", phone: WALK_IN_PHONE };

export interface PastOrderForm {
  name: string;
  phone: string;
  guests: number;
  orderType: PastOrderType;
  orderStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  tableId: string;
  /** The virtual table, for an order that sat at none. */
  fallbackTableId?: string;
  discount: number;
  lines: CartItem[];
  /** null until typed: the whole bill. */
  amountPaid: number | null;
  orderDate: string;
}

export function pastOrderBill({ lines, discount, amountPaid }: Pick<PastOrderForm, "lines" | "discount" | "amountPaid">) {
  const subtotal = subtotalOf(lines);
  const total = Math.max(0, subtotal - discount);
  // Never book more than the bill: the rest went back as change.
  const paid = Math.min(amountPaid ?? total, total);
  return { subtotal, total, paid };
}

/** Nothing owed and nobody named: a walk-in, same default as the counter's. */
const isUnnamed = (name: string, phone: string, owed: boolean) => !name && !phone && !owed;

export function pastOrderProblem(form: PastOrderForm): string | null {
  const name = form.name.trim();
  const phone = form.phone.trim();
  const { total, paid } = pastOrderBill(form);
  const owed = paid < total;
  const owedMessage = "Name and phone are needed when money is still owed";
  if (!isUnnamed(name, phone, owed)) {
    if (!name) return owed ? owedMessage : "Customer name is required";
    if (phone.length < 10) return owed ? owedMessage : "Valid phone number is required";
  }
  if (!form.orderDate) return "Pick the order date";
  return form.lines.length === 0 ? "Add at least one item" : null;
}

export function pastOrderPayload(form: PastOrderForm): AddOrderPayload {
  const name = form.name.trim();
  const phone = form.phone.trim();
  const { subtotal, total, paid } = pastOrderBill(form);
  const walkIn = isUnnamed(name, phone, paid < total);
  return {
    customerDetails: { ...(walkIn ? DRIVER : { name, phone }), guests: form.guests },
    orderType: form.orderType,
    orderStatus: form.orderStatus,
    paymentStatus: paid >= total ? "Paid" : "Pending",
    bills: { total: subtotal, ...(form.discount > 0 && { discount: form.discount }), totalWithTax: total },
    items: form.lines.map((line) => ({ ...line, batch: 1 })),
    table: form.tableId || form.fallbackTableId,
    paymentMethod: form.paymentMethod,
    amountPaid: paid,
    orderDate: new Date(form.orderDate).toISOString(),
  };
}
