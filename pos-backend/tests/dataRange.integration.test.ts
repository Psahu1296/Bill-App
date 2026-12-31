import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestApp } from "./testApp";

let app: Awaited<ReturnType<typeof startTestApp>>;

const tea = (consumerName: string, timestamp: string) => ({
  type: "tea", quantity: 1, pricePerUnit: 10, consumerType: "customer", consumerName, timestamp: new Date(timestamp),
});

before(async () => {
  app = await startTestApp();
  await app.models.User.updateMany({}, { role: "Admin" });
  await app.models.Consumable.create([
    tea("last minute of the 9th", "2026-03-09T23:59:00+05:30"),
    tea("first minute of the 10th", "2026-03-10T00:01:00+05:30"),
    tea("last minute of the 10th", "2026-03-10T23:59:00+05:30"),
    tea("early on the 11th", "2026-03-11T04:00:00+05:30"),
  ]);
});
after(() => app.stop());

const names = async () => (await app.models.Consumable.find().sort({ timestamp: 1 }).lean())
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  .map((c: any) => c.consumerName);

test("the storage figure is a size", async () => {
  const r = await app.call("GET", "/api/data/stats");
  assert.equal(r.status, 200);
  assert.match(r.body.data.dbSize, /^\d+\.\d MB$/);
});

test("deleting a day removes that Indian day and nothing next to it", async () => {
  const body = { modules: ["consumables"], startDate: "2026-03-10", endDate: "2026-03-10" };
  const r = await app.call("DELETE", "/api/data/delete", body);
  assert.equal(r.status, 200, r.body.message);
  assert.deepEqual(await names(), ["last minute of the 9th", "early on the 11th"]);
});
