import type { RawMessage } from "@minecraft/server";
import { stamp } from "../core/format";
import type { CurrencyId } from "../economy/currencies";
import type { TxReason } from "../economy/wallet";
import { type LangKey, t } from "../lang/i18n";
import type { NotifyCategory, NotifyLevel } from "../notify/notifications";
import type { RarityIndex } from "./protocol";
import { icon, type IconName } from "./theme";

/**
 * Typed lookups from data codes (currency ids, ledger reasons, inbox
 * categories) to translation keys and icons. Exhaustive records: adding a
 * new code without a label is a compile error.
 */
const CURRENCY_NAME: Record<CurrencyId, LangKey> = {
  cr: "cur.cr.name",
  pc: "cur.pc.name",
  at: "cur.at.name",
  dc: "cur.dc.name",
  et: "cur.et.name",
};
const CURRENCY_DESC: Record<CurrencyId, LangKey> = {
  cr: "cur.cr.desc",
  pc: "cur.pc.desc",
  at: "cur.at.desc",
  dc: "cur.dc.desc",
  et: "cur.et.desc",
};

export const currencyName = (c: CurrencyId): RawMessage => t(CURRENCY_NAME[c]);
export const currencyDesc = (c: CurrencyId): RawMessage => t(CURRENCY_DESC[c]);

const TX_LABEL: Record<TxReason, LangKey> = {
  starter: "tx.starter",
  admin_grant: "tx.admin_grant",
  admin_take: "tx.admin_take",
  admin_set: "tx.admin_set",
  transfer_in: "tx.transfer_in",
  transfer_out: "tx.transfer_out",
  purchase: "tx.purchase",
  sale: "tx.sale",
  fee: "tx.fee",
  exchange: "tx.exchange",
  reward: "tx.reward",
  refund: "tx.refund",
  travel: "tx.travel",
  shipping: "tx.shipping",
  auction: "tx.auction",
  corporation: "tx.corporation",
  research: "tx.research",
};

export const txLabel = (r: TxReason): RawMessage => t(TX_LABEL[r] ?? "tx.reward");

const CATEGORY: Record<NotifyCategory, { key: LangKey; icon: IconName }> = {
  system: { key: "notify.cat.system", icon: "notifications" },
  economy: { key: "notify.cat.economy", icon: "wallet" },
  trade: { key: "notify.cat.trade", icon: "trading" },
  auction: { key: "notify.cat.auction", icon: "auction" },
  cargo: { key: "notify.cat.cargo", icon: "shipping" },
  corp: { key: "notify.cat.corp", icon: "corporation" },
  research: { key: "notify.cat.research", icon: "research" },
  event: { key: "notify.cat.event", icon: "discovery" },
};

export const categoryLabel = (c: NotifyCategory): RawMessage => t((CATEGORY[c] ?? CATEGORY.system).key);
export const categoryIcon = (c: NotifyCategory): string => icon((CATEGORY[c] ?? CATEGORY.system).icon);

/** Inbox rows reuse the rarity strip as a severity stripe (info has none). */
export const LEVEL_STRIPE: Record<NotifyLevel, RarityIndex | undefined> = {
  0: undefined,
  1: 1, // success - green
  2: 4, // warning - gold
  3: 5, // error - pink/red
  4: 3, // rare - violet
};

const RARITY_KEYS: readonly LangKey[] = ["rarity.0", "rarity.1", "rarity.2", "rarity.3", "rarity.4", "rarity.5"];
export const rarityName = (r: RarityIndex): RawMessage => t(RARITY_KEYS[r] ?? "rarity.0");

const TONE_KEYS: readonly LangKey[] = ["tone.0", "tone.1", "tone.2", "tone.3", "tone.4"];
export const toneName = (i: number): RawMessage => t(TONE_KEYS[i] ?? "tone.0");

/** "2026-12-14" (UTC) or "-" for unset timestamps. */
export function dateOf(timestamp: number): string {
  return timestamp > 0 ? stamp(timestamp).slice(0, 10) : "-";
}

/** "2026-12-14 18:05 UTC" */
export function dateTimeOf(timestamp: number): string {
  return timestamp > 0 ? `${stamp(timestamp)} UTC` : "-";
}
