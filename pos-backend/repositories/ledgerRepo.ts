import mongoose from "mongoose";
import { ArchivedLedger, CustomerLedger } from "../models";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function compactToApi(doc: any) {
  if (!doc) return null;
  return {
    _id: String(doc._id),
    customerName: doc.customerName,
    customerPhone: doc.customerPhone,
    balanceDue: doc.balanceDue,
    creditLimit: (doc.creditLimit ?? null) as number | null,
    lastActivity: doc.lastActivity,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ledgerToApi(doc: any) {
  if (!doc) return null;
  return {
    _id: String(doc._id),
    customerName: doc.customerName,
    customerPhone: doc.customerPhone,
    balanceDue: doc.balanceDue,
    creditLimit: (doc.creditLimit ?? null) as number | null,
    lastActivity: doc.lastActivity,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    transactions: (doc.transactions ?? []).map((tx: any) => ({
      _id: String(tx._id),
      orderId: tx.orderId != null ? String(tx.orderId) : null,
      transactionType: tx.transactionType,
      amount: tx.amount,
      timestamp: tx.timestamp,
      notes: tx.notes ?? "",
    })).sort((a: Record<string, unknown>, b: Record<string, unknown>) =>
      new Date(b.timestamp as string).getTime() - new Date(a.timestamp as string).getTime()
    ),
  };
}

export async function findByPhone(phone: string) {
  const doc = await CustomerLedger.findOne({ customerPhone: phone }).lean();
  return ledgerToApi(doc);
}

export async function findAll(filters: {
  name?: string; phone?: string; status?: string;
  startDate?: string; endDate?: string;
  sortBy?: "balance" | "activity";
  compact?: boolean;
} = {}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const query: Record<string, any> = {};
  if (filters.name) query.customerName = { $regex: filters.name, $options: "i" };
  if (filters.phone) query.customerPhone = filters.phone;
  if (filters.status === "unpaid") query.balanceDue = { $gt: 0 };
  else if (filters.status === "paid") query.balanceDue = { $lte: 0 };
  if (filters.startDate || filters.endDate) {
    const txMatch: Record<string, unknown> = {};
    if (filters.startDate) txMatch.$gte = new Date(filters.startDate);
    if (filters.endDate)   txMatch.$lte = new Date(filters.endDate);
    query["transactions.timestamp"] = txMatch;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sort: Record<string, any> = filters.sortBy === "balance" ? { balanceDue: -1 } : { lastActivity: -1 };
  let q = CustomerLedger.find(query).sort(sort);
  if (filters.compact) q = q.select("-transactions") as typeof q;
  const docs = await q.lean();
  return docs.map(filters.compact ? compactToApi : ledgerToApi);
}

export async function upsertWithTransaction(data: {
  customerPhone: string;
  customerName: string;
  balanceDelta: number;
  transaction: {
    orderId?: string | null;
    transactionType: string;
    amount: number;
    notes?: string;
    timestamp?: string;
  };
}) {
  const tx = {
    orderId: data.transaction.orderId
      ? new mongoose.Types.ObjectId(data.transaction.orderId)
      : null,
    transactionType: data.transaction.transactionType,
    amount: data.transaction.amount,
    timestamp: data.transaction.timestamp ? new Date(data.transaction.timestamp) : new Date(),
    notes: data.transaction.notes ?? "",
  };

  await CustomerLedger.findOneAndUpdate(
    { customerPhone: data.customerPhone },
    {
      $set:  { customerName: data.customerName, lastActivity: tx.timestamp },
      $inc:  { balanceDue: data.balanceDelta },
      $push: { transactions: tx },
    },
    { upsert: true, new: true }
  );

  return findByPhone(data.customerPhone)!;
}

export async function createCustomer(data: { phone: string; name: string }) {
  await CustomerLedger.create({
    customerPhone: data.phone,
    customerName: data.name,
    balanceDue: 0,
    lastActivity: new Date(),
    transactions: [],
  });
  return findByPhone(data.phone)!;
}

export async function updateCustomer(phone: string, data: { name?: string; newPhone?: string }) {
  const patch: Record<string, unknown> = {};
  if (data.name) patch.customerName = data.name;
  if (data.newPhone && data.newPhone !== phone) patch.customerPhone = data.newPhone;
  if (Object.keys(patch).length) {
    await CustomerLedger.findOneAndUpdate({ customerPhone: phone }, { $set: patch });
  }
  return findByPhone(data.newPhone ?? phone);
}

/** null goes back to the default limit. A customer without dues yet gets a ledger to hold it. */
export async function setCreditLimit(phone: string, name: string, creditLimit: number | null) {
  await CustomerLedger.updateOne(
    { customerPhone: phone }, { $set: { creditLimit }, $setOnInsert: { customerName: name } }, { upsert: true }
  );
  return findByPhone(phone);
}

export async function deleteByPhone(phone: string): Promise<boolean> {
  const ledger = await CustomerLedger.findOne({ customerPhone: phone }).lean() as { _id: unknown } | null;
  if (!ledger) return false;
  // Copied first, so past earnings survive. By _id, so a retry can't copy it twice.
  await ArchivedLedger.replaceOne({ _id: ledger._id }, ledger, { upsert: true });
  await CustomerLedger.deleteOne({ _id: ledger._id });
  return true;
}

// Transaction types that ADD to the customer's balance (they owe more)
const BALANCE_INCREASE_TYPES = new Set(["full_payment_due", "balance_increased", "opening_balance"]);

/** What the ledger has booked for each order. A payment is on the whole balance, so it is not taken off here. */
export function debtByOrder(transactions: { orderId?: unknown; transactionType: string; amount: number }[]) {
  const debt = new Map<string, number>();
  for (const t of transactions) {
    if (t.orderId == null || t.transactionType === "payment_received") continue;
    const id = String(t.orderId);
    debt.set(id, (debt.get(id) ?? 0) + (BALANCE_INCREASE_TYPES.has(t.transactionType) ? t.amount : -t.amount));
  }
  return debt;
}

/** Makes this order's share of the customer's dues equal `amount`, with at most one entry. Safe to repeat. */
export async function setOrderDebt(data: { orderId: string; phone: string; name: string; amount: number; orderDate: Date | string }) {
  const [row] = await CustomerLedger.aggregate([
    { $match: { customerPhone: data.phone } },
    { $project: { tx: { $filter: { input: "$transactions", as: "t",
      cond: { $eq: ["$$t.orderId", new mongoose.Types.ObjectId(data.orderId)] } } } } },
  ]);
  const entries = (row?.tx ?? []) as { orderId: unknown; transactionType: string; amount: number }[];
  const net = debtByOrder(entries).get(data.orderId) ?? 0;
  const delta = data.amount - net;
  if (Math.abs(delta) < 0.01) return;
  const first = entries.length === 0;
  await upsertWithTransaction({
    customerPhone: data.phone,
    customerName: data.name,
    balanceDelta: delta,
    transaction: {
      orderId: data.orderId,
      transactionType: delta < 0 ? "balance_decreased" : first ? "full_payment_due" : "balance_increased",
      amount: Math.abs(delta),
      timestamp: first ? new Date(data.orderDate).toISOString() : undefined,
      notes: `Order #${data.orderId.slice(-6)}: ₹${data.amount.toFixed(2)} outstanding`,
    },
  });
}

export async function mergeLedgers(sourcePhone: string, targetPhone: string) {
  const source = await CustomerLedger.findOne({ customerPhone: sourcePhone }).lean() as Record<string, unknown> | null;
  if (!source) throw new Error(`Source ledger (${sourcePhone}) not found`);

  // Append all source transactions to target and add its balanceDue
  await CustomerLedger.findOneAndUpdate(
    { customerPhone: targetPhone },
    {
      $inc:  { balanceDue: source.balanceDue as number },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      $push: { transactions: { $each: source.transactions as any[] } },
      $set:  { lastActivity: new Date() },
    }
  );

  await CustomerLedger.findOneAndDelete({ customerPhone: sourcePhone });
  return findByPhone(targetPhone);
}

export async function getFullPaymentDueForOrder(orderId: string): Promise<{ amount: number } | null> {
  if (!mongoose.isValidObjectId(orderId)) return null;
  const doc = await CustomerLedger.findOne({
    "transactions.orderId": new mongoose.Types.ObjectId(orderId),
    "transactions.transactionType": "full_payment_due",
  }).lean();
  if (!doc) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tx = (doc as any).transactions.find(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (t: any) => String(t.orderId) === orderId && t.transactionType === "full_payment_due"
  );
  return tx ? { amount: tx.amount } : null;
}

export async function recordPayment(data: {
  customerPhone: string;
  amountPaid: number;
  orderId?: string | null;
  notes?: string;
  timestamp?: string;
}) {
  const existing = await CustomerLedger.findOne(
    { customerPhone: data.customerPhone },
    { customerName: 1 }
  ).lean() as Record<string, unknown> | null;

  return upsertWithTransaction({
    customerPhone: data.customerPhone,
    customerName: (existing?.customerName as string) ?? data.customerPhone,
    balanceDelta: -data.amountPaid,
    transaction: {
      orderId: data.orderId,
      transactionType: "payment_received",
      amount: data.amountPaid,
      notes: data.notes,
      timestamp: data.timestamp,
    },
  });
}
