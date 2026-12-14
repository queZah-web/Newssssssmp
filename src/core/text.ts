/**
 * Text hygiene for anything a player can type (names, notes, search terms).
 * Formatting codes are stripped so players cannot inject colors or our UI
 * protocol markers into shared text.
 */
const FORMAT_CODE = /§./g;
const CONTROL = /[\u0000-\u001F\u007F]/g;

export function stripFormatting(s: string): string {
  return s.replace(FORMAT_CODE, "").replace(/§/g, "");
}

export function sanitizeInput(s: string, maxLength: number): string {
  return stripFormatting(s).replace(CONTROL, " ").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

/** Truncate with an ellipsis, counting visible characters only (format codes ignored). */
export function ellipsize(s: string, max: number): string {
  let visible = 0;
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i] as string;
    if (ch === "§" && i + 1 < s.length) {
      out += ch + s[i + 1];
      i++;
      continue;
    }
    if (visible >= max) return `${out.trimEnd()}…`;
    out += ch;
    visible++;
  }
  return out;
}

/** Fixed-width text bar for previews, e.g. progress: ▮▮▮▯▯ */
export function bar(fraction: number, cells: number, on = "▮", off = "▯"): string {
  const f = Math.max(0, Math.min(1, fraction));
  const filled = Math.round(f * cells);
  return on.repeat(filled) + off.repeat(cells - filled);
}
