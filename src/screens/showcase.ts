import { amount } from "../core/format";
import { raw, t, type Text } from "../lang/i18n";
import { rarityName, toneName } from "../ui/labels";
import { go, type Ctx, type Screen } from "../ui/navigator";
import { type RarityIndex, TEMPLATE, TONE, type Tone } from "../ui/protocol";
import { line, Menu, Modal } from "../ui/screen";
import { SOUND, type SoundId } from "../ui/sound";
import { icon, type IconName, money, RARITY_TEXT } from "../ui/theme";
import { requireAdmin, resultDialog } from "./shared";

/**
 * Interface Showcase: a live preview of every component of the design
 * system, for operators and resource-pack authors. Each control does
 * something visible (opens, filters, toasts), so it doubles as an in-game
 * test bench for the JSON UI skin (see docs/TESTING.md).
 */
export const showcaseScreen: Screen = async (ctx) => {
  const denied = await requireAdmin(ctx);
  if (denied) return denied;
  return new Menu(TEMPLATE.LIST, t("ui.showcase.title"))
    .body(t("ui.showcase.body"))
    .row({ title: t("ui.showcase.cards"), sub: t("ui.showcase.cards.sub"), icon: icon("items"), rarity: 4 }, () =>
      go.push(cardsScreen({})),
    )
    .row({ title: t("ui.showcase.dialogs"), sub: t("ui.showcase.dialogs.sub"), icon: icon("info"), rarity: 2 }, () =>
      go.push(dialogsScreen),
    )
    .row({ title: t("ui.showcase.toasts"), sub: t("ui.showcase.toasts.sub"), icon: icon("notifications"), rarity: 1 }, () => {
      TONES.forEach((tone, i) =>
        ctx.app.hud.toast(ctx.id, {
          tone,
          title: toneName(i),
          body: t("ui.showcase.toast_sample", toneName(i)),
          sound: TONE_SOUNDS[i] ?? SOUND.notify,
        }),
      );
      return go.refresh;
    })
    .row({ title: t("ui.showcase.rows"), sub: t("ui.showcase.rows.sub"), icon: icon("palette"), rarity: 3 }, () =>
      go.push(rowsScreen({})),
    )
    .row({ title: t("ui.showcase.form"), sub: t("ui.showcase.form.sub"), icon: icon("settings"), rarity: 5 }, () =>
      go.push(formScreen),
    )
    .show(ctx);
};

const TONES: readonly Tone[] = [TONE.INFO, TONE.SUCCESS, TONE.WARNING, TONE.ERROR, TONE.RARE];
const TONE_SOUNDS: readonly SoundId[] = [SOUND.notify, SOUND.success, SOUND.notify, SOUND.error, SOUND.rare];
const TONE_ICONS: readonly IconName[] = ["info", "success", "warning", "error", "discovery"];

/** Reference items from the economy specification (catalog arrives in part 3). */
const SAMPLES: ReadonlyArray<{ name: string; rarity: RarityIndex; price: number }> = [
  { name: "Ocean Pearl", rarity: 0, price: 180 },
  { name: "Forest Crystal", rarity: 1, price: 120 },
  { name: "Sky Feather", rarity: 2, price: 250 },
  { name: "Ancient Manuscript", rarity: 3, price: 650 },
  { name: "Alien Processor", rarity: 4, price: 1_200 },
  { name: "Energy Core", rarity: 5, price: 1_500 },
];

function cardsScreen(state: { rareOnly?: boolean }): Screen {
  return async (ctx) => {
    const items = state.rareOnly ? SAMPLES.filter((s) => s.rarity >= 2) : SAMPLES;
    const menu = new Menu(TEMPLATE.GRID, t("ui.showcase.cards")).body(t("ui.showcase.card_body"));
    for (const item of items) {
      menu.card(
        {
          title: `${RARITY_TEXT[item.rarity]}${item.name}`,
          sub: money("cr", item.price, true),
          icon: icon(`rarity_${item.rarity}`),
          rarity: item.rarity,
        },
        () => go.push(cardDetail(item.name, item.rarity, item.price)),
      );
    }
    menu.chip(t("ui.showcase.filter_all"), !state.rareOnly, () => go.replace(cardsScreen({})));
    menu.chip(t("ui.showcase.filter_rare"), Boolean(state.rareOnly), () => go.replace(cardsScreen({ rareOnly: true })));
    return menu.show(ctx);
  };
}

