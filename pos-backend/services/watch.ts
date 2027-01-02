// What the camera watcher compares its recordings with. Times and amounts only: no names, phones or dishes leave.
import { Consumable, KitchenToken, MoneyEntry, Order } from "../models";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;
interface Entry { at: Date; kind: "order" | "payment"; amount: number | null }

/** By the time of typing, not the order's own date: an order added the next day was not entered when it was sold. */
export async function entriesBetween(from: Date, to: Date): Promise<Entry[]> {
  const createdAt = { $gte: from, $lte: to };
  const [tokens, orders, tea, money] = await Promise.all([
    KitchenToken.find({ createdAt }).select("createdAt orderId").lean(),
    Order.find({ createdAt }).select("createdAt").lean(),
    Consumable.find({ createdAt, orderId: null, consumerType: "customer" }).select("createdAt").lean(),
    MoneyEntry.find({ at: createdAt, kind: "received" }).select("at amount").lean(),
  ]);
  // An order sent as a token is already there as that token.
  const withToken = new Set(tokens.map((t) => String(t.orderId)));
  const asOrder = (doc: Doc): Entry => ({ at: doc.createdAt, kind: "order", amount: null });
  return [
    ...tokens.map(asOrder),
    ...orders.filter((o) => !withToken.has(String(o._id))).map(asOrder),
    ...tea.map(asOrder),
    ...money.map((m): Entry => ({ at: m.at, kind: "payment", amount: m.amount })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
}
