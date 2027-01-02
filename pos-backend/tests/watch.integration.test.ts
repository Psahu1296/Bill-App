import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { startTestApp, WALK_IN_PHONE } from "./testApp";

const KEY = "test-watch-key-0123456789abcdef";
const HOUR = 3_600_000;
let app: Awaited<ReturnType<typeof startTestApp>>;
let base = "";
let parcel = "";

before(async () => {
  app = await startTestApp();
  base = app.base;
  parcel = String((await app.models.Table.findOne({ tableNo: 0 }))._id);
});
after(() => app.stop());
beforeEach(() => { process.env.WATCH_KEY = KEY; });

const at = (ms: number) => new Date(Date.now() + ms).toISOString();
const ask = async (key?: string, from = at(-HOUR), to = at(HOUR)) => {
  const res = await fetch(`${base}/api/watch/activity?${new URLSearchParams({ from, to })}`, { headers: key ? { "x-watch-key": key } : {} });
  return { status: res.status, body: await res.json() as any }; // eslint-disable-line @typescript-eslint/no-explicit-any
};

test("closed without the right key, and closed for everyone until a key is set", async () => {
  assert.equal((await ask()).status, 401);
  assert.equal((await ask(`${KEY}x`)).status, 401);
  for (const weak of [undefined, "", "short"]) {
    if (weak === undefined) delete process.env.WATCH_KEY; else process.env.WATCH_KEY = weak;
    assert.equal((await ask(weak ?? "undefined")).status, 404);
  }
});

test("a bad or too long range is refused", async () => {
  assert.equal((await ask(KEY, "x", "y")).status, 400);
  assert.equal((await ask(KEY, at(HOUR), at(-HOUR))).status, 400);
  assert.equal((await ask(KEY, at(-100 * HOUR), at(0))).status, 400);
});

test("gives times and amounts, by when they were typed, and nobody's name", async () => {
  const typedLate = new Date(Date.now() - 72 * HOUR).toISOString();
  const made = await app.call("POST", "/api/order", {
    customerDetails: { name: "Secret Name", phone: "9000000001", guests: 1 }, bills: { total: 300, totalWithTax: 300 },
    items: [], table: parcel, orderStatus: "Completed", paymentMethod: "Cash", amountPaid: 300, orderDate: typedLate,
  });
  assert.equal(made.status, 201);
  const tea = await app.call("POST", "/api/consumables", { type: "tea", quantity: 2, pricePerUnit: 15, consumerType: "customer", consumerName: "Walk-in" });
  assert.equal(tea.status, 201);
  const order = await app.models.Order.create({ customerDetails: { name: "D", phone: WALK_IN_PHONE }, bills: { total: 1, totalWithTax: 1 }, orderStatus: "In Progress", items: [] });
  await app.models.KitchenToken.create([1, 2].map((tokenNo) => ({ dayKey: "2027-01-02", tokenNo, clientKey: `key-${tokenNo}`, orderId: order._id })));

  const { status, body } = await ask(KEY);
  assert.equal(status, 200);
  const count = (kind: string) => body.data.filter((e: { kind: string }) => e.kind === kind);
  assert.equal(count("order").length, 4, "one order, one tea sale, two rounds of one table");
  assert.deepEqual(count("payment").map((e: { amount: number }) => e.amount), [300, 30]);
  assert.doesNotMatch(JSON.stringify(body), /Secret|9000000001/);
});
