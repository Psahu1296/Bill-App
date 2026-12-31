import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestApp, WALK_IN_PHONE } from "./testApp";

let app: Awaited<ReturnType<typeof startTestApp>>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let dal: any, tea: any, parcel: any;
let tableNo = 0;
let keyNo = 0;

before(async () => {
  app = await startTestApp();
  const variants = (price: number) => [{ size: "Full", price }];
  dal = await app.models.Dish.create({ name: "Dal", type: "veg", category: "main", variants: variants(100) });
  tea = await app.models.Dish.create({ name: "Tea", type: "veg", category: "beverages", variants: variants(10) });
  parcel = await app.models.Table.findOne({ tableNo: 0 });
});
after(() => app.stop());

const istToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const newKey = () => `rush-key-${++keyNo}`;
const newTable = () => app.models.Table.create({ tableNo: ++tableNo });
const send = (table: { _id: unknown }, quantity = 1, clientKey = newKey(), dish = dal) =>
  app.call("POST", "/api/kitchen-tokens", {
    clientKey, tableId: String(table._id), lines: [{ dishId: String(dish._id), variantSize: "Full", quantity }],
  });
const put = (id: string, body: object) => app.call("PUT", `/api/order/${id}`, body);
const order = (id: string) => app.models.Order.findById(id).lean();
const table = (t: { _id: unknown }) => app.models.Table.findById(t._id).lean();
// Every day any of these orders could be on.
const earned = async () => (await app.call("GET", `/api/earnings/range?from=2026-01-01&to=${istToday()}`))
  .body.data.reduce((sum: number, d: { revenue: number }) => sum + d.revenue, 0);
const owed = async (phone: string) =>
  (await app.models.CustomerLedger.findOne({ customerPhone: phone }).lean())?.balanceDue ?? 0;
const orderBody = (t: { _id: unknown }, extra: object = {}) => ({
  customerDetails: { name: "Ramu", phone: "9999999999", guests: 1 },
  bills: { total: 100, totalWithTax: 100 },
  items: [{ id: String(dal._id), name: "Dal", variantSize: "Full", quantity: 1, pricePerQuantity: 100, price: 100 }],
  table: String(t._id),
  ...extra,
});
const paid = (amount: number, extra: object = {}) =>
  ({ amountPaid: amount, paymentStatus: "Paid", orderStatus: "Completed", paymentMethod: "Cash", ...extra });

/** Money, tables and dues must agree with the orders, whatever happened before. */
async function assertBooksBalance() {
  const orders = await app.models.Order.find().lean();
  const open = new Map<string, string>();
  let taken = 0;
  const debt = new Map<string, number>();
  for (const o of orders) {
    const id = String(o._id);
    const itemsTotal = o.items.reduce((s: number, i: { price: number }) => s + i.price, 0);
    assert.equal(o.bills.totalWithTax + (o.bills.discount ?? 0), itemsTotal, `bill of ${id} matches its dishes`);
    assert.equal(o.balanceDueOnOrder, Math.max(0, o.bills.totalWithTax - o.amountPaid), `balance of ${id}`);
    assert.equal(o.paymentStatus, o.balanceDueOnOrder > 0 ? "Pending" : "Paid", `payment status of ${id}`);
    taken += o.amountPaid;
    // An open walk-in table is not a debt yet; a named customer's open order is.
    const openWalkIn = o.customerDetails.phone === WALK_IN_PHONE && o.orderStatus !== "Completed";
    if (o.orderStatus !== "Cancelled" && !openWalkIn) {
      debt.set(o.customerDetails.phone, (debt.get(o.customerDetails.phone) ?? 0) + o.balanceDueOnOrder);
    }
    if (!["Completed", "Cancelled"].includes(o.orderStatus)) open.set(id, String(o.table));
  }
  assert.equal(await earned(), taken, "earnings equal money taken");
  for (const l of await app.models.CustomerLedger.find().lean()) {
    assert.equal(l.balanceDue, debt.get(l.customerPhone) ?? 0, `dues of ${l.customerPhone}`);
  }
  for (const t of await app.models.Table.find({ isVirtual: { $ne: true } }).lean()) {
    if (t.status === "Booked") assert.equal(open.get(String(t.currentOrderId)), String(t._id), `table ${t.tableNo} points at its open order`);
    else assert.equal(t.currentOrderId, null, `free table ${t.tableNo} has no order`);
  }
}

