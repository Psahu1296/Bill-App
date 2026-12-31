// A payment on a customer's dues also closes their oldest unpaid orders.
import * as ledgerRepo from "../repositories/ledgerRepo";
import * as orderRepo from "../repositories/orderRepo";
import { lockOrder } from "../utils/orderLocks";
import { runExclusive } from "../utils/runExclusive";
import { paidFromDuesOf } from "./orderMoney";

const MARGIN = 0.01;
const money = (n: number) => Math.round(n * 100) / 100;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

/**
 * Marks orders paid, oldest first, until the customer's unpaid orders add up to no more than they owe.
 * Worked out from the balance, so repeating it changes nothing and a missed run is repaired by the next.
 * Dues that belong to no order (an old balance) stay counted as owed. The ledger is not touched.
 */
export const settleOldestOrders = (phone: string): Promise<void> => runExclusive(`dues:${phone}`, async () => {
  const ledger = await ledgerRepo.findByPhone(phone);
  if (!ledger) return;
  const booked = ledgerRepo.debtByOrder(ledger.transactions);
  const orders = await orderRepo.findOwing([...booked.keys()].filter(id => booked.get(id)! > MARGIN));

  // Never more than the ledger has booked for the order: a round being added is not in the dues yet.
  const unpaid = (order: Doc) =>
    Math.min(order.balanceDueOnOrder, booked.get(String(order._id))! - paidFromDuesOf(order));
  let covered = money(orders.reduce((sum, o) => sum + Math.max(0, unpaid(o)), 0) - Math.max(0, ledger.balanceDue));

  for (const { _id } of orders) {
    if (covered < MARGIN) return;
    await lockOrder(String(_id), async () => {
      const [order] = await orderRepo.findOwing([String(_id)]); // as it is now, not as listed
      if (!order) return;
      const share = money(Math.min(covered, unpaid(order)));
      if (share < MARGIN) return;
      const balanceDueOnOrder = money(order.balanceDueOnOrder - share);
      await orderRepo.update(String(_id), {
        amountPaid: money((order.amountPaid ?? 0) + share),
        paidFromDues: money(paidFromDuesOf(order) + share),
        balanceDueOnOrder,
        paymentStatus: balanceDueOnOrder > MARGIN ? "Pending" : "Paid",
      });
      covered = money(covered - share);
    });
  }
});
