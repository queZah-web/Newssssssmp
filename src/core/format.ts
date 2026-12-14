/**
 * Number/time formatting shared by UI, chat and HUD. All amounts are integers.
 */
export function groupDigits(n: number): string {
  const neg = n < 0;
  const s = Math.trunc(Math.abs(n)).toString();
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ",";
    out += s[i];
  }
  return neg ? `-${out}` : out;
}

const UNITS: [number, string][] = [
  [1e12, "T"],
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "K"],
];

/** 1234 -> 1.2K, 1500000 -> 1.5M. Below 10,000 numbers stay exact. */
export function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs < 10_000) return groupDigits(n);
  for (const [value, unit] of UNITS) {
    if (abs >= value) {
      const scaled = Math.floor((abs / value) * 10) / 10;
      const text = scaled >= 100 ? Math.floor(scaled).toString() : scaled.toFixed(1).replace(/\.0$/, "");
      return `${n < 0 ? "-" : ""}${text}${unit}`;
    }
  }
  return groupDigits(n);
}

export function amount(n: number, compactMode: boolean): string {
  return compactMode ? compact(n) : groupDigits(n);
}

/** Signed amount with explicit plus sign: +1,200 / -300 */
export function signed(n: number, compactMode = false): string {
  const body = amount(Math.abs(n), compactMode);
  return n < 0 ? `-${body}` : `+${body}`;
}

/** Human relative time for history lists: "now", "5m", "3h", "2d". */
export function ago(timestamp: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (s < 45) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${Math.max(1, m)}m`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 60) return `${d}d`;
  return `${Math.floor(d / 30)}mo`;
}

/** Duration in ms -> "1h 05m" / "4m 20s" / "12s". */
export function duration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}

/** UTC date-time stamp for logs and receipts: 2026-12-14 18:05 */
export function stamp(timestamp: number): string {
  const d = new Date(timestamp);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
