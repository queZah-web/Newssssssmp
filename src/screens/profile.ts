import { amount } from "../core/format";
import { t } from "../lang/i18n";
import { dateOf } from "../ui/labels";
import { go, type Screen } from "../ui/navigator";
import { TEMPLATE } from "../ui/protocol";
import { line, Menu } from "../ui/screen";
import { icon, money } from "../ui/theme";
import { historyScreen } from "./history";
import { settingsScreen } from "./settings";
import { walletScreen } from "./wallet";

/** Player Trading Profile: identity and lifetime trading statistics. */
export const profileScreen: Screen = async (ctx) => {
  const { app, id } = ctx;
  const profile = app.players.profile(id);
  const stats = app.players.stats(id);
  const c = ctx.settings.compact;

  const menu = new Menu(TEMPLATE.LIST, t("ui.profile.title")).body(
    `§l§f${ctx.player.name}§r\n`,
    line(t("ui.profile.member"), dateOf(profile.firstSeen)),
    line(t("ui.profile.visits"), amount(profile.joins, c)),
    line(t("ui.profile.sent"), amount(stats.transfersSent, c)),
    line(t("ui.profile.received"), amount(stats.transfersReceived, c)),
    line(t("ui.profile.credits_sent"), money("cr", stats.creditsSent, c)),
    line(t("ui.profile.credits_received"), money("cr", stats.creditsReceived, c)),
    line(t("ui.profile.fees"), money("cr", stats.feesPaid, c)),
  );
  menu.row(
    { title: t("ui.wallet.title"), sub: money("cr", app.wallet.balance(id, "cr"), c), icon: icon("wallet") },
    () => go.push(walletScreen),
  );
  menu.row(
    { title: t("ui.wallet.history"), sub: t("ui.profile.records", app.wallet.history(id).length), icon: icon("history") },
    () => go.push(historyScreen()),
  );
  menu.row({ title: t("ui.settings.title"), sub: t("tile.settings.sub"), icon: icon("settings") }, () =>
    go.push(settingsScreen),
  );
  return menu.show(ctx);
};
