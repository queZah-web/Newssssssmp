/**
 * Inline glyphs from RP/font/glyph_E1.png (16x16 cells, U+E100..U+E1FF).
 * Must stay in sync with GLYPHS in tools/art/icons.ts (verified by tests).
 */
export const GLYPH = {
  credits: "",
  premium: "",
  ancient: "",
  dimension: "",
  event: "",
  rarity: ["", "", "", "", "", ""],
  notifications: "",
  success: "",
  warning: "",
  error: "",
  info: "",
  lock: "",
  portal: "",
  dimensions: "",
  shipping: "",
  corporation: "",
  research: "",
  auction: "",
  stats: "",
  profile: "",
  wallet: "",
  market: "",
  trading: "",
  items: "",
  history: "",
  settings: "",
  discovery: "",
  transport: "",
  logo: "",
  send: "",
} as const;

/** Name -> code point map used by the sync test. */
export const GLYPH_CODES: Record<string, number> = Object.fromEntries(
  Object.entries(GLYPH).flatMap(([name, value]) =>
    Array.isArray(value)
      ? value.map((v, i) => [`rarity_${i}`, v.codePointAt(0) as number])
      : [[glyphArtName(name), (value as string).codePointAt(0) as number]],
  ),
);

function glyphArtName(name: string): string {
  const currency: Record<string, string> = {
    credits: "currency_credits",
    premium: "currency_premium",
    ancient: "currency_ancient",
    dimension: "currency_dimension",
    event: "currency_event",
  };
  return currency[name] ?? name;
}
