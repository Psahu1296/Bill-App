import { Response, NextFunction } from "express";
import { CustomRequest as Request } from "../types";
import createHttpError from "http-errors";
import jwt from "jsonwebtoken";
import config from "../config/config";
import * as userRepo from "../repositories/userRepo";
import { isOutdated, shouldRenew, startSession } from "../utils/session";

const isVerifiedUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { accessToken } = req.cookies;

    if (!accessToken) {
      return next(createHttpError(401, "Please provide token!"));
    }

    const decodeToken = jwt.verify(accessToken, config.accessTokenSecret) as jwt.JwtPayload;
    req.user = decodeToken;

    const user = await userRepo.findById(decodeToken._id);
    if (!user) {
      return next(createHttpError(401, "User does not exist!"));
    }

    if (isOutdated(decodeToken.iat ?? 0, user.passwordChangedAt)) {
      return next(createHttpError(401, "The password was changed. Please sign in again."));
    }

    if (shouldRenew(decodeToken.iat ?? 0) && !res.headersSent && req.path !== "/logout") {
      startSession(res, user._id);
    }

    next();
  } catch (error) {
    // Only a bad token means signed out. A database failure must not sign everyone out.
    if (error instanceof jwt.JsonWebTokenError) return next(createHttpError(401, "Invalid Token!"));
    next(error);
  }
};

/** Use after isVerifiedUser. The role is read from the database, so a demoted user loses access at once. */
const isAdmin = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const user = await userRepo.findById((req.user as jwt.JwtPayload)._id);
    if (user?.role !== "Admin") return next(createHttpError(403, "Only an admin can do this."));
    next();
  } catch (error) {
    next(error);
  }
};

export { isVerifiedUser, isAdmin };
