import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { startTestApp, WALK_IN_PHONE } from "./testApp";

let app: Awaited<ReturnType<typeof startTestApp>>;
let parcel = "";
const DAY = 86_400_000;
const RAMU = "9000000001";

before(async () => {
  app = await startTestApp();
  parcel = String((await app.models.Table.findOne({ tableNo: 0 }))._id);
});
after(() => app.stop());

const as = (role: string) => app.models.User.updateOne({ email: "w@test.local" }, { role });
beforeEach(async () => {
  for (const name of ["Order", "CustomerLedger", "Consumable", "MoneyEntry", "CashCount", "StoreSetting"]) await app.models[name].deleteMany({});
  await as("Waiter");
});

const order = (total: number, amountPaid: number, extra: object = {}) => app.call("POST", "/api/order", {
  customerDetails: { name: "Ramu", phone: RAMU, guests: 1 }, bills: { total, totalWithTax: total },
  items: [], table: parcel, orderStatus: "Completed", paymentMethod: "Cash", amountPaid, ...extra,
});
const edit = (id: string, updates: object) => app.call("PUT", `/api/order/${id}`, updates);
const ok = (r: { status: number; body: { message?: string } }) => { assert.ok(r.status < 300, `${r.status} ${r.body.message}`); return r.body as any; }; // eslint-disable-line @typescript-eslint/no-explicit-any
const balance = async (phone = RAMU) => (await app.models.CustomerLedger.findOne({ customerPhone: phone }))?.balanceDue ?? 0;
const limit = async (value: number | null) => { await as("Admin"); ok(await app.call("PUT", "/api/settings/credit", { defaultLimit: value })); await as("Waiter"); };

let n = 0;
/** Counts as staff, then reads the full result as the admin. */
const count = async (counted: number, extra: object = {}) => {
  ok(await app.call("POST", "/api/cash-counts", { clientKey: `count-key-${n++}`, counted, left: counted, ...extra }));
  await as("Admin");
  const latest = ok(await app.call("GET", "/api/cash-counts")).data[0];
  await as("Waiter");
  return latest;
};

// ── Credit ──
test("without a limit credit works as before, walk-ins included", async () => {
  ok(await order(500, 0));
  ok(await order(80, 0, { customerDetails: { name: "Driver", phone: WALK_IN_PHONE } }));
  assert.equal(await balance(), 500);
});

test("staff can give credit up to the limit and not past it; an admin can", async () => {
  await limit(300);
  ok(await order(200, 0));
  const refused = await order(200, 50);
  assert.equal(refused.status, 403);
  assert.match(refused.body.message, /₹300.*₹200/);
  assert.equal(await app.models.Order.countDocuments(), 1, "nothing was saved");
  ok(await order(200, 100)); // exactly the limit
  assert.equal(await balance(), 300);
  ok(await order(900, 900)); // paid in full is always fine
  await as("Admin");
  ok(await order(1000, 0));
  assert.equal(await balance(), 1300);
});

test("an open order is not blocked; closing it unpaid is", async () => {
  await limit(100);
  const { _id } = ok(await order(400, 0, { orderStatus: "In Progress" })).data;
  const later = await edit(_id, { orderStatus: "Completed", amountPaid: 0, paymentStatus: "Pending" });
  assert.equal(later.status, 403);
  assert.equal((await app.models.Order.findById(_id)).orderStatus, "In Progress");
  ok(await edit(_id, { orderStatus: "Completed", amountPaid: 300 }));
  assert.equal(await balance(), 100);
});

test("raising a closed bill, undoing a payment or moving the debt is credit too", async () => {
  await limit(100);
  const { _id } = ok(await order(300, 300)).data;
  assert.equal((await edit(_id, { bills: { total: 500, totalWithTax: 500 } })).status, 403);
  assert.equal((await edit(_id, { amountPaid: 0 })).status, 403);
  ok(await edit(_id, { bills: { total: 380, totalWithTax: 380 } }));
  await as("Admin");
  ok(await app.call("PUT", "/api/ledger/9000000002/credit-limit", { limit: 0, customerName: "Shyam" }));
  await as("Waiter");
  assert.equal((await edit(_id, { customerDetails: { name: "Shyam", phone: "9000000002" } })).status, 403);
});

