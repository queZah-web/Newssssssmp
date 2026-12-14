/**
 * Parses an amount typed by a player. Accepts digit grouping and the short
 * suffixes players use on mobile keyboards:
 *
 *   "1500"  "1,500"  "1 500"  "1.5k"  "2m"  "1b"
 *
 * Returns undefined for anything that is not a whole, positive, safe integer
 * (so "1.2345k", "-5", "1e3", "abc" and "0" are rejected). With `allowZero`
 * the value 0 is accepted (used by operator "set balance").
 */
const SUFFIX: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9 };

export function parseAmount(text: string, allowZero = false): number | undefined {
  const s = text.trim().toLowerCase().replace(/[,_\s]/g, "");
  const match = /^(\d{1,15})(?:\.(\d{1,3}))?([kmb])?$/.exec(s);
  if (!match) return undefined;
  const [, whole = "", fraction = "", suffix] = match;
  const scale = suffix ? (SUFFIX[suffix] ?? 1) : 1;
  if (fraction && scale === 1) return undefined; // "1.5" without suffix is not a whole amount
  // integer arithmetic on the decimal digits avoids floating point surprises (1.1k -> 1100)
  const digits = fraction.length;
  const numerator = Number(whole + fraction);
  const divisor = 10 ** digits;
  if ((numerator * scale) % divisor !== 0) return undefined;
  const value = (numerator * scale) / divisor;
  if (!Number.isSafeInteger(value)) return undefined;
  if (value === 0 && !allowZero) return undefined;
  return value;
}
