import { Response, NextFunction } from "express";
import createHttpError from "http-errors";
import { Refusal, REFUSAL_REASONS } from "../models";
import { actorOf } from "../utils/actor";
import { dayRangeFilter } from "../utils/istDays";
import { CustomRequest as Request } from "../types";

const TEXT_MAX = 200;
const PEOPLE_MAX = 200;
const LIST_LIMIT = 1000;
const KEY_MIN = 8;
const KEY_MAX = 100;
const DUPLICATE = 11000;

const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, TEXT_MAX) : "");
const isDay = (value: unknown) => value === undefined || (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)));

/** POST /api/refusals: a customer left without being served. Anyone at the counter can record it. */
export const addRefusal = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { clientKey, reason, people = 1 } = req.body ?? {};
    const wanted = text(req.body?.wanted), note = text(req.body?.note);
    if (typeof clientKey !== "string" || clientKey.length < KEY_MIN || clientKey.length > KEY_MAX) {
      return next(createHttpError(400, "Invalid request key!"));
    }
    if (!REFUSAL_REASONS.includes(reason)) return next(createHttpError(400, "Choose a reason."));
    if (reason === "dish_finished" && !wanted) return next(createHttpError(400, "Write which dish was finished."));
    if (reason === "other" && !note) return next(createHttpError(400, "Write the reason."));
    if (!Number.isInteger(people) || people < 1 || people > PEOPLE_MAX) return next(createHttpError(400, "Invalid number of people."));

    const { name } = await actorOf(req);
    await Refusal.create({ clientKey, reason, wanted, people, note, by: name }).catch((error) => {
      if (error?.code !== DUPLICATE) throw error; // a resend of one already saved
    });
    res.status(201).json({ success: true });
  } catch (error) {
    next(error);
  }
};

/** GET /api/refusals?startDate&endDate. Admin only. */
export const getRefusals = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { startDate, endDate } = req.query;
    if (!isDay(startDate) || !isDay(endDate)) return next(createHttpError(400, "Invalid date."));
    const refusals = await Refusal.find(dayRangeFilter("createdAt", startDate as string, endDate as string)).sort({ createdAt: -1 }).limit(LIST_LIMIT);
    res.json({ success: true, data: refusals });
  } catch (error) {
    next(error);
  }
};
