import { ItemStack, type Player, system, world } from "@minecraft/server";
import { type App, getApp, setApp } from "./app";
import { CONFIG } from "./config";
import { bus } from "./core/bus";
import { log } from "./core/log";
import { after, every } from "./core/scheduler";
import { TickMeter } from "./core/tps";
import { Journal } from "./data/journal";
import { PlayerRepo } from "./data/players";
import { DocumentStore } from "./data/store";
import { WorldKV } from "./data/world-kv";
import { type TransferReceipt, TransferService } from "./economy/transfer";
import { WalletService } from "./economy/wallet";
import { TERMINAL_ITEM } from "./items/terminal";
import { msg, t } from "./lang/i18n";
import { deliver } from "./notify/deliver";
import { NotificationService } from "./notify/notifications";
import { registerCoreModules } from "./screens";
import { LockManager } from "./security/locks";
import { RateLimiter } from "./security/ratelimit";
import { ActionTokens } from "./security/tokens";
import { HudChannel } from "./ui/hud";
import { Navigator } from "./ui/navigator";
import { TONE } from "./ui/protocol";
import { SOUND } from "./ui/sound";
import { money } from "./ui/theme";
import { VERSION } from "./version";

/**
 * Builds the service container once the world is loaded, wires events and
 * timers, recovers unfinished operations and greets players who are already
 * online (after /reload). Idempotent: a second call returns the running app.
 */
export function boot(): App {
  const running = getApp();
  if (running) return running;
  const started = Date.now();

  const store = new DocumentStore(new WorldKV());
  const journal = new Journal(store);
  const players = new PlayerRepo(store);
  const wallet = new WalletService(store, bus);
  const notify = new NotificationService(store, bus);
  // UI throttling runs on game time (1 tick = 50 ms): it slows down with the server under lag
  const limiter = new RateLimiter(CONFIG.ui.actionBurst, CONFIG.ui.actionsPerSecond, () => system.currentTick * 50);
  const transferLimiter = new RateLimiter(CONFIG.transfer.perMinute, CONFIG.transfer.perMinute / 60);
  const locks = new LockManager();
  const tokens = new ActionTokens();
  const hud = new HudChannel(players, wallet, (playerId) => app.nav.isOpen(playerId));
  const tps = new TickMeter();

  // services that call back into the app get it lazily (the object is created below)
  const appRef = (): App => app;
  const transfers = new TransferService(wallet, players, transferLimiter, (receipt) => onTransfer(appRef(), receipt));
  const nav = new Navigator(appRef, (player, error) => onScreenError(appRef(), player, error));

  const app: App = {
    version: VERSION,
    bus,
    store,
    journal,
    players,
    wallet,
    transfers,
    notify,
    locks,
    limiter,
    tokens,
    hud,
    nav,
    tps,
    bootTick: system.currentTick,
  };
  setApp(app);
  registerCoreModules();
  wire(app);

  const recovered = journal.recover();
  for (const player of world.getPlayers()) greet(app, player, false);
  log.info(
    `Dimensional Trader v${VERSION} ready in ${Date.now() - started} ms ` +
      `(journal: ${recovered.done} done, ${recovered.retry} retry, ${recovered.unknown} deferred)`,
  );
  return app;
}

function wire(app: App): void {
  app.bus.on("wallet.changed", (e) => app.hud.markDirty(e.playerId));
  app.bus.on("settings.changed", (e) => app.hud.markDirty(e.playerId));

  every(CONFIG.hud.pumpTicks, "hud", () => app.hud.pump());
  every(CONFIG.storage.flushTicks, "flush", () => app.store.flush());
  every(CONFIG.storage.evictTicks, "evict", () => evictOffline(app));
  every(20, "tps", () => app.tps.sample());

  world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (!initialSpawn) return;
    try {
      greet(app, player, true);
    } catch (e) {
      log.error(`join handling failed for ${player.name}`, e);
    }
  });
  world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    try {
      farewell(app, playerId);
    } catch (e) {
      log.error(`leave handling failed for ${playerId}`, e);
    }
  });
  system.beforeEvents.shutdown.subscribe(() => {
    try {
      app.store.flush();
    } catch (e) {
      log.warn(`flush on shutdown failed: ${String(e)}`);
    }
  });
}

