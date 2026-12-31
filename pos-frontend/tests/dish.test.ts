import { test } from "node:test";
import assert from "node:assert/strict";
import { withPrice } from "../src/utils/dish";

const single = [{ size: "Regular", price: 20 }];
const two = [
  { size: "Half", price: 90, onlinePrice: 110 },
  { size: "Full", price: 160, markedPrice: 200 },
];

test("changes a single price", () => {
  assert.deepEqual(withPrice(single, "Regular", 25), { variants: [{ size: "Regular", price: 25 }] });
});

test("changes one of many and keeps the rest", () => {
  assert.deepEqual(withPrice(two, "Half", 100), {
    variants: [{ size: "Half", price: 100, onlinePrice: 110 }, two[1]],
  });
});

test("refuses a price at or above the old price", () => {
  const error = "Offer price must stay below the old price";
  assert.deepEqual(withPrice(two, "Full", 200), { error });
  assert.deepEqual(withPrice(two, "Full", 250), { error });
});

test("refuses a negative price, NaN and an unknown size", () => {
  assert.ok("error" in withPrice(single, "Regular", -1));
  assert.ok("error" in withPrice(single, "Regular", NaN));
  assert.ok("error" in withPrice(single, "Full", 30));
});

test("does not change its input", () => {
  const before = structuredClone(two);
  withPrice(two, "Half", 95);
  assert.deepEqual(two, before);
});
