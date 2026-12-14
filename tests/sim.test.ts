/**
 * Headless end-to-end simulation. The real add-on (src/main.ts, unmodified)
 * runs against the mocks in tests/sim: players join, use the terminal, send
 * money, change settings, read the inbox and use the admin console by
 * answering the forms the add-on shows. Catches runtime errors the type
 * checker cannot (wrong form flows, broken navigation, missing data).
 */
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";

register("./sim/hooks.mjs", import.meta.url);

// capture add-on errors written to the content log
const logged: string[] = [];
const originalError = console.error;
console.error = (...args: unknown[]) => {
  logged.push(args.map(String).join(" "));
  originalError(...args);
};

const mc = await import("./sim/mc-server.ts");
const mcui = await import("./sim/mc-server-ui.ts");
const { nextForm, noForm, plain, titles, flat } = await import("./sim/harness.ts");
await import("../src/main.ts");
const { getApp } = await import("../src/app.ts");
const { MARK, TEMPLATE, HUD, FLAG } = await import("../src/ui/protocol.ts");
const { DocumentStore } = await import("../src/data/store.ts");
const { WorldKV } = await import("../src/data/world-kv.ts");
const { WalletService } = await import("../src/economy/wallet.ts");
const { EventBus } = await import("../src/core/events.ts");

type Player = InstanceType<typeof mc.Player>;
type CommandCb = (origin: unknown, ...args: unknown[]) => { status: number } | undefined;

const commands = new Map<string, { spec: Record<string, unknown>; cb: CommandCb }>();
const enums = new Map<string, string[]>();
const components = new Map<string, { onUse?: (e: unknown, p: unknown) => void }>();

function app() {
  const a = getApp();
  assert.ok(a, "app is booted");
  return a;
}

function command(player: Player, name: string, ...args: unknown[]) {
  const c = commands.get(name);
  assert.ok(c, `command ${name} registered`);
  const result = c.cb({ sourceEntity: player, sourceType: 1 }, ...args);
  assert.equal(result?.status, 0, `${name} accepted`);
}

function useTerminal(player: Player) {
  components.get("dt:terminal")?.onUse?.({ source: player, itemStack: new mc.ItemStack("dt:multiverse_terminal") }, {});
}

const cr = (p: Player) => app().wallet.balance(p.id, "cr");
let alex: Player;
let bea: Player;

test("startup registers commands, enums and the terminal component", () => {
  mc.system.beforeEvents.startup.fire({
    customCommandRegistry: {
      registerCommand: (spec: Record<string, unknown>, cb: CommandCb) => commands.set(spec.name as string, { spec, cb }),
      registerEnum: (name: string, values: string[]) => enums.set(name, values),
    },
    itemComponentRegistry: {
      registerCustomComponent: (name: string, c: { onUse?: () => void }) => components.set(name, c),
    },
  });
  for (const name of ["dt:menu", "dt:wallet", "dt:inbox", "dt:settings", "dt:admin", "dt:pay", "dt:ui", "dt:hud"]) {
    const c = commands.get(name);
    assert.ok(c, `${name} registered`);
    assert.equal(c.spec.cheatsRequired, false, `${name} works without cheats`);
    assert.equal(c.spec.permissionLevel, mc.CommandPermissionLevel.Any);
  }
  assert.deepEqual(enums.get("dt:currency"), ["cr", "pc", "dc"], "only transferable currencies in /dt:pay");
  const pay = commands.get("dt:pay")?.spec.optionalParameters as Array<{ name: string }>;
  assert.equal(pay[0]?.name, "dt:currency", "enum parameter is named after its enum");
  assert.ok(components.get("dt:terminal")?.onUse, "terminal item component");
});

test("boots when the world loads", async () => {
  assert.equal(getApp(), undefined);
  mc.world.afterEvents.worldLoad.fire({});
  assert.ok(getApp());
  await mc.sim.advance(50); // the fallback start timer must not boot twice
  assert.equal(app().bootTick, 0);
});

