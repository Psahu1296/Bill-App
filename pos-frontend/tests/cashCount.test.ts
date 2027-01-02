import { test } from "node:test";
import assert from "node:assert/strict";
import { countPayload, countProblems, differenceLabel, EMPTY_COUNT, typedAmount } from "../src/utils/cashCount";

test("an empty box is not zero", () => {
  assert.equal(typedAmount(" "), null);
  assert.equal(typedAmount("0"), 0);
  assert.ok(Number.isNaN(typedAmount("-5")));
  assert.ok(Number.isNaN(typedAmount("12a")));
});

test("the cash and what stays in the drawer are needed, the rest is not", () => {
  assert.deepEqual(Object.keys(countProblems(EMPTY_COUNT)), ["counted", "left"]);
  const form = { ...EMPTY_COUNT, counted: "500", left: "0" };
  assert.deepEqual(countProblems(form), {});
  assert.deepEqual(countPayload(form), { counted: 500, left: 0, paidOut: 0, paidOutFor: "", onlineReported: null, note: "" });
});

test("more left than counted, and cash paid out for nothing, are refused", () => {
  const problems = countProblems({ ...EMPTY_COUNT, counted: "500", left: "600", paidOut: "40", onlineReported: "-1" });
  assert.deepEqual(Object.keys(problems).sort(), ["left", "onlineReported", "paidOutFor"]);
  assert.deepEqual(countProblems({ ...EMPTY_COUNT, counted: "500", left: "500", paidOut: "0" }), {});
});

test("the difference is said in words", () => {
  assert.equal(differenceLabel(-70), "₹70 short");
  assert.equal(differenceLabel(20), "₹20 extra");
  assert.equal(differenceLabel(0), "Matches");
  assert.equal(differenceLabel(null), "–");
});
