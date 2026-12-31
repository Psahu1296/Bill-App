import { Response, NextFunction } from "express";
import { CustomRequest as Request } from "../types";
import createHttpError from "http-errors";
import jwt from "jsonwebtoken";
import config from "../config/config";
import * as userRepo from "../repositories/userRepo";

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

    next();
  } catch {
    next(createHttpError(401, "Invalid Token!"));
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
