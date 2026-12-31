/**
 * Online payment endpoints. The PhonePe calls are in services/phonePe.ts.
 */
import { Request, Response, NextFunction } from "express";
import createHttpError from "http-errors";
import * as OrderRepo from "../repositories/orderRepo";
import { confirmPayment } from "../services/onlinePayment";
import { totalOf } from "../services/orderMoney";
import { phonePe } from "../services/phonePe";

// ── POST /api/payment/phonepe/initiate ───────────────────────────────────────
export async function initiatePayment(req: Request, res: Response, next: NextFunction) {
  try {
    const { amount, orderId, customerPhone, redirectUrl } = req.body;

    if (!orderId || !redirectUrl) {
      return next(createHttpError(400, "amount, orderId, and redirectUrl are required"));
    }
    if (!phonePe.isConfigured()) {
      return next(createHttpError(503, "PhonePe is not configured on this server"));
    }

    // For an existing order the amount is what it still owes, whatever the caller says.
    let rupees = Number(amount);
    if (/^[a-f0-9]{24}$/i.test(String(orderId))) {
      const order = await OrderRepo.findById(String(orderId), false);
      rupees = order ? totalOf(order) - (Number(order.amountPaid) || 0) : 0;
      if (rupees <= 0) return next(createHttpError(400, "There is nothing to pay on this order"));
    }
    if (!Number.isFinite(rupees) || rupees <= 0) {
      return next(createHttpError(400, "amount must be a positive number"));
    }

    const merchantOrderId = `TXN_${orderId}_${Date.now()}`;
    const result = await phonePe.pay({
      merchantOrderId,
      amountPaise: Math.round(rupees * 100),
      redirectUrl,
      message: `Payment for order #${orderId}`,
      ...(customerPhone ? { customerPhone: String(customerPhone) } : {}),
    });
    if (!result.ok) return next(createHttpError(502, result.message ?? "PhonePe payment initiation failed"));

    res.json({
      success: true,
      data: {
        redirectUrl:           result.redirectUrl,
        merchantTransactionId: merchantOrderId,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ── POST /api/payment/phonepe/callback ───────────────────────────────────────
// Nothing in the body is trusted: it only names a payment to ask PhonePe about.
export async function handleCallback(req: Request, res: Response) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const payload = (body.payload ?? body) as Record<string, unknown>;
  const merchantOrderId = payload.merchantOrderId;
  try {
    if (typeof merchantOrderId === "string") await confirmPayment(merchantOrderId);
    res.status(200).json({ success: true });
  } catch (err) {
    console.error(`[PhonePe] Callback for ${merchantOrderId} failed:`, err);
    res.status(502).json({ success: false }); // PhonePe sends it again
  }
}

// ── GET /api/payment/phonepe/status/:txnId ───────────────────────────────────
export async function checkPaymentStatus(req: Request, res: Response, next: NextFunction) {
  try {
    if (!phonePe.isConfigured()) {
      return next(createHttpError(503, "PhonePe is not configured on this server"));
    }

    let data: { state: string; code?: string; message?: string };
    try {
      const { state, code, message } = await phonePe.getStatus(String(req.params.txnId));
      data = { state, code, message };
    } catch (err) {
      // "FAILED" makes the customer app drop a checkout that may be paid; "PENDING" makes it ask again.
      console.error(`[PhonePe] Could not check ${req.params.txnId}:`, err);
      data = { state: "PENDING" };
    }

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
