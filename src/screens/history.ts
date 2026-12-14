import { ago, signed } from "../core/format";
import { CURRENCIES, CURRENCY_IDS, type CurrencyId } from "../economy/currencies";
import type { LedgerEntry } from "../economy/wallet";
import { raw, t } from "../lang/i18n";
import { currencyName, dateTimeOf, txLabel } from "../ui/labels";
import { go, type Screen } from "../ui/navigator";
import { addPager, paginate } from "../ui/paging";
import { TEMPLATE, TONE } from "../ui/protocol";
import { line, Menu } from "../ui/screen";
import { money } from "../ui/theme";

/**
 * Transaction History: the player's ledger (newest first), filterable by
 * currency, paginated. Operators open it for any player (`owner`).
 */
export interface HistoryState {
  page?: number;
  filter?: CurrencyId | "all";
  /** ledger owner (defaults to the viewer) */
  owner?: string;
}

const FILTERS: ReadonlyArray<CurrencyId | "all"> = ["all", ...CURRENCY_IDS];

export function historyScreen(state: HistoryState = {}): Screen {
  return async (ctx) => {
    const { app } = ctx;
    const owner = state.owner ?? ctx.id;
    const filter = state.filter ?? "all";
    const all = app.wallet.history(owner);
    const entries = filter === "all" ? all : all.filter((e) => e.c === filter);
    const p = paginate(entries, state.page ?? 0);

    const title = state.owner && state.owner !== ctx.id ? raw(t("ui.history.title"), ` §7- ${app.players.nameOf(owner)}`) : t("ui.history.title");
    const menu = new Menu(TEMPLATE.LIST, title);
    if (!entries.length) menu.body(t("ui.history.empty"));

    const nextFilter = FILTERS[(FILTERS.indexOf(filter) + 1) % FILTERS.length] ?? "all";
    menu.chip(t("ui.history.filter", filter === "all" ? t("ui.history.all") : currencyName(filter)), filter !== "all", () =>
      go.replace(historyScreen({ ...state, filter: nextFilter, page: 0 })),
    );

    for (const e of p.items) {
      const def = CURRENCIES[e.c];
      const color = e.d < 0 ? "§c" : "§a";
      menu.row(
        {
          title: e.n ? raw(txLabel(e.r), ` §7${e.n}`) : txLabel(e.r),
          sub: `${color}${signed(e.d, ctx.settings.compact)} ${def.glyph}  §8${ago(e.t)}`,
          icon: def.icon,
        },
        () => go.push(entryScreen(e)),
      );
    }
    addPager(menu, p, (page) => go.replace(historyScreen({ ...state, page })), true);
    return menu.show(ctx);
  };
}

/** Receipt of a single ledger entry. */
function entryScreen(e: LedgerEntry): Screen {
  return async (ctx) => {
    const def = CURRENCIES[e.c];
    const color = e.d < 0 ? "§c" : "§a";
    const menu = new Menu(TEMPLATE.DIALOG, t("ui.history.detail_title"), e.d < 0 ? TONE.INFO : TONE.SUCCESS).body(
      line(t("ui.history.reason"), txLabel(e.r)),
      line(t("ui.history.amount"), `${def.glyph} ${color}${signed(e.d)}`),
      line(t("ui.history.after"), money(e.c, e.b)),
      ...(e.n ? [line(t("ui.history.note"), e.n)] : []),
      line(t("ui.history.time"), dateTimeOf(e.t)),
      line(t("ui.history.id"), `§8${e.i}`),
    );
    menu.primary(t("ui.common.ok"), () => go.back);
    return menu.show(ctx);
  };
}
