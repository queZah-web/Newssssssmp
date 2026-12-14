/**
 * Content-log logger. Everything is prefixed with [DT] so creators can filter
 * the Bedrock content log quickly. Errors include stacks when available.
 */
export const LogLevel = { Debug: 0, Info: 1, Warn: 2, Error: 3 } as const;
export type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];

let level: LogLevel = LogLevel.Info;

function fmt(args: unknown[]): string {
  return args
    .map((a) => {
      if (a instanceof Error) return `${a.name}: ${a.message}${a.stack ? `\n${a.stack}` : ""}`;
      if (typeof a === "object" && a !== null) {
        try {
          return JSON.stringify(a);
        } catch {
          return String(a);
        }
      }
      return String(a);
    })
    .join(" ");
}

export const log = {
  setLevel(l: LogLevel): void {
    level = l;
  },
  debug(...args: unknown[]): void {
    if (level <= LogLevel.Debug) console.log(`[DT] ${fmt(args)}`);
  },
  info(...args: unknown[]): void {
    if (level <= LogLevel.Info) console.log(`[DT] ${fmt(args)}`);
  },
  warn(...args: unknown[]): void {
    if (level <= LogLevel.Warn) console.warn(`[DT] ${fmt(args)}`);
  },
  error(...args: unknown[]): void {
    console.error(`[DT] ${fmt(args)}`);
  },
};
