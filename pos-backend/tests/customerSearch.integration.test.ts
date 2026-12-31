import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestApp } from "./testApp";

let app: Awaited<ReturnType<typeof startTestApp>>;
const phoneOf = (n: number) => `98${String(n).padStart(8, "0")}`;

before(async () => {
  app = await startTestApp();
  const many = Array.from({ length: 130 }, (_, n) => n);
  await app.models.CustomerProfile.insertMany(many.map((n) => ({
    phone: phoneOf(n), name: `Guest ${n}`, totalOrders: 1, lastOrderedAt: new Date(2026, 0, 1, 0, n),
  })));
  // Guest 0 ordered longest ago and has the oldest ledger, but owes money.
  await app.models.CustomerLedger.insertMany(many.map((n) => ({
    customerPhone: phoneOf(n), customerName: `Guest ${n}`, balanceDue: n === 0 ? 500 : 0, lastActivity: new Date(2026, 0, 1, 0, n),
  })));
});
after(() => app.stop());

const search = async (query: string) => {
  const r = await app.call("GET", `/api/profiles/search?${query}`);
  assert.equal(r.status, 200, query);
  return r.body;
};

test("someone who owes money is always listed, first, and as a known customer", async () => {
  const { data, summary } = await search("name=");
  assert.equal(data[0].phone, phoneOf(0));
  assert.equal(data[0].balanceDue, 500);
  assert.equal(data[0].isLedgerOnly, false);
  assert.ok(data.every((c: { isLedgerOnly: boolean }) => !c.isLedgerOnly));
  assert.deepEqual(summary, { totalOutstanding: 500, withDues: 1 });
});

test("part of a phone number finds the customer", async () => {
  const { data } = await search("name=0000127");
  assert.deepEqual(data.map((c: { name: string }) => c.name), ["Guest 127"]);
});

test("a bracket is text, not a pattern", async () => {
  assert.equal((await search("name=(")).data.length, 0);
});

test("the exact phone lookup still answers one or none", async () => {
  assert.equal((await search(`phone=${phoneOf(3)}`)).data.length, 1);
  assert.equal((await search("phone=980")).data.length, 0);
});
