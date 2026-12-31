import { test } from "node:test";
import assert from "node:assert/strict";
import { isLow, restockQty, usageLabel } from "../src/components/inventory/stock";

const item = (over: Partial<Parameters<typeof restockQty>[0]> = {}) => ({
  trackingMode: "order-linked" as const,
  consumptionRate: 0.2,
  dailyUnitRate: 10,
  prediction: { daysRemaining: 2, restockFor7Days: 15, restockFor14Days: null },
  ...over,
});

test("low at three days or less, never when unknown", () => {
  assert.equal(isLow(item()), true);
  assert.equal(isLow(item({ prediction: { daysRemaining: 3.1, restockFor7Days: null, restockFor14Days: null } })), false);
  assert.equal(isLow(item({ prediction: { daysRemaining: null, restockFor7Days: null, restockFor14Days: null } })), false);
});

test("buys the server's figure when there is one, else works it out", () => {
  assert.equal(restockQty(item(), 7), "15.00");
  assert.equal(restockQty(item(), 14), "28.00");
  assert.equal(restockQty(item(), 30), "60.00");
});

test("nothing to buy without a rate or when tracked by days", () => {
  assert.equal(restockQty(item({ consumptionRate: null }), 7), null);
  assert.equal(restockQty(item({ dailyUnitRate: 0 }), 7), null);
  assert.equal(restockQty(item({ trackingMode: "time-linked" }), 7), null);
});

test("usage reads in grams and millilitres", () => {
  assert.equal(usageLabel(0.125, "kg"), "125g");
  assert.equal(usageLabel(0.03, "ltr"), "30ml");
  assert.equal(usageLabel(0.5, "pc"), "0.500 pc");
});