test("paying and a new round at the same moment never loses the new dishes", async () => {
  for (let i = 0; i < 15; i++) {
    const t = await newTable();
    const { body } = await send(t);
    await Promise.all([put(body.data.orderId, paid(100)), send(t)]);
    const orders = await app.models.Order.find({ table: t._id }).lean();
    const billed = orders.reduce((s: number, o: { bills: { totalWithTax: number } }) => s + o.bills.totalWithTax, 0);
    const due = orders.reduce((s: number, o: { balanceDueOnOrder: number }) => s + o.balanceDueOnOrder, 0);
    assert.equal(billed, 200);
    assert.equal(due, 100);
  }
  await assertBooksBalance();
});

test("a double-clicked payment counts once", async () => {
  for (let i = 0; i < 10; i++) {
    const t = await newTable();
    const { body } = await send(t);
    const was = await earned();
    await Promise.all([1, 2, 3].map(() => put(body.data.orderId, paid(100))));
    assert.equal((await earned()) - was, 100);
  }
  await assertBooksBalance();
});

test("a double cancel reverses a named customer's dues once", async () => {
  const t = await newTable();
  const was = await owed("9999999999");
  const { body } = await app.call("POST", "/api/order", orderBody(t));
  assert.equal((await owed("9999999999")) - was, 100);
  await Promise.all([1, 2, 3].map(() => put(body.data._id, { orderStatus: "Cancelled" })));
  assert.equal((await table(t)).status, "Available");
  assert.equal(await owed("9999999999"), was);
  await assertBooksBalance();
});

test("payment from an old screen is refused once the bill has grown", async () => {
  const t = await newTable();
  const { body } = await send(t);
  await send(t);
  const id = body.data.orderId;
  const stale = await put(id, paid(100, { expected: { total: 100, amountPaid: 0 } }));
  assert.equal(stale.status, 409);
  assert.equal((await order(id)).amountPaid, 0);
  const fresh = await put(id, paid(200, { expected: { total: 200, amountPaid: 0 } }));
  assert.equal(fresh.status, 200);
  const again = await put(id, paid(200, { expected: { total: 200, amountPaid: 0 } }));
  assert.equal(again.status, 409);
  await assertBooksBalance();
});

test("an app without the check still cannot mark a part payment as Paid", async () => {
  const t = await newTable();
  const { body } = await send(t, 2);
  await put(body.data.orderId, paid(150));
  const o = await order(body.data.orderId);
  assert.equal(o.paymentStatus, "Pending");
  assert.equal(o.balanceDueOnOrder, 50);
  await assertBooksBalance();
});

test("an edit from an old screen cannot wipe a round added meanwhile", async () => {
  const t = await newTable();
  const { body } = await send(t);
  const id = body.data.orderId;
  const seen = await order(id);
  await send(t);
  const edit = { items: seen.items, bills: { total: 100, totalWithTax: 100 } };
  assert.equal((await put(id, { ...edit, expected: { batch: 1 } })).status, 409);
  assert.equal((await order(id)).items.length, 2);
});

test("a discount together with payment settles the bill", async () => {
  const t = await newTable();
  const { body } = await send(t);
  const id = body.data.orderId;
  const r = await put(id, paid(90, { bills: { total: 100, discount: 10, totalWithTax: 90 } }));
  assert.equal(r.status, 200);
  const o = await order(id);
  assert.equal(o.balanceDueOnOrder, 0);
  assert.equal(o.paymentStatus, "Paid");
  await assertBooksBalance();
});

test("part payments before completing keep the dues right", async () => {
  const t = await newTable();
  const { body } = await send(t, 3);
  const id = body.data.orderId;
  await put(id, { amountPaid: 100 });
  await put(id, { amountPaid: 150 });
  await put(id, { orderStatus: "Completed" });
  await assertBooksBalance();
});

