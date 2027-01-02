import express from "express";
import {
  getCustomerLedger,
  recordCustomerPayment,
  addDebtToLedger,
  getAllCustomerLedgers,
  createLedger,
  updateLedger,
  deleteLedger,
  mergeLedger,
  setCreditLimit,
} from "../controllers/customerLedgerController";
import { isVerifiedUser, isAdmin } from "../middlewares/tokenVerification";
const router = express.Router();

// Static routes BEFORE /:phone to avoid being swallowed by the dynamic segment
router.route("/all").get(isVerifiedUser, getAllCustomerLedgers);
router.route("/create").post(isVerifiedUser, createLedger);

router.route("/:phone")
  .get(isVerifiedUser, getCustomerLedger)
  .patch(isVerifiedUser, updateLedger)
  .delete(isVerifiedUser, isAdmin, deleteLedger);

router.route("/:phone/pay").post(isVerifiedUser, recordCustomerPayment);
router.route("/:phone/credit-limit").put(isVerifiedUser, isAdmin, setCreditLimit);
router.route("/:phone/add-debt").post(isVerifiedUser, addDebtToLedger);
router.route("/:phone/merge-into/:targetPhone").post(isVerifiedUser, isAdmin, mergeLedger); // deletes the first one

export default router;
