import type { RawMessage } from "@minecraft/server";
import type { EN } from "./en_US";

/**
 * Localization. Every player-facing string lives in lang/en_US.ts and is sent
 * as a translate key, so the client renders it in its own language when a
 * translation exists (texts/<locale>.lang). Keys are type-checked.
 */
export type LangKey = keyof typeof EN;
export const LANG_PREFIX = "dt.";

export type Arg = string | number | RawMessage;
export type Text = string | RawMessage;

function argList(args: Arg[]): string[] | RawMessage {
  if (args.every((a) => typeof a !== "object")) return args.map(String);
  return { rawtext: args.map((a) => (typeof a === "object" ? a : { text: String(a) })) };
}

/** Translated message: t("ui.wallet.title") or t("tx.amount", 1200). */
export function t(key: LangKey, ...args: Arg[]): RawMessage {
  return args.length ? { translate: LANG_PREFIX + key, with: argList(args) } : { translate: LANG_PREFIX + key };
}

/** Concatenate literal strings and translated parts. */
export function raw(...parts: Text[]): RawMessage {
  const rawtext: RawMessage[] = [];
  for (const p of parts) {
    if (typeof p === "string") {
      if (p.length) rawtext.push({ text: p });
    } else {
      rawtext.push(p);
    }
  }
  return { rawtext };
}

/** Persistable message descriptor (stored in notifications, history, etc.). */
export interface Msg {
  k: LangKey;
  a?: Array<string | number>;
}

export function msg(k: LangKey, ...a: Array<string | number>): Msg {
  return a.length ? { k, a } : { k };
}

export function fromMsg(m: Msg): RawMessage {
  return m.a?.length ? t(m.k, ...m.a) : t(m.k);
}
