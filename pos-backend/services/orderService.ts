import mongoose from "mongoose";
import * as orderRepo from "../repositories/orderRepo";
import * as tableRepo from "../repositories/tableRepo";
import * as dishRepo from "../repositories/dishRepo";
import * as consumableRepo from "../repositories/consumableRepo";
import * as ledgerRepo from "../repositories/ledgerRepo";
import * as earningRepo from "../repositories/earningRepo";
import { getZonedStartOfDayUtc } from "../controllers/earningController";
import { debtOf, isOpen } from "./orderMoney";

// ── Consumable sync helper ────────────────────────────────────────────────────
const CIGARETTE_KEYWORDS = ["gold flake", "classic", "bristol", "four square", "wills", "navy cut", "cigarette"];
const GUTKA_KEYWORDS = ["gutka", "pauch", "pan masala", "pouch", "manikchand", "rajnigandha", "goa"];

const getConsumableType = (dishName: string, dishCategory?: string): "tea" | "gutka" | "cigarette" | null => {
  const n = dishName.toLowerCase();
  if (n.includes("tea") || n.includes("chai")) return "tea";
  if (CIGARETTE_KEYWORDS.some(kw => n.includes(kw))) return "cigarette";
  if (GUTKA_KEYWORDS.some(kw => n.includes(kw))) return "gutka";
  if (dishCategory === "tobacco") return "gutka";
  return null;
};

export const syncConsumablesFromOrder = async (order: Record<string, unknown>) => {
  try {
    const items: Record<string, unknown>[] = (order.items as Record<string, unknown>[]) ?? [];
    if (items.length === 0) return;

    const entries: Parameters<typeof consumableRepo.bulkCreate>[0] = [];
    for (const item of items) {
      const dishId = item.id as string;
      if (!dishId || !mongoose.isValidObjectId(dishId)) continue;
      const dish = await dishRepo.findById(dishId);
      if (!dish) continue;
      const consumableType = getConsumableType(
        (dish as Record<string, unknown>).name as string,
        (dish as Record<string, unknown>).category as string
      );
      if (!consumableType) continue;
      entries.push({
        type: consumableType,
        quantity: item.quantity as number,
        pricePerUnit: item.pricePerQuantity as number,
        consumerType: "customer",
        consumerName: ((order.customerDetails as Record<string, unknown>)?.name as string) ?? "Customer",
        orderId: order._id as string,
        timestamp: (order.orderDate instanceof Date)
          ? (order.orderDate as Date).toISOString()
          : (order.orderDate as string) ?? new Date().toISOString(),
      });
    }

    if (entries.length > 0) {
      await consumableRepo.bulkCreate(entries);
      console.log(`✅ Auto-synced ${entries.length} consumable(s) from order ${order._id}`);
    }
  } catch (err) {
    console.error("⚠️  Failed to sync consumables from order:", err);
  }
};

/** Brings the customer's dues in line with this order. */
export async function syncOrderDebt(order: Record<string, any>): Promise<void> {
  const phone = order.customerDetails?.phone as string | undefined;
  if (!phone) return;
  await ledgerRepo.setOrderDebt({
    orderId: String(order._id),
    phone,
    name: order.customerDetails?.name as string,
    amount: debtOf(order),
    orderDate: order.orderDate ?? new Date(),
  });
}

/** Books the table for this order unless another open order holds it. The caller holds the table lock. */
export async function bookTable(table: Record<string, unknown>, order: Record<string, unknown>): Promise<void> {
  if (table.isVirtual || !isOpen(order)) return;
  const orderId = String(order._id);
  if (table.currentOrder && String(table.currentOrder) !== orderId) {
    const holder = await orderRepo.findById(String(table.currentOrder), false);
    if (holder && isOpen(holder)) return;
  }
  await tableRepo.update(String(table._id), { status: "Booked", currentOrderId: orderId });
}

// Creates an order and runs everything that goes with a new order.
export async function createOrderWithEffects(
  orderData: Record<string, any>,
  table: Record<string, unknown>,
  amountPaid: number
): Promise<Record<string, unknown>> {
  const tableId = orderData.table;
  const balanceDueOnOrder = Math.max(0, orderData.bills.totalWithTax - amountPaid);

  const newOrder = await orderRepo.create({
    customerDetails: orderData.customerDetails,
    orderStatus: orderData.orderStatus ?? "Pending",
    orderDate: orderData.orderDate,
    bills: orderData.bills,
    items: orderData.items ?? [],
    tableId,
    paymentMethod: orderData.paymentMethod,
    paymentData: orderData.paymentData,
    paymentStatus: balanceDueOnOrder > 0.01 ? "Pending" : "Paid",
    amountPaid,
    balanceDueOnOrder,
    orderType: orderData.orderType,
    deliveryAddress: orderData.deliveryAddress,
    idempotencyKey: orderData.idempotencyKey,
  }) as Record<string, unknown>;

  await bookTable(table, newOrder);

  // Daily earnings
  if (amountPaid > 0) {
    try {
      const dateIso = getZonedStartOfDayUtc(
        new Date((newOrder.orderDate as Date | string | undefined) ?? new Date())
      ).toISOString();
      await earningRepo.incrementEarnings(dateIso, amountPaid);
    } catch (e) { console.error("Earnings error on addOrder:", e); }
  }

  // Ledger: the unpaid balance of a dine-in or takeaway order is owed from creation.
  try {
    await syncOrderDebt(newOrder);
  } catch (e) { console.error("Ledger error on addOrder:", e); }

  // Increment dish order counts
  try {
    const items = (newOrder.items as { id: string; quantity: number }[]) ?? [];
    if (items.length > 0) await dishRepo.incrementOrderCounts(items);
  } catch (e) { console.error("Failed to increment dish order counts:", e); }

  // Awaited (it never throws): an edit right after would otherwise count these twice.
  await syncConsumablesFromOrder(newOrder);

  return newOrder;
}

// Side effects for a Round added to an order that already exists. Pass only the
// NEW items to the consumable sync, or earlier ones get counted twice.
export async function recordAppendedRound(
  order: Record<string, unknown>,
  items: { id: string; quantity: number }[]
): Promise<void> {
  try {
    await dishRepo.incrementOrderCounts(items);
  } catch (e) { console.error("Failed to increment dish order counts:", e); }
  try {
    await syncOrderDebt(order);
  } catch (e) { console.error("Ledger error on appended round:", e); }
  await syncConsumablesFromOrder({ ...order, items });
}
