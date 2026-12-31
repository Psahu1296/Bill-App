import { Response, NextFunction } from "express";
import mongoose from "mongoose";
import createHttpError from "http-errors";
import * as orderRepo from "../repositories/orderRepo";
import * as tableRepo from "../repositories/tableRepo";
import * as dishRepo from "../repositories/dishRepo";
import * as userRepo from "../repositories/userRepo";
import * as kitchenTokenRepo from "../repositories/kitchenTokenRepo";
import { createOrderWithEffects, recordAppendedRound } from "../services/orderService";
import { buildRound, istDayKey, RoundDish, RoundError, RoundLineInput } from "../services/roundRules";
import { runExclusive } from "../utils/runExclusive";
import { notifEmitter } from "../utils/notificationEmitter";
import { CustomRequest as Request } from "../types";

const CLIENT_KEY_MIN = 8;
const CLIENT_KEY_MAX = 100;
const NOTE_MAX = 200;
const STATUSES = ["queued", "done"];
// Same walk-in default as NewOrderModal; another name with this phone would create a customer profile.
const WALK_IN = { name: "Driver", phone: "0000000000", guests: 1 };

type Order = Record<string, unknown>;

const totalOf = (order: Order | null) =>
  ((order?.bills as Record<string, unknown> | undefined)?.totalWithTax as number) ?? 0;

const notify = (orderId: string, tokenNo: number | undefined, tableNo: number | null) =>
  notifEmitter.emit("admin", { type: "kitchen_token", orderId, tokenNo, tableNo });

const placeRound = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { clientKey, tableId, lines, note: rawNote } = req.body;
    if (typeof clientKey !== "string" || clientKey.length < CLIENT_KEY_MIN || clientKey.length > CLIENT_KEY_MAX) {
      return next(createHttpError(400, "Invalid request key!"));
    }
    const note = typeof rawNote === "string" ? rawNote.trim() : "";
    if (note.length > NOTE_MAX) return next(createHttpError(400, `Note is too long (limit ${NOTE_MAX}).`));

    // A retry must never cook twice.
    const stored = await kitchenTokenRepo.findByClientKey(clientKey);
    if (stored) {
      const storedOrder = await orderRepo.findById(stored.orderId);
      return res.status(200).json({ success: true, data: {
        token: stored, orderId: stored.orderId, orderTotal: totalOf(storedOrder), round: stored.round,
      } });
    }

    if (!tableId || !mongoose.isValidObjectId(tableId)) return next(createHttpError(400, "Invalid Table ID!"));
    const table = await tableRepo.findById(tableId);
    if (!table) return next(createHttpError(404, "Table not found!"));

    const dishIds: string[] = (Array.isArray(lines) ? lines : [])
      .map((line: RoundLineInput) => line?.dishId)
      .filter((id): id is string => typeof id === "string");
    const dishes = await dishRepo.findByIds(dishIds);
    // Set when the order was saved but token creation failed last time. A dish that sold out
    // since then must not block the retry: that order already exists.
    let order = await orderRepo.findByRoundKey(clientKey);
    const alreadySaved = order !== null;
    const round = buildRound(lines, new Map(dishes.map(d =>
      [d._id, { ...d, isAvailable: d.isAvailable || alreadySaved } as RoundDish])), clientKey);

    const isVirtual = Boolean(table.isVirtual);

    if (!order) {
      if (!isVirtual && table.currentOrder) {
        order = await orderRepo.appendRound(String(table.currentOrder), round.items, round.total, clientKey);
        if (order) await recordAppendedRound(order, round.items);
      }
      if (!order) {
        order = await createOrderWithEffects({
          customerDetails: { ...WALK_IN },
          orderStatus: "In Progress",
          bills: { total: round.total, totalWithTax: round.total },
          items: round.items,
          table: tableId,
          paymentMethod: "Cash",
          paymentStatus: "Pending",
          orderType: isVirtual ? "takeaway" : "dine-in",
          idempotencyKey: clientKey,
        }, table, 0);
      }
    }

    const orderId = String(order._id);
    const orderItems = order.items as { roundKey?: string; batch?: number }[];
    const batch = Number(orderItems.find(item => item.roundKey === clientKey)?.batch) || 1;
    const tableNo = isVirtual ? null : (table.tableNo as number);

    let token = null;
    if (round.kitchenItems.length > 0) {
      const user = await userRepo.findById((req.user as Record<string, unknown>)._id as string);
      token = await kitchenTokenRepo.create({
        dayKey: istDayKey(new Date()),
        clientKey,
        orderId,
        round: batch,
        tableNo,
        orderType: order.orderType as string,
        items: round.kitchenItems,
        note,
        createdBy: user?.name ?? "",
      });
    }

    notify(orderId, token?.tokenNo, tableNo);
    res.status(201).json({ success: true, data: { token, orderId, orderTotal: totalOf(order), round: batch } });
  } catch (error) {
    if (error instanceof RoundError) return next(createHttpError(400, error.message));
    next(error);
  }
};

// One round at a time per table: otherwise a double send, or two first rounds for a free table, opens two bills.
const createKitchenToken = (req: Request, res: Response, next: NextFunction) =>
  runExclusive(String(req.body?.tableId), () => placeRound(req, res, next));

const getKitchenTokens = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { date } = req.query;
    if (date !== undefined && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
      return next(createHttpError(400, "Date must be YYYY-MM-DD!"));
    }
    const tokens = await kitchenTokenRepo.findByDay(date ?? istDayKey(new Date()));
    res.status(200).json({ success: true, data: tokens });
  } catch (error) {
    next(error);
  }
};

const updateKitchenToken = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status } = req.body;
    if (!STATUSES.includes(status)) return next(createHttpError(400, "Status must be queued or done!"));
    const token = await kitchenTokenRepo.setStatus(req.params.id as string, status);
    if (!token) return next(createHttpError(404, "Token not found!"));
    notify(token.orderId, token.tokenNo, token.tableNo);
    res.status(200).json({ success: true, data: token });
  } catch (error) {
    next(error);
  }
};

export { createKitchenToken, getKitchenTokens, updateKitchenToken };
