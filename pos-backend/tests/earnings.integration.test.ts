import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestApp } from "./testApp";

let app: Awaited<ReturnType<typeof startTestApp>>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let tea: any, parcel: any;
let bigOrder = "";
let counterTea = "";

const istDay = (date = new Date()) => date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const today = istDay();
const [year, month, day] = today.split("-").map(Number);
const pad = (n: number) => String(n).padStart(2, "0");

before(async () => {
  app = await startTestApp();
  tea = await app.models.Dish.create({ name: "Tea", type: "veg", category: "beverages", variants: [{ size: "Full", price: 15 }] });
  parcel = await app.models.Table.findOne({ tableNo: 0 });
});
after(() => app.stop());

const get = async (path: string) => {
  const r = await app.call("GET", path);
  assert.equal(r.status, 200, path);
  return r.body.data;
};
const post = async (path: string, body: object) => {
  const r = await app.call("POST", path, body);
  assert.ok(r.status === 200 || r.status === 201, `${path}: ${r.status} ${r.body.message}`);
  return r.body.data;
};
const order = (total: number, amountPaid: number, extra: object = {}) => post("/api/order", {
  customerDetails: { name: "Ramu", phone: "9999999999", guests: 1 },
  bills: { total, totalWithTax: total },
  items: [],
  table: String(parcel._id),
  amountPaid,
  ...extra,
});

const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);
const onDay = async (date: string) => (await get(`/api/earnings/range?from=${date}&to=${date}`))[0].revenue as number;
const lastPeriod = async (type: string) => (await get(`/api/earnings/${type}?numPeriods=1`))[0].earnings as number;

/** Every screen's figure for today. */
async function assertToday(expected: number) {
  assert.equal((await get("/api/earnings/daywise")).todayEarning, expected, "daywise");
  assert.equal((await get("/api/earnings/dashboard")).daily.total, expected, "dashboard");
  assert.equal(await onDay(today), expected, "range");
  assert.equal(await lastPeriod("day"), expected, "day");
  assert.equal(sum((await get("/api/earnings/chart?period=day")).income), expected, "chart day");
  const week = (await get("/api/earnings/chart?period=week")).income as number[];
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  assert.equal(week[weekday], expected, "chart week");
  assert.equal((await get(`/api/daily-summary/${today}`)).revenue, expected, "daily summary");
  assert.equal((await get(`/api/daily-summary/range?from=${today}&to=${today}`))[0].revenue, expected, "summary range");
}

test("all screens agree on the money received in a day", async () => {
  bigOrder = (await order(500, 200))._id;
  await order(300, 300);
  const cancelled = await order(100, 100);
  assert.equal((await app.call("PUT", `/api/order/${cancelled._id}`, { orderStatus: "Cancelled" })).status, 200);
  await order(30, 30, {
    items: [{ id: String(tea._id), name: "Tea", variantSize: "Full", quantity: 2, pricePerQuantity: 15, price: 30 }],
  });
  assert.equal(await app.models.Consumable.countDocuments({ orderId: { $ne: null } }), 1, "tea was synced");

  counterTea = (await post("/api/consumables", {
    type: "tea", quantity: 3, pricePerUnit: 15, consumerType: "customer", consumerName: "Walk-in",
  }))._id;
  const batch = await post("/api/consumables/batch", {
    items: [{ type: "snack", quantity: 1, pricePerUnit: 50 }, { type: "snack", quantity: 1, pricePerUnit: 50 }],
    consumerType: "customer", consumerName: "Shyam", consumerPhone: "8888888888", amountPaid: 60,
  });
  assert.deepEqual(batch.map((e: { amountPaid: number }) => e.amountPaid), [50, 10]);

  await post("/api/ledger/create", { customerName: "Mohan", customerPhone: "7777777777", initialBalance: 500 });
  await post("/api/ledger/7777777777/pay", { amountPaid: 150 });

  await assertToday(200 + 300 + 30 + 45 + 60 + 150);
  assert.equal((await get(`/api/daily-summary/${today}`)).avg_order_value, Math.round(530 / 3));
});

test("deleting an order or a consumable takes its money out; deleting a customer does not", async () => {
  assert.equal((await app.call("DELETE", `/api/order/${bigOrder}`, { password: "secret" })).status, 200);
  await assertToday(585);
  assert.equal((await app.call("DELETE", `/api/consumables/${counterTea}`)).status, 200);
  await assertToday(540);
  await app.models.User.updateOne({ name: "Waiter" }, { role: "Admin" }); // only an admin may delete a customer
  assert.equal((await app.call("DELETE", "/api/ledger/7777777777")).status, 200);
  assert.equal(await app.models.CustomerLedger.countDocuments({ customerPhone: "7777777777" }), 0);
  await assertToday(540);
});

