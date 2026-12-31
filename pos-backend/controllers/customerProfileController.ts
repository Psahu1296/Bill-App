import { Request, Response, NextFunction } from "express";
import * as ProfileRepo from "../repositories/customerProfileRepo";
import { CustomerLedger } from "../models";
import { normalizePhone } from "../utils/normalizePhone";
import { contains } from "../utils/searchText";

const LIST_LIMIT = 100;

// GET /api/profiles/search?name=... — PROTECTED POS. All digits: matches part of a phone number instead.
// Also accepts ?phone=<10-digit> for exact-match phone lookup (returns at most 1 result).
// Returns a merged list of customer_profiles + customer_ledger so that
// ledger-only customers (older records without a profile) are never lost.
export async function searchCustomerProfiles(req: Request, res: Response, next: NextFunction) {
  try {
    const name  = String(req.query["name"]  ?? "").trim();
    const phone = String(req.query["phone"] ?? "").trim();

    // Exact phone lookup — used for the "is this number already registered?" check
    if (phone) {
      type LedgerHit = { customerPhone: string; customerName: string; balanceDue?: number } | null;
      const [profileDoc, ledgerDoc] = await Promise.all([
        ProfileRepo.getProfile(phone),
        CustomerLedger.findOne(
          { customerPhone: phone },
          { customerPhone: 1, customerName: 1, balanceDue: 1 }
        ).lean() as unknown as LedgerHit,
      ]);

      if (profileDoc) {
        return res.json({ success: true, data: [{ ...profileDoc, balanceDue: ledgerDoc?.balanceDue ?? 0, isLedgerOnly: false }] });
      }
      if (ledgerDoc) {
        return res.json({ success: true, data: [{
          phone: ledgerDoc.customerPhone,
          name: ledgerDoc.customerName,
          preferredArea: "", totalOrders: 0, lastOrderedAt: null,
          balanceDue: ledgerDoc.balanceDue ?? 0, isLedgerOnly: true,
          createdAt: null, updatedAt: null,
        }] });
      }
      return res.json({ success: true, data: [] });
    }

    const matching = (nameField: string, phoneField: string) =>
      !name ? {} : { [/^\d+$/.test(name) ? phoneField : nameField]: contains(name) };
    const ledgerFilter = matching("customerName", "customerPhone");
    const ledgerFields = { customerPhone: 1, customerName: 1, balanceDue: 1, lastActivity: 1 };
    type LedgerRow = { customerPhone: string; customerName: string; balanceDue?: number; lastActivity?: Date };

    const [recentProfiles, topLedgers, duesAgg] = await Promise.all([
      ProfileRepo.searchProfiles(matching("name", "phone"), LIST_LIMIT),
      // Those who owe the most come first, so the limit never hides a due.
      CustomerLedger.find(ledgerFilter, ledgerFields)
        .sort({ balanceDue: -1, lastActivity: -1 })
        .limit(LIST_LIMIT)
        .lean() as unknown as LedgerRow[],
      // Totals over ALL matching ledgers, not only the listed ones.
      CustomerLedger.aggregate([
        { $match: { ...ledgerFilter, balanceDue: { $gt: 0 } } },
        { $group: { _id: null, count: { $sum: 1 }, totalAmount: { $sum: "$balanceDue" } } },
      ]),
    ]);

    // Each list may miss the other half of a customer in the other one.
    const profilePhones = new Set(recentProfiles.map((p) => p.phone));
    const ledgerPhones = new Set(topLedgers.map((l) => l.customerPhone));
    const [otherProfiles, otherLedgers] = await Promise.all([
      ProfileRepo.searchProfiles({ phone: { $in: [...ledgerPhones].filter((p) => !profilePhones.has(p)) } }, LIST_LIMIT),
      CustomerLedger.find(
        { customerPhone: { $in: [...profilePhones].filter((p) => !ledgerPhones.has(p)) } },
        ledgerFields,
      ).lean() as unknown as LedgerRow[],
    ]);
    const profiles = [...recentProfiles, ...otherProfiles];
    const ledgerDocs = [...topLedgers, ...otherLedgers];

    // Merge: phone is the dedup key.
    // Profiles are source of truth; ledger fills in balance and adds ledger-only entries.
    const merged = new Map<string, Record<string, unknown>>();

    for (const p of profiles) {
      merged.set(p.phone, { ...p, balanceDue: 0, isLedgerOnly: false });
    }

    for (const l of ledgerDocs) {
      const lPhone = l.customerPhone;
      if (merged.has(lPhone)) {
        (merged.get(lPhone) as Record<string, unknown>).balanceDue = l.balanceDue ?? 0;
      } else {
        merged.set(lPhone, {
          phone: lPhone,
          name: l.customerName,
          preferredArea: "",
          totalOrders: 0,
          lastOrderedAt: l.lastActivity ?? null,
          balanceDue: l.balanceDue ?? 0,
          isLedgerOnly: true,
          createdAt: null,
          updatedAt: null,
        });
      }
    }

    const data = Array.from(merged.values()).sort((a, b) => {
      const balanceDiff = ((b.balanceDue as number) ?? 0) - ((a.balanceDue as number) ?? 0);
      if (balanceDiff !== 0) return balanceDiff;
      return ((a.name as string) ?? "").localeCompare((b.name as string) ?? "");
    });

    const summary = {
      totalOutstanding: duesAgg[0]?.totalAmount ?? 0,
      withDues: duesAgg[0]?.count ?? 0,
    };

    res.json({ success: true, data, summary });
  } catch (err) {
    next(err);
  }
}

// GET /api/customer/profile/:phone — PUBLIC
export async function getCustomerProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const phone = normalizePhone(String(req.params["phone"] ?? ""));
    if (phone.length < 10) {
      res.status(400).json({ success: false, message: "Invalid phone number" });
      return;
    }
    const data = await ProfileRepo.getProfile(phone);
    res.json({ success: true, data: data ?? null });
  } catch (err) {
    next(err);
  }
}

// POST /api/customer/profile — PUBLIC
export async function upsertCustomerProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const { phone, name, preferredArea } = req.body as {
      phone?: string;
      name?: string;
      preferredArea?: string;
    };

    if (!phone || normalizePhone(phone).length < 10) {
      res.status(400).json({ success: false, message: "A valid 10-digit phone number is required" });
      return;
    }
    if (!name?.trim()) {
      res.status(400).json({ success: false, message: "name is required" });
      return;
    }

    const data = await ProfileRepo.upsertProfile({
      phone,
      name,
      preferred_area: preferredArea,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/customer/profile/:phone — PUBLIC
export async function updateCustomerProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const phone = normalizePhone(String(req.params["phone"] ?? ""));
    if (phone.length < 10) {
      res.status(400).json({ success: false, message: "Invalid phone number" });
      return;
    }

    const { name, preferredArea } = req.body as {
      name?: string;
      preferredArea?: string;
    };

    const data = await ProfileRepo.updateProfile(phone, {
      name,
      preferred_area: preferredArea,
    });

    if (!data) {
      res.status(404).json({ success: false, message: "Profile not found" });
      return;
    }
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
