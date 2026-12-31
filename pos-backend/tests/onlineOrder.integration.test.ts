import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import { startTestApp } from "./testApp";

let app: Awaited<ReturnType<typeof startTestApp>>;
let recheckUnconfirmed: () => Promise<void>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let paneer: any, gone: any, orderByKey: (key: string) => Promise<any>;
let firstOrder = "";

// What the fake PhonePe says about each payment. No entry = unreachable.
const payments = new Map<string, { state: string; amount: number }>();
const paidAmounts: number[] = [];

before(async () => {
  const { phonePe } = await import("../services/phonePe");
  mock.method(phonePe, "isConfigured", () => true);
  mock.method(phonePe, "getStatus", async (id: string) => {
    const payment = payments.get(id);
    if (!payment) throw new Error("PhonePe is down");
    return { ...payment, transactionId: `PP_${id}` };
  });
  mock.method(phonePe, "pay", async ({ amountPaise }: { amountPaise: number }) => {
    paidAmounts.push(amountPaise);
    return { ok: true, redirectUrl: "https://pay.test.local" };
  });

  app = await startTestApp();
  ({ recheckUnconfirmed } = await import("../services/onlinePayment"));
  const dish = (name: string, price: number) => app.models.Dish.create({
    name, type: "veg", category: "main", isOnlineAvailable: true, variants: [{ size: "Full", price }],
  });
  paneer = await dish("Paneer", 200);
  gone = await dish("Gone", 90);
  await app.models.DeliveryArea.create({ name: "Station Road", deliveryFee: 40, minOrderAmount: 500 });
  orderByKey = (key: string) => app.models.Order.findOne({ idempotencyKey: key }).lean();
});
after(() => app.stop());

const line = (dish: { _id: unknown; name: string }, quantity = 1) =>
  ({ id: String(dish._id), name: dish.name, variantSize: "Full", quantity, pricePerQuantity: 1, price: quantity });
const body = (extra: object = {}) => ({
  orderType: "takeaway",
  customerDetails: { name: "Ramu", phone: "9876543210" },
  items: [line(paneer)],
  bills: { subtotal: 1, total: 1, totalWithTax: 1 },
  amountPaid: 0,
  paymentStatus: "Pending",
  ...extra,
});
const claim = (key: string, extra: object = {}) =>
  body({ amountPaid: 200, paymentStatus: "Paid", idempotencyKey: key, ...extra });
const place = (payload: object) => app.call("POST", "/api/customer/order", payload);
const placed = async (payload: object) => {
  const r = await place(payload);
  assert.equal(r.status, 201, r.body.message);
  return app.models.Order.findById(r.body.data._id).lean();
};
const callback = (merchantOrderId: string) =>
  app.call("POST", "/api/payment/phonepe/callback", { payload: { merchantOrderId, state: "COMPLETED", amount: 999999 } });
const records = (paymentId: string) => app.models.Payment.countDocuments({ paymentId });

test("a fake bill is replaced by our price", async () => {
  const order = await placed(body());
  firstOrder = String(order._id);
  assert.equal(order.bills.totalWithTax, 200);
  assert.equal(order.items[0].price, 200);
  assert.equal(order.balanceDueOnOrder, 200);
});

test('"Paid" without a payment id is saved unpaid', async () => {
  const order = await placed(body({ amountPaid: 200, paymentStatus: "Paid", paymentData: { state: "CONFIRMED" } }));
  assert.equal(order.paymentStatus, "Pending");
  assert.equal(order.amountPaid, 0);
  assert.deepEqual(order.paymentData ?? {}, {});
});

test("a completed payment sent 5 times at once is counted once", async () => {
  const key = "TXN_sess_1_1";
  payments.set(key, { state: "COMPLETED", amount: 200 });
  const replies = await Promise.all(Array.from({ length: 5 }, () => place(claim(key))));
  assert.deepEqual(replies.map(r => r.status), [201, 201, 201, 201, 201]);
  assert.equal(new Set(replies.map(r => r.body.data._id)).size, 1);
  await callback(key);
  const order = await orderByKey(key);
  assert.equal(order.amountPaid, 200);
  assert.equal(order.paymentStatus, "Paid");
  assert.equal(await records(key), 1);
});

