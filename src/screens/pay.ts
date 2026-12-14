import { world } from "@minecraft/server";
import { CONFIG } from "../config";
import { amount } from "../core/format";
import { sanitizeInput } from "../core/text";
import { CURRENCIES, CURRENCY_IDS, type CurrencyId } from "../economy/currencies";
import { parseAmount } from "../economy/parse";
import type { TransferQuote } from "../economy/transfer";
import { raw, t } from "../lang/i18n";
import { errorMessage } from "../ui/errors";
import { currencyName } from "../ui/labels";
import { go, type Ctx, type Screen, type Step } from "../ui/navigator";
import { TONE } from "../ui/protocol";
import { confirm, Modal } from "../ui/screen";
import { playUi, SOUND } from "../ui/sound";
import { money } from "../ui/theme";
import { errorDialog, resultDialog } from "./shared";

/**
 * Send Money flow:  form -> review (quote) -> confirm (one-time token) ->
 * execute (atomic ledger transaction) -> receipt. Every step re-validates on
 * the server; the form values are kept when the player goes back to edit.
 */
export interface PayDraft {
  /** recipient picked from the online list (player id) */
  to?: string;
  /** recipient typed by name (wins over `to` when not empty) */
  toName?: string;
  currency?: CurrencyId;
  /** raw amount text as typed */
  amount?: string;
  /** skip the form and go straight to the review (command shortcut) */
  review?: boolean;
}

const TRANSFERABLE: readonly CurrencyId[] = CURRENCY_IDS.filter((c) => CURRENCIES[c].transferable);
const NAME_MAX = 32;

export function payScreen(draft: PayDraft = {}): Screen {
  const state: PayDraft = { currency: "cr", amount: "", ...draft };
  return async (ctx) => {
    if (state.review) {
      state.review = false;
      return review(ctx, state);
    }
    if (!(await payForm(ctx, state))) return go.back;
    return review(ctx, state);
  };
}

/** Shows the transfer form; updates `state` and resolves false when closed. */
async function payForm(ctx: Ctx, state: PayDraft): Promise<boolean> {
  const others = world
    .getPlayers()
    .filter((p) => p.id !== ctx.id)
    .sort((a, b) => a.name.localeCompare(b.name));
  const options = others.length ? [t("ui.pay.choose"), ...others.map((p) => p.name)] : [t("ui.pay.nobody")];
  const picked = state.to ? others.findIndex((p) => p.id === state.to) + 1 : 0;
  const bal = ctx.app.wallet.balances(ctx.id);
  const currencyIndex = Math.max(0, TRANSFERABLE.indexOf(state.currency ?? "cr"));

  const values = await new Modal<"to" | "name" | "currency" | "amount">(t("ui.pay.title"))
    .label(raw("§7", t("ui.pay.fee_note", `${CONFIG.transfer.feeBps / 100}%`, amount(CONFIG.transfer.minFee, false))))
    .dropdown("to", t("ui.pay.recipient"), options, picked)
    .text("name", t("ui.pay.recipient_name"), t("ui.pay.recipient_hint"), state.toName ?? "")
    .dropdown(
      "currency",
      t("ui.pay.currency"),
      TRANSFERABLE.map((c) => raw(`${CURRENCIES[c].glyph} `, currencyName(c), `  §7${amount(bal[c], true)}`)),
      currencyIndex,
    )
    .text("amount", t("ui.pay.amount"), t("ui.pay.amount_hint"), state.amount ?? "")
    .submit(t("ui.pay.submit"))
    .show(ctx);
  if (!values) return false;

  const toIndex = Number(values.to ?? 0);
  state.to = toIndex > 0 ? others[toIndex - 1]?.id : undefined;
  state.toName = sanitizeInput(String(values.name ?? ""), NAME_MAX);
  state.currency = TRANSFERABLE[Number(values.currency ?? 0)] ?? "cr";
  state.amount = sanitizeInput(String(values.amount ?? ""), 24);
  return true;
}

/** Validates the draft, asks for confirmation and executes the transfer. */
async function review(ctx: Ctx, state: PayDraft): Promise<Step> {
  const { app } = ctx;
  const edit = go.replace(payScreen({ ...state, review: false }));
  const title = t("err.title");

  let recipientId: string | undefined;
  if (state.toName) {
    recipientId = app.players.findByName(state.toName)?.id;
    if (!recipientId) return errorDialog(ctx, title, errorMessage("unknown_recipient"), edit);
  } else {
    recipientId = state.to;
    if (!recipientId) return errorDialog(ctx, title, errorMessage("no_recipient"), edit);
  }
  const value = parseAmount(state.amount ?? "");
  if (value === undefined) return errorDialog(ctx, title, errorMessage("invalid_amount"), edit);

  const quoted = app.transfers.quote(ctx.id, recipientId, state.currency ?? "cr", value);
  if (!quoted.ok) return errorDialog(ctx, title, errorMessage(quoted.error), edit);
  const q = quoted.value;

  // one-time token: the confirmation can be redeemed exactly once, by this player, before it expires
  const token = app.tokens.issue(ctx.id, q);
  if (ctx.settings.confirm) {
    const accepted = await confirm(ctx, {
      title: t("ui.pay.confirm_title"),
      body: [
        t(
          "ui.pay.confirm_body",
          money(q.currency, q.amount),
          q.toName,
          money(q.currency, q.fee),
          money(q.currency, q.total),
        ),
      ],
      confirm: t("ui.pay.send"),
      tone: TONE.INFO,
    });
    if (!accepted) {
      app.tokens.redeem(token, ctx.id);
      return edit;
    }
  }

  const confirmed = app.tokens.redeem<TransferQuote>(token, ctx.id);
  if (!confirmed) return errorDialog(ctx, title, errorMessage("expired"), edit);
  const lock = `pay:${ctx.id}`;
  if (!app.locks.tryAcquire(lock, 5_000)) return errorDialog(ctx, title, errorMessage("busy"), edit);
  const result = (() => {
    try {
      return app.transfers.execute(confirmed, token);
    } finally {
      app.locks.release(lock);
    }
  })();
  if (!result.ok) return errorDialog(ctx, title, errorMessage(result.error), edit);

  playUi(ctx.player, SOUND.coin, ctx.settings.sounds);
  const balance = app.wallet.balance(ctx.id, q.currency);
  return resultDialog(ctx, {
    title: t("ui.pay.done_title"),
    body: [t("ui.pay.done_body", money(q.currency, q.amount), q.toName, money(q.currency, balance))],
    tone: TONE.SUCCESS,
    primary: { text: t("ui.common.done"), step: go.back },
    secondary: { text: t("ui.pay.another"), step: go.replace(payScreen({ currency: q.currency })) },
  });
}
