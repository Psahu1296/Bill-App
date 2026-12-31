import { test } from "node:test";
import assert from "node:assert/strict";
import { debtOf, settle, staleReason, WALK_IN_PHONE } from "../services/orderMoney";

const base = {
  orderStatus: "In Progress", paymentStatus: "Pending", amountPaid: 0, orderType: "dine-in",
  bills: { total: 100, totalWithTax: 100 }, items: [{ id: "a", batch: 2 }],
  customerDetails: { phone: "9999999999" },
};

test("a part payment stays Pending", () => {
  const r = settle(base, { amountPaid: 40, paymentStatus: "Paid" });
  assert.deepEqual(r, { amountPaid: 40, balanceDueOnOrder: 60, paymentStatus: "Pending", paidDelta: 40 });
});

test("a discount with payment uses the new bill", () => {
  const r = settle(base, { amountPaid: 90, bills: { total: 100, totalWithTax: 90 } });
  assert.equal(r.balanceDueOnOrder, 0);
  assert.equal(r.paymentStatus, "Paid");
});

test("a refund returns the money", () => {
  const r = settle({ ...base, amountPaid: 100, paymentStatus: "Paid" }, { paymentStatus: "Refunded" });
  assert.deepEqual(r, { amountPaid: 0, balanceDueOnOrder: 100, paymentStatus: "Refunded", paidDelta: -100 });
  const part = settle({ ...base, amountPaid: 40, paymentStatus: "Pending" }, { paymentStatus: "Refunded" });
  assert.deepEqual(part, { amountPaid: 0, balanceDueOnOrder: 100, paymentStatus: "Refunded", paidDelta: -40 });
});

test("completing a delivery collects the cash", () => {
  const r = settle({ ...base, orderType: "delivery" }, { orderStatus: "Completed" });
  assert.equal(r.amountPaid, 100);
  assert.equal(r.paymentStatus, "Paid");
});

test("an old screen is refused on total, paid or batch", () => {
  assert.match(staleReason(base, { total: 80 })!, /bill is now/);
  assert.match(staleReason(base, { amountPaid: 50 })!, /already paid/);
  assert.match(staleReason(base, { batch: 1 })!, /More dishes/);
  assert.equal(staleReason(base, { total: 100, amountPaid: 0, batch: 2 }), null);
});

test("no expected skips the check", () => {
  assert.equal(staleReason(base), null);
});

test("an open walk-in table is not a debt yet", () => {
  assert.equal(debtOf({ ...base, customerDetails: { phone: WALK_IN_PHONE } }), 0);
});

test("a completed unpaid walk-in order is a debt", () => {
  assert.equal(debtOf({ ...base, orderStatus: "Completed", customerDetails: { phone: WALK_IN_PHONE } }), 100);
});
