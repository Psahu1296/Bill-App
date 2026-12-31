// Money from PhonePe is recorded only after PhonePe itself says it was paid.
import { Order } from "../models";
import * as OrderRepo from "../repositories/orderRepo";
import * as PaymentRepo from "../repositories/paymentRepo";
import * as PreOrderRepo from "../repositories/preOrderRepo";
import { lockOrder } from "../utils/orderLocks";
import { settle } from "./orderMoney";
import { syncOrderDebt } from "./orderService";
import { phonePe, PaymentState } from "./phonePe";

export const MERCHANT_ID = /^(TXN|DEP)_(.+)_\d+$/;
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const RECHECK_WINDOW_MS = 24 * 60 * 60 * 1000;
const RECHECK_LIMIT = 20;

export async function recordOnlinePayment(order: Record<string, unknown>, merchantOrderId: string, amount: number) {
  await PaymentRepo.create({
    paymentId: merchantOrderId,
    orderId: String(order._id),
    amount,
    currency: "INR",
    status: "COMPLETED",
    method: "UPI",
    contact: ((order.customerDetails as Record<string, unknown>)?.phone as string) ?? "",
  });
}

/** Asks PhonePe about a payment and records what it says. Safe to call any number of times. */
export async function confirmPayment(merchantOrderId: string): Promise<void> {
  const match = MERCHANT_ID.exec(merchantOrderId);
  if (!match) return;
  const [, kind, internalId] = match;
  if (kind === "DEP") return confirmDeposit(internalId, merchantOrderId);

  const found = await OrderRepo.findByIdempotencyKey(merchantOrderId)
    ?? (OBJECT_ID.test(internalId) ? await OrderRepo.findById(internalId, false) : null);
  if (!found) return;

  const payment = await phonePe.getStatus(merchantOrderId);
  await applyToOrder(String(found._id), merchantOrderId, payment);
}

async function applyToOrder(orderId: string, merchantOrderId: string, payment: PaymentState): Promise<void> {
  await lockOrder(orderId, async () => {
    let order = await OrderRepo.findById(orderId, false) as Record<string, unknown> | null;
    if (!order) return;
    const data = (order.paymentData ?? {}) as Record<string, unknown>;
    const confirmed = (data.confirmed ?? []) as string[];

    if (payment.state === "FAILED") {
      if (!confirmed.includes(merchantOrderId)) {
        await OrderRepo.update(orderId, { paymentData: { ...data, state: "FAILED" } });
      }
      return;
    }
    if (payment.state !== "COMPLETED" || !(payment.amount > 0)) return;

    if (!confirmed.includes(merchantOrderId)) {
      const { paidDelta: _paidDelta, ...money } =
        settle(order, { amountPaid: (Number(order.amountPaid) || 0) + payment.amount });
      order = await OrderRepo.update(orderId, {
        ...money,
        paymentMethod: "Online",
        paymentData: { ...data, state: "CONFIRMED", confirmed: [...confirmed, merchantOrderId] },
      });
      if (!order) return;
    }
    // Both are safe to repeat, so a retry repairs a half-finished one.
    await recordOnlinePayment(order, merchantOrderId, payment.amount);
    await syncOrderDebt(order);
  });
}

async function confirmDeposit(preOrderId: string, merchantOrderId: string): Promise<void> {
  const preOrder = await PreOrderRepo.findById(preOrderId);
  if (!preOrder || preOrder.depositPaid) return;

  const payment = await phonePe.getStatus(merchantOrderId);
  const deposit = Number(preOrder.depositAmount) || 0;
  if (payment.state !== "COMPLETED" || deposit <= 0 || !(payment.amount >= deposit)) return;

  await PreOrderRepo.update(preOrderId, {
    depositPaid:          true,
    depositTransactionId: payment.transactionId ?? merchantOrderId,
    depositPaidAt:        new Date(),
  });
  console.log(`[PhonePe] Deposit marked as paid for pre-order ${preOrderId}`);
}

let rechecking = false;

/** Orders saved while PhonePe could not say whether they were paid. */
export async function recheckUnconfirmed(): Promise<void> {
  if (rechecking || !phonePe.isConfigured()) return;
  rechecking = true;
  try {
    const orders = await Order.find({
      "paymentData.state": "UNCONFIRMED",
      orderDate: { $gte: new Date(Date.now() - RECHECK_WINDOW_MS) },
    }).sort({ "paymentData.checkedAt": 1, orderDate: -1 }).limit(RECHECK_LIMIT).select("idempotencyKey").lean();

    for (const order of orders as { _id: unknown; idempotencyKey?: string }[]) {
      try {
        // Longest-unchecked first, so many unpayable orders can't keep a real one waiting.
        await Order.updateOne({ _id: order._id }, { $set: { "paymentData.checkedAt": Date.now() } });
        if (order.idempotencyKey) await confirmPayment(order.idempotencyKey);
      } catch (err) {
        console.error(`[PhonePe] Recheck failed for order ${order._id}:`, err);
      }
    }
  } finally {
    rechecking = false;
  }
}
