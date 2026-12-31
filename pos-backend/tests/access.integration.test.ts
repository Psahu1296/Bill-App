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
const cookies: Record<string, string> = {};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let User: any;

before(async () => {
  const client = new mongoose.mongo.MongoClient(uri);
  await client.db("dhaba-pos").dropDatabase();
  await client.close();
  const { connectMongo } = await import("../db/mongo");
  const { default: app } = await import("../app");
  ({ User } = await import("../models"));
  await connectMongo();
  for (const role of ["Admin", "Waiter", "Gone"]) {
    const user = await User.create({ name: role, email: `${role}@test.local`, password: "x", role });
    cookies[role] = `accessToken=${jwt.sign({ _id: String(user._id) }, "test")}`;
  }
  await User.deleteOne({ role: "Gone" });
  server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server?.close();
  server?.closeAllConnections();
  await mongoose.disconnect();
  setTimeout(() => process.exit(process.exitCode ?? 0), 500); // cron timers keep the loop alive
});

const call = async (method: string, path: string, who?: string, body?: BodyInit) =>
  (await fetch(base + path, {
    method,
    headers: {
      ...(who && { Cookie: cookies[who] }),
      ...(typeof body === "string" && { "Content-Type": "application/json" }),
    },
    body,
  })).status;

const upload = () => {
  const form = new FormData();
  form.append("database", new Blob(["not a database"]), "x.db");
  return form;
};

test("the database upload is for admins only", async () => {
  assert.equal(await call("POST", "/api/migration/upload", undefined, upload()), 401);
  assert.equal(await call("POST", "/api/migration/upload", "Waiter", upload()), 403);
  assert.equal(await call("POST", "/api/migration/upload", "Admin", upload()), 200); // allowed through; an empty file copies nothing
});

test("export, import and delete of all data are for admins only", async () => {
  for (const [method, path] of [["GET", "/api/data/export"], ["POST", "/api/data/import"], ["DELETE", "/api/data/delete"]]) {
    assert.equal(await call(method, path), 401);
    assert.equal(await call(method, path, "Waiter"), 403);
  }
  assert.equal(await call("GET", "/api/data/stats", "Admin"), 200);
});

test("only an admin can create an account", async () => {
  const body = (email: string) => JSON.stringify({ name: "New", phone: "9999999999", email, password: "secret12", role: "Waiter" });
  assert.equal(await call("POST", "/api/user/register", undefined, body("a@test.local")), 401);
  assert.equal(await call("POST", "/api/user/register", "Waiter", body("a@test.local")), 403);
  assert.equal(await call("POST", "/api/user/register", "Admin", body("a@test.local")), 201);
});

const send = async (method: string, path: string, cookie?: string, body?: unknown) => {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie && { Cookie: cookie }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, body: (await res.json()) as any, cookies: res.headers.getSetCookie() };
};

const idOf = async (name: string) => String((await User.findOne({ name }))._id);

const cookieIssued = async (name: string, hoursAgo: number) => {
  const iat = Math.floor(Date.now() / 1000) - hoursAgo * 3600;
  return `accessToken=${jwt.sign({ _id: await idOf(name), iat }, "test")}`;
};

test("an old login is renewed, a fresh one is not", async () => {
  const old = await send("GET", "/api/user", await cookieIssued("Waiter", 48));
  assert.equal(old.status, 200);
  assert.equal(old.cookies.length, 1);
  assert.match(old.cookies[0], /^accessToken=[^;]+;.*Max-Age=1209600/);
  assert.deepEqual((await send("GET", "/api/user", await cookieIssued("Waiter", 0))).cookies, []);
});

test("logout only clears the cookie, even for an old login", async () => {
  const out = await send("POST", "/api/user/logout", await cookieIssued("Waiter", 48));
  assert.equal(out.status, 200);
  assert.equal(out.cookies.length, 1);
  assert.match(out.cookies[0], /^accessToken=;.*Expires=Thu, 01 Jan 1970/);
});

test("accounts are for admins only", async () => {
  const id = await idOf("Waiter");
  for (const [method, path] of [["GET", "/api/user/accounts"], ["PUT", `/api/user/accounts/${id}/password`], ["DELETE", `/api/user/accounts/${id}`]]) {
    assert.equal(await call(method, path, "Waiter"), 403);
  }
  const list = await send("GET", "/api/user/accounts", cookies.Admin);
  assert.equal(list.status, 200);
  assert.ok(list.body.data.length >= 2);
  assert.ok(list.body.data.every((account: object) => !("password" in account)));
});

test("an admin cannot delete their own account or another admin", async () => {
  const other = await User.create({ name: "Boss", email: "boss@test.local", password: "x", role: "Admin" });
  assert.equal(await call("DELETE", `/api/user/accounts/${await idOf("Admin")}`, "Admin"), 400);
  assert.equal(await call("DELETE", `/api/user/accounts/${other._id}`, "Admin"), 400);
  assert.ok(await User.findById(other._id));
});

test("a changed password replaces the old one, and the account can be deleted", async () => {
  const email = "cashier@test.local";
  const created = await send("POST", "/api/user/register", cookies.Admin, { name: "Cashier", phone: "9999999999", email, password: "first-pass", role: "Cashier" });
  assert.equal(created.status, 201);
  const path = `/api/user/accounts/${created.body.data._id}`;

  assert.equal((await send("PUT", `${path}/password`, cookies.Admin, { password: "short" })).status, 400);
  assert.equal((await send("PUT", `${path}/password`, cookies.Admin, { password: "second-pass" })).status, 200);
  assert.equal((await send("POST", "/api/user/login", undefined, { email, password: "first-pass" })).status, 401);
  assert.equal((await send("POST", "/api/user/login", undefined, { email, password: "second-pass" })).status, 200);
  assert.equal((await send("DELETE", path, cookies.Admin)).status, 200);
  assert.equal(await User.findOne({ email }), null);
});

