import express from "express";
import { addRefusal, getRefusals } from "../controllers/refusalController";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification";

const router = express.Router();

router.route("/").post(isVerifiedUser, addRefusal).get(isVerifiedUser, isAdmin, getRefusals);

export default router;
