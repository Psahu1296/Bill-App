import express from "express";
import { createKitchenToken, getKitchenTokens, updateKitchenToken } from "../controllers/kitchenTokenController";
import { isVerifiedUser } from "../middlewares/tokenVerification";
const router = express.Router();

router.route("/").post(isVerifiedUser, createKitchenToken);
router.route("/").get(isVerifiedUser, getKitchenTokens);
router.route("/:id").patch(isVerifiedUser, updateKitchenToken);

export default router;
