import { Request } from "express";
import jwt from "jsonwebtoken";
import config from "../config/config";

/** User id from a valid auth cookie, else null. */
export function signedInUserId(req: Request): string | null {
  try {
    const payload = jwt.verify(req.cookies?.accessToken, config.accessTokenSecret) as jwt.JwtPayload;
    return payload._id ? String(payload._id) : null;
  } catch {
    return null;
  }
}
