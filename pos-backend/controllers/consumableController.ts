import { Response, NextFunction } from "express";
import mongoose from "mongoose";
import createHttpError from "http-errors";
import * as consumableRepo from "../repositories/consumableRepo";
import * as ledgerRepo from "../repositories/ledgerRepo";
import { assertCredit } from "../services/credit";
import { logReceived, logTakenBack, methodOf, teaReceived, teaRef } from "../services/moneyLog";
import { actorOf } from "../utils/actor";
import { CustomRequest as Request } from "../types";
import { getZonedStartOfDayUtc, getZonedEndOfDayUtc } from "../utils/istDays";

const UNIT_PRICES: Record<string, number> = { tea: 15, gutka: 25, cigarette: 20 };

const addConsumable = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { type, quantity, pricePerUnit, consumerType, consumerName, consumerPhone, amountPaid, itemName, orderId, timestamp, paymentMethod } = req.body;

    if (!type || !quantity || !consumerType || !consumerName) {
      return next(createHttpError(400, "Missing required fields: type, quantity, consumerType, consumerName."));
    }

    const resolvedPrice     = pricePerUnit ?? UNIT_PRICES[type] ?? 0;
    const resolvedTimestamp = timestamp ? new Date(timestamp).toISOString() : new Date().toISOString();
    const totalAmount       = quantity * resolvedPrice;
    const paid              = (consumerType === "customer" && amountPaid != null)
      ? Math.max(0, Math.min(amountPaid, totalAmount))
      : totalAmount;
    const balanceDue        = totalAmount - paid;

    const actor = await actorOf(req);
    if (consumerType === "customer" && consumerPhone) await assertCredit(actor, consumerPhone, balanceDue);

    const entry = await consumableRepo.create({
      type, quantity, consumerType, consumerName,
      pricePerUnit: resolvedPrice,
      ...(consumerPhone && { consumerPhone }),
      amountPaid: paid,
      ...(itemName      && { itemName }),
      orderId: orderId != null && mongoose.isValidObjectId(orderId) ? orderId : null,
      timestamp: resolvedTimestamp,
    }) as Record<string, unknown>;
    await logReceived(teaRef(entry, actor.name), teaReceived(entry), methodOf(paymentMethod));

    if (consumerType === "customer") {
      // Record outstanding balance in customer ledger
      if (balanceDue > 0 && consumerPhone) {
        try {
          await ledgerRepo.upsertWithTransaction({
            customerPhone: consumerPhone,
            customerName: consumerName,
            balanceDelta: balanceDue,
            transaction: {
              orderId: String((entry as Record<string, unknown>)._id),
              transactionType: "full_payment_due",
              amount: balanceDue,
              timestamp: resolvedTimestamp,
              notes: `Consumable (${type}) — ₹${balanceDue.toFixed(2)} outstanding`,
            },
          });
        } catch (e) { console.error("Ledger error on addConsumable:", e); }
      }
    }

    res.status(201).json({ success: true, message: "Consumable entry added.", data: entry });
  } catch (error) {
    next(error);
  }
};

const addConsumableBatch = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { items, consumerType, consumerName, consumerPhone, amountPaid, timestamp, paymentMethod } = req.body as {
      items: { type: string; itemName?: string; quantity: number; pricePerUnit: number }[];
      consumerType: string; consumerName: string; consumerPhone?: string;
      amountPaid?: number; timestamp?: string; paymentMethod?: string;
    };

    if (!items?.length || !consumerType || !consumerName) {
      return next(createHttpError(400, "Missing required fields: items, consumerType, consumerName."));
    }

    const resolvedTimestamp = timestamp ? new Date(timestamp).toISOString() : new Date().toISOString();
    const grandTotal = items.reduce((s, i) => s + i.quantity * i.pricePerUnit, 0);
    const paid       = consumerType === "customer" && amountPaid != null
      ? Math.max(0, Math.min(amountPaid, grandTotal))
      : grandTotal;
    const balanceDue = grandTotal - paid;

    const actor = await actorOf(req);
    if (consumerType === "customer" && consumerPhone) await assertCredit(actor, consumerPhone, balanceDue);

    // The paid part is stored on the entries, filling each up to its price until it runs out.
    let unallocated = paid;
    const paidParts = items.map((item) => {
      if (consumerType !== "customer") return null;
      const part = Math.min(item.quantity * item.pricePerUnit, unallocated);
      unallocated -= part;
      return part;
    });

    // Create one consumable entry per item
    const entries = await Promise.all(
      items.map((item, index) =>
        consumableRepo.create({
          type: item.type,
          itemName: item.itemName ?? null,
          quantity: item.quantity,
          pricePerUnit: item.pricePerUnit,
          consumerType,
          consumerName,
          consumerPhone: consumerPhone ?? null,
          amountPaid: paidParts[index],
          timestamp: resolvedTimestamp,
        })
      )
    ) as Record<string, unknown>[];
    for (const entry of entries) {
      await logReceived(teaRef(entry, actor.name), teaReceived(entry), methodOf(paymentMethod));
    }

    if (consumerType === "customer") {
      // One ledger entry for the combined balance
      if (balanceDue > 0 && consumerPhone) {
        try {
          const itemSummary = items.map((i) => i.itemName ?? i.type).join(", ");
          await ledgerRepo.upsertWithTransaction({
            customerPhone: consumerPhone,
            customerName: consumerName,
            balanceDelta: balanceDue,
            transaction: {
              orderId: String((entries[0] as Record<string, unknown>)._id),
              transactionType: "full_payment_due",
              amount: balanceDue,
              timestamp: resolvedTimestamp,
              notes: `Consumables (${itemSummary}) — ₹${balanceDue.toFixed(2)} outstanding`,
            },
          });
        } catch (e) { console.error("Ledger error on addConsumableBatch:", e); }
      }
    }

    res.status(201).json({ success: true, message: "Consumable entries added.", data: entries });
  } catch (error) {
    next(error);
  }
};

