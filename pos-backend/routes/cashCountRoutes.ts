import express from "express";
import { addCashCount, getCashCounts, getTakenBack } from "../controllers/cashCountController";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification";

const router = express.Router();

router.route("/").get(isVerifiedUser, getCashCounts).post(isVerifiedUser, addCashCount);
router.get("/:id/taken-back", isVerifiedUser, isAdmin, getTakenBack);

export default router;
