import { test } from "node:test";
import assert from "node:assert/strict";
import { errorMessage, lastBatch, seen } from "../src/utils/orderGuard";
import type { Order } from "../src/types";

test("seen is the total and the amount paid on screen", () => {
  const order = { bills: { total: 100, totalWithTax: 90 }, amountPaid: 40 } as Order;
  assert.deepEqual(seen(order), { total: 90, amountPaid: 40 });
  assert.deepEqual(seen({ ...order, amountPaid: undefined as unknown as number }), { total: 90, amountPaid: 0 });
});

test("last batch is the highest round, at least 1", () => {
  assert.equal(lastBatch([]), 1);
  assert.equal(lastBatch([{}, {}]), 1);
  assert.equal(lastBatch([{ batch: 3 }, {}, { batch: 2 }]), 3);
});

test("the server's message wins over the fallback", () => {
  assert.equal(errorMessage({ response: { data: { message: "Bill changed" } } }, "Failed"), "Bill changed");
  assert.equal(errorMessage(new Error("Network Error"), "Failed"), "Failed");
  assert.equal(errorMessage(undefined, "Failed"), "Failed");
});
