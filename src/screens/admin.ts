import { system, world } from "@minecraft/server";
import { CustomForm, DataDrivenScreenClosedReason, ObservableUIRawMessage } from "@minecraft/server-ui";
import { CONFIG } from "../config";
import { ago, duration, groupDigits, signed } from "../core/format";
import { newId } from "../core/ids";
import { log } from "../core/log";
import { sleep } from "../core/scheduler";
import { ellipsize, sanitizeInput } from "../core/text";
import { CURRENCIES, CURRENCY_IDS, type CurrencyId } from "../economy/currencies";
import { parseAmount } from "../economy/parse";
import { msg, raw, t } from "../lang/i18n";
import { deliver } from "../notify/deliver";
import { errorMessage } from "../ui/errors";
import { currencyName, dateOf, dateTimeOf } from "../ui/labels";
import { go, type Ctx, type Screen } from "../ui/navigator";
import { addPager, paginate } from "../ui/paging";
import { TEMPLATE, TONE } from "../ui/protocol";
import { confirm, line, Menu, Modal } from "../ui/screen";
import { SOUND } from "../ui/sound";
import { icon, money } from "../ui/theme";
import { historyScreen } from "./history";
import { errorDialog, requireAdmin, resultDialog } from "./shared";
import { showcaseScreen } from "./showcase";

/**
 * Admin Console (operators or players tagged "dt.admin"). Every screen
 * re-checks the permission server-side: a stale form can never act after
 * the operator status was revoked.
 */
export const adminScreen: Screen = async (ctx) => {
  const denied = await requireAdmin(ctx);
  if (denied) return denied;
  const known = ctx.app.players.known().length;
  return new Menu(TEMPLATE.LIST, t("ui.admin.title"))
    .body(t("ui.admin.body"))
    .row({ title: t("ui.admin.economy"), sub: t("ui.admin.economy.sub"), icon: icon("wallet") }, () =>
      go.push((c) => adjustScreen()(c)),
    )
    .row({ title: t("ui.admin.players"), sub: t("ui.admin.players.sub", known), icon: icon("profile") }, () =>
      go.push(playersScreen()),
    )
    .row({ title: t("ui.admin.monitor"), sub: t("ui.admin.monitor.sub"), icon: icon("monitor") }, () =>
      go.push(monitorScreen),
    )
    .row({ title: t("ui.admin.storage"), sub: t("ui.admin.storage.sub"), icon: icon("stats") }, () =>
      go.push(storageScreen),
    )
    .row({ title: t("ui.admin.broadcast"), sub: t("ui.admin.broadcast.sub"), icon: icon("notifications") }, () =>
      go.push(broadcastScreen),
    )
    .row({ title: t("ui.admin.showcase"), sub: t("ui.admin.showcase.sub"), icon: icon("showcase"), rarity: 3 }, () =>
      go.push(showcaseScreen),
    )
    .show(ctx);
};

// ------------------------------------------------------------------ adjust balance

/** Players offered in the dropdown (most recently seen first); others are typed by name. */
const PLAYER_CHOICES = 40;
const ACTIONS = ["grant", "take", "set"] as const;

interface AdjustDraft {
  target?: string;
  name?: string;
  action?: number;
  currency?: CurrencyId;
  amount?: string;
  note?: string;
}