test("pay later frees the table", async () => {
  const t = await newTable();
  const { body } = await send(t);
  await put(body.data.orderId, { orderStatus: "Completed", amountPaid: 0, paymentStatus: "Pending" });
  assert.equal((await table(t)).status, "Available");
  await assertBooksBalance();
});

test("a past order leaves a busy table alone, and does not book a free one", async () => {
  const busy = await newTable();
  const { body } = await send(busy);
  const past = { orderStatus: "Completed", paymentStatus: "Paid", amountPaid: 100 };
  assert.equal((await app.call("POST", "/api/order", orderBody(busy, past))).status, 201);
  assert.equal(String((await table(busy)).currentOrderId), body.data.orderId);
  assert.equal((await send(busy)).body.data.orderId, body.data.orderId);

  const free = await newTable();
  await app.call("POST", "/api/order", orderBody(free, past));
  assert.equal((await table(free)).status, "Available");
  await assertBooksBalance();
});

test("a resent old-menu order is saved once", async () => {
  const t = await newTable();
  const body = orderBody(t, { idempotencyKey: "menu-order-0001" });
  const results = await Promise.all([1, 2, 3].map(() => app.call("POST", "/api/order", body)));
  assert.equal(new Set(results.map(r => r.body.data._id)).size, 1);
  assert.equal(await app.models.Order.countDocuments({ table: t._id }), 1);
  await assertBooksBalance();
});

test("cancelling then reopening restores table and dues", async () => {
  const t = await newTable();
  const { body } = await send(t);
  await put(body.data.orderId, { orderStatus: "Cancelled" });
  await put(body.data.orderId, { orderStatus: "In Progress" });
  assert.equal((await table(t)).status, "Booked");
  await assertBooksBalance();
});

test("deleting a part-paid order puts everything back", async () => {
  const t = await newTable();
  const { body } = await send(t, 3);
  const id = body.data.orderId;
  await put(id, { amountPaid: 100 });
  const r = await app.call("DELETE", `/api/order/${id}`, { password: "secret" });
  assert.equal(r.status, 200);
  assert.equal((await table(t)).status, "Available");
  await assertBooksBalance();
});

test("a wrong amount is refused", async () => {
  const t = await newTable();
  const { body } = await send(t);
  for (const amountPaid of [-5, "100", null]) {
    assert.equal((await put(body.data.orderId, { amountPaid })).status, 400);
  }
});

test("a table with an open bill cannot be deleted", async () => {
  const t = await newTable();
  await send(t);
  assert.equal((await app.call("DELETE", `/api/table/${t._id}`)).status, 409);
  const free = await newTable();
  assert.equal((await app.call("DELETE", `/api/table/${free._id}`)).status, 200);
});

test("tokens still waiting at midnight stay on the list", async () => {
  const { body } = await send(await newTable());
  const id = body.data.token._id;
  await app.models.KitchenToken.updateOne({ _id: id }, { dayKey: "2020-01-01" });
  const list = async () => (await app.call("GET", "/api/kitchen-tokens")).body.data.map((t: { _id: string }) => t._id);
  assert.ok((await list()).includes(id));
  await app.call("PATCH", `/api/kitchen-tokens/${id}`, { status: "done" });
  assert.ok(!(await list()).includes(id));
});

test("open-order and day filters use statuses and IST days", async () => {
  // 01:30 IST on the 11th.
  const r = await app.call("POST", "/api/order", orderBody(parcel, paid(100, { orderDate: "2026-01-10T20:00:00Z" })));
  assert.equal(r.status, 201);
  const id = r.body.data._id;
  const list = async (query: string) => (await app.call("GET", `/api/order?${query}`)).body.data as
    { _id: string; orderStatus: string }[];
  const has = async (query: string) => (await list(query)).some((o) => o._id === id);
  assert.equal(await has("startDate=2026-01-11&endDate=2026-01-11"), true);
  assert.equal(await has("startDate=2026-01-10&endDate=2026-01-10"), false);
  const open = await list("excludeStatus=Completed,Cancelled");
  assert.ok(!open.some((o) => ["Completed", "Cancelled"].includes(o.orderStatus)));
  assert.equal((await app.call("GET", "/api/order?startDate=nope")).status, 400);
});