test("paying less than the bill leaves the rest due", async () => {
  const key = "TXN_sess_2_2";
  payments.set(key, { state: "COMPLETED", amount: 1 });
  const order = await placed(claim(key));
  assert.equal(order.amountPaid, 1);
  assert.equal(order.balanceDueOnOrder, 199);
  assert.equal(order.paymentStatus, "Pending");
});

test("a failed payment makes no order", async () => {
  const key = "TXN_sess_3_3";
  payments.set(key, { state: "FAILED", amount: 200 });
  assert.equal((await place(claim(key))).status, 400);
  assert.equal(await orderByKey(key), null);
});

test("with PhonePe down the order is saved unconfirmed, and the recheck pays it once", async () => {
  const key = "TXN_sess_4_4";
  const order = await placed(claim(key));
  assert.equal(order.paymentData.state, "UNCONFIRMED");
  assert.equal(order.paymentStatus, "Pending");
  assert.equal(order.amountPaid, 0);
  assert.equal((await callback(key)).status, 502);

  payments.set(key, { state: "COMPLETED", amount: 200 });
  await recheckUnconfirmed();
  await recheckUnconfirmed();
  const after = await orderByKey(key);
  assert.equal(after.amountPaid, 200);
  assert.equal(after.paymentStatus, "Paid");
  assert.equal(await records(key), 1);
});

test("a forged callback changes nothing; callback and recheck together pay once", async () => {
  const key = "TXN_sess_5_5";
  await placed(claim(key));
  payments.set(key, { state: "PENDING", amount: 200 });
  assert.equal((await callback(key)).status, 200);
  assert.equal((await callback("TXN_nobody_1")).status, 200);
  assert.equal((await callback("junk")).status, 200);
  assert.equal((await orderByKey(key)).amountPaid, 0);

  payments.set(key, { state: "COMPLETED", amount: 200 });
  await Promise.all([callback(key), recheckUnconfirmed(), callback(key)]);
  assert.equal((await orderByKey(key)).amountPaid, 200);
  assert.equal(await records(key), 1);
});

test("a paid order with a removed dish is kept and flagged", async () => {
  const key = "TXN_sess_6_6";
  payments.set(key, { state: "COMPLETED", amount: 90 });
  await app.models.Dish.deleteOne({ _id: gone._id });
  const order = await placed(claim(key, {
    items: [line(gone)], bills: { subtotal: 90, total: 90, totalWithTax: 90 }, specialInstructions: "No onion",
  }));
  assert.match(order.customerDetails.specialInstructions, /^CHECK THE BILL: .* No onion$/);
  assert.equal(order.amountPaid, 90);
  assert.equal(order.items.length, 1);
  assert.equal(order.paymentData.checkBill, true);
});

test("another order's payment id is refused", async () => {
  const key = `TXN_${firstOrder}_1`;
  payments.set(key, { state: "COMPLETED", amount: 200 });
  assert.equal((await place(claim(key))).status, 400);
});

test("delivery fee, free delivery and unknown area", async () => {
  const delivery = (deliveryAddress: string, quantity: number) =>
    body({ orderType: "delivery", deliveryAddress, items: [line(paneer, quantity)] });
  assert.equal((await placed(delivery("Station Road, House 4, temple", 1))).bills.totalWithTax, 240);
  assert.equal((await placed(delivery("Station Road", 3))).bills.totalWithTax, 600);
  const unknown = await place(delivery("Station Roadside, House 4", 1));
  assert.equal(unknown.status, 400);
  assert.equal(unknown.body.message, "Pick a delivery area.");
});

