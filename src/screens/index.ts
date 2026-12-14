import { t } from "../lang/i18n";
import { isAdmin } from "../security/permissions";
import { registerModule } from "../ui/modules";
import { icon, money } from "../ui/theme";
import { adminScreen } from "./admin";
import { guideScreen } from "./guide";
import { historyScreen } from "./history";
import { inboxScreen } from "./inbox";
import { payScreen } from "./pay";
import { profileScreen } from "./profile";
import { settingsScreen } from "./settings";
import { walletScreen } from "./wallet";

export { dashboard } from "./dashboard";

/**
 * Dashboard tiles of part 1. Later parts register their own modules
 * (orders 100+: dimensions, marketplace, cargo, corporations, auctions,
 * research) from their own folders.
 *
 * Screens that keep form state (pay) are created per open, never shared
 * between players.
 */
export function registerCoreModules(): void {
  registerModule({
    id: "wallet",
    order: 10,
    tile: (ctx) => ({
      title: t("tile.wallet"),
      sub: money("cr", ctx.app.wallet.balance(ctx.id, "cr"), true),
      icon: icon("wallet"),
    }),
    screen: walletScreen,
  });
  registerModule({
    id: "send",
    order: 20,
    tile: () => ({ title: t("tile.send"), sub: t("tile.send.sub"), icon: icon("send") }),
    screen: (ctx) => payScreen()(ctx),
  });
  registerModule({
    id: "history",
    order: 30,
    tile: () => ({ title: t("tile.history"), sub: t("tile.history.sub"), icon: icon("history") }),
    screen: (ctx) => historyScreen()(ctx),
  });
  registerModule({
    id: "inbox",
    order: 40,
    tile: (ctx) => {
      const unread = ctx.app.notify.unread(ctx.id);
      return {
        title: t("tile.inbox"),
        sub: unread > 0 ? t("ui.dash.inbox_new", unread) : t("ui.dash.inbox_clear"),
        icon: icon("notifications"),
        badge: unread > 0,
      };
    },
    screen: (ctx) => inboxScreen()(ctx),
  });
  registerModule({
    id: "profile",
    order: 50,
    tile: () => ({ title: t("tile.profile"), sub: t("tile.profile.sub"), icon: icon("profile") }),
    screen: profileScreen,
  });
  registerModule({
    id: "settings",
    order: 60,
    tile: () => ({ title: t("tile.settings"), sub: t("tile.settings.sub"), icon: icon("settings") }),
    screen: settingsScreen,
  });
  registerModule({
    id: "guide",
    order: 70,
    tile: () => ({ title: t("tile.guide"), sub: t("tile.guide.sub"), icon: icon("discovery") }),
    screen: guideScreen,
  });
  registerModule({
    id: "admin",
    order: 900,
    tile: (ctx) => (isAdmin(ctx.player) ? { title: t("tile.admin"), sub: t("tile.admin.sub"), icon: icon("admin") } : undefined),
    screen: adminScreen,
  });
}
