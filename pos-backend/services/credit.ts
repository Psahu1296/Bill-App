// Who may owe how much. An admin can go over a limit; nobody else can.
import createHttpError from "http-errors";
import * as ledgerRepo from "../repositories/ledgerRepo";
import * as settingsRepo from "../repositories/settingsRepo";
import { debtOf, WALK_IN_PHONE } from "./orderMoney";
import type { Actor } from "../utils/actor";

const SETTING = "credit_default_limit";
const NO_LIMIT = "none";
const MARGIN = 0.01;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

export const isLimit = (value: unknown): value is number | null =>
  value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);

/** The limit for a customer without one of their own. null = credit is not limited. */
export async function getDefaultLimit(): Promise<number | null> {
  const value = await settingsRepo.getSetting(SETTING);
  return value === null || value === NO_LIMIT ? null : Number(value);
}

export const setDefaultLimit = (limit: number | null) =>
  settingsRepo.setSetting(SETTING, limit === null ? NO_LIMIT : String(limit));

/** Refuses credit that takes the customer over their limit. `replaces` names the order whose present dues the amount stands in for. */
export async function assertCredit(actor: Actor, phone: string, adding: number, replaces = { orderId: "" }): Promise<void> {
  if (adding <= MARGIN || actor.isAdmin) return;
  const ledger = await ledgerRepo.findByPhone(phone);
  const fallback = await getDefaultLimit();

  if (phone === WALK_IN_PHONE) {
    if (fallback === null) return;
    throw createHttpError(403, "Take the full payment, or add the customer's name and phone to give credit.");
  }
  const limit: number | null = ledger?.creditLimit ?? fallback;
  if (limit === null) return;

  const booked = replaces.orderId ? ledgerRepo.debtByOrder(ledger?.transactions ?? []).get(replaces.orderId) ?? 0 : 0;
  const owed = (ledger?.balanceDue ?? 0) - booked;
  if (owed + adding <= limit + MARGIN) return;
  throw createHttpError(403, limit === 0
    ? "This customer can't take credit. Take the full payment or ask the owner."
    : `Credit limit is ₹${limit} and ₹${Math.max(0, owed)} is already owed. Take more now or ask the owner.`);
}

/** The same check for an order. An open order is not credit yet; closing it unpaid is. */
export async function assertOrderCredit(actor: Actor, before: Doc | null, after: Doc): Promise<void> {
  const creditOf = (order: Doc) => (order.orderStatus === "Completed" ? debtOf(order) : 0);
  const phone = after.customerDetails?.phone;
  const credit = creditOf(after);
  const had = before && before.customerDetails?.phone === phone ? creditOf(before) : 0;
  if (!phone || credit - had <= MARGIN) return;
  await assertCredit(actor, phone, credit, { orderId: before ? String(before._id) : "" });
}