test("busiest hour: 25 tables and parcels, everything at once", async () => {
  const tables = await Promise.all(Array.from({ length: 25 }, () => newTable()));
  const tokensBefore = await app.models.KitchenToken.countDocuments();
  let seed = 7;
  const random = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  let sent = 0;
  const bad: string[] = [];
  const check = (r: { status: number; body: { message?: string } }, allowed: number[]) => {
    if (!allowed.includes(r.status)) bad.push(`${r.status} ${r.body.message}`);
    return r;
  };

  const serveTable = async (t: { _id: unknown }) => {
    for (let visit = 0; visit < 2; visit++) {
      let id = "";
      for (let round = 0; round < 4; round++) {
        const key = newKey();
        sent++;
        // Some sends are repeated at once, as after a slow reply.
        const copies = random(3) === 0 ? 2 : 1;
        const replies = await Promise.all(Array.from({ length: copies }, () =>
          send(t, 1 + random(4), key, random(2) ? dal : tea)));
        replies.forEach(r => check(r, [200, 201]));
        id = (replies[0].body as { data: { orderId: string } }).data.orderId;
      }
      const o = await order(id);
      const total = o.bills.totalWithTax;
      const pay = paid(total, { expected: { total, amountPaid: o.amountPaid } });
      const end = random(5);
      if (end === 0) check(await put(id, { orderStatus: "Cancelled" }), [200]);
      else if (end === 1) check(await put(id, { orderStatus: "Completed", amountPaid: 0, paymentStatus: "Pending" }), [200]);
      else {
        // Double click on Pay while one more round comes in.
        sent++;
        const [a, b, r] = await Promise.all([put(id, pay), put(id, pay), send(t)]);
        check(a, [200, 409]); check(b, [200, 409]); check(r, [201]);
      }
    }
  };
  const serveParcels = async () => {
    for (let i = 0; i < 20; i++) {
      sent++;
      const r = check(await send(parcel, 1 + random(3)), [201]) as { body: { data: { orderId: string; orderTotal: number } } } & { status: number };
      await put(r.body.data.orderId, paid(r.body.data.orderTotal));
    }
  };
  await Promise.all([...tables.map(serveTable), serveParcels(), serveParcels()]);

  assert.deepEqual(bad, []);
  assert.equal((await app.models.KitchenToken.countDocuments()) - tokensBefore, sent);
  const numbers = (await app.models.KitchenToken.find({ dayKey: { $ne: "2020-01-01" } }).lean()).map((t: { tokenNo: number }) => t.tokenNo);
  assert.equal(new Set(numbers).size, numbers.length);
  for (const t of tables) {
    const open = await app.models.Order.countDocuments({ table: t._id, orderStatus: { $nin: ["Completed", "Cancelled"] } });
    assert.ok(open <= 1, `table ${t.tableNo} has ${open} open bills`);
  }
  await assertBooksBalance();
});

test("order search treats typed text as plain letters and returns at most 100", async () => {
  const bills = { subtotal: 1, total: 1, totalWithTax: 1 };
  await app.models.Order.insertMany(Array.from({ length: 120 }, (_, i) => ({
    customerDetails: { name: i === 0 ? "Ravi (Bus)" : "Searchable", phone: "0000000000" },
    bills, orderStatus: "Completed", orderDate: new Date(Date.now() - 400 * 86_400_000),
  })));
  const search = async (text: string) => {
    const r = await app.call("GET", `/api/order?search=${encodeURIComponent(text)}`);
    assert.equal(r.status, 200, r.body.message);
    return r.body.data;
  };
  assert.equal((await search("(bus")).length, 1);
  assert.equal((await search("searchable")).length, 100);
});
