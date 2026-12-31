import { test } from "node:test";
import assert from "node:assert/strict";
import { netPaid, paidThisMonth } from "../src/components/staff/pay";

const payments = [
  { amount: 500, type: "daily" as const, date: "2026-12-02" },
  { amount: 100, type: "deduction" as const, date: "2026-12-03" },
  { amount: 900, type: "monthly" as const, date: "2026-11-30" },
  { amount: 700, type: "advance" as const, date: "2025-12-05" },
];

test("deductions come off the total", () => {
  assert.equal(netPaid(payments), 2000);
});

test("this month leaves out other months and the same month last year", () => {
  assert.equal(paidThisMonth(payments, new Date(2026, 11, 31)), 400);
});
