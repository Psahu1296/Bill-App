import mongoose from "mongoose";
import { KitchenToken, TokenCounter } from "../models";
import type { KitchenItem } from "../services/roundRules";

const DUPLICATE_KEY = 11000;
const isDuplicateKey = (err: unknown) => (err as { code?: number })?.code === DUPLICATE_KEY;
const ORDER_STATUS = { path: "orderId", select: "orderStatus" };

// `orderPopulated`: orderId holds the order document (null when the order is gone).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toApi(doc: any, orderPopulated = false) {
  if (!doc) return null;
  const order = doc.orderId;
  return {
    _id: String(doc._id),
    dayKey: doc.dayKey as string,
    tokenNo: doc.tokenNo as number,
    clientKey: doc.clientKey as string,
    orderId: order ? String(order._id ?? order) : "",
    round: doc.round as number,
    tableNo: (doc.tableNo ?? null) as number | null,
    orderType: doc.orderType as string,
    items: (doc.items ?? []) as KitchenItem[],
    note: (doc.note ?? "") as string,
    status: doc.status as string,
    createdBy: (doc.createdBy ?? "") as string,
    cancelled: orderPopulated && (!order || order.orderStatus === "Cancelled"),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function findByClientKey(key: string) {
  const doc = await KitchenToken.findOne({ clientKey: key }).lean();
  return toApi(doc);
}

async function nextTokenNo(dayKey: string): Promise<number> {
  const bump = () => TokenCounter.findOneAndUpdate(
    { dayKey }, { $inc: { last: 1 } }, { upsert: true, new: true }
  ).lean();
  let counter;
  try {
    counter = await bump();
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    counter = await bump(); // two first tokens of a day raced the upsert
  }
  return (counter as unknown as { last: number }).last;
}

export async function create(data: {
  dayKey: string; clientKey: string; orderId: string; round: number; tableNo: number | null;
  orderType: string; items: KitchenItem[]; note: string; createdBy: string;
}) {
  const tokenNo = await nextTokenNo(data.dayKey);
  try {
    const doc = await KitchenToken.create({ ...data, tokenNo });
    return toApi(doc.toObject())!;
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    const stored = await findByClientKey(data.clientKey);
    if (!stored) throw err;
    return stored;
  }
}

export async function findByDay(dayKey: string) {
  const docs = await KitchenToken.find({ dayKey }).sort({ tokenNo: -1 }).populate(ORDER_STATUS).lean();
  return docs.map(d => toApi(d, true)!);
}

/** That day's tokens, plus any still queued that were created after `since` (waiting across midnight). */
export async function findCurrent(dayKey: string, since: Date) {
  const docs = await KitchenToken.find({ $or: [{ dayKey }, { status: "queued", createdAt: { $gte: since } }] })
    .sort({ dayKey: -1, tokenNo: -1 })
    .populate(ORDER_STATUS)
    .lean();
  return docs.map(d => toApi(d, true)!);
}

export async function setStatus(id: string, status: string) {
  if (!mongoose.isValidObjectId(id)) return null;
  const doc = await KitchenToken.findByIdAndUpdate(id, { $set: { status } }, { new: true })
    .populate(ORDER_STATUS)
    .lean();
  return toApi(doc, true);
}
