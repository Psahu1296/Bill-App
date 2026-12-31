import { test } from "node:test";
import assert from "node:assert/strict";
import { billOf, extraCharge } from "../src/utils/bill";
import { upiLink } from "../src/utils/upi";
import {
  buildOrderEdit, countOf, dishChanges, editReducer, EMPTY_DRAFT, isDirty, lockReason, menuRoute, type Draft, type DraftAction,
} from "../src/utils/orderEdit";
import type { CartItem, Dish, Order } from "../src/types";

const line = (id: string, quantity: number, extra: Partial<CartItem> = {}): CartItem =>
  ({ id, name: id, variantSize: "Full", pricePerQuantity: 50, quantity, price: 50 * quantity, batch: 1, ...extra });
const dish = (id: string) => ({ _id: id, name: id }) as Dish;
const FULL = { size: "Full", price: 60 };
const order = (items: CartItem[], bills: Partial<Order["bills"]> = {}) =>
  ({ _id: "o1", items, amountPaid: 20, bills: { total: 100, totalWithTax: 100, ...bills } }) as Order;
const loaded = (saved: Order) => editReducer(EMPTY_DRAFT, { type: "load", order: saved });
const run = (draft: Draft, ...actions: DraftAction[]) => actions.reduce(editReducer, draft);
const add = (id: string, qty = 1): DraftAction => ({ type: "add", dish: dish(id), variant: FULL, qty });

test("discount comes off before rounding to 10", () => {
  assert.deepEqual(billOf(237, 0, false), { total: 237, totalWithTax: 237 });
  assert.deepEqual(billOf(237, 20, false), { total: 237, discount: 20, totalWithTax: 217 });
  assert.deepEqual(billOf(237, 20, true), { total: 237, discount: 20, roundOff: 3, totalWithTax: 220 });
  assert.deepEqual(billOf(232, 0, true), { total: 232, roundOff: -2, totalWithTax: 230 });
  assert.deepEqual(billOf(230, 0, true), { total: 230, totalWithTax: 230 });
});

test("a discount above the total makes a bill of 0, never below", () => {
  assert.deepEqual(billOf(100, 150, false), { total: 100, discount: 150, totalWithTax: 0 });
  assert.equal("discount" in billOf(100, 0, false), false);
});

test("a typed discount is kept between 0 and the subtotal", () => {
  const draft = loaded(order([line("a", 2)]));
  assert.equal(run(draft, { type: "discount", value: 500 }).discount, 100);
  assert.equal(run(draft, { type: "discount", value: -5 }).discount, 0);
});

test("a dish added again raises the last line of that dish and size", () => {
  const saved = order([line("a", 1, { batch: 1 }), line("a", 2, { batch: 2 }), line("a", 1, { variantSize: "Half" })]);
  const lines = run(loaded(saved), add("a", 3)).lines;
  assert.deepEqual(lines.map((l) => l.quantity), [1, 5, 1]);
  assert.equal(lines[1].batch, 2);
  assert.equal(lines[1].price, 250);
  assert.equal(lines[0], saved.items[0]);
});

test("a new dish is a line without a round, under the plain dish id", () => {
  const added = run(loaded(order([line("a", 1)])), add("b", 2)).lines[1];
  assert.deepEqual(added, { id: "b", name: "b", variantSize: "Full", pricePerQuantity: 60, quantity: 2, price: 120 });
});

test("a line saved by the old menu screen is still the same dish", () => {
  const draft = run(loaded(order([line("a_Full", 1)])), add("a"));
  assert.equal(draft.lines.length, 1);
  assert.equal(countOf(draft.lines, "a", "Full"), 2);
});

test("quantity 0 removes only that line", () => {
  const draft = run(loaded(order([line("a", 1, { batch: 1 }), line("a", 1, { batch: 2 })])), { type: "setQuantity", index: 0, quantity: 0 });
  assert.deepEqual(draft.lines.map((l) => l.batch), [2]);
});

test("changes are noticed, and undoing them is not a change", () => {
  const draft = loaded(order([line("a", 2)]));
  assert.equal(isDirty(draft), false);
  assert.deepEqual(dishChanges(draft), { added: false, changed: false });
  const more = run(draft, add("a"));
  assert.equal(isDirty(more), true);
  assert.deepEqual(dishChanges(more), { added: true, changed: true });
  assert.equal(isDirty(run(more, { type: "setQuantity", index: 0, quantity: 2 })), false);
  assert.deepEqual(dishChanges(run(draft, { type: "setQuantity", index: 0, quantity: 1 })), { added: false, changed: true });
  const cheaper = run(draft, { type: "discount", value: 10 });
  assert.equal(isDirty(cheaper), true);
  assert.equal(dishChanges(cheaper).changed, false);
});

test("saved discount and round off are carried into the edit", () => {
  const draft = loaded(order([line("a", 2)], { discount: 7, roundOff: -3 }));
  assert.equal(draft.discount, 7);
  assert.equal(draft.roundToTen, true);
  assert.equal(isDirty(draft), false);
});

test("the payload keeps every field and says what was on screen", () => {
  const item = { ...line("a", 2, { batch: 3 }), roundKey: "k" };
  const saved = order([item]);
  const payload = buildOrderEdit(saved, run(loaded(saved), add("b")));
  assert.deepEqual(Object.keys(payload), ["items", "bills", "expected"]);
  assert.equal(payload.items[0], item);
  assert.deepEqual(payload.bills, { total: 160, totalWithTax: 160 });
  assert.deepEqual(payload.expected, { total: 100, amountPaid: 20, batch: 3 });
});

test("paid and cancelled orders are closed", () => {
  assert.ok(lockReason({ orderStatus: "Completed", paymentStatus: "Paid" }));
  assert.ok(lockReason({ orderStatus: "Cancelled", paymentStatus: "Pending" }));
  assert.equal(lockReason({ orderStatus: "Completed", paymentStatus: "Pending" }), null);
});

test("the old menu address leads on, keeping the rest of the query", () => {
  assert.equal(menuRoute(new URLSearchParams("")), "/quick-order");
  assert.equal(menuRoute(new URLSearchParams("orderId=abc")), "/orders/abc/edit");
  assert.equal(menuRoute(new URLSearchParams("table=t1")), "/quick-order?table=t1");
});

test("a delivery fee stays on the bill when the dishes change, however often it is saved", () => {
  const saved = order([line("a", 2)], { total: 140, totalWithTax: 140 });
  assert.equal(extraCharge(saved), 40);
  const first = buildOrderEdit(saved, run(loaded(saved), add("b")));
  assert.deepEqual(first.bills, { total: 200, totalWithTax: 200 });
  const again = { ...saved, items: first.items, bills: first.bills };
  assert.equal(extraCharge(again), 40);
  assert.equal(buildOrderEdit(again, run(loaded(again), { type: "discount", value: 10 })).bills.totalWithTax, 190);
});

test("an ordinary order has no extra charge, discounted or in paise", () => {
  assert.equal(extraCharge(order([line("a", 2)], { discount: 20, totalWithTax: 80 })), 0);
  assert.equal(extraCharge(order([line("a", 1, { price: 100.5 })])), 0);
});

test("the UPI link carries the payee, the exact amount and the order", () => {
  assert.equal(
    upiLink({ upiId: "x@ybl", name: "Sahu Dhaba", amount: 1127, note: "Order ab12" }),
    "upi://pay?pa=x@ybl&pn=Sahu%20Dhaba&am=1127.00&cu=INR&tn=Order%20ab12",
  );
});
