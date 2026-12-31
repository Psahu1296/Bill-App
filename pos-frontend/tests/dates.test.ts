import { test } from "node:test";
import assert from "node:assert/strict";
import { daysAgo, isoDay, oldOrdersRange, periodDates } from "../src/utils/dates";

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

test("clearing old orders takes all of day -31 and before, nothing from day -29 on", () => {
  for (const now of [justAfterMidnight(), beforeHalfPastFive()]) {
    // The range as the server reads it (dataController: end of endDate in UTC).
    const { startDate, endDate } = oldOrdersRange(now);
    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);
    const deletes = (day: string, time: string) => {
      const at = new Date(`${day}T${time}+05:30`);
      return at >= new Date(startDate) && at <= end;
    };
    assert.equal(endDate, "2026-10-31"); // today is 2026-12-01 in India
    assert.ok(deletes(daysAgo(31, now), "23:59:59"));
    assert.ok(deletes("2024-05-01", "12:00:00"));
    assert.ok(!deletes(daysAgo(29, now), "00:00:00"));
    assert.ok(!deletes(daysAgo(30, now), "06:00:00"));
    assert.ok(!deletes(isoDay(now), "00:05:00"));
  }
});
