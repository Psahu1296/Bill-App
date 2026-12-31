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
  server = app.listen(0);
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

test("a deleted user's login stops working", async () => {
  assert.equal(await call("GET", "/api/table", "Gone"), 401);
  assert.equal(await call("GET", "/api/table", "Waiter"), 200);
});
