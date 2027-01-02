import { Response, NextFunction } from "express";
import { CustomRequest as Request } from "../types";
import mongoose from "mongoose";
import createHttpError from "http-errors";
import * as ledgerRepo from "../repositories/ledgerRepo";
import { settleOldestOrders } from "../services/dues";
import { assertCredit, isLimit } from "../services/credit";
import { logReceived, methodInNote, methodOf } from "../services/moneyLog";
import { WALK_IN_PHONE } from "../services/orderMoney";
import { actorOf } from "../utils/actor";

const getCustomerLedger = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const phone = req.params.phone as string;
    if (!phone) return next(createHttpError(400, "Phone number is required."));

    const ledger = await ledgerRepo.findByPhone(phone);
    if (!ledger) return next(createHttpError(404, "Customer not found in ledger!"));

    res.status(200).json({ success: true, data: ledger });
  } catch (error) {
    next(error);
  }
};

const recordCustomerPayment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const phone = req.params.phone as string;
    const { amountPaid, orderId, notes, date, method } = req.body;

    if (!phone || amountPaid === undefined || amountPaid <= 0) {
      return next(createHttpError(400, "Phone and valid amountPaid are required."));
    }

    const ledger = await ledgerRepo.findByPhone(phone);
    if (!ledger) return next(createHttpError(404, "Customer not found in ledger to record payment!"));

    if (amountPaid > ledger.balanceDue + 0.01) {
      return next(createHttpError(400,
        `Amount exceeds outstanding balance. Max payable: ₹${ledger.balanceDue.toFixed(2)}`));
    }

    const updated = await ledgerRepo.recordPayment({
      customerPhone: phone,
      amountPaid,
      orderId: orderId != null && mongoose.isValidObjectId(orderId) ? orderId : null,
      notes: notes || `Payment received for Order #${orderId ?? "N/A"}`,
      timestamp: date || undefined,
    });

    const { name: by } = await actorOf(req);
    await logReceived(
      { source: "dues", refId: phone, label: `Dues, ${ledger.customerName}`, by, forDate: date || undefined },
      amountPaid, methodOf(method ?? methodInNote(notes)),
    );

    // The payment is saved: an error here must not make staff enter it again. The next payment repairs it.
    try { await settleOldestOrders(phone); }
    catch (e) { console.error("Could not mark orders paid from dues:", e); }

    res.status(200).json({ success: true, message: "Payment recorded successfully!", data: updated });
  } catch (error) {
    next(error);
  }
};

const addDebtToLedger = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const phone = req.params.phone as string;
    const { amountDue, orderId, customerName, notes, date } = req.body;

    if (!phone || amountDue === undefined || amountDue <= 0) {
      return next(createHttpError(400, "Phone and valid amountDue are required."));
    }

    await assertCredit(await actorOf(req), phone, amountDue);

    const ledger = await ledgerRepo.upsertWithTransaction({
      customerPhone: phone,
      customerName: customerName || phone,
      balanceDelta: amountDue,
      transaction: {
        orderId: orderId != null && mongoose.isValidObjectId(orderId) ? orderId : null,
        transactionType: "full_payment_due",
        amount: amountDue,
        notes: notes || `Remaining balance for Order #${orderId ?? "N/A"}`,
        timestamp: date || undefined,
      },
    });

    res.status(200).json({ success: true, message: "Debt added to ledger.", data: ledger });
  } catch (error) {
    next(error);
  }
};

const getAllCustomerLedgers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, search, phone, status, startDate, endDate, hasBalance, sortBy } = req.query;
    // search is an alias for name; hasBalance=true is a shorthand for status=unpaid + sort by balance
    const resolvedName   = (search ?? name) as string | undefined;
    const resolvedStatus = hasBalance === "true" ? "unpaid" : (status as string | undefined);
    const resolvedSortBy = (hasBalance === "true" || sortBy === "balance") ? "balance" : "activity";
    const compact        = hasBalance === "true";

    const ledgers = await ledgerRepo.findAll({
      name:      resolvedName,
      phone:     phone      as string | undefined,
      status:    resolvedStatus,
      startDate: startDate  as string | undefined,
      endDate:   endDate    as string | undefined,
      sortBy:    resolvedSortBy,
      compact,
    });
    res.status(200).json({ success: true, data: ledgers });
  } catch (error) {
    next(error);
  }
};