/**
 * Join (or reload) handling: profile bookkeeping, the one-time starter grant
 * and terminal, the HUD, and the welcome message on a first join.
 */
function greet(app: App, player: Player, joined: boolean): void {
  const id = player.id;
  const known = app.players.profile(id).firstSeen > 0;
  const first = joined || !known ? app.players.touch(id, player.name) : false;
  if (!joined && known) app.players.seen(id);
  app.hud.markDirty(id);

  // copy the flags: the profile object is live and changes below
  const { starter: hadStarter = false, terminal: hadTerminal = false } = app.players.profile(id).flags;
  if (!hadStarter) {
    // idempotent id: a crash between the grant and the flag can never pay twice
    const grant = app.wallet.apply({
      id: `starter:${id}`,
      reason: "starter",
      legs: [
        { playerId: id, currency: "cr", delta: CONFIG.starterCredits },
        { playerId: id, currency: "dc", delta: CONFIG.starterDimensionCoins },
      ],
    });
    if (grant.ok || grant.error === "duplicate") app.players.setFlag(id, "starter", true);
    else log.warn(`starter grant for ${player.name} failed: ${grant.error}`);
  }
  let dropped = false;
  if (!hadTerminal) {
    dropped = giveTerminal(player);
    app.players.setFlag(id, "terminal", true);
  }

  // titles sent during the loading screen are lost: greet once the player sees the world
  after(60, "welcome", () => {
    if (!player.isValid) return;
    if (first) {
      deliver(
        app,
        id,
        {
          cat: "system",
          lvl: 4,
          title: msg("notify.welcome.title"),
          body: msg(
            "notify.welcome.body",
            `${money("cr", CONFIG.starterCredits)}  ${money("dc", CONFIG.starterDimensionCoins)}`,
          ),
        },
        { toastBody: t("notify.welcome.toast"), sound: SOUND.rare },
      );
    } else if (!hadTerminal) {
      deliver(app, id, { cat: "system", lvl: 0, title: msg("notify.terminal.title"), body: msg("notify.terminal.body") });
    }
    if (dropped) {
      deliver(app, id, { cat: "system", lvl: 2, title: msg("notify.terminal.title"), body: msg("notify.terminal.full") });
    }
  });
}

/** Gives the Multiverse Terminal; returns true when it had to be dropped (full inventory). */
function giveTerminal(player: Player): boolean {
  const item = new ItemStack(TERMINAL_ITEM, 1);
  const inventory = player.getComponent("minecraft:inventory")?.container;
  const leftover = inventory ? inventory.addItem(item) : item;
  if (!leftover) return false;
  player.dimension.spawnItem(leftover, player.location);
  return true;
}

function farewell(app: App, playerId: string): void {
  app.players.seen(playerId);
  app.hud.forget(playerId);
  app.tokens.revokeOwner(playerId);
  app.locks.releaseAll((key) => key.endsWith(`:${playerId}`));
  app.limiter.forget(`ui:${playerId}`);
  app.store.flush();
}

/** Drops cached documents of players who are offline (system documents stay). */
function evictOffline(app: App): void {
  const online = new Set(world.getPlayers().map((p) => p.id));
  const evicted = app.store.evict((key) => {
    const sep = key.indexOf(":");
    if (sep < 0 || key.slice(0, sep) === "sys") return false;
    return !online.has(key.slice(sep + 1));
  });
  if (evicted) log.debug(`evicted ${evicted} cached documents`);
}

function onTransfer(app: App, receipt: TransferReceipt): void {
  const q = receipt.quote;
  const fromName = app.players.nameOf(q.from);
  deliver(
    app,
    q.to,
    {
      cat: "economy",
      lvl: 1,
      title: msg("ui.pay.received_title"),
      body: msg("ui.pay.received_body", fromName, money(q.currency, q.amount)),
    },
    { sound: SOUND.coin },
  );
  log.info(`transfer ${fromName} -> ${q.toName}: ${q.amount} ${q.currency} (fee ${q.fee}) [${receipt.id}]`);
}

function onScreenError(app: App, player: Player, error: unknown): void {
  log.error(`screen error for ${player.name}`, error);
  app.hud.toast(player.id, { tone: TONE.ERROR, title: t("ui.error.title"), body: t("ui.error.toast"), sound: SOUND.error });
}
