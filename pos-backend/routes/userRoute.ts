import express from "express";
import { register, login, getUserData, logout } from "../controllers/userController";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification";
const router = express.Router();


// Authentication Routes
router.route("/register").post(isVerifiedUser, isAdmin, register); // staff accounts are made by an admin
router.route("/login").post(login);
router.route("/logout").post(isVerifiedUser, logout)

router.route("/").get(isVerifiedUser , getUserData);

export default router;