test("with a limit on, a walk-in can't pay later", async () => {
  await limit(1000);
  const walkIn = { customerDetails: { name: "Driver", phone: WALK_IN_PHONE } };
  const refused = await order(50, 0, walkIn);
  assert.equal(refused.status, 403);
  assert.match(refused.body.message, /name and phone/);
  ok(await order(50, 50, walkIn));
});

test("a customer's own limit wins, and only an admin sets it", async () => {
  await limit(100);
  const path = `/api/ledger/${RAMU}/credit-limit`;
  assert.equal((await app.call("PUT", path, { limit: 5000 })).status, 403);
  assert.equal((await app.call("PUT", "/api/settings/credit", { defaultLimit: null })).status, 403);
  await as("Admin");
  assert.equal((await app.call("PUT", path, { limit: -1 })).status, 400);
  assert.equal(ok(await app.call("PUT", path, { limit: 1000, customerName: "Ramu" })).data.creditLimit, 1000);
  await as("Waiter");
  ok(await order(900, 0));
  assert.equal((await order(200, 0)).status, 403);
});

test("dues added by hand and tea on credit follow the limit", async () => {
  await limit(100);
  assert.equal((await app.call("POST", `/api/ledger/${RAMU}/add-debt`, { amountDue: 150, customerName: "Ramu" })).status, 403);
  assert.equal((await app.call("POST", "/api/ledger/create", { customerName: "Ramu", customerPhone: RAMU, initialBalance: 150 })).status, 403);
  const tea = { items: [{ type: "tea", quantity: 10, pricePerUnit: 15 }], consumerType: "customer", consumerName: "Ramu", consumerPhone: RAMU };
  assert.equal((await app.call("POST", "/api/consumables/batch", { ...tea, amountPaid: 0 })).status, 403);
  assert.equal(await app.models.Consumable.countDocuments(), 0);
  ok(await app.call("POST", "/api/consumables/batch", { ...tea, amountPaid: 60 }));
  assert.equal(await balance(), 90);
});

// ── Cash count ──
test("the first count only sets the starting point", async () => {
  ok(await order(500, 500));
  const first = await count(2000);
  assert.equal(first.expected, null);
  assert.equal(first.difference, null);
  const second = await count(2000);
  assert.deepEqual([second.opening, second.expected, second.difference], [2000, 2000, 0]);
});

test("orders, tea and dues add up by cash and online, less what was paid out", async () => {
  ok(await app.call("POST", "/api/ledger/create", { customerName: "Ramu", customerPhone: RAMU, initialBalance: 1000 }));
  await count(500, { left: 100 });

  ok(await order(300, 300));
  ok(await order(200, 200, { paymentMethod: "Online" }));
  const sale = { type: "tea", quantity: 2, pricePerUnit: 15, consumerType: "customer", consumerName: "Walk-in" };
  ok(await app.call("POST", "/api/consumables", sale));
  ok(await app.call("POST", "/api/consumables", { ...sale, paymentMethod: "Online" }));
  ok(await app.call("POST", "/api/consumables", { ...sale, consumerType: "staff" }));
  ok(await app.call("POST", `/api/ledger/${RAMU}/pay`, { amountPaid: 100, method: "Cash" }));
  ok(await app.call("POST", `/api/ledger/${RAMU}/pay`, { amountPaid: 70, notes: "for May (UPI)" })); // an older app

  const c = await count(400, { left: 50, paidOut: 60, paidOutFor: "milk", onlineReported: 250 });
  assert.deepEqual(c.cashIn, { order: 300, tea: 30, dues: 100 });
  assert.equal(c.opening, 100);
  assert.equal(c.expected, 100 + 430 - 60);
  assert.equal(c.difference, -70);
  assert.equal(c.onlineExpected, 200 + 30 + 70);
  assert.equal(c.onlineDifference, -50);
  assert.equal((await count(50)).difference, 0, "nothing is counted twice");
});