export function adjustScreen(draft: AdjustDraft = {}): Screen {
  const state: AdjustDraft = { action: 0, currency: "cr", amount: "", note: "", ...draft };
  return async (ctx) => {
    const denied = await requireAdmin(ctx);
    if (denied) return denied;
    const { app } = ctx;
    const known = app.players.known().slice(0, PLAYER_CHOICES);
    const online = new Set(world.getPlayers().map((p) => p.id));
    const picked = state.target ? known.findIndex((k) => k.id === state.target) + 1 : 0;

    const values = await new Modal<"to" | "name" | "action" | "currency" | "amount" | "note">(t("ui.admin.adjust.title"))
      .dropdown(
        "to",
        t("ui.admin.adjust.player"),
        [t("ui.pay.choose"), ...known.map((k) => (online.has(k.id) ? raw(k.name, "  §a", t("ui.common.online")) : raw(k.name)))],
        picked,
      )
      .text("name", t("ui.pay.recipient_name"), t("ui.pay.recipient_hint"), state.name ?? "")
      .dropdown(
        "action",
        t("ui.admin.adjust.action"),
        [t("ui.admin.adjust.grant"), t("ui.admin.adjust.take"), t("ui.admin.adjust.set")],
        state.action ?? 0,
      )
      .dropdown(
        "currency",
        t("ui.pay.currency"),
        CURRENCY_IDS.map((c) => raw(`${CURRENCIES[c].glyph} `, currencyName(c))),
        Math.max(0, CURRENCY_IDS.indexOf(state.currency ?? "cr")),
      )
      .text("amount", t("ui.pay.amount"), t("ui.pay.amount_hint"), state.amount ?? "")
      .text("note", t("ui.admin.adjust.note"), t("ui.admin.adjust.note_hint"), state.note ?? "")
      .submit(t("ui.admin.adjust.review"))
      .show(ctx);
    if (!values) return go.back;

    const toIndex = Number(values.to ?? 0);
    state.target = toIndex > 0 ? known[toIndex - 1]?.id : undefined;
    state.name = sanitizeInput(String(values.name ?? ""), 32);
    state.action = Math.min(2, Math.max(0, Number(values.action ?? 0)));
    state.currency = CURRENCY_IDS[Number(values.currency ?? 0)] ?? "cr";
    state.amount = sanitizeInput(String(values.amount ?? ""), 24);
    state.note = sanitizeInput(String(values.note ?? ""), 48);
    return applyAdjustment(ctx, state);
  };
}

async function applyAdjustment(ctx: Ctx, state: AdjustDraft) {
  const { app } = ctx;
  const edit = go.replace(adjustScreen({ ...state }));
  const title = t("ui.admin.adjust.title");
  const targetId = state.name ? app.players.findByName(state.name)?.id : state.target;
  if (!targetId) return errorDialog(ctx, title, errorMessage(state.name ? "unknown_recipient" : "no_recipient"), edit);
  const action = ACTIONS[state.action ?? 0] ?? "grant";
  const currency = state.currency ?? "cr";
  const value = parseAmount(state.amount ?? "", action === "set");
  if (value === undefined) return errorDialog(ctx, title, errorMessage("invalid_amount"), edit);
  const targetName = app.players.nameOf(targetId);
  const note = state.note || `by ${ctx.player.name}`;
  const actionLabel = [t("ui.admin.adjust.grant"), t("ui.admin.adjust.take"), t("ui.admin.adjust.set")][state.action ?? 0];

  const accepted = await confirm(ctx, {
    title,
    body: [
      line(t("ui.admin.adjust.player"), targetName),
      line(t("ui.admin.adjust.action"), actionLabel ?? ""),
      line(t("ui.pay.amount"), money(currency, value)),
      line(t("ui.wallet.balance_line"), money(currency, app.wallet.balance(targetId, currency))),
      line(t("ui.history.note"), note),
    ],
    tone: TONE.WARNING,
    danger: action !== "grant",
  });
  if (!accepted) return edit;

  const before = app.wallet.balance(targetId, currency);
  const id = newId("adm:");
  const result =
    action === "grant"
      ? app.wallet.adjust(targetId, currency, value, "admin_grant", note, id)
      : action === "take"
        ? app.wallet.adjust(targetId, currency, -value, "admin_take", note, id)
        : app.wallet.setBalance(targetId, currency, value, note);
  if (!result.ok) return errorDialog(ctx, title, errorMessage(result.error), edit);

  const after = app.wallet.balance(targetId, currency);
  const delta = after - before;
  log.info(`admin ${ctx.player.name} changed ${targetName} ${currency} by ${delta} (${note})`);
  if (delta !== 0) {
    const glyph = CURRENCIES[currency].glyph;
    deliver(
      app,
      targetId,
      {
        cat: "economy",
        lvl: delta > 0 ? 1 : 2,
        title: msg("notify.admin.title"),
        body: msg("notify.admin.body", `${glyph} ${delta > 0 ? "§a" : "§c"}${signed(delta)}§r`, money(currency, after)),
      },
      { sound: delta > 0 ? SOUND.coin : SOUND.notify },
    );
  }
  return resultDialog(ctx, {
    title,
    body: [t("ui.admin.adjust.done", targetName, currencyName(currency), money(currency, after))],
    tone: TONE.SUCCESS,
    primary: { text: t("ui.admin.adjust.again"), step: go.replace(adjustScreen({ target: targetId, currency })) },
    secondary: { text: t("ui.common.done"), step: go.back },
  });
}

