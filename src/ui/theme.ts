import { CURRENCIES, type CurrencyId } from "../economy/currencies";
import { amount } from "../core/format";

/**
 * Text styling for the premium skin. Formatting codes only (no "§v": that
 * code is reserved for the UI protocol).
 *
 *   §f white primary text      §7 secondary text      §8 disabled/dim
 *   §b cyan accent             §9 electric blue        §a success
 *   §c danger                  §6 legendary/gold       §u epic violet
 *   §d mythical pink           §s diamond (pale cyan)
 */
export const TX = {
  text: "§f",
  muted: "§7",
  dim: "§8",
  accent: "§b",
  blue: "§9",
  good: "§a",
  bad: "§c",
  warn: "§6",
  epic: "§u",
  mythic: "§d",
  bold: "§l",
  reset: "§r",
} as const;

/** Rarity text colors: common, uncommon, rare, epic, legendary, mythical. */
export const RARITY_TEXT = ["§7", "§a", "§9", "§u", "§6", "§d"] as const;

/** Icon texture path from the generated icon library. */
export function icon(name: IconName): string {
  return `textures/dt/icons/${name}`;
}

export type IconName =
  | "admin" | "auction" | "back" | "close" | "corporation" | "currency_ancient" | "currency_credits"
  | "currency_dimension" | "currency_event" | "currency_premium" | "dashboard" | "dimensions" | "discovery"
  | "error" | "eye" | "history" | "info" | "items" | "lock" | "logo" | "map" | "market" | "monitor" | "npc"
  | "notifications" | "palette" | "portal" | "profile" | "rarity_0" | "rarity_1" | "rarity_2" | "rarity_3"
  | "rarity_4" | "rarity_5" | "refresh" | "research" | "send" | "settings" | "shipping" | "showcase"
  | "sound" | "stats" | "success" | "trading" | "transport" | "trash" | "wallet" | "warning" | "warehouse";

/** "<glyph> <color><amount>" for inline balances, e.g. " §b12,400". */
export function money(currency: CurrencyId, value: number, compact = false): string {
  const def = CURRENCIES[currency];
  return `${def.glyph} ${def.color}${amount(value, compact)}${TX.reset}`;
}

export function currencyIcon(currency: CurrencyId): string {
  return CURRENCIES[currency].icon;
}
