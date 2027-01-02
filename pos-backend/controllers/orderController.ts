import { Response, NextFunction } from "express";
import mongoose from "mongoose";
import createHttpError from "http-errors";
import bcrypt from "bcryptjs";
import * as orderRepo from "../repositories/orderRepo";
import * as tableRepo from "../repositories/tableRepo";
import * as consumableRepo from "../repositories/consumableRepo";
import * as ledgerRepo from "../repositories/ledgerRepo";
import * as userRepo from "../repositories/userRepo";
import * as profileRepo from "../repositories/customerProfileRepo";
import { getZonedStartOfDayUtc, getZonedEndOfDayUtc } from "../utils/istDays";
import {
  createOrderWithEffects, syncConsumablesFromOrder, syncOrderDebt,
} from "../services/orderService";
import { isOpen, paidDirectly, paidFromDuesOf, settle, staleReason, totalOf, withBatches, WALK_IN_PHONE } from "../services/orderMoney";
import { assertOrderCredit } from "../services/credit";
import { logOrderMoney } from "../services/moneyLog";
import { actorOf } from "../utils/actor";
import { lockOrder, lockTable } from "../utils/orderLocks";
import { runExclusive } from "../utils/runExclusive";
import { CustomRequest as Request } from "../types";


// ── Controllers ───────────────────────────────────────────────────────────────

const IDEMPOTENCY_KEY_MIN = 8;
const IDEMPOTENCY_KEY_MAX = 100;

const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const tableIdOf = (order: Record<string, unknown>): string | null => {
  const ref = order.table;
  if (!ref) return null;
  return typeof ref === "object" ? String((ref as Record<string, unknown>)._id) : String(ref);
};

const addOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { _id, amountPaid = 0, idempotencyKey, ...orderData } = req.body;

    // With _id this is an update of an existing order.
    if (_id) {
      req.params.id = _id;
      return await updateOrderById(req, res, next);
    }

    if (!orderData.customerDetails?.name || !orderData.customerDetails?.phone) {
      return next(createHttpError(400, "Customer name and phone are required!"));
    }
    if (!isAmount(orderData.bills?.totalWithTax)) {
      return next(createHttpError(400, "Bill total is required!"));
    }
    if (!isAmount(amountPaid)) return next(createHttpError(400, "Invalid amount paid!"));

    const tableId = orderData.table;
    if (!tableId || !mongoose.isValidObjectId(tableId)) {
      return next(createHttpError(400, "Invalid Table ID in order data!"));
    }
    const table = await tableRepo.findById(tableId);
    if (!table) return next(createHttpError(404, "Table not found for order!"));

    // Namespaced so it can't clash with a Kitchen Token round's key.
    const key = typeof idempotencyKey === "string" &&
      idempotencyKey.length >= IDEMPOTENCY_KEY_MIN && idempotencyKey.length <= IDEMPOTENCY_KEY_MAX
      ? `order:${idempotencyKey}`
      : undefined;

    const create = async (current: Record<string, unknown>) => {
      if (key) {
        const stored = await orderRepo.findByIdempotencyKey(key);
        if (stored) return res.status(200).json({ success: true, message: "Order created!", data: stored });
      }
      const actor = await actorOf(req);
      await assertOrderCredit(actor, null, { ...orderData, amountPaid });
      const newOrder = await createOrderWithEffects({ ...orderData, idempotencyKey: key }, current, amountPaid);
      await logOrderMoney(null, newOrder, actor.name);
      return res.status(201).json({ success: true, message: "Order created!", data: newOrder });
    };

    if (!table.isVirtual) {
      await lockTable(String(table._id), async () => {
        const current = await tableRepo.findById(tableId);
        if (!current) return next(createHttpError(404, "Table not found for order!"));
        return create(current);
      });
    } else if (key) {
      await runExclusive(`order-key:${key}`, () => create(table));
    } else {
      await create(table);
    }
  } catch (error) {
    next(error);
  }
};

const getOrderById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    if (!id || !mongoose.isValidObjectId(id)) return next(createHttpError(400, "Invalid id!"));

    const order = await orderRepo.findById(id, true);
    if (!order) return next(createHttpError(404, "Order not found!"));
    res.status(200).json({ success: true, data: order });
  } catch (error) {
    next(error);
  }
};

const getOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { date, startDate, endDate, tableId, customerPhone, orderStatus, paymentStatus, excludeStatus, search } = req.query;

    let resolvedStart = startDate as string | undefined;
    let resolvedEnd   = endDate   as string | undefined;

    // A bare YYYY-MM-DD means that whole IST day.
    for (const d of [resolvedStart, resolvedEnd]) {
      if (d && Number.isNaN(new Date(d).getTime())) return next(createHttpError(400, "Invalid date!"));
    }
    if (resolvedStart && !resolvedStart.includes("T")) {
      resolvedStart = getZonedStartOfDayUtc(new Date(resolvedStart)).toISOString();
    }
    if (resolvedEnd && !resolvedEnd.includes("T")) {
      resolvedEnd = getZonedEndOfDayUtc(new Date(resolvedEnd)).toISOString();
    }

    // ?date=YYYY-MM-DD overrides startDate/endDate with IST day boundaries
    if (date) {
      const anchor = new Date(date as string);
      resolvedStart = getZonedStartOfDayUtc(anchor).toISOString();
      resolvedEnd   = getZonedEndOfDayUtc(anchor).toISOString();
    }

    const orders = await orderRepo.findAll({
      startDate:     resolvedStart,
      endDate:       resolvedEnd,
      tableId:       tableId       as string | undefined,
      customerPhone: customerPhone as string | undefined,
      orderStatus:   orderStatus   as string | undefined,
      paymentStatus: paymentStatus as string | undefined,
      excludeStatus: excludeStatus as string | undefined,
      search:        search        as string | undefined,
    });
    res.status(200).json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};

// Runs under the order's lock: everything is computed from the order as it is now.
const applyUpdate = async (id: string, req: Request, res: Response, next: NextFunction) => {
  const { _id: _bodyId, id: _bodyId2, expected, paidFromDues: _dues, ...updates } = req.body;

  let order = await orderRepo.findById(id, false) as Record<string, unknown> | null;
  if (!order) return next(createHttpError(404, "Order not found!"));

  const stale = staleReason(order, expected);
  if (stale) return next(createHttpError(409, stale));

  const fromDues = paidFromDuesOf(order);
  if (fromDues > 0 && updates.paymentStatus === "Refunded") {
    return next(createHttpError(409, "This order was paid from the customer's dues, so it can't be refunded here."));
  }
  const newPhone = updates.customerDetails?.phone;
  const oldPhone = (order.customerDetails as { phone?: string } | undefined)?.phone;
  const dropDues = fromDues > 0 && updates.customerDetails !== undefined && newPhone !== oldPhone;
  if (dropDues) {
    // The old customer's dues payment stays theirs; the new customer starts with only what was paid on the order.
    order = { ...order, amountPaid: paidDirectly(order), paidFromDues: 0 };
    if (updates.amountPaid !== undefined) updates.amountPaid = Math.max(0, updates.amountPaid - fromDues);
  }

  const patch: Record<string, unknown> = { ...updates, ...(dropDues && { paidFromDues: 0 }) };
  if (updates.items !== undefined) {
    patch.items = withBatches(order.items as Record<string, unknown>[], updates.items);
  }

  const completing = updates.orderStatus === "Completed" && order.orderStatus !== "Completed";
  if (dropDues || updates.bills !== undefined || updates.amountPaid !== undefined || updates.paymentStatus !== undefined || completing) {
    const { paidDelta: _paidDelta, ...money } = settle(order, updates);
    Object.assign(patch, money);
  }

  const actor = await actorOf(req);
  await assertOrderCredit(actor, order, { ...order, ...patch });

  const updatedOrder = await orderRepo.update(id, patch) as Record<string, unknown> | null;
  if (!updatedOrder) return next(createHttpError(404, "Order not found after update!"));

  await logOrderMoney(order, updatedOrder, actor.name);

  const oldCustomer = (order.customerDetails ?? {}) as { name?: string; phone?: string };
  const newCustomer = (updatedOrder.customerDetails ?? {}) as { name?: string; phone?: string };
  const orderDate = new Date(order.orderDate as Date | string);
  const phoneChanged = newCustomer.phone !== oldCustomer.phone;

  // Ledger: move the debt off the old phone, then make the current one right.
  if (phoneChanged && oldCustomer.phone) {
    await ledgerRepo.setOrderDebt({
      orderId: id, phone: oldCustomer.phone, name: oldCustomer.name as string, amount: 0, orderDate,
    });
  }
  if (
    phoneChanged ||
    updatedOrder.orderStatus !== order.orderStatus ||
    updatedOrder.amountPaid !== order.amountPaid ||
    totalOf(updatedOrder) !== totalOf(order)
  ) {
    await syncOrderDebt(updatedOrder);
  } else if (newCustomer.name !== oldCustomer.name && newCustomer.phone && newCustomer.phone !== WALK_IN_PHONE) {
    await ledgerRepo.updateCustomer(newCustomer.phone, { name: newCustomer.name });
  }

  // Auto table status. No table lock here: the lock order is table first, then order.
  const tableId = tableIdOf(order);
  if (tableId) {
    if (!isOpen(updatedOrder)) await tableRepo.freeIfCurrent(tableId, id);
    else if (!isOpen(order)) await tableRepo.bookIfFree(tableId, id);
  }

  // Save customer profile for POS dine-in orders so they appear in auto-suggest.
  if (completing && (updatedOrder.orderType as string ?? "dine-in") === "dine-in") {
    const cdName  = newCustomer.name ?? "";
    const cdPhone = newCustomer.phone ?? "";
    const isRealPhone = /^\d{10}$/.test(cdPhone);
    const isRealName  = cdName.trim().toLowerCase() !== "driver" && cdName.trim() !== "";
    if (isRealPhone && isRealName) {
      profileRepo.recordPosOrderVisit(cdPhone, cdName).catch((e) =>
        console.error("Failed to save customer profile from POS order:", e)
      );
    }
  }

  // Re-sync consumables if items changed
  if (updates.items !== undefined) {
    await consumableRepo.removeByOrderId(id);
    await syncConsumablesFromOrder(updatedOrder);
  }

  res.status(200).json({ success: true, message: "Order updated successfully!", data: updatedOrder });
};

