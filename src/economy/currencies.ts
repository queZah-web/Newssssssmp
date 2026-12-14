/**
 * The five currencies of the multiverse economy. Every amount is a safe
 * integer; there are no fractional balances anywhere in the add-on.
 *
 *  cr  Credits            universal trade currency (merchants, market, fees)
 *  pc  Premium Credits    rare currency from discoveries/achievements; luxury goods,
 *                         corporation upgrades, premium cargo
 *  at  Ancient Tokens     archaeology & research currency; artifacts, research unlocks
 *  dc  Dimension Coins    travel and local-market currency; gate fees, local merchants
 *  et  Event Tokens       limited-time event currency; seasonal rewards, cosmetics
 */
export const CURRENCY_IDS = ["cr", "pc", "at", "dc", "et"] as const;
export type CurrencyId = (typeof CURRENCY_IDS)[number];

export interface CurrencyDef {
  readonly id: CurrencyId;
  /** Inline glyph rendered from font/glyph_E1.png. */
  readonly glyph: string;
  /** Text color code used next to amounts. */
  readonly color: string;
  /** Large icon texture (textures/dt/icons/...). */
  readonly icon: string;
  /** Hard balance ceiling (inflation and overflow guard). */
  readonly cap: number;
  /** Can be sent to other players. Soulbound currencies are earned, never traded. */
  readonly transferable: boolean;
}

export const CURRENCIES: Readonly<Record<CurrencyId, CurrencyDef>> = {
  cr: { id: "cr", glyph: "", color: "§b", icon: "textures/dt/icons/currency_credits", cap: 999_999_999_999, transferable: true },
  pc: { id: "pc", glyph: "", color: "§u", icon: "textures/dt/icons/currency_premium", cap: 99_999_999, transferable: true },
  at: { id: "at", glyph: "", color: "§6", icon: "textures/dt/icons/currency_ancient", cap: 9_999_999, transferable: false },
  dc: { id: "dc", glyph: "", color: "§3", icon: "textures/dt/icons/currency_dimension", cap: 999_999_999, transferable: true },
  et: { id: "et", glyph: "", color: "§d", icon: "textures/dt/icons/currency_event", cap: 9_999_999, transferable: false },
};

export function isCurrencyId(x: unknown): x is CurrencyId {
  return typeof x === "string" && (CURRENCY_IDS as readonly string[]).includes(x);
}
