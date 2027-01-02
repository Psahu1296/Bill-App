import { Response, NextFunction } from "express";
import mongoose from "mongoose";
import createHttpError from "http-errors";
import { CashCount, MoneyEntry } from "../models";
import { saveCount } from "../services/cashCount";
import { actorOf } from "../utils/actor";
import { CustomRequest as Request } from "../types";

const LIST_LIMIT = 60;
const TEXT_MAX = 200;
const KEY_MIN = 8;
const KEY_MAX = 100;

const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, TEXT_MAX) : "");

// What the person counting gets back. Telling them the difference would let them fix the drawer to match.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const forStaff = ({ _id, at, countedBy, counted, left }: any) => ({ _id: String(_id), at, countedBy, counted, left });

export const addCashCount = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { clientKey, counted, left, paidOut = 0, paidOutFor, onlineReported = null, note } = req.body ?? {};
    if (typeof clientKey !== "string" || clientKey.length < KEY_MIN || clientKey.length > KEY_MAX) {
      return next(createHttpError(400, "Invalid request key!"));
    }
    if (!isAmount(counted)) return next(createHttpError(400, "Enter the cash you counted."));
    if (!isAmount(left) || left > counted) {
      return next(createHttpError(400, "Cash left in the drawer can't be more than the cash counted."));
    }
    if (!isAmount(paidOut)) return next(createHttpError(400, "Invalid amount paid out."));
    if (paidOut > 0 && !text(paidOutFor)) return next(createHttpError(400, "Write what the cash was paid out for."));
    if (onlineReported !== null && !isAmount(onlineReported)) return next(createHttpError(400, "Invalid online total."));

    const actor = await actorOf(req);
    const count = await saveCount({
      clientKey, counted, left, paidOut, paidOutFor: text(paidOutFor), onlineReported, note: text(note),
    }, actor.name);
    res.status(201).json({ success: true, data: actor.isAdmin ? count : forStaff(count) });
  } catch (error) {
    next(error);
  }
};

export const getCashCounts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { isAdmin } = await actorOf(req);
    const counts = await CashCount.find().sort({ at: -1 }).limit(isAdmin ? LIST_LIMIT : 1);
    res.status(200).json({ success: true, data: isAdmin ? counts : counts.map(forStaff) });
  } catch (error) {
    next(error);
  }
};

/** The money taken back in one count: deleted, cancelled or reduced after it was paid. Admin only. */
export const getTakenBack = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    if (!mongoose.isValidObjectId(id)) return next(createHttpError(400, "Invalid count ID!"));
    const entries = await MoneyEntry.find({ countId: id, kind: "taken_back" }).sort({ at: 1 });
    res.status(200).json({ success: true, data: entries });
  } catch (error) {
    next(error);
  }
};
