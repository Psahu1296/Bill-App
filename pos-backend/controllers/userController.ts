import { Response, NextFunction } from "express";
import { CustomRequest as Request } from "../types";
import createHttpError from "http-errors";
import * as userRepo from "../repositories/userRepo";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { startSession, endSession } from "../utils/session";

const MIN_PASSWORD_LENGTH = 8;
const SHORT_PASSWORD = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;

const isFilledString = (value: unknown) => typeof value === "string" && value !== "";

// Roles that can be picked on the public /register endpoint.
// "Admin" is deliberately excluded — admin accounts are provisioned directly
// in the database, never through self-registration.
const SELF_REGISTER_ROLES = ["Waiter", "Cashier"] as const;

const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, phone, email, password, role } = req.body;

    if (![name, phone, email, password, role].every(isFilledString)) {
      return next(createHttpError(400, "All fields are required!"));
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return next(createHttpError(400, SHORT_PASSWORD));
    }

    const requestedRole = String(role).trim();
    const allowedRole = SELF_REGISTER_ROLES.find(
      (r) => r.toLowerCase() === requestedRole.toLowerCase()
    );
    if (!allowedRole) {
      return next(
        createHttpError(403, `Role not allowed. Choose one of: ${SELF_REGISTER_ROLES.join(", ")}.`)
      );
    }

    if (await userRepo.findByEmail(email)) {
      return next(createHttpError(400, "User already exists!"));
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await userRepo.create({ name, phone, email, password: hashed, role: allowedRole });

    const { password: _, ...userWithoutPassword } = user as Record<string, unknown>;
    res.status(201).json({ success: true, message: "New user created!", data: userWithoutPassword });
  } catch (error) {
    next(error);
  }
};

const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = req.body;

    if (![email, password].every(isFilledString)) {
      return next(createHttpError(400, "All fields are required!"));
    }

    const user = await userRepo.findByEmail(email);
    if (!user) {
      return next(createHttpError(401, "Invalid Credentials"));
    }

    const isMatch = await bcrypt.compare(password, user.password as string);
    if (!isMatch) {
      return next(createHttpError(401, "Invalid Credentials"));
    }

    startSession(res, user._id as string);

    const { password: _, ...userWithoutPassword } = user as Record<string, unknown>;
    res.status(200).json({ success: true, message: "User login successfully!", data: userWithoutPassword });
  } catch (error) {
    next(error);
  }
};

const getUserData = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await userRepo.findByIdWithoutPassword((req.user as jwt.JwtPayload)._id);
    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

const logout = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    endSession(res);
    res.status(200).json({ success: true, message: "User logout successfully!" });
  } catch (error) {
    next(error);
  }
};

const listAccounts = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await userRepo.findAll() });
  } catch (error) {
    next(error);
  }
};

const setAccountPassword = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const { password } = req.body;

    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
      return next(createHttpError(400, SHORT_PASSWORD));
    }
    if (!(await userRepo.findById(id))) {
      return next(createHttpError(404, "Account not found!"));
    }

    await userRepo.setPassword(id, await bcrypt.hash(password, 10));
    // It ends this account's other logins; keep the admin signed in after changing their own.
    if (id === (req.user as jwt.JwtPayload)._id) startSession(res, id);
    res.status(200).json({ success: true, message: "Password changed." });
  } catch (error) {
    next(error);
  }
};

const deleteAccount = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;

    if (id === (req.user as jwt.JwtPayload)._id) {
      return next(createHttpError(400, "You cannot delete your own account."));
    }
    const user = await userRepo.findById(id);
    if (!user) {
      return next(createHttpError(404, "Account not found!"));
    }
    if (user.role === "Admin") {
      return next(createHttpError(400, "An admin account cannot be deleted."));
    }

    await userRepo.remove(id);
    res.status(200).json({ success: true, message: "Account deleted." });
  } catch (error) {
    next(error);
  }
};

export { register, login, getUserData, logout, listAccounts, setAccountPassword, deleteAccount };
