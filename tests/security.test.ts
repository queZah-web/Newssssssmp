import assert from "node:assert/strict";
import { test } from "node:test";
import { LockManager } from "../src/security/locks.ts";
import { RateLimiter } from "../src/security/ratelimit.ts";
import { ActionTokens } from "../src/security/tokens.ts";

test("locks are exclusive and expire", async () => {
  let now = 0;
  const locks = new LockManager(() => now);
  assert.ok(locks.tryAcquire("buy:p1", 1000));
  assert.equal(locks.tryAcquire("buy:p1"), false);
  now = 1500;
  assert.ok(locks.tryAcquire("buy:p1"), "expired lock can be re-acquired");
  locks.release("buy:p1");
  const r = await locks.run("x", async () => 42);
  assert.equal(r, 42);
  assert.equal(locks.isHeld("x"), false);
});

test("rate limiter refills over time", () => {
  let now = 0;
  const rl = new RateLimiter(3, 1, () => now);
  assert.ok(rl.take("p"));
  assert.ok(rl.take("p"));
  assert.ok(rl.take("p"));
  assert.equal(rl.take("p"), false);
  now = 1000;
  assert.ok(rl.take("p"));
  assert.equal(rl.take("p"), false);
});

test("action tokens are single-use, owner-bound and expire", () => {
  let now = 0;
  const tokens = new ActionTokens(() => now);
  const a = tokens.issue("p1", { amount: 5 }, 1000);
  assert.equal(tokens.redeem(a, "p2"), undefined, "wrong owner burns the token");
  assert.equal(tokens.redeem(a, "p1"), undefined, "token already consumed");
  const b = tokens.issue("p1", { amount: 7 }, 1000);
  assert.deepEqual(tokens.redeem(b, "p1"), { amount: 7 });
  assert.equal(tokens.redeem(b, "p1"), undefined);
  const c = tokens.issue("p1", 1, 1000);
  now = 2000;
  assert.equal(tokens.redeem(c, "p1"), undefined, "expired");
});
