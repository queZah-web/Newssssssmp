import type { DTEvents } from "../core/bus";
import type { EventBus } from "../core/events";
import { newId } from "../core/ids";
import { err, ok, type Result } from "../core/result";
import type { DocType, DocumentStore, VersionedDoc } from "../data/store";
import { CURRENCIES, CURRENCY_IDS, type CurrencyId, isCurrencyId } from "./currencies";

/**
 * Server-authoritative wallet ledger.
 *
 * Invariants (enforced in `apply`, covered by tests):
 *  - every amount is a safe integer; no balance is ever negative or above the currency cap;
 *  - a transaction is all-or-nothing: every leg is validated before any balance changes;
 *  - a transaction id can be applied only once (double-submit / replay protection);
 *  - all touched documents are persisted in the same tick, so a world save can never
 *    observe half a transaction.
 */
export type Balances = Record<CurrencyId, number>;

export interface WalletDoc extends VersionedDoc {
  bal: Balances;
  /** Monotonic change counter; lets UI detect stale quotes. */
  seq: number;
  /** Ids of the most recent transactions (persisted replay guard). */
  recent: string[];
}

export interface LedgerEntry {
  /** transaction id */
  i: string;
  /** timestamp (ms) */
  t: number;
  /** currency */
  c: CurrencyId;
  /** signed delta */
  d: number;
  /** balance after */
  b: number;
  /** reason code (lang key suffix tx.reason.<r>) */
  r: TxReason;
  /** counterparty / note (plain, sanitized) */
  n?: string;
}

interface LedgerDoc extends VersionedDoc {
  entries: LedgerEntry[];
}

export const TX_REASONS = [
  "starter",
  "admin_grant",
  "admin_take",
  "admin_set",
  "transfer_in",
  "transfer_out",
  "purchase",
  "sale",
  "fee",
  "exchange",
  "reward",
  "refund",
  "travel",
  "shipping",
  "auction",
  "corporation",
  "research",
] as const;
export type TxReason = (typeof TX_REASONS)[number];

export const WalletType: DocType<WalletDoc> = {
  ns: "w",
  version: 1,
  create: () => ({ _v: 1, bal: { cr: 0, pc: 0, at: 0, dc: 0, et: 0 }, seq: 0, recent: [] }),
};

export const LedgerType: DocType<LedgerDoc> = {
  ns: "l",
  version: 1,
  create: () => ({ _v: 1, entries: [] }),
};

export const LEDGER_LIMIT = 60;
const RECENT_LIMIT = 24;

export interface TxLeg {
  playerId: string;
  currency: CurrencyId;
  /** signed integer delta */
  delta: number;
  /** shown in history (counterparty name, item, ...) */
  note?: string;
  /** reason for this leg; defaults to the transaction reason */
  reason?: TxReason;
}

export interface TxRequest {
  /** Idempotency key. Generated when omitted. */
  id?: string;
  reason: TxReason;
  legs: TxLeg[];
}

export type TxError =
  | "empty"
  | "invalid_amount"
  | "invalid_currency"
  | "insufficient_funds"
  | "cap_exceeded"
  | "duplicate";

export interface TxReceipt {
  id: string;
  balances: Record<string, Balances>;
}

export class WalletService {
  private readonly seen = new Set<string>();
  private readonly seenOrder: string[] = [];

  constructor(
    private readonly store: DocumentStore,
    private readonly bus: EventBus<DTEvents>,
  ) {}

  balances(playerId: string): Readonly<Balances> {
    return this.store.peek(WalletType, playerId).bal;
  }

  balance(playerId: string, currency: CurrencyId): number {
    return this.store.peek(WalletType, playerId).bal[currency] ?? 0;
  }

  seq(playerId: string): number {
    return this.store.peek(WalletType, playerId).seq;
  }

  history(playerId: string, limit = LEDGER_LIMIT): readonly LedgerEntry[] {
    return this.store.peek(LedgerType, playerId).entries.slice(0, limit);
  }

  canAfford(playerId: string, currency: CurrencyId, amount: number): boolean {
    return Number.isSafeInteger(amount) && amount >= 0 && this.balance(playerId, currency) >= amount;
  }

