import { test } from "node:test";
import assert from "node:assert/strict";
import { byMonth, isLongRange, toChart, type DaySummary } from "../src/utils/dashboardRange";
import { lastYearRange } from "../src/utils/dates";

const day = (date: string, revenue: number, orders = 1, spent = 0): DaySummary =>
  ({ date, revenue, order_count: orders, expenses: { total: spent } });

test("days add up into months, across a new year", () => {
  const months = byMonth([day("2026-12-30", 100, 2, 10), day("2026-12-31", 50, 1, 5), day("2027-01-01", 0, 0)]);
  assert.deepEqual(toChart(months), { labels: ["Dec 26", "Jan 27"], income: [150, 0], expenses: [15, 0], orders: [3, 0] });
});

test("a short range stays daily", () => {
  assert.equal(isLongRange(Array.from({ length: 92 }, () => day("2026-01-01", 0))), false);
  assert.equal(isLongRange(Array.from({ length: 365 }, () => day("2026-01-01", 0))), true);
  assert.deepEqual(toChart([day("2026-03-10", 70)]).labels, ["03-10"]);
});

test("last year on the first minute of a new year is the year that just ended", () => {
  assert.deepEqual(lastYearRange(new Date(2027, 0, 1, 0, 1)), { from: "2026-01-01", to: "2026-12-31" });
});
