import { Request, Response, NextFunction } from "express";
import createHttpError from "http-errors";
import * as DishRequestRepo from "../repositories/dishRequestRepo";
import * as PreOrderRepo from "../repositories/preOrderRepo";
import { phonePe } from "../services/phonePe";
import { notifEmitter } from "../utils/notificationEmitter";

// ── PUBLIC: GET /api/requests/dish/available ────────────────────────────────
export async function getAvailableDishRequests(_req: Request, res: Response, next: NextFunction) {
  try {
    const availableDishes = [
      {
        _id: "64a000000000000000000001",
        dishName: "Afghani Chicken",
        description: "Creamy, mildly spiced chicken roasted in tandoor.",
        image: "https://images.unsplash.com/photo-1599487405270-b072482cb4cd?auto=format&fit=crop&w=500&q=60"
      },
      {
        _id: "64a000000000000000000002",
        dishName: "Mutton Rogan Josh",
        description: "Aromatic Kashmiri mutton curry.",
        image: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=500&q=60"
      },
      {
        _id: "64a000000000000000000003",
        dishName: "Butter Naan Combo",
        description: "Soft butter naan served with rich gravy.",
        image: "https://images.unsplash.com/photo-1626779848529-57788da20067?auto=format&fit=crop&w=500&q=60"
      }
    ];
    res.json({ success: true, data: availableDishes });
  } catch (err) { next(err); }
}