test("a changed password ends the account's older logins", async () => {
  const user = await User.create({ name: "Lost phone", email: "lost@test.local", password: "x", role: "Waiter" });
  const oldLogin = await cookieIssued("Lost phone", 1);
  assert.equal((await send("GET", "/api/table", oldLogin)).status, 200);
  assert.equal((await send("PUT", `/api/user/accounts/${user._id}/password`, cookies.Admin, { password: "second-pass" })).status, 200);
  assert.equal((await send("GET", "/api/table", oldLogin)).status, 401);
  assert.equal((await send("GET", "/api/table", await cookieIssued("Lost phone", 0))).status, 200);

  const owner = await User.create({ name: "Owner", email: "owner@test.local", password: "x", role: "Admin" });
  const own = await send("PUT", `/api/user/accounts/${owner._id}/password`, await cookieIssued("Owner", 1), { password: "admin-pass" });
  assert.equal((await send("GET", "/api/table", own.cookies.at(-1)!.split(";")[0])).status, 200);
});

test("login refuses fields that are not text", async () => {
  const res = await send("POST", "/api/user/login", undefined, { email: { $gt: "" }, password: "x" });
  assert.equal(res.status, 400);
});

test("only an admin can change the online settings", async () => {
  assert.equal(await call("PUT", "/api/online-config/flags", "Waiter"), 403);
  assert.equal(await call("POST", "/api/online-config/delivery-areas", "Waiter"), 403);
  assert.equal(await call("PUT", "/api/settings/online-orders", "Waiter"), 403);
});

test("a wrong confirmation password is refused without signing out", async () => {
  const { Order } = await import("../models");
  const order = await Order.create({ customerDetails: { name: "Ramu" }, bills: { total: 100 } });
  const res = await send("DELETE", `/api/order/${order._id}`, cookies.Waiter, { password: "wrong" });
  assert.equal(res.status, 403);
  assert.ok(await Order.findById(order._id));
  const reset = await send("POST", "/api/data/reset", cookies.Admin, { confirmPhrase: "RESET", password: "wrong" });
  assert.equal(reset.status, 403);
});

test("a deleted user's login stops working", async () => {
  assert.equal(await call("GET", "/api/table", "Gone"), 401);
  assert.equal(await call("GET", "/api/table", "Waiter"), 200);
});

test("only an admin can delete ledgers, expenses, dishes, staff and salary payments", async () => {
  const id = String(new mongoose.Types.ObjectId());
  for (const [method, path] of [
    ["DELETE", "/api/ledger/9000000001"],
    ["POST", "/api/ledger/9000000001/merge-into/9000000002"],
    ["DELETE", `/api/expenses/${id}`],
    ["DELETE", `/api/dishes/${id}`],
    ["DELETE", `/api/staff/${id}`],
    ["DELETE", `/api/staff/${id}/payments/${id}`],
  ]) {
    assert.equal(await call(method, path, "Waiter"), 403, path);
    assert.equal(await call(method, path, "Admin"), 404, path); // allowed through; there is no such record
  }
});

test("a phone number alone shows no name, address or notes of its pre-orders", async () => {
  const { PreOrder } = await import("../models");
  await PreOrder.create({
    customerName: "Ramu", customerPhone: "9000000003", scheduledFor: new Date(), items: [{ name: "Thali", quantity: 2 }],
    deliveryAddress: "12 Main Road", specialInstructions: "ring twice", adminNote: "pays late",
  });
  const res = await send("GET", "/api/requests/preorder/by-phone/9000000003");
  assert.equal(res.body.data[0].items[0].name, "Thali");
  assert.doesNotMatch(JSON.stringify(res.body), /Ramu|Main Road|ring twice|pays late|9000000003/);
});

test("someone not signed in cannot rename a customer", async () => {
  const profile = { phone: "9000000004", name: "Sita", preferredArea: "Market" };
  assert.equal((await send("POST", "/api/customer/profile", undefined, profile)).body.data.name, "Sita");
  await send("POST", "/api/customer/profile", undefined, { ...profile, name: "Fake" });
  const patched = await send("PATCH", "/api/customer/profile/9000000004", undefined, { name: "Fake", preferredArea: "Station" });
  assert.equal(patched.body.data.name, "Sita");
  assert.equal(patched.body.data.preferredArea, "Station");
});

test("the customer app is told whether online orders are on", async () => {
  for (const isOnline of [false, true]) {
    assert.equal((await send("PUT", "/api/settings/online-orders", cookies.Admin, { isOnline })).status, 200);
    assert.equal((await send("GET", "/api/customer/pos-status")).body.data.isOnline, isOnline);
  }
});

test("only our own sites may use a staff login", async () => {
  const allowed = async (origin: string) =>
    (await fetch(`${base}/health`, { headers: { Origin: origin } })).headers.get("access-control-allow-origin");
  for (const ours of ["https://app.sahudhaba.in", "https://sahudhaba.in", "https://users.sahu-dhaba-pos.co.in", "http://localhost:4175"]) {
    assert.equal(await allowed(ours), ours);
  }
  for (const other of ["https://evil.trycloudflare.com", "https://evil.sahu-dhaba-pos.co.in"]) {
    assert.equal(await allowed(other), null);
  }
});
