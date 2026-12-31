import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { startTestApp, WALK_IN_PHONE } from "./testApp";

let app: Awaited<ReturnType<typeof startTestApp>>;
let table = "";
const PHONE = "9999999999";

before(async () => {
  app = await startTestApp();
  table = String((await app.models.Table.findOne({ tableNo: 0 }))._id);
});
after(() => app.stop());
beforeEach(async () => {
  await app.models.Order.deleteMany({});
  await app.models.CustomerLedger.deleteMany({});
});

const ok = async (method: string, path: string, body?: object) => {
  const r = await app.call(method, path, body);
  assert.ok(r.status < 300, `${path}: ${r.status} ${r.body.message}`);
  return r.body.data;
};
/** An unpaid order from `daysAgo` days ago. */
const order = async (total: number, daysAgo: number, phone = PHONE, paid = 0): Promise<string> => (await ok("POST", "/api/order", {
  customerDetails: { name: "Ramu", phone, guests: 1 }, bills: { total, totalWithTax: total }, items: [], table,
  amountPaid: paid, orderStatus: "Completed", orderDate: new Date(Date.now() - daysAgo * 864e5).toISOString(),
}))._id;
const pay = (amountPaid: number, phone = PHONE) => ok("POST", `/api/ledger/${phone}/pay`, { amountPaid });
const edit = (id: string, body: object) => ok("PUT", `/api/order/${id}`, body);
const money = async (id: string) => {
  const o = await app.models.Order.findById(id).lean();
  return [o.amountPaid, o.balanceDueOnOrder, o.paymentStatus, o.paidFromDues];
};
const balance = async (phone = PHONE) => (await app.models.CustomerLedger.findOne({ customerPhone: phone }).lean())?.balanceDue;
const earned = async () => {
  const rows = await ok("GET", `/api/earnings/range?from=${day(10)}&to=${day(0)}`);
  return rows.reduce((s: number, r: { revenue: number }) => s + r.revenue, 0);
};
const day = (ago: number) => new Date(Date.now() - ago * 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

test("a dues payment closes the oldest orders first and is earned once, on its own day", async () => {
  const newer = await order(200, 1);
  const older = await order(100, 3, PHONE, 40);
  await pay(110);
  assert.deepEqual(await money(older), [100, 0, "Paid", 60]);
  assert.deepEqual(await money(newer), [50, 150, "Pending", 50]);
  assert.equal(await balance(), 150);
  assert.equal(await earned(), 40 + 110);
  const today = await ok("GET", `/api/earnings/range?from=${day(0)}&to=${day(0)}`);
  assert.equal(today[0].revenue, 110);
  assert.equal((await ok("GET", `/api/daily-summary/${day(3)}`)).avg_order_value, 100); // what the order was paid, whoever holds the money
});

test("paying the rest on the order itself clears the dues without counting twice", async () => {
  const id = await order(200, 1);
  await pay(50);
  await edit(id, { amountPaid: 200, paymentStatus: "Paid", expected: { amountPaid: 50 } });
  assert.deepEqual(await money(id), [200, 0, "Paid", 50]);
  assert.equal(await balance(), 0);
  assert.equal(await earned(), 200);
});

test("a screen opened before the dues payment cannot take the money again", async () => {
  const id = await order(100, 1);
  await pay(100);
  const late = await app.call("PUT", `/api/order/${id}`, { amountPaid: 100, expected: { amountPaid: 0 } });
  assert.equal(late.status, 409);
  assert.equal(await balance(), 0);
  assert.equal(await earned(), 100);
});

test("an old balance is still owed: it does not close an order", async () => {
  const id = await order(100, 1);
  await ok("POST", `/api/ledger/${PHONE}/add-debt`, { amountDue: 230, customerName: "Ramu", notes: "Old balance" });
  await pay(230);
  assert.equal((await money(id))[1], 100);
  await pay(100);
  assert.equal((await money(id))[1], 0);
  assert.equal(await balance(), 0);
});

test("orders left open by payments from before this rule close with the next payment", async () => {
  const a = await order(100, 3);
  const b = await order(80, 2);
  await app.models.CustomerLedger.updateOne({ customerPhone: PHONE }, {
    $inc: { balanceDue: -100 },
    $push: { transactions: { transactionType: "payment_received", amount: 100, timestamp: new Date() } },
  });
  await pay(30);
  assert.deepEqual(await money(a), [100, 0, "Paid", 100]);
  assert.deepEqual(await money(b), [30, 50, "Pending", 30]);
  assert.equal(await balance(), 50);
  assert.equal(await earned(), 130);
});

test("cancelling, lowering or deleting a settled order gives the money back to the customer's dues", async () => {
  const lowered = await order(100, 3);
  const cancelled = await order(70, 2);
  const deleted = await order(50, 1);
  await pay(220);
  await edit(lowered, { bills: { total: 60, totalWithTax: 60 } });
  assert.deepEqual(await money(lowered), [60, 0, "Paid", 60]);
  assert.equal(await balance(), -40);
  await edit(cancelled, { orderStatus: "Cancelled" });
  assert.equal(await balance(), -110);
  await ok("DELETE", `/api/order/${deleted}`, { password: "secret" });
  assert.equal(await balance(), -160);
  assert.equal(await earned(), 220);
});

test("adding dishes to a settled order asks only for the new part", async () => {
  const id = await order(100, 1);
  await pay(100);
  await edit(id, { bills: { total: 130, totalWithTax: 130 } });
  assert.deepEqual(await money(id), [100, 30, "Pending", 100]);
  assert.equal(await balance(), 30);
});

test("moving a settled order to another customer leaves the first one's money with them", async () => {
  const id = await order(100, 1, PHONE, 20);
  await pay(80);
  await edit(id, { customerDetails: { name: "Sita", phone: "8888888888", guests: 1 } });
  assert.deepEqual(await money(id), [20, 80, "Pending", 0]);
  assert.equal(await balance(), -80);
  assert.equal(await balance("8888888888"), 80);
  assert.equal(await earned(), 100);
});

test("a settled order cannot be refunded on the order", async () => {
  const id = await order(100, 1);
  await pay(100);
  assert.equal((await app.call("PUT", `/api/order/${id}`, { paymentStatus: "Refunded" })).status, 409);
  assert.deepEqual(await money(id), [100, 0, "Paid", 100]);
});

test("walk-in dues close walk-in orders", async () => {
  const id = await order(40, 1, WALK_IN_PHONE);
  await pay(40, WALK_IN_PHONE);
  assert.deepEqual(await money(id), [40, 0, "Paid", 40]);
});

test("payments and orders at the same moment still add up", async () => {
  await Promise.all([1, 2, 3, 4].map(n => order(100, n)));
  await Promise.all([pay(50), order(60, 5), pay(120), pay(30), order(90, 0)]);
  const orders = await app.models.Order.find().lean();
  const due = orders.reduce((s: number, o: { balanceDueOnOrder: number }) => s + o.balanceDueOnOrder, 0);
  assert.equal(await balance(), 550 - 200);
  assert.ok(due >= 350, "never closes more than was paid");
  await pay(50);
  const after = await app.models.Order.find().lean();
  assert.equal(after.reduce((s: number, o: { balanceDueOnOrder: number }) => s + o.balanceDueOnOrder, 0), 300);
  assert.equal(await earned(), 250);
});
