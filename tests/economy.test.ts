import assert from "node:assert/strict";
import { test } from "node:test";
import type { DTEvents } from "../src/core/bus.ts";
import { EventBus } from "../src/core/events.ts";
import { MemoryKV } from "../src/data/kv.ts";
import { PlayerRepo } from "../src/data/players.ts";
import { DocumentStore } from "../src/data/store.ts";
import { parseAmount } from "../src/economy/parse.ts";
import { TransferService, transferFee } from "../src/economy/transfer.ts";
import { WalletService } from "../src/economy/wallet.ts";
import { RateLimiter } from "../src/security/ratelimit.ts";

test("parseAmount accepts what players type, rejects the rest", () => {
  const ok: Array<[string, number]> = [
    ["1500", 1500],
    ["1,500", 1500],
    [" 1 500 ", 1500],
    ["1.5k", 1500],
    ["1.25K", 1250],
    ["2m", 2_000_000],
    ["1b", 1_000_000_000],
    ["1.234k", 1234],
    ["0.5k", 500],
  ];
  for (const [input, value] of ok) assert.equal(parseAmount(input), value, input);
  for (const bad of ["", "0", "-5", "1.5", "1e3", "abc", "1.2345k", "0.0001k", "1..5k", "k", "9999999999999999999"])
    assert.equal(parseAmount(bad), undefined, bad);
  assert.equal(parseAmount("0", true), 0, "zero allowed for set-balance");
});

function setup() {
  let now = 0;
  const store = new DocumentStore(new MemoryKV());
  const bus = new EventBus<DTEvents>();
  const players = new PlayerRepo(store);
  const wallet = new WalletService(store, bus);
  const limiter = new RateLimiter(6, 6 / 60, () => now);
  const done: string[] = [];
  const transfers = new TransferService(wallet, players, limiter, (r) => done.push(r.id));
  players.touch("a", "Alex");
  players.touch("b", "Bea");
  wallet.adjust("a", "cr", 10_000, "starter");
  return { store, players, wallet, transfers, done, tick: (ms: number) => (now += ms) };
}

test("transfer fee: 1% with a minimum, destroyed", () => {
  assert.equal(transferFee(1), 1);
  assert.equal(transferFee(99), 1);
  assert.equal(transferFee(1_000), 10);
  assert.equal(transferFee(12_345), 123);
  const { wallet, transfers } = setup();
  const q = transfers.quote("a", "b", "cr", 1_000);
  assert.ok(q.ok);
  const r = transfers.execute(q.value, "k1");
  assert.ok(r.ok);
  assert.equal(wallet.balance("a", "cr"), 10_000 - 1_000 - 10);
  assert.equal(wallet.balance("b", "cr"), 1_000);
  assert.equal(wallet.totals().cr, 10_000 - 10, "fee left the economy");
});

test("transfer validation", () => {
  const { transfers } = setup();
  const code = (r: { ok: boolean; error?: string }) => (r.ok ? "ok" : r.error);
  assert.equal(code(transfers.quote("a", "a", "cr", 10)), "self");
  assert.equal(code(transfers.quote("a", "ghost", "cr", 10)), "unknown_recipient");
  assert.equal(code(transfers.quote("a", "b", "at", 10)), "not_transferable");
  assert.equal(code(transfers.quote("a", "b", "et", 10)), "not_transferable");
  assert.equal(code(transfers.quote("a", "b", "zz", 10)), "invalid_currency");
  assert.equal(code(transfers.quote("a", "b", "cr", 0)), "invalid_amount");
  assert.equal(code(transfers.quote("a", "b", "cr", 1.5)), "invalid_amount");
  assert.equal(code(transfers.quote("a", "b", "cr", 2_000_000)), "above_max");
  // balance 10,000: 9,901 + 99 fee fits exactly, 9,902 + 99 does not
  assert.equal(code(transfers.quote("a", "b", "cr", 9_902)), "insufficient_funds", "amount + fee must be covered");
  assert.equal(code(transfers.quote("a", "b", "cr", 9_901)), "ok");
});

test("a confirmation executes once; stats and ledger are recorded", () => {
  const { transfers, wallet, players, done } = setup();
  const q = transfers.quote("a", "b", "cr", 500);
  assert.ok(q.ok);
  assert.ok(transfers.execute(q.value, "same").ok);
  const again = transfers.execute(q.value, "same");
  assert.equal(!again.ok && again.error, "duplicate");
  assert.equal(wallet.balance("b", "cr"), 500, "paid once");
  assert.equal(done.length, 1);
  const s = players.stats("a");
  assert.deepEqual([s.transfersSent, s.creditsSent, s.feesPaid], [1, 500, 5]);
  assert.equal(players.stats("b").creditsReceived, 500);
  const ledger = wallet.history("a").map((e) => [e.r, e.d, e.n]);
  assert.deepEqual(ledger.slice(0, 2), [
    ["transfer_out", -500, "Bea"],
    ["fee", -5, "Bea"],
  ]);
  assert.deepEqual(
    wallet.history("b").map((e) => [e.r, e.d, e.n]),
    [["transfer_in", 500, "Alex"]],
  );
});

test("execute re-validates against live balances", () => {
  const { transfers, wallet } = setup();
  const q = transfers.quote("a", "b", "cr", 9_000);
  assert.ok(q.ok);
  wallet.adjust("a", "cr", -5_000, "purchase"); // spent elsewhere while the dialog was open
  const r = transfers.execute(q.value, "k");
  assert.equal(!r.ok && r.error, "insufficient_funds");
  assert.equal(wallet.balance("b", "cr"), 0);
});

test("transfers are rate limited per sender", () => {
  const { transfers, tick } = setup();
  for (let i = 0; i < 6; i++) {
    const q = transfers.quote("a", "b", "cr", 10);
    assert.ok(q.ok && transfers.execute(q.value, `k${i}`).ok, `transfer ${i}`);
  }
  const q = transfers.quote("a", "b", "cr", 10);
  assert.ok(q.ok);
  const blocked = transfers.execute(q.value, "k6");
  assert.equal(!blocked.ok && blocked.error, "rate_limited");
  tick(10_000); // one token refills every 10 s
  assert.ok(transfers.execute(q.value, "k7").ok);
});
