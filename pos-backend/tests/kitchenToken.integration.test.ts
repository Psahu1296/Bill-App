import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";

// Safety: pos-backend/.env points at production. Only ever a local mongod.
const uri = process.env.TEST_MONGODB_URI;
if (!uri || !uri.startsWith("mongodb://127.0.0.1:")) {
  throw new Error("TEST_MONGODB_URI must start with mongodb://127.0.0.1:");
}
process.env.MONGODB_URI = uri;
process.env.JWT_SECRET = "test";
process.env.NODE_ENV = "test";

let server: Server;
let base = "";
let cookie = "";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let models: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let t1: any, parcel: any, dal: any, gutka: any;

before(async () => {
  const client = new mongoose.mongo.MongoClient(uri);
  await client.db("dhaba-pos").dropDatabase();
  await client.close();

  const { connectMongo } = await import("../db/mongo");
  const { default: app } = await import("../app");
  models = await import("../models");
  await connectMongo();
  await Promise.all(Object.values(mongoose.models).map(m => m.init()));

  const user = await models.User.create({ name: "Waiter", email: "w@test.local", password: "x", role: "Waiter" });
  cookie = `accessToken=${jwt.sign({ _id: String(user._id) }, "test")}`;
  t1 = await models.Table.create({ tableNo: 1 });
  parcel = await models.Table.findOne({ tableNo: 0 });
  dal = await models.Dish.create({ name: "Dal", type: "veg", category: "main", variants: [{ size: "Full", price: 100 }] });
  gutka = await models.Dish.create({ name: "Gutka", type: "veg", category: "other", variants: [{ size: "Full", price: 10 }] });

  server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  setTimeout(() => process.exit(process.exitCode ?? 0), 500); // cron timers keep the loop alive
});

async function call(method: string, path: string, body?: unknown, auth = true) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(auth && { Cookie: cookie }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, body: (await res.json()) as any };
}

const send = (clientKey: string, table: { _id: unknown }, dish = dal, quantity = 1, auth = true) =>
  call("POST", "/api/kitchen-tokens", {
    clientKey, tableId: String(table._id), lines: [{ dishId: String(dish._id), variantSize: "Full", quantity }],
  }, auth);

const order = (id: string) => models.Order.findById(id).lean();

let firstOrderId = "";

test("first round creates the order, token 1, table booked", async () => {
  const r = await send("round-0001", t1, dal, 2);
  assert.equal(r.status, 201);
  assert.equal(r.body.data.token.tokenNo, 1);
  assert.equal(r.body.data.token.createdBy, "Waiter");
  assert.equal(r.body.data.orderTotal, 200);
  firstOrderId = r.body.data.orderId;
  const table = await models.Table.findById(t1._id).lean();
  assert.equal(table.status, "Booked");
  assert.equal(String(table.currentOrderId), firstOrderId);
});

test("same clientKey again returns the same token", async () => {
  const r = await send("round-0001", t1, dal, 2);
  assert.equal(r.status, 200);
  assert.equal(r.body.data.token.tokenNo, 1);
  assert.equal(r.body.data.orderId, firstOrderId);
  assert.equal(await models.Order.countDocuments(), 1);
  assert.equal((await order(firstOrderId)).items.length, 1);
});

test("second round appends to the same order", async () => {
  const r = await send("round-0002", t1);
  assert.equal(r.status, 201);
  assert.equal(r.body.data.token.tokenNo, 2);
  assert.equal(r.body.data.orderId, firstOrderId);
  assert.equal(r.body.data.round, 2);
  const o = await order(firstOrderId);
  assert.equal(o.bills.totalWithTax, 300);
  assert.equal(o.balanceDueOnOrder, 300);
});

test("5 parallel rounds lose nothing", async () => {
  const results = await Promise.all([3, 4, 5, 6, 7].map(n => send(`round-000${n}`, t1)));
  assert.deepEqual(results.map(r => r.body.data.token.tokenNo).sort(), [3, 4, 5, 6, 7]);
  assert.ok(results.every(r => r.body.data.orderId === firstOrderId));
  const o = await order(firstOrderId);
  assert.equal(o.items.length, 7);
  assert.equal(o.bills.totalWithTax, 800);
  assert.equal(o.balanceDueOnOrder, 800);
});

