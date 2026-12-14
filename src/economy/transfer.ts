import { CONFIG } from "../config";
import { err, ok, type Result } from "../core/result";
import type { PlayerRepo } from "../data/players";
import type { RateLimiter } from "../security/ratelimit";
import { CURRENCIES, type CurrencyId, isCurrencyId } from "./currencies";
import type { TxError, TxLeg, TxReceipt, WalletService } from "./wallet";

/**
 * Player-to-player transfers.
 *
 * Flow: quote() validates and prices the transfer (shown on the confirmation
 * dialog) -> execute() re-validates against live balances and applies one
 * atomic multi-leg transaction: sender -amount, sender -fee, recipient +amount.
 * Fees are destroyed (currency sink). A caller-supplied idempotency key makes
 * a replayed confirmation a no-op ("duplicate").
 */
export type TransferError =
  | TxError
  | "self"
  | "unknown_recipient"
  | "not_transferable"
  | "below_min"
  | "above_max"
  | "rate_limited";

export interface TransferQuote {
  readonly from: string;
  readonly to: string;
  readonly toName: string;
  readonly currency: CurrencyId;
  readonly amount: number;
  readonly fee: number;
  /** amount + fee: what leaves the sender's wallet */
  readonly total: number;
}

export interface TransferReceipt extends TxReceipt {
  readonly quote: TransferQuote;
}

export function transferFee(amount: number): number {
  if (amount <= 0) return 0;
  return Math.max(CONFIG.transfer.minFee, Math.floor((amount * CONFIG.transfer.feeBps) / 10_000));
}

export class TransferService {
  constructor(
    private readonly wallet: WalletService,
    private readonly players: PlayerRepo,
    private readonly limiter: RateLimiter,
    private readonly onComplete: (receipt: TransferReceipt) => void = () => {},
  ) {}

  quote(from: string, to: string, currency: string, amount: number): Result<TransferQuote, TransferError> {
    if (!isCurrencyId(currency)) return err("invalid_currency");
    if (!CURRENCIES[currency].transferable) return err("not_transferable", currency);
    if (from === to) return err("self");
    const known = this.players.known().find((p) => p.id === to);
    if (!known) return err("unknown_recipient");
    if (!Number.isSafeInteger(amount) || amount <= 0) return err("invalid_amount");
    if (amount < CONFIG.transfer.min) return err("below_min", String(CONFIG.transfer.min));
    if (amount > CONFIG.transfer.max) return err("above_max", String(CONFIG.transfer.max));
    const fee = transferFee(amount);
    const total = amount + fee;
    if (!this.wallet.canAfford(from, currency, total)) return err("insufficient_funds", currency);
    return ok({ from, to, toName: known.name, currency, amount, fee, total });
  }

  /** Executes a previously quoted transfer. `key` must be unique per confirmation. */
  execute(q: TransferQuote, key: string): Result<TransferReceipt, TransferError> {
    // re-validate: balances, caps or the recipient may have changed while the dialog was open
    const fresh = this.quote(q.from, q.to, q.currency, q.amount);
    if (!fresh.ok) return fresh;
    if (!this.limiter.take(`pay:${q.from}`)) return err("rate_limited");
    const fromName = this.players.nameOf(q.from);
    const legs: TxLeg[] = [
      { playerId: q.from, currency: q.currency, delta: -q.amount, reason: "transfer_out", note: q.toName },
      { playerId: q.to, currency: q.currency, delta: q.amount, reason: "transfer_in", note: fromName },
    ];
    // the fee leg goes first so the ledger (newest first) lists the payment above its fee
    if (fresh.value.fee > 0)
      legs.unshift({ playerId: q.from, currency: q.currency, delta: -fresh.value.fee, reason: "fee", note: q.toName });
    const result = this.wallet.apply({ id: `pay:${key}`, reason: "transfer_out", legs });
    if (!result.ok) return result;
    const credits = q.currency === "cr" ? q.amount : 0;
    this.players.bumpStats(q.from, {
      transfersSent: 1,
      creditsSent: credits,
      feesPaid: q.currency === "cr" ? fresh.value.fee : 0,
    });
    this.players.bumpStats(q.to, { transfersReceived: 1, creditsReceived: credits });
    const receipt: TransferReceipt = { ...result.value, quote: fresh.value };
    this.onComplete(receipt);
    return ok(receipt);
  }
}