test("first join: starter funds, terminal, wallet chip and welcome toast", async () => {
  alex = mc.sim.join("-4294967295", "Alex");
  assert.equal(cr(alex), 2_500);
  assert.equal(app().wallet.balance(alex.id, "dc"), 50);
  assert.deepEqual(
    alex.inventory.items.map((i) => i.typeId),
    ["dt:multiverse_terminal"],
  );
  await mc.sim.advance(10);
  const chip = titles(alex).find((t) => t.includes(HUD.POS_LEFT));
  assert.ok(chip, "wallet chip sent");
  assert.ok(plain(chip).includes("2,500"));
  await mc.sim.advance(70);
  const toast = titles(alex).find((t) => t.includes(MARK + HUD.TOAST));
  assert.ok(toast?.includes("[dt.notify.welcome.title]"), "welcome toast");
  assert.ok(alex.sounds.includes("dt.ui.rare"));
  assert.equal(app().notify.unread(alex.id), 1);

  // rejoining never pays or gives the terminal twice
  mc.sim.leave(alex);
  alex = mc.sim.join("-4294967295", "Alex");
  await mc.sim.advance(80);
  assert.equal(cr(alex), 2_500);
  assert.equal(alex.inventory.items.length, 0);
  assert.equal(app().players.profile(alex.id).joins, 2);
});

test("the terminal opens the dashboard; double use opens one session", async () => {
  useTerminal(alex);
  const f = await nextForm(alex);
  assert.ok(f.title.includes(MARK + TEMPLATE.DASHBOARD));
  for (const tile of ["tile.wallet", "tile.send", "tile.history", "tile.inbox", "tile.profile", "tile.settings", "tile.guide"])
    assert.ok(f.buttonIndex(tile) >= 0, `${tile} tile`);
  assert.equal(f.buttonIndex("tile.admin"), -1, "admin tile hidden for players");
  assert.ok(plain(f.body).includes("Alex"));
  assert.ok(f.buttons[f.buttonIndex("tile.inbox")]?.includes(FLAG.ACCENT), "unread badge");
  const presented = mcui.ui.presented;
  useTerminal(alex);
  command(alex, "dt:menu");
  await mc.sim.advance(5);
  assert.equal(mcui.ui.presented, presented, "no second form while a session is open");
  f.close();
  assert.ok(await noForm(alex));
});

test("send money: form, review, confirm, receipt, recipient notified", async () => {
  bea = mc.sim.join("-8589934591", "Bea");
  await mc.sim.advance(80);
  const supply = app().wallet.totals().cr;

  useTerminal(alex);
  let f = await nextForm(alex);
  f.click("tile.send");
  f = await nextForm(alex);
  assert.equal(f.kind, "modal");
  f.submit({ "ui.pay.recipient": f.option("ui.pay.recipient", "Bea"), "ui.pay.amount": "1.5k" });
  f = await nextForm(alex);
  assert.ok(f.title.includes(TEMPLATE.DIALOG) && f.has("ui.pay.confirm_title"));
  assert.ok(plain(f.body).includes("Bea"));
  f.click("ui.pay.send");
  f = await nextForm(alex);
  assert.ok(f.has("ui.pay.done_title"));
  f.click("ui.common.done");
  f = await nextForm(alex);
  assert.ok(f.title.includes(TEMPLATE.DASHBOARD), "back on the dashboard");
  f.close();

  assert.equal(cr(alex), 2_500 - 1_500 - 15);
  assert.equal(cr(bea), 4_000);
  assert.equal(app().wallet.totals().cr, supply - 15, "fee destroyed");
  const stats = app().players.stats(alex.id);
  assert.deepEqual([stats.transfersSent, stats.creditsSent, stats.feesPaid], [1, 1_500, 15]);
  const inbox = app().notify.list(bea.id);
  assert.equal(inbox[0]?.title.k, "ui.pay.received_title");
  await mc.sim.advance(80);
  assert.ok(bea.sounds.includes("dt.ui.coin"), "recipient hears the coin");
  assert.ok(titles(bea).some((t) => t.includes("[dt.ui.pay.received_title]")), "recipient toast");
});

test("/dt:pay is validated server-side and can be edited", async () => {
  command(alex, "dt:pay", [bea], 999_999, "cr");
  let f = await nextForm(alex);
  assert.ok(f.has("err.insufficient_funds"));
  f.click("ui.common.edit");
  f = await nextForm(alex);
  assert.equal(f.kind, "modal");
  f.submit({ "ui.pay.amount": "10" });
  f = await nextForm(alex);
  f.click("ui.pay.send");
  f = await nextForm(alex);
  assert.ok(f.has("ui.pay.done_title"));
  f.click("ui.common.done");
  assert.ok(await noForm(alex), "standalone flow closes when done");
  assert.equal(cr(alex), 985 - 10 - 1);
});