// ------------------------------------------------------------------ players

function playersScreen(state: { page?: number } = {}): Screen {
  return async (ctx) => {
    const denied = await requireAdmin(ctx);
    if (denied) return denied;
    const known = ctx.app.players.known();
    const online = new Set(world.getPlayers().map((p) => p.id));
    const sorted = [...known].sort(
      (a, b) => Number(online.has(b.id)) - Number(online.has(a.id)) || b.lastSeen - a.lastSeen,
    );
    const p = paginate(sorted, state.page ?? 0);
    const menu = new Menu(TEMPLATE.LIST, t("ui.admin.players")).body(t("ui.admin.players.sub", known.length));
    for (const k of p.items) {
      const isOnline = online.has(k.id);
      menu.row(
        {
          title: k.name,
          sub: isOnline ? raw("§a", t("ui.common.online")) : raw("§8", t("ui.admin.player.last_seen"), ` ${ago(k.lastSeen)}`),
          icon: icon("profile"),
          accent: isOnline,
        },
        () => go.push(playerScreen(k.id)),
      );
    }
    addPager(menu, p, (page) => go.replace(playersScreen({ page })), true);
    return menu.show(ctx);
  };
}

function playerScreen(playerId: string): Screen {
  return async (ctx) => {
    const denied = await requireAdmin(ctx);
    if (denied) return denied;
    const { app } = ctx;
    const profile = app.players.profile(playerId);
    const bal = app.wallet.balances(playerId);
    const isOnline = world.getPlayers().some((p) => p.id === playerId);
    return new Menu(TEMPLATE.LIST, raw(t("ui.admin.player.title"), ` §7- ${app.players.nameOf(playerId)}`))
      .body(
        line(t("ui.profile.member"), dateOf(profile.firstSeen)),
        line(t("ui.admin.player.last_seen"), isOnline ? raw("§a", t("ui.common.online")) : dateTimeOf(profile.lastSeen)),
        line(t("ui.profile.visits"), groupDigits(profile.joins)),
        "\n",
        ...CURRENCY_IDS.map((c) => line(currencyName(c), money(c, bal[c]))),
      )
      .row({ title: t("ui.admin.player.adjust"), sub: t("ui.admin.economy.sub"), icon: icon("wallet") }, () =>
        go.push((c) => adjustScreen({ target: playerId })(c)),
      )
      .row(
        {
          title: t("ui.admin.player.history"),
          sub: t("ui.profile.records", app.wallet.history(playerId).length),
          icon: icon("history"),
        },
        () => go.push(historyScreen({ owner: playerId })),
      )
      .show(ctx);
  };
}

// ------------------------------------------------------------------ storage & health

const storageScreen: Screen = async (ctx) => {
  const denied = await requireAdmin(ctx);
  if (denied) return denied;
  const { app } = ctx;
  const s = app.store.stats();
  const supply = app.wallet.totals();
  return new Menu(TEMPLATE.LIST, t("ui.admin.storage.title"))
    .body(
      line(t("ui.admin.storage.docs"), groupDigits(s.cached)),
      line(t("ui.admin.storage.dirty"), groupDigits(s.dirty)),
      line(t("ui.admin.storage.keys"), groupDigits(s.keys)),
      line(t("ui.admin.storage.bytes"), `${(s.bytes / 1024).toFixed(1)} KB`),
      line(t("ui.admin.storage.quarantine"), s.quarantined ? `§c${s.quarantined}` : "0"),
      line(t("ui.admin.storage.journal"), groupDigits(app.journal.pending().length)),
      raw("\n§b", t("ui.admin.storage.supply"), "§r\n"),
      ...CURRENCY_IDS.map((c) => line(currencyName(c), money(c, supply[c]))),
    )
    .primary(
      t("ui.admin.storage.flush"),
      () => {
        const n = app.store.flush();
        app.hud.toast(ctx.id, { tone: TONE.SUCCESS, title: t("ui.admin.storage.saved", n), sound: SOUND.success });
        return go.refresh;
      },
      icon("success"),
    )
    .secondary(t("ui.common.refresh"), () => go.refresh, icon("refresh"))
    .show(ctx);
};