const getAllConsumables = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { type, consumerType, startDate, endDate, date } = req.query as Record<string, string>;

    const filters: Parameters<typeof consumableRepo.findAll>[0] = {};
    if (type)         filters.type         = type;
    if (consumerType) filters.consumerType = consumerType;

    if (date) {
      const d = new Date(date);
      filters.startDate = getZonedStartOfDayUtc(d);
      filters.endDate   = getZonedEndOfDayUtc(d);
    } else {
      if (startDate) filters.startDate = getZonedStartOfDayUtc(new Date(startDate));
      if (endDate)   filters.endDate   = getZonedEndOfDayUtc(new Date(endDate));
    }

    res.status(200).json({ success: true, data: await consumableRepo.findAll(filters) });
  } catch (error) {
    next(error);
  }
};

const getDailySummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dateQuery = req.query.date ? new Date(req.query.date as string) : new Date();
    const startDate = getZonedStartOfDayUtc(dateQuery);
    const endDate   = getZonedEndOfDayUtc(dateQuery);

    const raw = await consumableRepo.dailySummary(startDate, endDate);

    const types = ["tea", "gutka", "cigarette", "snack"] as const;
    type SummaryEntry = { totalSold: number; totalRevenue: number; staffConsumed: number; ownerConsumed: number; wastedValue: number };
    const summary: Record<string, SummaryEntry> = {};
    for (const t of types) {
      summary[t] = { totalSold: 0, totalRevenue: 0, staffConsumed: 0, ownerConsumed: 0, wastedValue: 0 };
    }

    for (const row of raw) {
      if (!summary[row.type]) continue;
      if (row.consumerType === "customer") {
        summary[row.type].totalSold    += row.totalQty;
        summary[row.type].totalRevenue += row.totalRevenue;
      } else if (row.consumerType === "staff") {
        summary[row.type].staffConsumed += row.totalQty;
        summary[row.type].wastedValue   += row.totalQty * (UNIT_PRICES[row.type] ?? 0);
      } else if (row.consumerType === "owner") {
        summary[row.type].ownerConsumed += row.totalQty;
        summary[row.type].wastedValue   += row.totalQty * (UNIT_PRICES[row.type] ?? 0);
      }
    }

    res.status(200).json({ success: true, data: { date: dateQuery.toISOString().split("T")[0], summary } });
  } catch (error) {
    next(error);
  }
};

const updateConsumable = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    if (!id || !mongoose.isValidObjectId(id)) {
      return next(createHttpError(400, "Invalid Consumable ID format."));
    }
    const { _id, __v, ...updates } = req.body;
    const before = await consumableRepo.findById(id) as Record<string, unknown> | null;
    const entry = await consumableRepo.update(id, updates) as Record<string, unknown> | null;
    if (!before || !entry) return next(createHttpError(404, "Consumable entry not found."));
    const change = teaReceived(entry) - teaReceived(before);
    const ref = teaRef(entry, (await actorOf(req)).name);
    await (change > 0 ? logReceived(ref, change, "cash") : logTakenBack(ref, -change, "cash"));
    res.status(200).json({ success: true, message: "Entry updated.", data: entry });
  } catch (error) {
    next(error);
  }
};

const deleteConsumable = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    if (!id || !mongoose.isValidObjectId(id)) {
      return next(createHttpError(400, "Invalid Consumable ID format."));
    }
    const entry = await consumableRepo.remove(id) as Record<string, unknown> | null;
    if (!entry) return next(createHttpError(404, "Consumable entry not found."));
    await logTakenBack(teaRef(entry, (await actorOf(req)).name), teaReceived(entry), "cash");

    res.status(200).json({ success: true, message: "Entry deleted.", data: entry });
  } catch (error) {
    next(error);
  }
};

export { addConsumable, addConsumableBatch, getAllConsumables, getDailySummary, updateConsumable, deleteConsumable };
