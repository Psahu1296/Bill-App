// The one definition of earnings: money received, computed from the records on every read.
import { ArchivedLedger, Consumable, CustomerLedger, Order } from "../models";
import { TIMEZONE } from "../utils/istDays";

export type Unit = "hour" | "day";
const FORMATS: Record<Unit, string> = { hour: "%Y-%m-%dT%H", day: "%Y-%m-%d" };
type Row = { _id: string; total: number };

/** Money received between two instants, keyed by the IST day (or hour) it counts on. */
export async function receivedBy(unit: Unit, start: Date, end: Date): Promise<Map<string, number>> {
  const range = { $gte: start, $lte: end };
  const sumBy = (date: string, amount: unknown) => ({
    $group: {
      _id: { $dateToString: { date, format: FORMATS[unit], timezone: TIMEZONE } },
      total: { $sum: amount },
    },
  });
  const ledgerPayments = [
    { $match: { "transactions.timestamp": range } },
    { $unwind: "$transactions" },
    { $match: { "transactions.transactionType": "payment_received", "transactions.timestamp": range } },
    sumBy("$transactions.timestamp", "$transactions.amount"),
  ];

  // Batch sales saved before 2027 have no paid amount. What was left unpaid went to the customer's
  // dues under the first entry's id, so it is taken off here and counts when it is collected.
  const oldEntries = await Consumable.distinct("_id", {
    consumerType: "customer", orderId: null, amountPaid: null, consumerPhone: { $ne: null }, timestamp: range,
  });
  const oldUnpaid = [
    { $match: { "transactions.orderId": { $in: oldEntries } } },
    { $unwind: "$transactions" },
    { $match: { "transactions.orderId": { $in: oldEntries }, "transactions.transactionType": "full_payment_due" } },
    sumBy("$transactions.timestamp", { $multiply: ["$transactions.amount", -1] }),
  ];

  const results: Row[][] = await Promise.all([
    Order.aggregate([
      { $match: { orderStatus: { $ne: "Cancelled" }, orderDate: range } },
      // Money that came from a dues payment counts once, on the day of that payment.
      sumBy("$orderDate", { $subtract: ["$amountPaid", { $ifNull: ["$paidFromDues", 0] }] }),
    ]),
    // Only what was sold on its own: entries synced from an order have no amountPaid,
    // and their money is already in the order.
    Consumable.aggregate([
      { $match: { consumerType: "customer", timestamp: range, $or: [{ orderId: null }, { amountPaid: { $ne: null } }] } },
      sumBy("$timestamp", { $ifNull: ["$amountPaid", { $multiply: ["$quantity", "$pricePerUnit"] }] }),
    ]),
    CustomerLedger.aggregate(ledgerPayments),
    ArchivedLedger.aggregate(ledgerPayments),
    ...(oldEntries.length ? [CustomerLedger.aggregate(oldUnpaid), ArchivedLedger.aggregate(oldUnpaid)] : []),
  ]);

  const totals = new Map<string, number>();
  for (const { _id, total } of results.flat()) totals.set(_id, (totals.get(_id) ?? 0) + total);
  return totals;
}

export async function receivedBetween(start: Date, end: Date): Promise<number> {
  return [...(await receivedBy("day", start, end)).values()].reduce((sum, v) => sum + v, 0);
}
