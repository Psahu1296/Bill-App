import { Request, Response, NextFunction } from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import createHttpError from "http-errors";

const MIN_LENGTH = 24;
const hash = (text: string) => createHash("sha256").update(text).digest();

/** Lets the camera watcher in with a key of its own, so no staff password sits on its PC. Off until WATCH_KEY is set. */
export const hasWatchKey = (req: Request, _res: Response, next: NextFunction) => {
  const key = process.env.WATCH_KEY ?? "";
  if (key.length < MIN_LENGTH) return next(createHttpError(404, "Not found"));
  const sent = req.headers["x-watch-key"];
  if (typeof sent !== "string" || !timingSafeEqual(hash(sent), hash(key))) return next(createHttpError(401, "Wrong key."));
  next();
};
