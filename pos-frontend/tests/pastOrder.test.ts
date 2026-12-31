import { test } from "node:test";
import assert from "node:assert/strict";
import { pastOrderPayload, pastOrderProblem, type PastOrderForm } from "../src/utils/pastOrder";

const form = (extra: Partial<PastOrderForm> = {}): PastOrderForm => ({
  name: "", phone: "", guests: 1, orderType: "takeaway", orderStatus: "Completed", paymentMethod: "Cash",
  tableId: "", fallbackTableId: "virtual", discount: 0, amountPaid: null, orderDate: "2026-03-05",
  lines: [{ id: "a", name: "Dal", variantSize: "Full", pricePerQuantity: 50, quantity: 2, price: 100 }],
  ...extra,
});

test("nothing owed and nobody named is a walk-in driver", () => {
  assert.equal(pastOrderProblem(form()), null);
  assert.deepEqual(pastOrderPayload(form()).customerDetails, { name: "Driver", phone: "0000000000", guests: 1 });
});

test("money still owed needs a name and a phone", () => {
  const owed = "Name and phone are needed when money is still owed";
  assert.equal(pastOrderProblem(form({ amountPaid: 40 })), owed);
  assert.equal(pastOrderProblem(form({ amountPaid: 40, name: "Ravi", phone: "98765" })), owed);
  assert.equal(pastOrderProblem(form({ amountPaid: 40, name: "Ravi", phone: "9876543210" })), null);
});

test("a half-filled customer is refused even when paid", () => {
  assert.equal(pastOrderProblem(form({ phone: "9876543210" })), "Customer name is required");
  assert.equal(pastOrderProblem(form({ name: "Ravi" })), "Valid phone number is required");
  assert.equal(pastOrderProblem(form({ lines: [] })), "Add at least one item");
  assert.equal(pastOrderProblem(form({ orderDate: "" })), "Pick the order date");
});

test("the paid amount is booked as at most the total", () => {
  const payload = pastOrderPayload(form({ discount: 10, amountPaid: 500 }));
  assert.equal(payload.amountPaid, 90);
  assert.equal(payload.paymentStatus, "Paid");
  assert.deepEqual(payload.bills, { total: 100, discount: 10, totalWithTax: 90 });
});

test("a part payment stays pending", () => {
  const payload = pastOrderPayload(form({ name: " Ravi ", phone: "9876543210", amountPaid: 40 }));
  assert.equal(payload.amountPaid, 40);
  assert.equal(payload.paymentStatus, "Pending");
  assert.equal(payload.customerDetails.name, "Ravi");
});

test("items carry no dishId, and the table falls back to the virtual one", () => {
  const payload = pastOrderPayload(form());
  assert.equal("dishId" in payload.items[0], false);
  assert.equal(payload.items[0].batch, 1);
  assert.equal(payload.table, "virtual");
  assert.equal(pastOrderPayload(form({ tableId: "t1" })).table, "t1");
});
