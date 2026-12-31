import { test } from "node:test";
import assert from "node:assert/strict";
import { daysAgo, isoDay, periodDates } from "../src/utils/dates";

process.env.TZ = "Asia/Kolkata";

// 1 December in India while it is still 30 November in UTC.
const justAfterMidnight = () => new Date("2026-11-30T18:40:00Z");
const beforeHalfPastFive = () => new Date("2026-11-30T23:59:00Z");

test("today is the Indian day, not the UTC day", () => {
  for (const now of [justAfterMidnight(), beforeHalfPastFive()]) {
    assert.equal(isoDay(now), "2026-12-01");
    assert.deepEqual(periodDates("today", now), { startDate: "2026-12-01", endDate: "2026-12-01" });
  }
});

test("this month starts on the 1st", () => {
  assert.deepEqual(periodDates("month", justAfterMidnight()), { startDate: "2026-12-01", endDate: "2026-12-01" });
});

test("week, year and all", () => {
  const now = beforeHalfPastFive();
  assert.equal(periodDates("week", now).startDate, "2026-11-25");
  assert.equal(periodDates("year", now).startDate, "2026-01-01");
  assert.deepEqual(periodDates("all", now), {});
  assert.equal(daysAgo(1, now), "2026-11-30");
});