function cardDetail(name: string, rarity: RarityIndex, price: number): Screen {
  return (ctx) =>
    new Menu(TEMPLATE.DIALOG, `${RARITY_TEXT[rarity]}${name}`, rarity >= 3 ? TONE.RARE : TONE.INFO)
      .body(
        line(t("ui.showcase.rarity"), raw(RARITY_TEXT[rarity] ?? "§7", rarityName(rarity))),
        line(t("ui.showcase.price"), money("cr", price)),
        "\n§8",
        t("ui.showcase.card_note"),
      )
      .primary(t("ui.common.ok"), () => go.back)
      .show(ctx);
}

const dialogsScreen: Screen = async (ctx) => {
  const menu = new Menu(TEMPLATE.LIST, t("ui.showcase.dialogs")).body(t("ui.showcase.dialog_body"));
  TONES.forEach((tone, i) => {
    menu.row({ title: toneName(i), icon: icon(TONE_ICONS[i] ?? "info") }, () =>
      go.push((c) =>
        new Menu(TEMPLATE.DIALOG, toneName(i), tone)
          .body(t("ui.showcase.dialog_body"))
          .primary(t("ui.common.ok"), () => go.back)
          .secondary(t("ui.common.cancel"), () => go.back)
          .show(c),
      ),
    );
  });
  return menu.show(ctx);
};

function rowsScreen(state: { selected?: number }): Screen {
  return async (ctx) => {
    const picked = state.selected ?? 0;
    const tapped = (label: Text) => () => {
      ctx.app.hud.toast(ctx.id, { tone: TONE.INFO, title: t("ui.showcase.tapped"), body: label, sound: SOUND.click });
      return go.refresh;
    };
    const menu = new Menu(TEMPLATE.LIST, t("ui.showcase.rows")).header(t("ui.showcase.rows.rarity"));
    for (let r = 0 as RarityIndex; r <= 5; r = (r + 1) as RarityIndex) {
      menu.row({ title: rarityName(r), sub: money("cr", (r + 1) * 250), icon: icon(`rarity_${r}`), rarity: r }, tapped(rarityName(r)));
    }
    menu.header(t("ui.showcase.rows.states"));
    menu.row({ title: t("ui.showcase.accent"), sub: t("ui.showcase.accent.sub"), icon: icon("notifications"), accent: true }, tapped(t("ui.showcase.accent")));
    menu.row({ title: t("ui.showcase.disabled"), sub: t("ui.showcase.disabled.sub"), icon: icon("lock"), disabled: true }, tapped(t("ui.showcase.disabled")));
    menu.label(raw("§7", t("ui.showcase.label_sample")));
    menu.divider();
    ["A", "B", "C"].forEach((letter, i) =>
      menu.chip(raw(t("ui.showcase.option"), ` ${letter}`), picked === i, () => go.replace(rowsScreen({ selected: i }))),
    );
    menu.header(t("ui.showcase.rows.buttons"));
    menu.primary(t("ui.showcase.primary"), tapped(t("ui.showcase.primary")), icon("success"));
    menu.secondary(t("ui.showcase.secondary"), tapped(t("ui.showcase.secondary")), icon("info"));
    menu.danger(t("ui.showcase.danger"), tapped(t("ui.showcase.danger")), icon("trash"));
    menu.primary(t("ui.showcase.disabled"), tapped(t("ui.showcase.disabled")), icon("lock"), true);
    return menu.show(ctx);
  };
}

const formScreen: Screen = async (ctx: Ctx) => {
  const options = [rarityName(0), rarityName(2), rarityName(4)];
  const values = await new Modal<"toggle" | "slider" | "dropdown" | "text">(t("ui.showcase.form_title"))
    .header(t("ui.showcase.form"))
    .label(raw("§7", t("ui.showcase.form_note")))
    .toggle("toggle", t("ui.showcase.form_toggle"), true)
    .slider("slider", t("ui.showcase.form_slider"), 0, 100, 5, 50)
    .dropdown("dropdown", t("ui.showcase.form_dropdown"), options, 1)
    .divider()
    .text("text", t("ui.showcase.form_text"), t("ui.pay.amount_hint"), "")
    .submit(t("ui.common.confirm"))
    .show(ctx);
  if (!values) return go.back;
  return resultDialog(ctx, {
    title: t("ui.showcase.form_title"),
    tone: TONE.SUCCESS,
    body: [
      line(t("ui.showcase.form_toggle"), values.toggle ? t("ui.common.on") : t("ui.common.off")),
      line(t("ui.showcase.form_slider"), amount(Number(values.slider ?? 0), false)),
      line(t("ui.showcase.form_dropdown"), options[Number(values.dropdown ?? 0)] ?? "-"),
      line(t("ui.showcase.form_text"), String(values.text ?? "").slice(0, 32) || "-"),
    ],
  });
};
