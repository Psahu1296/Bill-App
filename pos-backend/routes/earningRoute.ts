// routes/earningRoutes.js
import express from "express";
import { getDailyEarnings, getPeriodEarnings, getDashboardEarningsSummary, getChartData, getEarningsRange } from "../controllers/earningController";
import { isVerifiedUser } from "../middlewares/tokenVerification";
const router = express.Router();

router.get("/daywise", isVerifiedUser, getDailyEarnings);
router.get("/dashboard", isVerifiedUser, getDashboardEarningsSummary);
router.get("/chart", isVerifiedUser, getChartData);
router.get("/range", isVerifiedUser, getEarningsRange);
router.get("/:periodType", isVerifiedUser, getPeriodEarnings);


export default router;