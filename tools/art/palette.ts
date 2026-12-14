import { hex } from "./canvas.ts";

/**
 * DIMENSIONAL TRADER design tokens. The same values are used by the JSON UI
 * generator (as 0..1 floats) so textures and UI colors always match.
 */
export const TOKENS = {
  bg: "#080D18",
  bg2: "#101A2B",
  panel: "#142238",
  panelHi: "#1B2D49",
  line: "#24406A",
  cyan: "#36D9FF",
  blue: "#1677FF",
  white: "#F0F5FF",
  text2: "#8798B2",
  silver: "#C7D5E8",
  epic: "#A66CFF",
  legendary: "#FFB84D",
  mythical: "#FF5F91",
  success: "#3DDC84",
  warning: "#FFB84D",
  danger: "#FF4F5E",
} as const;

/** Rarity order: common, uncommon, rare, epic, legendary, mythical. */
export const RARITY_HEX = ["#B4C0D3", "#4ADE80", "#3B9EFF", "#A66CFF", "#FFB84D", "#FF5F91"] as const;
export const RARITY_NAMES = ["common", "uncommon", "rare", "epic", "legendary", "mythical"] as const;

/** Tone order: info, success, warning, error, rare. */
export const TONE_HEX = ["#36D9FF", "#3DDC84", "#FFB84D", "#FF4F5E", "#A66CFF"] as const;

/** Sprite palette (icons are drawn with these). */
export const C = {
  k: hex("#070A12"),
  navy: hex("#101A2B"),
  navy2: hex("#1B2D49"),
  deep: hex("#0D47B8"),
  blue: hex("#1677FF"),
  cyan: hex("#36D9FF"),
  cyanLt: hex("#A8F0FF"),
  white: hex("#F0F5FF"),
  silver: hex("#C7D5E8"),
  grey: hex("#8798B2"),
  dgrey: hex("#56657D"),
  violet: hex("#A66CFF"),
  violetLt: hex("#D4BBFF"),
  violetDk: hex("#6B3FC4"),
  gold: hex("#FFB84D"),
  goldLt: hex("#FFE2A6"),
  bronze: hex("#C7782E"),
  brown: hex("#7A4A22"),
  pink: hex("#FF5F91"),
  pinkLt: hex("#FFC1D3"),
  red: hex("#FF4F5E"),
  redDk: hex("#9E1C2B"),
  green: hex("#3DDC84"),
  greenDk: hex("#198A4E"),
  teal: hex("#22C3B5"),
  tealDk: hex("#0F7A70"),
  magenta: hex("#FF7AD9"),
  skin: hex("#E8B892"),
  parchment: hex("#E8D9B0"),
  parchDk: hex("#B9A578"),
} as const;

export function floats(h: string, digits = 3): [number, number, number] {
  const c = hex(h);
  const r = (v: number) => Number((v / 255).toFixed(digits));
  return [r(c[0]), r(c[1]), r(c[2])];
}