test("after Completed and Paid, a new round opens a new order", async () => {
  const done = await call("PUT", `/api/order/${firstOrderId}`, { orderStatus: "Completed", paymentStatus: "Paid" });
  assert.equal(done.status, 200);
  const r = await send("round-0008", t1);
  assert.equal(r.status, 201);
  assert.notEqual(r.body.data.orderId, firstOrderId);
  // Walk-in: the settled order owes nothing, and the new table is still open, so it is not a debt yet.
  const ledger = await models.CustomerLedger.findOne({ customerPhone: "0000000000" }).lean();
  assert.equal(ledger?.balanceDue ?? 0, 0);
});

test("parcel rounds are separate orders with no table number", async () => {
  const a = await send("parcel-0001", parcel);
  const b = await send("parcel-0002", parcel);
  assert.notEqual(a.body.data.orderId, b.body.data.orderId);
  assert.equal(a.body.data.token.tableNo, null);
  assert.equal(b.body.data.token.tableNo, null);
});

test("gutka only: order but no token", async () => {
  const r = await send("gutka-0001", parcel, gutka);
  assert.equal(r.status, 201);
  assert.equal(r.body.data.token, null);
  assert.ok(await order(r.body.data.orderId));
});

test("no cookie is rejected", async () => {
  const r = await send("round-noauth", t1, dal, 1, false);
  assert.equal(r.status, 401);
});

test("POST /api/order still creates, books and records debt", async () => {
  const t2 = await models.Table.create({ tableNo: 2 });
  const r = await call("POST", "/api/order", {
    customerDetails: { name: "Ramu", phone: "9999999999", guests: 1 },
    bills: { total: 100, totalWithTax: 100 },
    items: [{ id: String(dal._id), name: "Dal", quantity: 1, pricePerQuantity: 100, price: 100 }],
    table: String(t2._id),
    idempotencyKey: "menu-order-key",
  });
  assert.equal(r.status, 201);
  assert.equal(r.body.data.idempotencyKey, "order:menu-order-key");
  assert.equal((await models.Table.findById(t2._id).lean()).status, "Booked");
  const ledger = await models.CustomerLedger.findOne({ customerPhone: "9999999999" }).lean();
  assert.equal(ledger.balanceDue, 100);
});

test("the same round sent twice at once is billed once", async () => {
  const t3 = await models.Table.create({ tableNo: 3 });
  // First round of a free table, then an add-on round: both paths must hold.
  for (const [key, total] of [["overlap-0001", 100], ["overlap-0002", 200]] as const) {
    const [a, b] = await Promise.all([send(key, t3), send(key, t3)]);
    assert.equal(a.body.data.orderId, b.body.data.orderId);
    assert.equal(a.body.data.token.tokenNo, b.body.data.token.tokenNo);
    const orders = await models.Order.find({ table: t3._id }).lean();
    assert.equal(orders.length, 1);
    assert.equal(orders[0].bills.totalWithTax, total);
  }
});

test("two first rounds for one free table share one order", async () => {
  const t4 = await models.Table.create({ tableNo: 4 });
  const [a, b] = await Promise.all([send("first-000a", t4), send("first-000b", t4)]);
  assert.equal(a.body.data.orderId, b.body.data.orderId);
  assert.equal((await order(a.body.data.orderId)).bills.totalWithTax, 200);
});

test("retry after a lost token works even if the dish sold out meanwhile", async () => {
  const t5 = await models.Table.create({ tableNo: 5 });
  const first = await send("lost-000001", t5);
  await models.KitchenToken.deleteOne({ clientKey: "lost-000001" });
  await models.Dish.updateOne({ _id: dal._id }, { isAvailable: false });
  const again = await send("lost-000001", t5);
  await models.Dish.updateOne({ _id: dal._id }, { isAvailable: true });
  assert.equal(again.status, 201);
  assert.equal(again.body.data.orderId, first.body.data.orderId);
  assert.ok(again.body.data.token);
  assert.equal((await order(first.body.data.orderId)).items.length, 1);
});