  /** Validates and applies a multi-leg transaction atomically. */
  apply(req: TxRequest, now = Date.now()): Result<TxReceipt, TxError> {
    if (!req.legs.length) return err("empty");
    const id = req.id ?? newId("tx");
    if (this.seen.has(id)) return err("duplicate");

    // 1) validate every leg and compute resulting balances (no writes yet)
    const next = new Map<string, Balances>();
    for (const leg of req.legs) {
      if (!isCurrencyId(leg.currency)) return err("invalid_currency", String(leg.currency));
      if (!Number.isSafeInteger(leg.delta) || leg.delta === 0) return err("invalid_amount", String(leg.delta));
      const wallet = this.store.peek(WalletType, leg.playerId);
      if (wallet.recent.includes(id)) return err("duplicate");
      const bal = next.get(leg.playerId) ?? { ...wallet.bal };
      const value = (bal[leg.currency] ?? 0) + leg.delta;
      if (!Number.isSafeInteger(value)) return err("invalid_amount");
      if (value < 0) return err("insufficient_funds", leg.currency);
      if (value > CURRENCIES[leg.currency].cap) return err("cap_exceeded", leg.currency);
      bal[leg.currency] = value;
      next.set(leg.playerId, bal);
    }

    // 2) commit: balances, ledgers, replay guard - all in this tick
    const touched: Array<[DocType<VersionedDoc>, string]> = [];
    const running = new Map<string, Balances>();
    for (const leg of req.legs) {
      const bal = running.get(leg.playerId) ?? { ...this.store.peek(WalletType, leg.playerId).bal };
      bal[leg.currency] = (bal[leg.currency] ?? 0) + leg.delta;
      running.set(leg.playerId, bal);
      const entry: LedgerEntry = { i: id, t: now, c: leg.currency, d: leg.delta, b: bal[leg.currency] as number, r: leg.reason ?? req.reason };
      if (leg.note) entry.n = leg.note.slice(0, 48);
      this.store.update(LedgerType, leg.playerId, (doc) => {
        doc.entries.unshift(entry);
        if (doc.entries.length > LEDGER_LIMIT) doc.entries.length = LEDGER_LIMIT;
      });
    }
    for (const [playerId, bal] of next) {
      this.store.update(WalletType, playerId, (w) => {
        w.bal = bal;
        w.seq++;
        w.recent.unshift(id);
        if (w.recent.length > RECENT_LIMIT) w.recent.length = RECENT_LIMIT;
      });
      touched.push([WalletType as DocType<VersionedDoc>, playerId], [LedgerType as DocType<VersionedDoc>, playerId]);
    }
    this.store.flush(touched);
    this.remember(id);

    // 3) notify listeners (HUD, notifications, statistics)
    for (const leg of req.legs) {
      const balance = next.get(leg.playerId)?.[leg.currency] ?? 0;
      this.bus.emit("wallet.changed", {
        playerId: leg.playerId,
        currency: leg.currency,
        delta: leg.delta,
        balance,
        reason: leg.reason ?? req.reason,
      });
    }
    const balances: Record<string, Balances> = {};
    for (const [pid, bal] of next) balances[pid] = bal;
    return ok({ id, balances });
  }

  /** Convenience: credit/debit one player. */
  adjust(playerId: string, currency: CurrencyId, delta: number, reason: TxReason, note?: string, id?: string) {
    const leg: TxLeg = { playerId, currency, delta };
    if (note !== undefined) leg.note = note;
    const req: TxRequest = { reason, legs: [leg] };
    if (id !== undefined) req.id = id;
    return this.apply(req);
  }

  /** Sets an absolute balance (admin tool), recorded as a normal ledger entry. */
  setBalance(playerId: string, currency: CurrencyId, value: number, note?: string) {
    if (!Number.isSafeInteger(value) || value < 0) return err<TxError>("invalid_amount");
    const delta = value - this.balance(playerId, currency);
    if (delta === 0) return ok<TxReceipt>({ id: "noop", balances: { [playerId]: { ...this.balances(playerId) } } });
    return this.adjust(playerId, currency, delta, "admin_set", note);
  }

  totals(): Balances {
    const total: Balances = { cr: 0, pc: 0, at: 0, dc: 0, et: 0 };
    for (const pid of this.store.ids(WalletType)) {
      const bal = this.store.peek(WalletType, pid).bal;
      for (const c of CURRENCY_IDS) total[c] += bal[c] ?? 0;
    }
    return total;
  }

  private remember(id: string): void {
    this.seen.add(id);
    this.seenOrder.push(id);
    if (this.seenOrder.length > 2048) {
      const old = this.seenOrder.shift();
      if (old) this.seen.delete(old);
    }
  }
}
