import assert from "node:assert/strict";
import { test } from "node:test";
import type { DTEvents } from "../src/core/bus.ts";
import { EventBus } from "../src/core/events.ts";
import { MemoryKV } from "../src/data/kv.ts";
import { DocumentStore } from "../src/data/store.ts";
import { WalletService } from "../src/economy/wallet.ts";

function setup() {
  const kv = new MemoryKV();
  const store = new DocumentStore(kv);
  const bus = new EventBus<DTEvents>();
  const events: DTEvents["wallet.changed"][] = [];
  bus.on("wallet.changed", (e) => events.push(e));
  return { kv, store, bus, wallet: new WalletService(store, bus), events };
}

test("credit and debit with ledger history", () => {
  const { wallet, events } = setup();
  assert.ok(wallet.adjust("p1", "cr", 1000, "starter").ok);
  assert.ok(wallet.adjust("p1", "cr", -250, "purchase", "Ocean Pearl").ok);
  assert.equal(wallet.balance("p1", "cr"), 750);
  const h = wallet.history("p1");
  assert.equal(h.length, 2);
  assert.equal(h[0]?.d, -250);
  assert.equal(h[0]?.b, 750);
  assert.equal(h[0]?.n, "Ocean Pearl");
  assert.equal(events.length, 2);
});

test("never negative, never above cap, integers only", () => {
  const { wallet } = setup();
  const r1 = wallet.adjust("p1", "cr", -1, "purchase");
  assert.equal(r1.ok, false);
  assert.equal(!r1.ok && r1.error, "insufficient_funds");
  const r2 = wallet.adjust("p1", "pc", 100_000_000, "reward");
  assert.equal(!r2.ok && r2.error, "cap_exceeded");
  const r3 = wallet.adjust("p1", "cr", 1.5, "reward");
  assert.equal(!r3.ok && r3.error, "invalid_amount");
  const r4 = wallet.adjust("p1", "cr", Number.MAX_SAFE_INTEGER + 1, "reward");
  assert.equal(!r4.ok && r4.error, "invalid_amount");
  assert.equal(wallet.balance("p1", "cr"), 0);
});

test("multi-leg transfer is all-or-nothing", () => {
  const { wallet } = setup();
  wallet.adjust("a", "cr", 100, "starter");
  const fail = wallet.apply({
    reason: "transfer_out",
    legs: [
      { playerId: "a", currency: "cr", delta: -150 },
      { playerId: "b", currency: "cr", delta: 150, reason: "transfer_in" },
    ],
  });
  assert.equal(fail.ok, false);
  assert.equal(wallet.balance("a", "cr"), 100);
  assert.equal(wallet.balance("b", "cr"), 0);
  assert.equal(wallet.history("b").length, 0, "no ledger entry for failed transaction");

  const okTx = wallet.apply({
    reason: "transfer_out",
    legs: [
      { playerId: "a", currency: "cr", delta: -60, note: "b" },
      { playerId: "b", currency: "cr", delta: 60, reason: "transfer_in", note: "a" },
    ],
  });
  assert.ok(okTx.ok);
  assert.equal(wallet.balance("a", "cr"), 40);
  assert.equal(wallet.balance("b", "cr"), 60);
  assert.equal(wallet.history("b")[0]?.r, "transfer_in");
});

test("same-player legs accumulate before validation", () => {
  const { wallet } = setup();
  wallet.adjust("a", "cr", 50, "starter");
  const r = wallet.apply({
    reason: "purchase",
    legs: [
      { playerId: "a", currency: "cr", delta: -30 },
      { playerId: "a", currency: "cr", delta: -30, reason: "fee" },
    ],
  });
  assert.equal(r.ok, false, "second leg would overdraw");
  assert.equal(wallet.balance("a", "cr"), 50);
});

test("transaction ids cannot be replayed, even after restart", () => {
  const { kv, store, bus, wallet } = setup();
  assert.ok(wallet.adjust("p", "cr", 10, "reward", undefined, "tx-fixed").ok);
  const again = wallet.adjust("p", "cr", 10, "reward", undefined, "tx-fixed");
  assert.equal(!again.ok && again.error, "duplicate");
  store.flush();
  const restarted = new WalletService(new DocumentStore(kv), bus);
  const replay = restarted.adjust("p", "cr", 10, "reward", undefined, "tx-fixed");
  assert.equal(!replay.ok && replay.error, "duplicate");
  assert.equal(restarted.balance("p", "cr"), 10);
});

test("transactions are persisted in the same call (crash safety)", () => {
  const { kv, wallet } = setup();
  wallet.adjust("p", "at", 7, "reward");
  const fresh = new WalletService(new DocumentStore(kv), new EventBus<DTEvents>());
  assert.equal(fresh.balance("p", "at"), 7);
  assert.equal(fresh.history("p").length, 1);
});

test("ledger keeps the newest 60 entries", () => {
  const { wallet } = setup();
  for (let i = 0; i < 75; i++) wallet.adjust("p", "cr", 1, "reward");
  const h = wallet.history("p");
  assert.equal(h.length, 60);
  assert.equal(h[0]?.b, 75);
});

test("setBalance and totals", () => {
  const { wallet } = setup();
  wallet.setBalance("a", "dc", 500);
  wallet.setBalance("b", "dc", 250);
  wallet.setBalance("a", "dc", 100);
  assert.equal(wallet.balance("a", "dc"), 100);
  assert.equal(wallet.totals().dc, 350);
  assert.equal(wallet.history("a")[0]?.r, "admin_set");
});
