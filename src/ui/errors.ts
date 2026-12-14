import type { RawMessage } from "@minecraft/server";
import { CONFIG } from "../config";
import { groupDigits } from "../core/format";
import { type LangKey, t } from "../lang/i18n";

/**
 * Player-facing text for error codes returned by services (Result.error).
 * Unknown codes fall back to the generic "nothing was charged" message so a
 * new error never shows a raw code to players.
 */
const SIMPLE: Record<string, LangKey> = {
  self: "err.self",
  unknown_recipient: "err.unknown_recipient",
  no_recipient: "err.no_recipient",
  not_transferable: "err.not_transferable",
  rate_limited: "err.rate_limited",
  insufficient_funds: "err.insufficient_funds",
  invalid_amount: "err.invalid_amount",
  cap_exceeded: "err.cap_exceeded",
  duplicate: "err.duplicate",
  invalid_currency: "err.invalid_currency",
  empty: "err.empty",
  expired: "err.expired",
  busy: "err.busy",
};

export function errorMessage(code: string): RawMessage {
  switch (code) {
    case "below_min":
      return t("err.below_min", groupDigits(CONFIG.transfer.min));
    case "above_max":
      return t("err.above_max", groupDigits(CONFIG.transfer.max));
    default: {
      const key = SIMPLE[code];
      return key ? t(key) : t("ui.error.body");
    }
  }
}
