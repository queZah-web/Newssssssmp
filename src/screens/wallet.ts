import { CURRENCIES, CURRENCY_IDS, type CurrencyId } from "../economy/currencies";
import { raw, t } from "../lang/i18n";
import { currencyDesc, currencyName } from "../ui/labels";
import { go, type Screen } from "../ui/navigator";
import { TEMPLATE, TONE } from "../ui/protocol";
import { line, Menu } from "../ui/screen";
import { money } from "../ui/theme";
import { historyScreen } from "./history";
import { payScreen } from "./pay";
import { ICONS } from "./shared";

/** Player Wallet: every balance, quick transfer and the ledger. */
export const walletScreen: Screen = async (ctx) => {
  const bal = ctx.app.wallet.balances(ctx.id);
  const menu = new Menu(TEMPLATE.LIST, t("ui.wallet.title")).body(t("ui.wallet.body"));
  for (const c of CURRENCY_IDS) {
    const def = CURRENCIES[c];
    menu.row(
      {
        title: currencyName(c),
        sub: raw(money(c, bal[c], ctx.settings.compact), "  §8", def.transferable ? t("cur.transferable") : t("cur.soulbound")),
        icon: def.icon,
      },
      () => go.push(currencyScreen(c)),
    );
  }
  menu.divider();
  menu.primary(t("ui.wallet.send"), () => go.push(payScreen()), ICONS.send);
  menu.secondary(t("ui.wallet.history"), () => go.push(historyScreen()), ICONS.history);
  return menu.show(ctx);
};

/** Currency details: purpose, balance, limit and the actions it supports. */
export function currencyScreen(c: CurrencyId): Screen {
  return async (ctx) => {
    const def = CURRENCIES[c];
    const balance = ctx.app.wallet.balance(ctx.id, c);
    const rare = c === "pc" || c === "et";
    const menu = new Menu(TEMPLATE.DIALOG, currencyName(c), rare ? TONE.RARE : TONE.INFO).body(
      currencyDesc(c),
      "\n\n",
      line(t("ui.wallet.balance_line"), money(c, balance)),
      line(t("ui.wallet.cap_line"), money(c, def.cap, true)),
      line(t("ui.wallet.type_line"), def.transferable ? t("cur.transferable") : t("cur.soulbound")),
    );
    if (def.transferable) menu.primary(t("ui.wallet.send"), () => go.replace(payScreen({ currency: c })), ICONS.send);
    menu.secondary(t("ui.wallet.history"), () => go.replace(historyScreen({ filter: c })), ICONS.history);
    menu.secondary(t("ui.common.close"), () => go.back);
    return menu.show(ctx);
  };
}
