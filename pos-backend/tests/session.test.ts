import { test } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET = "test";

test("a login is renewed once it is over a day old", async () => {
  const { shouldRenew } = await import("../utils/session");
  const now = Date.now();
  const issued = (hoursAgo: number) => Math.floor(now / 1000) - hoursAgo * 3600;
  assert.equal(shouldRenew(issued(23), now), false);
  assert.equal(shouldRenew(issued(25), now), true);
});
