import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import createHttpError from "http-errors";
import * as DishRepo from "../repositories/dishRepo";
import * as OrderRepo from "../repositories/orderRepo";
import * as SettingsRepo from "../repositories/settingsRepo";
import * as TableRepo from "../repositories/tableRepo";
import { billFor, deliveryFee, priceOnlineItems } from "../services/onlineOrder";
import { MERCHANT_ID, recordOnlinePayment } from "../services/onlinePayment";
import { settle } from "../services/orderMoney";
import { PaymentState, phonePe } from "../services/phonePe";
import { RoundError } from "../services/roundRules";
import { notifEmitter } from "../utils/notificationEmitter";
import { lockOrder } from "../utils/orderLocks";
import { runExclusive } from "../utils/runExclusive";
import { isValidIndianPhone, normalizePhone } from "../utils/normalizePhone";

// ── GET /api/customer/dishes ─────────────────────────────────────────────────
export async function getPublicDishes(req: Request, res: Response, next: NextFunction) {
  try {
    const mode = req.query.mode as string;
    const all = await DishRepo.findAll();
    const available = all
      .filter(d => {
        if (!d || !d.isAvailable) return false;
        if (mode === "preorder") return d.isOnlineAvailable || (d as Record<string, unknown>).isPreorder;
        return d.isOnlineAvailable && !(d as Record<string, unknown>).isPreorder;
      })
      .map(d => {
        if (!d) return d;
        const { numberOfOrders: _n, ...pub } = d as Record<string, unknown> & { numberOfOrders: unknown };
        void _n;
        return pub;
      });
    res.json({ success: true, data: available });
  } catch (err) {
    next(err);
  }
}

// ── POST /api/customer/order ─────────────────────────────────────────────────
const ORDER_TYPES = ["dine-in", "takeaway", "delivery"];
const MAX_CUSTOMER_NAME = 80;

export async function placeCustomerOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const key = typeof req.body.idempotencyKey === "string" && req.body.idempotencyKey
      ? req.body.idempotencyKey as string
      : undefined;
    const place = () => saveCustomerOrder(req.body, key);
    const order = await (key ? runExclusive(`online:${key}`, place) : place());

    res.status(201).json({
      success: true,
      data: { _id: order._id, orderStatus: order.orderStatus },
    });
  } catch (err) {
    next(err);
  }
}

