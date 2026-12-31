import { CookieOptions, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config/config";

export const SESSION_DAYS = 14;
export const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;
const COOKIE_NAME = "accessToken";

// Clearing must use the same options as setting: from another site (app://) the
// browser drops a clearing header without sameSite=none and secure.
function cookieOptions(): CookieOptions {
  const isProduction = config.nodeEnv === "production";
  return { httpOnly: true, sameSite: isProduction ? "none" : "lax", secure: isProduction };
}

export function startSession(res: Response, userId: string) {
  const token = jwt.sign({ _id: userId }, config.accessTokenSecret, { expiresIn: `${SESSION_DAYS}d` });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
}

export function endSession(res: Response) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

/** A login from before the last password change is refused. `iat` has whole seconds only. */
export function isOutdated(iatSeconds: number, passwordChangedAt: Date | null) {
  return !!passwordChangedAt && iatSeconds < Math.floor(passwordChangedAt.getTime() / 1000);
}

/** A session older than a day gets a fresh one, so staff in daily use stay signed in. */
export function shouldRenew(iatSeconds: number, now = Date.now()) {
  return now - iatSeconds * 1000 > RENEW_AFTER_MS;
}
