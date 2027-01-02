import { Router } from "express";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification";
import { getCreditSettings, saveCreditSettings, getOnlineOrdersStatus, setOnlineOrdersStatus, getDishCatalog, saveDishCatalog, patchDishCatalog } from "../controllers/settingsController";

const router = Router();

// Public — customer app checks this to decide whether to show the menu
router.get("/online-orders", getOnlineOrdersStatus);

// Admin only
router.put("/online-orders", isVerifiedUser, isAdmin, setOnlineOrdersStatus);

// Credit limit for customers without their own
router.get("/credit", isVerifiedUser, getCreditSettings);
router.put("/credit", isVerifiedUser, isAdmin, saveCreditSettings);

// Dish catalog snapshot
router.get("/dish-catalog", isVerifiedUser, getDishCatalog);
router.post("/dish-catalog", isVerifiedUser, saveDishCatalog);
router.patch("/dish-catalog", isVerifiedUser, patchDishCatalog);

export default router;
