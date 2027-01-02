import { Request, Response, NextFunction } from "express";
import createHttpError from "http-errors";
import { entriesBetween } from "../services/watch";

const MAX_RANGE_MS = 3 * 86_400_000;

/** GET /api/watch/activity?from&to: when orders and payments were entered, for comparing with the camera. */
export const getActivity = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const from = new Date(String(req.query.from)), to = new Date(String(req.query.to));
    const range = to.getTime() - from.getTime();
    if (!(range > 0 && range <= MAX_RANGE_MS)) return next(createHttpError(400, "Give from and to, at most 3 days apart."));
    res.json({ success: true, data: await entriesBetween(from, to) });
  } catch (error) {
    next(error);
  }
};
