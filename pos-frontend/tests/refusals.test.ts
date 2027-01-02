import { test } from "node:test";
import assert from "node:assert/strict";
import { mostCommon, peopleLost, refusalProblem } from "../src/utils/refusals";

test("a reason is needed, and some reasons need a word more", () => {
  const empty = { reason: null, wanted: "", note: "" };
  assert.equal(refusalProblem(empty), "Choose a reason");
  assert.equal(refusalProblem({ ...empty, reason: "too_busy" }), null);
  assert.equal(refusalProblem({ ...empty, reason: "dish_finished", wanted: " " }), "Write which dish was finished");
  assert.equal(refusalProblem({ ...empty, reason: "other", note: "rain" }), null);
});

test("the most asked for dish, however it was typed", () => {
  assert.equal(mostCommon(["Fish", "dal", " fish ", ""]), "Fish");
  assert.equal(mostCommon(["", " "]), null);
  assert.equal(peopleLost([{ people: 4 }, { people: 1 }]), 5);
});