const createLedger = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { customerName, customerPhone, initialBalance = 0, notes } = req.body;
    if (!customerName || !customerPhone) {
      return next(createHttpError(400, "Customer name and phone are required."));
    }

    const existing = await ledgerRepo.findByPhone(customerPhone);
    if (existing) {
      return next(createHttpError(409, `Customer with phone ${customerPhone} already exists in ledger.`));
    }

    let ledger;
    if (initialBalance > 0) {
      await assertCredit(await actorOf(req), customerPhone, initialBalance);
      ledger = await ledgerRepo.upsertWithTransaction({
        customerPhone,
        customerName,
        balanceDelta: initialBalance,
        transaction: {
          transactionType: "full_payment_due",
          amount: initialBalance,
          notes: notes || `Manual entry — ₹${Number(initialBalance).toFixed(2)} outstanding`,
        },
      });
    } else {
      ledger = await ledgerRepo.createCustomer({ phone: customerPhone, name: customerName });
    }

    res.status(201).json({ success: true, message: "Ledger entry created.", data: ledger });
  } catch (error) {
    next(error);
  }
};

const updateLedger = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const phone = req.params.phone as string;
    const { customerName, customerPhone: newPhone } = req.body;

    if (!customerName && !newPhone) {
      return next(createHttpError(400, "Provide customerName or customerPhone to update."));
    }

    const existing = await ledgerRepo.findByPhone(phone);
    if (!existing) return next(createHttpError(404, "Customer not found in ledger."));

    if (newPhone && newPhone !== phone) {
      const conflict = await ledgerRepo.findByPhone(newPhone);
      if (conflict) return next(createHttpError(409, `Phone ${newPhone} is already used by another customer.`));
    }

    const updated = await ledgerRepo.updateCustomer(phone, {
      name: customerName,
      newPhone: newPhone !== phone ? newPhone : undefined,
    });
    if (!updated) return next(createHttpError(404, "Customer not found after update."));

    res.status(200).json({ success: true, message: "Customer updated.", data: updated });
  } catch (error) {
    next(error);
  }
};

const setCreditLimit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const phone = req.params.phone as string;
    const { limit, customerName } = req.body ?? {};
    if (phone === WALK_IN_PHONE) return next(createHttpError(400, "Walk-ins share one account, so they have no limit of their own."));
    if (!isLimit(limit)) return next(createHttpError(400, "The limit must be an amount, or empty for the default."));
    const ledger = await ledgerRepo.setCreditLimit(phone, customerName || phone, limit);
    res.status(200).json({ success: true, message: "Credit limit saved.", data: ledger });
  } catch (error) {
    next(error);
  }
};

const mergeLedger = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sourcePhone = req.params.phone as string;
    const targetPhone = req.params.targetPhone as string;

    if (!sourcePhone || !targetPhone) {
      return next(createHttpError(400, "Source and target phone numbers are required."));
    }
    if (sourcePhone === targetPhone) {
      return next(createHttpError(400, "Source and target cannot be the same ledger."));
    }

    const source = await ledgerRepo.findByPhone(sourcePhone);
    if (!source) return next(createHttpError(404, "Source ledger not found."));

    const target = await ledgerRepo.findByPhone(targetPhone);
    if (!target) return next(createHttpError(404, "Target ledger not found."));

    const merged = await ledgerRepo.mergeLedgers(sourcePhone, targetPhone);
    res.status(200).json({
      success: true,
      message: `Merged "${source.customerName}" into "${target.customerName}".`,
      data: merged,
    });
  } catch (error) {
    next(error);
  }
};

const deleteLedger = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const phone = req.params.phone as string;
    if (!phone) return next(createHttpError(400, "Phone number is required."));

    const existing = await ledgerRepo.findByPhone(phone);
    if (!existing) return next(createHttpError(404, "Customer not found in ledger."));

    await ledgerRepo.deleteByPhone(phone);
    res.status(200).json({ success: true, message: "Ledger entry deleted." });
  } catch (error) {
    next(error);
  }
};

export { getCustomerLedger, recordCustomerPayment, addDebtToLedger, getAllCustomerLedgers, createLedger, updateLedger, deleteLedger, mergeLedger, setCreditLimit };
