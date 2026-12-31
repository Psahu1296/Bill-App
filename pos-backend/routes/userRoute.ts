import express from "express";
import { register, login, getUserData, logout, listAccounts, setAccountPassword, deleteAccount } from "../controllers/userController";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification";
const router = express.Router();


// Authentication Routes
router.route("/register").post(isVerifiedUser, isAdmin, register); // staff accounts are made by an admin
router.route("/login").post(login);
router.route("/logout").post(isVerifiedUser, logout)

router.route("/").get(isVerifiedUser , getUserData);

// Account management
router.route("/accounts").get(isVerifiedUser, isAdmin, listAccounts);
router.route("/accounts/:id/password").put(isVerifiedUser, isAdmin, setAccountPassword);
router.route("/accounts/:id").delete(isVerifiedUser, isAdmin, deleteAccount);

export default router;