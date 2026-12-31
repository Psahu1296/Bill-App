import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRound, istDayKey, RoundDish, RoundError } from "../services/roundRules";

const dish = (over: Partial<RoundDish> & { _id: string; name: string }): RoundDish => ({
  category: "main", isAvailable: true, variants: [{ size: "Full", price: 100 }], ...over,
});
const dishes = new Map(
  [
    dish({ _id: "d1", name: "Dal", variants: [{ size: "Half", price: 60 }, { size: "Full", price: 100, markedPrice: 120 }] }),
    dish({ _id: "d2", name: "Gutka", category: "Other", variants: [{ size: "Full", price: 10 }] }),
    dish({ _id: "d3", name: "Paneer", isAvailable: false }),
  ].map(d => [d._id, d])
);
const build = (lines: unknown[]) => buildRound(lines as never, dishes, "key-12345");
const fails = (lines: unknown[]) => assert.throws(() => build(lines), RoundError);

test("price comes from the dish, never the client", () => {
  const r = build([{ dishId: "d1", variantSize: "Full", quantity: 2, price: 1 }]);
  assert.equal(r.total, 200);
  assert.deepEqual(r.items[0], { id: "d1", name: "Dal", variantSize: "Full", pricePerQuantity: 100,
    markedPricePerQuantity: 120, quantity: 2, price: 200, batch: 1, roundKey: "key-12345" });
  assert.equal("markedPricePerQuantity" in build([{ dishId: "d1", variantSize: "Half", quantity: 1 }]).items[0], false);
});

test("rejects unknown and unavailable dishes, bad variants", () => {
  fails([{ dishId: "nope", variantSize: "Full", quantity: 1 }]);
  fails([{ dishId: "d3", variantSize: "Full", quantity: 1 }]);
  fails([{ dishId: "d1", variantSize: "Jumbo", quantity: 1 }]);
});

test("rejects bad quantities and line counts", () => {
  for (const quantity of [0, 1.5, 201]) fails([{ dishId: "d1", variantSize: "Full", quantity }]);
  fails([]);
  fails(Array.from({ length: 61 }, () => ({ dishId: "d1", variantSize: "Full", quantity: 1 })));
});

test("merges duplicate dish and variant", () => {
  const line = { dishId: "d1", variantSize: "Full", quantity: 2 };
  const r = build([line, { ...line, quantity: 3 }]);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].quantity, 5);
  assert.equal(r.total, 500);
  assert.equal(r.kitchenItems[0].quantity, 5);
});

test("category other is billed but not sent to the kitchen", () => {
  const r = build([{ dishId: "d2", variantSize: "Full", quantity: 3 }]);
  assert.equal(r.total, 30);
  assert.equal(r.items.length, 1);
  assert.deepEqual(r.kitchenItems, []);
});

test("custom item", () => {
  const r = build([{ name: "  Extra onion ", price: 20, quantity: 2 }]);
  assert.equal(r.items[0].id, "custom-key-12345-0");
  assert.equal(r.items[0].name, "Extra onion");
  assert.equal(r.total, 40);
  assert.deepEqual(r.kitchenItems, [{ name: "Extra onion", quantity: 2 }]);
  fails([{ name: " ", price: 1, quantity: 1 }]);
  fails([{ name: "x", price: -1, quantity: 1 }]);
  fails([{ name: "x", price: Infinity, quantity: 1 }]);
});

test("istDayKey rolls over at IST midnight", () => {
  assert.equal(istDayKey(new Date("2026-03-10T18:29:00Z")), "2026-03-10");
  assert.equal(istDayKey(new Date("2026-03-10T18:30:00Z")), "2026-03-11");
});