const updateOrderById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    if (!id || !mongoose.isValidObjectId(id)) return next(createHttpError(400, "Invalid Order ID format!"));

    const { amountPaid, bills, items } = req.body;
    if (amountPaid !== undefined && !isAmount(amountPaid)) return next(createHttpError(400, "Invalid amount paid!"));
    if (bills !== undefined && !isAmount(bills?.totalWithTax)) return next(createHttpError(400, "Invalid bill total!"));
    if (items !== undefined && !Array.isArray(items)) return next(createHttpError(400, "Items must be a list!"));

    await lockOrder(String(id), () => applyUpdate(String(id), req, res, next));
  } catch (error) {
    next(error);
  }
};

const deleteOrderById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    if (!id || !mongoose.isValidObjectId(id)) return next(createHttpError(400, "Invalid Order ID!"));

    const { password } = req.body as { password?: string };
    if (!password) return next(createHttpError(400, "Password is required to delete an order."));
    const currentUser = await userRepo.findById((req.user as Record<string, unknown>)._id as string) as Record<string, unknown> | null;
    if (!currentUser) return next(createHttpError(401, "User not found."));
    const isMatch = await bcrypt.compare(password, currentUser.password as string);
    if (!isMatch) return next(createHttpError(403, "Incorrect password."));

    await lockOrder(id, async () => {
      const order = await orderRepo.findById(id, false) as Record<string, unknown> | null;
      if (!order) return next(createHttpError(404, "Order not found!"));

      const orderDate       = new Date(order.orderDate as Date | string);
      const customerDetails = order.customerDetails as Record<string, unknown>;
      const phone           = customerDetails?.phone as string;
      const name            = customerDetails?.name as string;

      // Reverse ledger
      if (phone) await ledgerRepo.setOrderDebt({ orderId: id, phone, name, amount: 0, orderDate });

      // Free the table
      const tableId = tableIdOf(order);
      if (tableId) await tableRepo.freeIfCurrent(tableId, id);

      await consumableRepo.removeByOrderId(id);
      await orderRepo.remove(id);
      await logOrderMoney(order, null, currentUser.name as string);

      res.status(200).json({ success: true, message: "Order deleted successfully!" });
    });
  } catch (error) {
    next(error);
  }
};

export { addOrder, getOrderById, getOrders, updateOrderById, deleteOrderById };
