import { test } from "node:test";
import assert from "node:assert/strict";
import { agoLabel, balanceOf, itemsLabel, placeOf, sortOpen, notCancelled, totalDue, withOpen } from "../src/utils/order";
import { rupees } from "../src/utils/money";
import { ORDER_STATUS, ORDER_TABS } from "../src/constants/orderStatus";
import type { Order, OrderStatus } from "../src/types";

const bill = (totalWithTax: number) => ({ total: totalWithTax, totalWithTax });
const table = (tableNo: number) => ({ _id: "t", tableNo, seats: 4, status: "Booked" as const });

test("balance is never below zero", () => {
  assert.equal(balanceOf({ bills: bill(100), amountPaid: 40 }), 60);
  assert.equal(balanceOf({ bills: bill(100), amountPaid: 150 }), 0);
  assert.equal(balanceOf({ bills: bill(100), amountPaid: undefined as unknown as number }), 100);
});

test("place names the table, the parcel counter or delivery", () => {
  assert.equal(placeOf({ table: table(4), orderType: "dine-in" }), "Table 4");
  assert.equal(placeOf({ table: table(0), orderType: "takeaway" }), "Parcel");
  assert.equal(placeOf({ table: null, orderType: "takeaway" }), "Parcel");
  assert.equal(placeOf({ table: null, orderType: "delivery" }), "Delivery");
});

test("items merge across rounds but not across variants", () => {
  assert.equal(
    itemsLabel([
      { name: "Roti", variantSize: "Regular", quantity: 1 },
      { name: "Dal Fry", variantSize: "Half", quantity: 1 },
      { name: "Roti", variantSize: "Default", quantity: 1 },
      { name: "Dal Fry", variantSize: "Full", quantity: 2 },
    ]),
    "2 × Roti, 1 × Dal Fry (Half), 2 × Dal Fry (Full)",
  );
});

test("age reads in minutes, then hours, then the day", () => {
  const iso = "2026-12-31T06:30:00.000Z";
  const after = (minutes: number) => agoLabel(iso, Date.parse(iso) + minutes * 60_000);
  assert.equal(after(0.5), "now");
  assert.equal(after(12), "12 min");
  assert.equal(after(60), "1 h");
  assert.equal(after(125), "2 h 5 min");
  assert.equal(after(24 * 60), "31 Dec");
});

test("rupees keeps the sign and the decimals", () => {
  assert.equal(rupees(1234.5), "₹1,234.5");
  assert.equal(rupees(-20), "-₹20");
  assert.equal(rupees(undefined), "₹0");
});

test("every status is in exactly one step tab, or cancelled", () => {
  const steps = ORDER_TABS.filter((t) => ["new", "cooking", "ready", "done"].includes(t.id));
  for (const status of Object.keys(ORDER_STATUS) as OrderStatus[]) {
    const matches = steps.filter((t) => t.match(status)).length;
    assert.equal(matches, status === "Cancelled" ? 0 : 1, status);
  }
});

test("open orders list ready ones first, then the oldest", () => {
  const at = (orderStatus: OrderStatus, hour: number) => ({ orderStatus, orderDate: `2026-12-31T0${hour}:00:00.000Z` });
  const orders = [at("Pending", 1), at("Ready", 3), at("Cooking", 2), at("Ready", 2)];
  assert.deepEqual(sortOpen(orders), [orders[3], orders[1], orders[0], orders[2]]);
});

test("a cancelled order is not money due", () => {
  const order = (orderStatus: OrderStatus, amountPaid = 0) =>
    ({ orderStatus, amountPaid, bills: { total: 300, totalWithTax: 300 } }) as Parameters<typeof totalDue>[0][number];
  assert.equal(totalDue([order("Cancelled"), order("Cooking", 100), order("Completed", 300)]), 200);
  assert.equal(notCancelled([order("Cancelled"), order("Ready")]).length, 1);
});

test("after midnight, last night's open orders still count as due, and none twice", () => {
  const order = (_id: string, total: number) => ({ _id, bills: bill(total), amountPaid: 0, orderStatus: "In Progress" as const });
  const shown = withOpen([order("today", 50)], [order("today", 50), order("lastNight", 200)]);
  assert.deepEqual(shown.map((o) => o._id), ["today", "lastNight"]);
  assert.equal(totalDue(shown), 250);
});