test("self transfers, unknown names and soulbound currencies are rejected", async () => {
  useTerminal(alex);
  let f = await nextForm(alex);
  f.click("tile.send");
  f = await nextForm(alex);
  f.submit({ "ui.pay.recipient_name": "alex", "ui.pay.amount": "5" });
  f = await nextForm(alex);
  assert.ok(f.has("err.self"));
  f.click("ui.common.edit");
  f = await nextForm(alex);
  f.submit({ "ui.pay.recipient_name": "Nobody", "ui.pay.amount": "5" });
  f = await nextForm(alex);
  assert.ok(f.has("err.unknown_recipient"));
  f.click("ui.common.cancel");
  f = await nextForm(alex);
  assert.ok(f.title.includes(TEMPLATE.DASHBOARD));
  f.close();
  const q = app().transfers.quote(alex.id, bea.id, "at", 1);
  assert.equal(!q.ok && q.error, "not_transferable");
  assert.equal(cr(alex), 974, "nothing charged");
});

test("settings persist and drive the wallet chip", async () => {
  command(alex, "dt:settings");
  let f = await nextForm(alex);
  assert.ok(f.has("ui.settings.title"));
  f.submit({ "ui.settings.hud_pos": 1, "ui.settings.compact": true });
  f = await nextForm(alex);
  assert.ok(f.title.includes(TEMPLATE.DASHBOARD));
  f.close();
  const s = app().players.settings(alex.id);
  assert.equal(s.hudPos, 1);
  assert.equal(s.compact, true);
  await mc.sim.advance(100);
  assert.ok(titles(alex).at(-1)?.includes(HUD.POS_RIGHT), "chip moved right");

  command(alex, "dt:hud", "off");
  await mc.sim.advance(100);
  assert.equal(app().players.settings(alex.id).hud, false);
  assert.ok(titles(alex).at(-1)?.includes(HUD.OFF), "chip hidden");
  command(alex, "dt:hud", "on");
  command(alex, "dt:ui", "classic");
  await mc.sim.advance(100);
  assert.equal(app().players.settings(alex.id).classic, true);
  command(alex, "dt:menu");
  f = await nextForm(alex);
  assert.ok(!f.title.includes(MARK), "classic menus carry no skin markers");
  f.close();
  command(alex, "dt:ui", "premium");
  await mc.sim.advance(5);
});

test("inbox: open marks read, delete and clear", async () => {
  useTerminal(bea);
  let f = await nextForm(bea);
  f.click("tile.inbox");
  f = await nextForm(bea);
  const payments = () => f.buttons.filter((b) => b.includes("[dt.ui.pay.received_title]")).length;
  assert.equal(payments(), 2, "two payments received (1,500 and 10)");
  assert.ok(f.buttons.every((b) => !b.includes("[dt.ui.pay.received_title]") || b.includes(FLAG.ACCENT)), "unread rows highlighted");
  f.click("ui.pay.received_title");
  f = await nextForm(bea);
  assert.ok(plain(f.body).includes("Alex"));
  f.click("ui.common.delete");
  f = await nextForm(bea);
  assert.equal(payments(), 1, "one deleted");
  assert.equal(app().notify.unread(bea.id), 2, "opened message was marked read before deletion");
  f.click("ui.inbox.clear");
  f = await nextForm(bea);
  assert.ok(f.has("ui.inbox.clear_title"));
  f.click("ui.inbox.clear");
  f = await nextForm(bea);
  assert.ok(f.has("ui.inbox.empty"));
  f.close();
  assert.equal(app().notify.list(bea.id).length, 0);
});

test("notifications wait while the terminal is open", async () => {
  const { deliver } = await import("../src/notify/deliver.ts");
  const { msg } = await import("../src/lang/i18n.ts");
  useTerminal(bea);
  const f = await nextForm(bea);
  await mc.sim.advance(80); // let earlier toasts expire
  const shown = () => titles(bea).filter((t) => t.includes("[dt.notify.broadcast.title]")).length;
  deliver(app(), bea.id, { cat: "system", title: msg("notify.broadcast.title"), body: msg("notify.broadcast.body", "Market opens soon") });
  await mc.sim.advance(40);
  assert.equal(shown(), 0, "held while the window is open");
  f.close();
  await mc.sim.advance(20);
  assert.equal(shown(), 1, "shown once the window closes");
});