test("a bill paid in two parts counts each part where it was paid", async () => {
  await count(0);
  const { _id } = ok(await order(500, 200, { orderStatus: "In Progress" })).data;
  ok(await edit(_id, { orderStatus: "Completed", amountPaid: 500, paymentMethod: "Online" }));
  const c = await count(200);
  assert.deepEqual([c.expected, c.onlineExpected, c.takenBack], [200, 300, 0]);
});

test("paid another way than first entered: the money moves and is not called taken back", async () => {
  await count(0);
  const { _id } = ok(await order(500, 500)).data;
  ok(await edit(_id, { paymentMethod: "Online" }));
  const c = await count(0);
  assert.deepEqual([c.expected, c.onlineExpected, c.takenBack], [0, 500, 0]);
});

test("deleting or cancelling a paid order is shown to the owner", async () => {
  await count(0);
  const a = ok(await order(300, 300)).data._id;
  const b = ok(await order(120, 120)).data._id;
  ok(await app.call("DELETE", `/api/order/${a}`, { password: "secret" }));
  ok(await edit(b, { orderStatus: "Cancelled" }));
  const c = await count(0);
  assert.deepEqual([c.expected, c.takenBack], [0, 420]);
  assert.equal((await app.call("GET", `/api/cash-counts/${c._id}/taken-back`)).status, 403);
  await as("Admin");
  const list = ok(await app.call("GET", `/api/cash-counts/${c._id}/taken-back`)).data;
  assert.deepEqual(list.map((e: { amount: number; by: string }) => [e.amount, e.by]), [[-300, "Waiter"], [-120, "Waiter"]]);
});

test("a cancelled order that is opened again counts once", async () => {
  await count(0);
  const { _id } = ok(await order(300, 300)).data;
  ok(await edit(_id, { orderStatus: "Cancelled" }));
  ok(await edit(_id, { orderStatus: "Completed" }));
  assert.equal((await count(300)).expected, 300);
  ok(await edit(_id, { orderStatus: "Cancelled" }));
  ok(await edit(_id, { orderStatus: "Completed" }));
  assert.equal((await count(300)).expected, 300, "already counted: cancelling and reopening changes nothing");
});

test("deleting a sale that was already counted does not change the next count", async () => {
  await count(0);
  const { _id } = ok(await order(300, 300)).data;
  await count(300);
  ok(await app.call("DELETE", `/api/order/${_id}`, { password: "secret" }));
  const c = await count(300);
  assert.deepEqual([c.expected, c.difference], [300, 0]);
});

test("an order typed in late is shown apart and not expected in the drawer", async () => {
  await count(0);
  ok(await order(700, 700, { orderDate: new Date(Date.now() - 3 * DAY).toISOString() }));
  ok(await order(100, 100));
  const c = await count(100);
  assert.deepEqual([c.expected, c.late, c.difference], [100, 700, 0]);
});

test("staff never get the expected amount", async () => {
  await count(0);
  ok(await order(300, 300));
  const r = ok(await app.call("POST", "/api/cash-counts", { clientKey: "staff-key-1", counted: 250, left: 0 }));
  assert.deepEqual(Object.keys(r.data).sort(), ["_id", "at", "counted", "countedBy", "left"]);
  const list = ok(await app.call("GET", "/api/cash-counts")).data;
  assert.equal(list.length, 1);
  assert.equal("difference" in list[0], false);
});

test("sent twice is one count, and wrong input is refused", async () => {
  const send = (body: object) => app.call("POST", "/api/cash-counts", { clientKey: "same-key-1", counted: 100, left: 100, ...body });
  await Promise.all([send({}), send({}), send({})]);
  assert.equal(await app.models.CashCount.countDocuments(), 1);
  const bad = [{ counted: -1 }, { counted: "100" }, { left: 200 }, { paidOut: 20 }, { onlineReported: -5 }, { clientKey: "x" }];
  for (const b of bad) assert.equal((await send({ clientKey: "other-key-1", ...b })).status, 400, JSON.stringify(b));
});

test("sales made while the drawer is counted fall in exactly one count", async () => {
  await count(0);
  const sales = Array.from({ length: 20 }, () => order(10, 10));
  const middle = count(0);
  await Promise.all(sales);
  const a = await middle;
  const b = await count(0);
  assert.equal(a.cashIn.order + b.cashIn.order, 200);
});