// ------------------------------------------------------------------ broadcast

const broadcastScreen: Screen = async (ctx) => {
  const denied = await requireAdmin(ctx);
  if (denied) return denied;
  const values = await new Modal<"message">(t("ui.admin.broadcast.title"))
    .text("message", t("ui.admin.broadcast.message"), t("ui.admin.broadcast.hint"))
    .submit(t("ui.admin.broadcast.send"))
    .show(ctx);
  if (!values) return go.back;
  const message = sanitizeInput(String(values.message ?? ""), 200);
  if (!message) return go.back;
  const players = world.getPlayers();
  for (const p of players) {
    deliver(
      ctx.app,
      p.id,
      { cat: "system", lvl: 0, title: msg("notify.broadcast.title"), body: msg("notify.broadcast.body", message) },
      { toastBody: ellipsize(message, 64), sound: SOUND.notify },
    );
  }
  log.info(`broadcast by ${ctx.player.name}: ${message}`);
  return resultDialog(ctx, {
    title: t("ui.admin.broadcast.title"),
    body: [t("ui.admin.broadcast.done", players.length)],
    tone: TONE.SUCCESS,
  });
};

// ------------------------------------------------------------------ live monitor (DDUI)

/**
 * Live monitor built with the data-driven CustomForm: values are observables
 * updated every second while the screen is open, no re-show needed.
 */
const monitorScreen: Screen = async (ctx) => {
  const denied = await requireAdmin(ctx);
  if (denied) return denied;
  const { app, player } = ctx;
  const metric = (label: Parameters<typeof t>[0], value: string) => raw("§7", t(label), `§7: §f${value}`);

  const online = new ObservableUIRawMessage(metric("ui.admin.monitor.online", "-"));
  const tps = new ObservableUIRawMessage(metric("ui.admin.monitor.tps", "-"));
  const uptime = new ObservableUIRawMessage(metric("ui.admin.monitor.uptime", "-"));
  const supply = new ObservableUIRawMessage(metric("ui.admin.monitor.supply", "-"));
  const bytes = new ObservableUIRawMessage(metric("ui.admin.monitor.bytes", "-"));

  let tick = 0;
  const update = () => {
    const rate = app.tps.tps;
    const color = rate >= 18 ? "§a" : rate >= 12 ? "§6" : "§c";
    online.setData(metric("ui.admin.monitor.online", groupDigits(world.getPlayers().length)));
    tps.setData(metric("ui.admin.monitor.tps", `${color}${rate.toFixed(1)}`));
    uptime.setData(metric("ui.admin.monitor.uptime", duration((system.currentTick - app.bootTick) * 50)));
    bytes.setData(metric("ui.admin.monitor.bytes", `${(app.store.stats().bytes / 1024).toFixed(1)} KB`));
    // the money supply scans every wallet: refresh it less often
    if (tick++ % 5 === 0) supply.setData(metric("ui.admin.monitor.supply", money("cr", app.wallet.totals().cr, true)));
  };
  update();

  const timer = system.runInterval(() => {
    try {
      update();
    } catch (e) {
      log.debug(`monitor update failed: ${String(e)}`);
    }
  }, 20);
  try {
    for (let attempt = 0; attempt <= CONFIG.ui.busyRetries; attempt++) {
      if (!player.isValid) break;
      const form = new CustomForm(player, t("ui.admin.monitor.title"))
        .closeButton()
        .label(raw("§8", t("ui.admin.monitor.hint")))
        .divider()
        .label(online)
        .label(tps)
        .label(uptime)
        .divider()
        .label(supply)
        .label(bytes)
        .divider()
        .button(t("ui.admin.monitor.flush"), () => {
          const n = app.store.flush();
          app.hud.toast(ctx.id, { tone: TONE.SUCCESS, title: t("ui.admin.storage.saved", n), sound: SOUND.success });
        });
      const reason = await form.show();
      if (reason !== DataDrivenScreenClosedReason.UserBusy) break;
      await sleep(CONFIG.ui.busyRetryTicks);
    }
  } catch (e) {
    log.debug(`monitor closed: ${String(e)}`);
  } finally {
    system.clearRun(timer);
  }
  return go.back;
};