/** Saves one online order. Prices and payment are ours to decide: the caller's figures are only a claim. */
async function saveCustomerOrder(body: Request["body"], key: string | undefined): Promise<Record<string, unknown>> {
  if (key) {
    const existing = await OrderRepo.findByIdempotencyKey(key);
    if (existing) return existing;
  }

  const claimsPayment = body.paymentStatus === "Paid" || Number(body.amountPaid) > 0;
  // The customer may have paid already, so nothing about a claimed order is a reason to refuse it
  // except PhonePe saying the payment failed.
  const claimedKey = claimsPayment && key?.startsWith("TXN_") ? key : undefined;

  if (!claimedKey && !await SettingsRepo.isOnlineOrdersEnabled()) {
    throw createHttpError(503, "Online ordering is currently unavailable. Please visit us in person.");
  }

  const {
    orderType = "dine-in",
    tableNo,
    customerDetails,
    items,
    bills,
    deliveryAddress = "",
    specialInstructions = "",
    paymentMethod = "Cash",
  } = body;

  if (!customerDetails || !items || !bills) {
    throw createHttpError(400, "customerDetails, items, and bills are required");
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw createHttpError(400, "items must be a non-empty array");
  }
  let name = typeof customerDetails.name === "string" ? customerDetails.name.trim() : "";
  if (claimedKey) name = name.slice(0, MAX_CUSTOMER_NAME) || "Online customer";
  if (!name || name.length > MAX_CUSTOMER_NAME) {
    throw createHttpError(400, `Enter a name of up to ${MAX_CUSTOMER_NAME} letters.`);
  }
  const phone = normalizePhone(String(customerDetails.phone ?? ""));
  if (!claimedKey && !isValidIndianPhone(phone)) throw createHttpError(400, "Enter a valid 10-digit phone number.");
  if (!ORDER_TYPES.includes(orderType)) throw createHttpError(400, "Unknown order type");

  // A payment made for an existing order stays with that order.
  const paidFor = key?.startsWith("TXN_") ? MERCHANT_ID.exec(key)?.[2] : undefined;
  if (paidFor && /^[a-f0-9]{24}$/i.test(paidFor)) {
    throw createHttpError(400, "That payment belongs to another order.");
  }

  let payment: PaymentState | undefined;
  if (claimedKey && phonePe.isConfigured()) {
    try {
      payment = await phonePe.getStatus(claimedKey);
    } catch (err) {
      console.error(`[PhonePe] Could not check ${claimedKey}:`, err);
    }
  }
  if (payment?.state === "FAILED") throw createHttpError(400, "The payment did not go through.");
  const paid = payment?.state === "COMPLETED" && payment.amount > 0 ? payment : undefined;

  let savedItems: object[];
  let savedBills: { subtotal: number; total: number; totalWithTax: number };
  let billWarning = "";
  try {
    const priced = await priceOnlineItems(items);
    const fee = orderType === "delivery" ? await deliveryFee(String(deliveryAddress), priced.total) : 0;
    savedItems = priced.items;
    savedBills = billFor(priced.total, fee);
  } catch (err) {
    if (!(err instanceof RoundError)) throw err;
    if (!claimedKey) throw createHttpError(400, err.message);
    // It may be paid already, so it is saved as sent and flagged for the counter.
    savedItems = items;
    savedBills = {
      subtotal: Number(bills.subtotal) || 0,
      total: Number(bills.total) || 0,
      totalWithTax: Number(bills.totalWithTax ?? bills.total) || 0,
    };
    billWarning = `CHECK THE BILL: ${err.message}`;
  }

  // Resolve tableNo → ObjectId
  let tableId: string | null = null;
  if (tableNo != null) {
    const tableDoc = await TableRepo.findByTableNo(Number(tableNo));
    tableId = tableDoc ? String((tableDoc as Record<string, unknown>)._id) : null;
  }

  const instructions = [billWarning, specialInstructions || customerDetails.specialInstructions]
    .filter(Boolean).join(" ");

  let money = { amountPaid: 0, balanceDueOnOrder: savedBills.totalWithTax, paymentStatus: "Pending" };
  if (paid) {
    const { paidDelta: _paidDelta, ...settled } =
      settle({ bills: savedBills, amountPaid: 0, paymentStatus: "Pending" }, { amountPaid: paid.amount });
    money = settled;
  }

  const order = await OrderRepo.create({
    customerDetails: {
      ...customerDetails, name, phone,
      ...(instructions ? { specialInstructions: instructions } : {}),
    },
    orderStatus: "Pending",
    bills: savedBills,
    items: savedItems,
    tableId,
    paymentMethod: paid ? "Online" : paymentMethod,
    ...money,
    paymentData: claimedKey ? {
      ...(paid ? { state: "CONFIRMED", confirmed: [claimedKey] } : { state: "UNCONFIRMED" }),
      ...(billWarning ? { checkBill: true } : {}),
    } : {},
    orderType,
    deliveryAddress,
    idempotencyKey: key,
  }) as Record<string, unknown>;

  if (paid) await recordOnlinePayment(order, claimedKey!, paid.amount);

  // Notify POS admin in real-time
  notifEmitter.emit("admin", {
    type: "new_order",
    orderId: String(order._id),
    orderType,
    tableNo: tableNo ? Number(tableNo) : null,
    customerName: name,
    totalAmount: savedBills.total,
  });

  return order;
}

// ── PATCH /api/customer/order/:id/add-items ──────────────────────────────────
export async function addItemsToOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const orderId = String(req.params.id);
    if (!mongoose.isValidObjectId(orderId)) return next(createHttpError(400, "Invalid order ID"));

    const { newItems } = req.body;

    if (!Array.isArray(newItems) || newItems.length === 0) {
      return next(createHttpError(400, "newItems must be a non-empty array"));
    }

    let priced: Awaited<ReturnType<typeof priceOnlineItems>>;
    try {
      priced = await priceOnlineItems(newItems);
    } catch (err) {
      if (err instanceof RoundError) return next(createHttpError(400, err.message));
      throw err;
    }

    const result = await lockOrder(orderId, async () => {
      const existing = await OrderRepo.findById(orderId, false) as Record<string, unknown> | null;
      if (!existing) return { error: createHttpError(404, "Order not found") };

      const status = existing.orderStatus as string;
      if (status === "Completed" || status === "Cancelled") {
        return { error: createHttpError(400, "Cannot add items to a completed or cancelled order") };
      }

      const updated = await OrderRepo.appendItems(orderId, priced.items, billFor(priced.total));
      if (!updated) return { error: createHttpError(500, "Failed to update order") };
      return { existing, updated };
    });
    if ("error" in result) return next(result.error);
    const { existing, updated } = result;

    const allItems = (updated.items as Array<Record<string, unknown>>);
    const maxBatch = allItems.reduce((max, item) => Math.max(max, Number(item.batch) || 1), 1);

    notifEmitter.emit("admin", {
      type: "items_added",
      orderId,
      orderType: existing.orderType as string,
      tableNo: existing.table ? Number(existing.table) : null,
      customerName: (existing.customerDetails as Record<string, unknown>)?.name as string,
      batch: maxBatch,
      newItemsCount: newItems.length,
      totalAmount: priced.total,
    });

    res.json({ success: true, data: { _id: orderId, batch: maxBatch } });
  } catch (err) {
    next(err);
  }
}

