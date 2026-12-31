import { Router } from "express";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification";
import {
  getFlags,
  updateFlags,
  getDeliveryAreas,
  addDeliveryArea,
  deleteDeliveryArea,
  updateDeliveryArea,
} from "../controllers/onlineConfigController";

const router = Router();

// Config flags
router.get("/flags", getFlags);                          // PUBLIC — customer app reads this
router.put("/flags", isVerifiedUser, isAdmin, updateFlags);       // PROTECTED

// Delivery areas
router.get("/delivery-areas", getDeliveryAreas);                              // PUBLIC
router.post("/delivery-areas", isVerifiedUser, isAdmin, addDeliveryArea);              // PROTECTED
router.delete("/delivery-areas/:id", isVerifiedUser, isAdmin, deleteDeliveryArea);     // PROTECTED
router.patch("/delivery-areas/:id", isVerifiedUser, isAdmin, updateDeliveryArea);      // PROTECTED

export default router;
