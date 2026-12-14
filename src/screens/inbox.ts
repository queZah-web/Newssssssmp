import { ago } from "../core/format";
import { fromMsg, raw, t } from "../lang/i18n";
import { LEVEL_TONE } from "../ui/hud";
import { categoryIcon, categoryLabel, dateTimeOf, LEVEL_STRIPE } from "../ui/labels";
import { go, type Screen } from "../ui/navigator";
import { addPager, paginate } from "../ui/paging";
import { TEMPLATE, TONE } from "../ui/protocol";
import { confirm, Menu } from "../ui/screen";
import { ICONS } from "./shared";

/**
 * Notifications inbox. Unread messages carry the accent highlight, the
 * stripe on the left encodes severity (green success, gold warning, red
 * error, violet rare). Opening a message marks it read.
 */
export function inboxScreen(state: { page?: number } = {}): Screen {
  return async (ctx) => {
    const { app, id } = ctx;
    const items = app.notify.list(id);
    const unread = app.notify.unread(id);
    const p = paginate(items, state.page ?? 0);

    const menu = new Menu(TEMPLATE.LIST, t("ui.inbox.title")).body(
      items.length ? t("ui.inbox.summary", items.length, unread) : t("ui.inbox.empty"),
    );
    for (const n of p.items) {
      menu.row(
        {
          title: fromMsg(n.title),
          sub: raw(categoryLabel(n.cat), `  §8${ago(n.t)}`),
          icon: categoryIcon(n.cat),
          rarity: LEVEL_STRIPE[n.lvl],
          accent: !n.read,
        },
        () => go.push(messageScreen(n.id)),
      );
    }
    addPager(menu, p, (page) => go.replace(inboxScreen({ page })), true);

    if (items.length) {
      menu.divider();
      menu.secondary(
        t("ui.inbox.mark_all"),
        () => {
          app.notify.markRead(id);
          return go.refresh;
        },
        ICONS.success,
        unread === 0,
      );
      menu.danger(
        t("ui.inbox.clear"),
        async () => {
          const yes = await confirm(ctx, {
            title: t("ui.inbox.clear_title"),
            body: [t("ui.inbox.clear_body", items.length)],
            confirm: t("ui.inbox.clear"),
            tone: TONE.WARNING,
            danger: true,
          });
          if (yes) app.notify.clear(id);
          return go.refresh;
        },
        ICONS.trash,
      );
    }
    return menu.show(ctx);
  };
}

function messageScreen(messageId: string): Screen {
  return async (ctx) => {
    const { app, id } = ctx;
    const n = app.notify.get(id, messageId);
    if (!n) return go.back;
    if (!n.read) app.notify.markRead(id, messageId);
    return new Menu(TEMPLATE.DIALOG, fromMsg(n.title), LEVEL_TONE[n.lvl] ?? TONE.INFO)
      .body(fromMsg(n.body), "\n\n§8", categoryLabel(n.cat), `§8  ${dateTimeOf(n.t)}`)
      .primary(t("ui.common.ok"), () => go.back)
      .danger(
        t("ui.common.delete"),
        () => {
          app.notify.remove(id, messageId);
          return go.back;
        },
        ICONS.trash,
      )
      .show(ctx);
  };
}