// ── GET /api/customer/order/:id ──────────────────────────────────────────────
export async function getOrderStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) return next(createHttpError(400, "Invalid order ID"));

    const order = await OrderRepo.findById(id, false);
    if (!order) return next(createHttpError(404, "Order not found"));

    const {
      _id, orderStatus, paymentStatus, items, bills,
      orderType, createdAt,
      customerDetails,
    } = order as Record<string, unknown>;

    const safeCustomer = customerDetails
      ? { name: (customerDetails as { name?: string }).name }
      : {};

    res.json({
      success: true,
      data: { _id, orderStatus, paymentStatus, items, bills, orderType, createdAt, customerDetails: safeCustomer },
    });
  } catch (err) {
    next(err);
  }
}

// ── GET /api/customer/order/:id/stream (SSE) ─────────────────────────────────
export async function streamOrderStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) return next(createHttpError(400, "Invalid order ID"));

    const order = await OrderRepo.findById(id, false);
    if (!order) return next(createHttpError(404, "Order not found"));

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const TERMINAL = new Set(["Completed", "Cancelled"]);
    const o = order as Record<string, unknown>;
    let lastStatus        = o.orderStatus as string;
    let lastPaymentStatus = o.paymentStatus as string;
    const itemsHash = (r: Record<string, unknown>) => {
      const its = (r.items as unknown[]) ?? [];
      return `${its.length}_${(r.bills as Record<string, number>)?.totalWithTax ?? 0}`;
    };
    let lastItemsHash = itemsHash(o);

    res.write(`data: ${JSON.stringify({ orderStatus: lastStatus, paymentStatus: lastPaymentStatus })}\n\n`);

    if (TERMINAL.has(lastStatus)) {
      res.end();
      return;
    }

    const poll = setInterval(async () => {
      try {
        const latest = await OrderRepo.findById(id, false) as Record<string, unknown> | null;
        if (!latest) { clearInterval(poll); res.end(); return; }

        const newStatus  = latest.orderStatus as string;
        const newPayment = latest.paymentStatus as string;
        const newHash    = itemsHash(latest);
        const itemsUpdated = newHash !== lastItemsHash;

        if (newStatus !== lastStatus || newPayment !== lastPaymentStatus || itemsUpdated) {
          lastStatus        = newStatus;
          lastPaymentStatus = newPayment;
          lastItemsHash     = newHash;
          res.write(`data: ${JSON.stringify({
            orderStatus: newStatus,
            paymentStatus: newPayment,
            ...(itemsUpdated && { itemsUpdated: true }),
          })}\n\n`);
        }

        if (TERMINAL.has(newStatus)) {
          clearInterval(poll);
          res.end();
        }
      } catch { clearInterval(poll); res.end(); }
    }, 3000);

    const timeout = setTimeout(() => {
      clearInterval(poll);
      res.end();
    }, 10 * 60 * 1000);

    req.on("close", () => {
      clearInterval(poll);
      clearTimeout(timeout);
    });
  } catch (err) {
    next(err);
  }
}

// ── GET /api/customer/orders/:phone ─────────────────────────────────────────
export async function getCustomerOrders(req: Request, res: Response, next: NextFunction) {
  try {
    const phone = normalizePhone(String(req.params["phone"] ?? ""));
    if (!isValidIndianPhone(phone)) {
      res.status(400).json({ success: false, message: "Invalid phone number" });
      return;
    }
    const orders = await OrderRepo.findAll({ customerPhone: phone }) as Record<string, unknown>[];
    const safe = orders.map((o) => {
      // Anyone can type any phone number: no address, payment id or money details here.
      const {
        paymentData: _pd, amountPaid: _ap, balanceDueOnOrder: _bd,
        deliveryAddress: _da, idempotencyKey: _ik, customerDetails, ...pub
      } = o;
      void _pd; void _ap; void _bd; void _da; void _ik;
      return { ...pub, customerDetails: { name: (customerDetails as { name?: string } | undefined)?.name } };
    });
    res.json({ success: true, data: safe });
  } catch (err) {
    next(err);
  }
}
