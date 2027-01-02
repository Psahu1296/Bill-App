import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestApp } from "./testApp";

let app: Awaited<ReturnType<typeof startTestApp>>;
before(async () => { app = await startTestApp(); });
after(() => app.stop());

const add = (body: object) => app.call("POST", "/api/refusals", { clientKey: "refusal-key-1", reason: "too_busy", ...body });

test("staff can record one, sent twice is one, and only an admin reads them", async () => {
  const sent = await Promise.all([add({ people: 4, wanted: " Fish ", by: "Someone else" }), add({ people: 4 })]);
  assert.deepEqual(sent.map((r) => r.status), [201, 201]);
  assert.equal(await app.models.Refusal.countDocuments(), 1);
  assert.equal((await app.call("GET", "/api/refusals")).status, 403);

  await app.models.User.updateOne({ email: "w@test.local" }, { role: "Admin" });
  const { body } = await app.call("GET", "/api/refusals");
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].by, "Waiter", "the name comes from the sign-in");
});

test("the days asked for are Indian days", async () => {
  await app.models.Refusal.collection.insertOne({ clientKey: "late", reason: "price", people: 1, createdAt: new Date("2026-12-31T19:00:00Z") }); // 1 Jan, 12:30 am
  const day = async (d: string) => (await app.call("GET", `/api/refusals?startDate=${d}&endDate=${d}`)).body.data.length;
  assert.equal(await day("2027-01-01"), 1);
  assert.equal(await day("2026-12-31"), 0);
  assert.equal((await app.call("GET", "/api/refusals?startDate=soon")).status, 400);
});

test("wrong input is refused", async () => {
  const bad = [{ reason: "x" }, { reason: undefined }, { reason: "dish_finished" }, { reason: "other", note: " " }, { people: 0 }, { people: 2.5 }, { people: "3" }, { clientKey: "a" }, { clientKey: { $gt: "" } }];
  for (const body of bad) assert.equal((await add({ clientKey: "refusal-key-2", ...body })).status, 400, JSON.stringify(body));
});
