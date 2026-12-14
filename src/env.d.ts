/**
 * Globals provided by the Bedrock script runtime (QuickJS) that are not part
 * of the ES library: console output goes to the content log.
 */
declare const console: {
  log(...data: unknown[]): void;
  info(...data: unknown[]): void;
  warn(...data: unknown[]): void;
  error(...data: unknown[]): void;
};