// ── PUBLIC: POST /api/requests/dish ─────────────────────────────────────────
export async function submitDishRequest(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { customerName, customerPhone, dishName, description } =
      req.body as {
        customerName?: string;
        customerPhone?: string;
        dishName?: string;
        description?: string;
      };

    if (!customerName?.trim())
      return res
        .status(400)
        .json({ success: false, message: "customerName is required" });
    if (!customerPhone?.trim())
      return res
        .status(400)
        .json({ success: false, message: "customerPhone is required" });
    if (!dishName?.trim())
      return res
        .status(400)
        .json({ success: false, message: "dishName is required" });

    const data = await DishRequestRepo.create({
      customerName:  customerName.trim(),
      customerPhone: customerPhone.trim(),
      dishName:      dishName.trim(),
      description:   description?.trim() ?? "",
    });

    notifEmitter.emit("admin", {
      type:         "dish_request",
      requestId:    data._id as string,
      customerName: customerName.trim(),
      dishName:     dishName.trim(),
    });

    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ── ADMIN: GET /api/requests/dish ────────────────────────────────────────────
export async function getDishRequests(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { status, startDate, endDate } = req.query as Record<string, string>;
    const filters: Parameters<typeof DishRequestRepo.findAll>[0] = {};
    if (status) filters.status = status;
    if (startDate) filters.startDate = new Date(startDate);
    if (endDate)   filters.endDate   = new Date(endDate);

    const data = await DishRequestRepo.findAll(filters);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ── ADMIN: PATCH /api/requests/dish/:id ─────────────────────────────────────
export async function updateDishRequest(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const id = req.params.id as string;
    const { status, adminNote } = req.body as {
      status?: string;
      adminNote?: string;
    };

    const VALID_STATUSES = ["pending", "noted", "added", "rejected"];
    if (status && !VALID_STATUSES.includes(status))
      return next(createHttpError(400, `status must be one of: ${VALID_STATUSES.join(", ")}`));

    const data = await DishRequestRepo.update(id, { status, adminNote });
    if (!data) return next(createHttpError(404, "Dish request not found"));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ── ADMIN: DELETE /api/requests/dish/:id ─────────────────────────────────────
export async function deleteDishRequest(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const id = req.params.id as string;
    const data = await DishRequestRepo.remove(id);
    if (!data) return next(createHttpError(404, "Dish request not found"));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ── PUBLIC: POST /api/requests/preorder ──────────────────────────────────────
export async function submitPreOrder(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const {
      customerName,
      customerPhone,
      scheduledFor,
      items,
      guestCount,
      orderType,
      deliveryAddress,
      specialInstructions,
      estimatedTotal,
    } = req.body as {
      customerName?: string;
      customerPhone?: string;
      scheduledFor?: string;
      items?: {
        id?: string;
        name: string;
        variantSize?: string;
        pricePerQuantity?: number;
        quantity: number;
        price?: number;
      }[];
      guestCount?: number;
      orderType?: string;
      deliveryAddress?: string;
      specialInstructions?: string;
      estimatedTotal?: number;
    };

    if (!customerName?.trim())
      return res
        .status(400)
        .json({ success: false, message: "customerName is required" });
    if (!customerPhone?.trim())
      return res
        .status(400)
        .json({ success: false, message: "customerPhone is required" });
    if (!scheduledFor)
      return res
        .status(400)
        .json({ success: false, message: "scheduledFor is required" });
    if (!Array.isArray(items) || items.length === 0)
      return res
        .status(400)
        .json({ success: false, message: "At least one item is required" });

    const scheduled = new Date(scheduledFor);
    if (isNaN(scheduled.getTime()))
      return res
        .status(400)
        .json({ success: false, message: "scheduledFor must be a valid date" });
    if (scheduled < new Date())
      return res
        .status(400)
        .json({ success: false, message: "scheduledFor must be in the future" });

    const data = await PreOrderRepo.create({
      customerName:        customerName.trim(),
      customerPhone:       customerPhone.trim(),
      scheduledFor:        scheduled,
      items,
      guestCount:          guestCount ?? 1,
      orderType:           orderType ?? "dine-in",
      deliveryAddress:     deliveryAddress ?? "",
      specialInstructions: specialInstructions ?? "",
      estimatedTotal:      estimatedTotal ?? 0,
    });

    notifEmitter.emit("admin", {
      type:         "pre_order",
      requestId:    data._id as string,
      customerName: customerName.trim(),
      scheduledFor: scheduled.toISOString(),
    });

    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ── PUBLIC: GET /api/requests/preorder/by-phone/:phone ───────────────────────
export async function getCustomerPreOrders(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const phone = req.params.phone as string;
    if (!phone?.trim())
      return next(createHttpError(400, "phone is required"));

    // Anyone can type any phone number: no name, address or notes here.
    const data = (await PreOrderRepo.findByPhone(phone.trim())).map((p) => {
      const { _id, scheduledFor, items, guestCount, orderType, status, estimatedTotal, depositAmount, depositPaid, createdAt } = p!;
      return { _id, scheduledFor, items, guestCount, orderType, status, estimatedTotal, depositAmount, depositPaid, createdAt };
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ── PUBLIC: POST /api/requests/preorder/:id/pay-deposit ──────────────────────
export async function initiateDepositPayment(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const id = req.params.id as string;
    const body = req.body as { redirectUrl?: string; returnUrl?: string };
    const resolvedUrl = body.returnUrl || body.redirectUrl;

    if (!resolvedUrl?.trim())
      return next(createHttpError(400, "redirectUrl or returnUrl is required"));

    if (!phonePe.isConfigured())
      return next(createHttpError(503, "PhonePe is not configured on this server"));

    const preOrder = await PreOrderRepo.findById(id);
    if (!preOrder) return next(createHttpError(404, "Pre-order not found"));

    const estimatedTotal = (preOrder.estimatedTotal as number) ?? 0;
    if (estimatedTotal <= 0)
      return next(
        createHttpError(400, "Set an estimated total before paying a deposit")
      );

    const depositAmount   = Math.round(estimatedTotal / 2);
    const merchantOrderId = `DEP_${id}_${Date.now()}`;

    const result = await phonePe.pay({
      merchantOrderId,
      amountPaise:   depositAmount * 100,
      redirectUrl:   resolvedUrl,
      message:       `Advance deposit for pre-order`,
      customerPhone: String(preOrder.customerPhone),
    });
    if (!result.ok) return next(createHttpError(502, result.message ?? "PhonePe initiation failed"));

    // Persist the depositAmount so callback can record it
    await PreOrderRepo.update(id, { depositAmount });

    res.json({
      success: true,
      data: {
        redirectUrl:           result.redirectUrl,
        merchantTransactionId: merchantOrderId,
        depositAmount,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ── ADMIN: GET /api/requests/preorder ────────────────────────────────────────
export async function getPreOrders(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { status, date, startDate, endDate } = req.query as Record<
      string,
      string
    >;
    const filters: Parameters<typeof PreOrderRepo.findAll>[0] = {};
    if (status) filters.status = status;
    if (date) {
      const d = new Date(date);
      const nextDay = new Date(d);
      nextDay.setDate(nextDay.getDate() + 1);
      filters.startDate = d;
      filters.endDate   = nextDay;
    } else {
      if (startDate) filters.startDate = new Date(startDate);
      if (endDate)   filters.endDate   = new Date(endDate);
    }

    const data = await PreOrderRepo.findAll(filters);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ── ADMIN: PATCH /api/requests/preorder/:id ──────────────────────────────────
export async function updatePreOrder(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const id = req.params.id as string;
    const { status, adminNote, estimatedAmount, depositAmount, depositPaid } = req.body as {
      status?: string;
      adminNote?: string;
      estimatedAmount?: number;
      depositAmount?: number;
      depositPaid?: boolean;
    };

    const VALID_STATUSES = ["pending", "confirmed", "cancelled", "completed"];
    if (status && !VALID_STATUSES.includes(status))
      return next(
        createHttpError(400, `status must be one of: ${VALID_STATUSES.join(", ")}`)
      );

    const data = await PreOrderRepo.update(id, {
      status,
      adminNote,
      estimatedAmount,
      depositAmount,
      depositPaid,
    });
    if (!data) return next(createHttpError(404, "Pre-order not found"));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ── ADMIN: DELETE /api/requests/preorder/:id ─────────────────────────────────
export async function deletePreOrder(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const id = req.params.id as string;
    const data = await PreOrderRepo.remove(id);
    if (!data) return next(createHttpError(404, "Pre-order not found"));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
