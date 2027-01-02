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
// Blank wins over .env, so no test can use a real account.
for (const name of ["PHONEPE_CLIENT_ID", "PHONEPE_CLIENT_SECRET",
  "FIREBASE_PROJECT_ID", "FIREBASE_CLIENT_EMAIL", "FIREBASE_PRIVATE_KEY"]) process.env[name] = "";

export const WALK_IN_PHONE = "0000000000";

/** Starts the real app on an empty local database, signed in as one waiter. */
export async function startTestApp() {
  const client = new mongoose.mongo.MongoClient(uri!);
  await client.db("dhaba-pos").dropDatabase();
  await client.close();

  const { connectMongo } = await import("../db/mongo");
  const { default: app } = await import("../app");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const models: any = await import("../models");
  await connectMongo();
  await Promise.all(Object.values(mongoose.models).map(m => m.init()));

  const bcrypt = await import("bcryptjs");
  const user = await models.User.create({
    name: "Waiter", email: "w@test.local", password: await bcrypt.hash("secret", 4), role: "Waiter",
  });
  const cookie = `accessToken=${jwt.sign({ _id: String(user._id) }, "test")}`;

  const server: Server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, body: (await res.json()) as any };
  };

  const stop = async () => {
    server.close();
    server.closeAllConnections();
    await mongoose.disconnect();
    setTimeout(() => process.exit(process.exitCode ?? 0), 500); // cron timers keep the loop alive
  };

  return { models, call, stop, base };
}