test("a day starts at IST midnight", async () => {
  await order(70, 70, { orderDate: "2026-03-10T18:20:00Z" }); // 23:50 IST on the 10th
  await order(80, 80, { orderDate: "2026-03-10T18:40:00Z" }); // 00:10 IST on the 11th
  assert.deepEqual(await get("/api/earnings/range?from=2026-03-10&to=2026-03-11"), [
    { date: "2026-03-10", revenue: 70 },
    { date: "2026-03-11", revenue: 80 },
  ]);
});

test("week, month and year add up every day of the period", async () => {
  const sameMonth = `${year}-${pad(month)}-${pad(day === 2 ? 3 : 2)}`;
  const otherMonth = `${year}-${pad(month === 3 ? 4 : 3)}-15`;
  const monthBefore = await lastPeriod("month");
  const yearBefore = await lastPeriod("year");

  await order(1000, 1000, { orderDate: `${sameMonth}T06:30:00Z` });
  await order(2000, 2000, { orderDate: `${otherMonth}T06:30:00Z` });

  assert.equal(await lastPeriod("month"), monthBefore + 1000);
  assert.equal(await lastPeriod("year"), yearBefore + 3000);
  const dashboard = await get("/api/earnings/dashboard");
  assert.equal(dashboard.monthly.total, await lastPeriod("month"));
  assert.equal(dashboard.yearly.total, await lastPeriod("year"));
  assert.equal(dashboard.weekly.total, await lastPeriod("week"));
  assert.equal(sum((await get("/api/earnings/chart?period=month")).income), dashboard.monthly.total);
  assert.equal(sum((await get("/api/earnings/chart?period=year")).income), dashboard.yearly.total);

  const months = (await get("/api/earnings/month?numPeriods=12")).map((p: { period: string }) => p.period);
  assert.equal(new Set(months).size, 12);
  assert.equal(months[11], `${year}-${pad(month)}`);
});

test("an old batch sale counts what was paid, then the due when it is collected", async () => {
  const when = "2026-02-10T06:30:00Z";
  const [first] = await app.models.Consumable.create([50, 50].map(pricePerUnit => ({
    type: "snack", quantity: 1, pricePerUnit, consumerType: "customer", consumerName: "Gopal",
    consumerPhone: "6666666666", amountPaid: null, timestamp: when,
  })));
  await app.models.CustomerLedger.create({
    customerPhone: "6666666666", customerName: "Gopal", balanceDue: 0,
    transactions: [
      { orderId: first._id, transactionType: "full_payment_due", amount: 40, timestamp: when },
      { transactionType: "payment_received", amount: 40, timestamp: "2026-02-12T06:30:00Z" },
    ],
  });
  assert.equal(await onDay("2026-02-10"), 60);
  assert.equal(await onDay("2026-02-12"), 40);

  assert.equal((await app.call("DELETE", "/api/data/delete", { modules: ["ledger"] })).status, 200);
  assert.equal(await app.models.CustomerLedger.countDocuments(), 0);
  assert.equal(await onDay("2026-02-10"), 60);
  assert.equal(await onDay("2026-02-12"), 40);
});

test("a whole year can be read as one range, and its days match the earnings", async () => {
  const days = await get("/api/daily-summary/range?from=2026-01-01&to=2026-12-31");
  assert.equal(days.length, 365);
  const on = (date: string) => days.find((d: { date: string }) => d.date === date);
  assert.equal(on("2026-03-10").revenue, 70);
  assert.equal(on("2026-03-10").order_count, 1);
  assert.equal(on("2026-03-11").revenue, 80);
  assert.equal((await app.call("GET", "/api/daily-summary/range?from=2020-01-01&to=2026-12-31")).status, 400);
});

test("this week's expenses can be read", async () => {
  await app.models.Expense.create({ type: "other", name: "Gas", amount: 120, expenseDate: new Date() });
  await app.models.Expense.create({ type: "other", name: "Old gas", amount: 900, expenseDate: new Date(Date.now() - 8 * 86400000) });
  assert.equal((await get("/api/expenses/summary/week")).totalExpenses, 120);
});