test("admin console: gated, balance adjustment, storage, live monitor, showcase", async () => {
  command(bea, "dt:admin");
  let f = await nextForm(bea);
  assert.ok(f.has("ui.denied.title"));
  f.click("ui.common.ok");
  f = await nextForm(bea);
  f.close();

  alex.playerPermissionLevel = mc.PlayerPermissionLevel.Operator;
  command(alex, "dt:admin");
  f = await nextForm(alex);
  assert.ok(f.has("ui.admin.title"));
  f.click("ui.admin.economy");
  f = await nextForm(alex);
  f.submit({
    "ui.admin.adjust.player": f.option("ui.admin.adjust.player", "Bea"),
    "ui.pay.amount": "500",
    "ui.admin.adjust.note": "Event prize",
  });
  f = await nextForm(alex);
  assert.ok(f.has("ui.admin.adjust.title") && plain(f.body).includes("Event prize"));
  f.click("ui.common.confirm");
  f = await nextForm(alex);
  assert.ok(f.has("ui.admin.adjust.done"));
  f.click("ui.common.done");
  assert.equal(cr(bea), 4_000 + 10 + 500);
  const entry = app().wallet.history(bea.id)[0];
  assert.deepEqual([entry?.r, entry?.n, entry?.d], ["admin_grant", "Event prize", 500]);
  assert.equal(app().notify.list(bea.id)[0]?.title.k, "notify.admin.title");

  f = await nextForm(alex);
  f.click("ui.admin.storage");
  f = await nextForm(alex);
  assert.ok(f.has("ui.admin.storage.supply"));
  f.click("ui.admin.storage.flush");
  f = await nextForm(alex);
  f.click("ui.nav.back");

  f = await nextForm(alex);
  f.click("ui.admin.monitor");
  f = await nextForm(alex);
  assert.equal(f.kind, "custom");
  const observed = (c: { text?: unknown }) => flat((c.text as { getData?: () => unknown } | undefined)?.getData?.());
  const online = f.controls.find((c) => observed(c).includes("monitor.online"));
  assert.ok(online, "observable metric label");
  await mc.sim.advance(25);
  assert.ok(plain(observed(online)).endsWith(": 2"), "live value: 2 players online");
  f.click("ui.admin.monitor.flush");
  f.close();

  f = await nextForm(alex);
  f.click("ui.admin.showcase");
  f = await nextForm(alex);
  f.click("ui.showcase.cards");
  f = await nextForm(alex);
  assert.ok(f.title.includes(TEMPLATE.GRID));
  assert.equal(f.buttons.length, 6 + 2 + 2, "6 cards, 2 filter chips, back + home");
  f.click("ui.showcase.filter_rare");
  f = await nextForm(alex);
  assert.equal(f.buttonIndex("Ocean Pearl"), -1, "filter applied");
  f.click("Energy Core");
  f = await nextForm(alex);
  assert.ok(f.title.includes(TEMPLATE.DIALOG));
  f.close(); // closing a dialog goes back
  f = await nextForm(alex);
  assert.ok(f.title.includes(TEMPLATE.GRID));
  f.click("ui.nav.home");
  f = await nextForm(alex);
  assert.ok(f.title.includes(TEMPLATE.DASHBOARD), "Home returns to the dashboard");
  assert.ok(f.buttonIndex("tile.admin") >= 0, "operators see the admin tile");
  f.close();
});

test("history: rows, pagination and currency filter", async () => {
  for (let i = 0; i < 20; i++) app().wallet.adjust(alex.id, i % 2 ? "cr" : "dc", 1 + i, "reward");
  command(alex, "dt:wallet");
  let f = await nextForm(alex);
  f.click("ui.wallet.history");
  f = await nextForm(alex);
  assert.ok(f.has("ui.page.of"));
  f.click("ui.page.next");
  f = await nextForm(alex);
  assert.ok(f.text.includes("[dt.ui.page.of|2"), "second page");
  f.click("ui.history.filter");
  f = await nextForm(alex);
  assert.ok(f.has("cur.cr.name"), "filter switched to credits");
  f.click("tx.reward");
  f = await nextForm(alex);
  assert.ok(f.has("ui.history.detail_title"));
  f.click("ui.common.ok");
  f = await nextForm(alex);
  f.close();
});

test("a busy player gets the form once the chat closes", async () => {
  mcui.ui.busy.set(alex.id, 3);
  command(alex, "dt:menu");
  const f = await nextForm(alex);
  assert.ok(f.title.includes(TEMPLATE.DASHBOARD));
  f.close();
});

test("leaving cleans up; data survives a restart", async () => {
  mc.sim.leave(bea);
  await mc.sim.advance(20);
  app().store.flush();
  const fresh = new WalletService(new DocumentStore(new WorldKV()), new EventBus());
  assert.equal(fresh.balance(bea.id, "cr"), 4_510);
  assert.equal(fresh.balance(alex.id, "cr"), cr(alex));
  assert.ok(fresh.history(alex.id).length > 0);
});

test("no script errors during the simulation", () => {
  assert.deepEqual(mc.sim.errors, []);
  assert.deepEqual(
    logged.filter((l) => l.includes("[DT]")),
    [],
  );
});
