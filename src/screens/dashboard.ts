import { raw, t, type Text } from "../lang/i18n";
import { GLYPH } from "../ui/glyphs";
import { dateOf } from "../ui/labels";
import { dashboardModules } from "../ui/modules";
import { go, type Screen } from "../ui/navigator";
import { TEMPLATE } from "../ui/protocol";
import { Menu } from "../ui/screen";
import { money } from "../ui/theme";

/**
 * Main Multiverse Dashboard (root screen of every session).
 *
 * Left: live player model, name, member date, balances, inbox state.
 * Right: one tile per registered module (src/screens/index.ts), so later
 * parts (marketplace, dimensions, cargo...) appear here automatically.
 */
export const dashboard: Screen = async (ctx) => {
  const { app, id, player } = ctx;
  const profile = app.players.profile(id);
  const bal = app.wallet.balances(id);
  const unread = app.notify.unread(id);

  const inbox: Text[] =
    unread > 0
      ? ["\n§c", GLYPH.notifications, " ", t("ui.dash.inbox_new", unread)]
      : ["\n§8", t("ui.dash.inbox_clear")];

  const menu = new Menu(TEMPLATE.DASHBOARD, t("ui.dash.title")).body(
    `§l§f${player.name}§r\n`,
    raw("§8", t("ui.dash.member", dateOf(profile.firstSeen)), "§r\n\n"),
    raw("§7", t("ui.dash.balance"), "§r\n"),
    // the sidebar is narrow on phones: always use compact numbers here
    `${money("cr", bal.cr, true)}\n`,
    `${money("pc", bal.pc, true)}\n`,
    `${money("dc", bal.dc, true)}\n`,
    `${money("at", bal.at, true)}\n`,
    ...inbox,
  );

  for (const module of dashboardModules()) {
    const tile = module.tile(ctx);
    if (tile) menu.tile(tile, () => go.push(module.screen));
  }
  return menu.show(ctx);
};