test("added items are priced by us", async () => {
  const r = await app.call("PATCH", `/api/customer/order/${firstOrder}/add-items`, {
    newItems: [line(paneer, 2)], updatedBills: { total: 1, totalWithTax: 1 },
  });
  assert.equal(r.status, 200, r.body.message);
  assert.equal(r.body.data.batch, 2);
  const order = await app.models.Order.findById(firstOrder).lean();
  assert.equal(order.bills.totalWithTax, 600);
  assert.equal(order.balanceDueOnOrder, 600);
});

test("paying an existing order asks for its balance", async () => {
  const r = await app.call("POST", "/api/payment/phonepe/initiate", {
    amount: 1, orderId: firstOrder, redirectUrl: "https://app.test.local",
  });
  assert.equal(r.status, 200, r.body.message);
  assert.equal(paidAmounts.at(-1), 60000);
});

test("an underpaid deposit is not marked paid", async () => {
  const preOrder = await app.models.PreOrder.create({
    customerName: "Ramu", customerPhone: "9876543210", scheduledFor: new Date(Date.now() + 86_400_000),
    estimatedTotal: 1000, depositAmount: 500,
  });
  const key = `DEP_${preOrder._id}_1`;
  payments.set(key, { state: "COMPLETED", amount: 1 });
  await callback(key);
  assert.equal((await app.models.PreOrder.findById(preOrder._id)).depositPaid, false);
  payments.set(key, { state: "COMPLETED", amount: 500 });
  await callback(key);
  assert.equal((await app.models.PreOrder.findById(preOrder._id)).depositPaid, true);
});

test("orders looked up by phone show no address or phone", async () => {
  const r = await app.call("GET", "/api/customer/orders/9876543210");
  assert.equal(r.status, 200);
  assert.ok(r.body.data.length > 0);
  for (const order of r.body.data) {
    assert.deepEqual(order.customerDetails, { name: "Ramu" });
    assert.ok(!("deliveryAddress" in order) && !("idempotencyKey" in order) && !("paymentData" in order));
  }
});

test("a paid order is kept when its phone, name or timing would refuse an unpaid one", async () => {
  const odd = { customerDetails: { name: "R".repeat(100), phone: "1234567890" } };
  assert.equal((await place(body(odd))).status, 400);
  const key = "TXN_sess_7_7";
  payments.set(key, { state: "COMPLETED", amount: 200 });
  await app.models.StoreSetting.findOneAndUpdate(
    { key: "online_orders" }, { value: "false" }, { upsert: true });
  try {
    assert.equal((await place(body())).status, 503);
    const order = await placed(claim(key, odd));
    assert.equal(order.paymentStatus, "Paid");
    assert.equal(order.customerDetails.name.length, 80);
  } finally {
    await app.models.StoreSetting.deleteOne({ key: "online_orders" });
  }
});

test("many unpayable orders do not keep a real one from being rechecked", async () => {
  const key = "TXN_sess_8_8";
  const waiting = { bills: { subtotal: 200, total: 200, totalWithTax: 200 }, paymentData: { state: "UNCONFIRMED" } };
  await app.models.Order.create({
    ...body(waiting), idempotencyKey: key, orderDate: new Date(Date.now() - 3_600_000),
  });
  await app.models.Order.insertMany(Array.from({ length: 25 }, (_, i) => ({
    ...body(waiting), idempotencyKey: `TXN_fake${i}_1`, orderDate: new Date(),
  })));
  payments.set(key, { state: "COMPLETED", amount: 200 });
  await recheckUnconfirmed();
  await recheckUnconfirmed();
  assert.equal((await orderByKey(key)).paymentStatus, "Paid");
});

test("while PhonePe is unreachable the status is PENDING, not FAILED", async () => {
  const r = await app.call("GET", "/api/payment/phonepe/status/TXN_unreachable_1");
  assert.equal(r.status, 200);
  assert.equal(r.body.data.state, "PENDING");
});
