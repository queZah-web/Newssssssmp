import type { CurrencyId } from "../economy/currencies";
import { t } from "../lang/i18n";
import { currencyName } from "../ui/labels";
import { go, type Screen } from "../ui/navigator";
import { TONE } from "../ui/protocol";
import { Modal } from "../ui/screen";
import { SOUND } from "../ui/sound";

/** "cr" means "no second currency" on the wallet chip (credits are always shown). */
const HUD_ALT: readonly CurrencyId[] = ["cr", "pc", "dc", "at", "et"];

type Key = "hud" | "pos" | "alt" | "toasts" | "sounds" | "compact" | "confirm" | "classic";

const bool = (v: unknown, fallback: boolean): boolean => (typeof v === "boolean" ? v : fallback);

export const settingsScreen: Screen = async (ctx) => {
  const s = ctx.settings;
  const values = await new Modal<Key>(t("ui.settings.title"))
    .header(t("ui.settings.section.hud"))
    .toggle("hud", t("ui.settings.hud"), s.hud)
    .dropdown("pos", t("ui.settings.hud_pos"), [t("ui.settings.pos.left"), t("ui.settings.pos.right")], s.hudPos)
    .dropdown(
      "alt",
      t("ui.settings.hud_alt"),
      HUD_ALT.map((c) => (c === "cr" ? t("ui.common.none") : currencyName(c))),
      Math.max(0, HUD_ALT.indexOf(s.hudAlt)),
    )
    .header(t("ui.settings.section.feedback"))
    .toggle("toasts", t("ui.settings.toasts"), s.toasts)
    .toggle("sounds", t("ui.settings.sounds"), s.sounds)
    .header(t("ui.settings.section.interface"))
    .toggle("compact", t("ui.settings.compact"), s.compact)
    .toggle("confirm", t("ui.settings.confirm"), s.confirm)
    .toggle("classic", t("ui.settings.classic"), s.classic, t("ui.settings.classic_tip"))
    .submit(t("ui.common.save"))
    .show(ctx);
  if (!values) return go.back;

  ctx.app.players.updateSettings(ctx.id, {
    hud: bool(values.hud, s.hud),
    hudPos: values.pos === 1 ? 1 : values.pos === 0 ? 0 : s.hudPos,
    hudAlt: HUD_ALT[Number(values.alt)] ?? s.hudAlt,
    toasts: bool(values.toasts, s.toasts),
    sounds: bool(values.sounds, s.sounds),
    compact: bool(values.compact, s.compact),
    confirm: bool(values.confirm, s.confirm),
    classic: bool(values.classic, s.classic),
  });
  ctx.app.bus.emit("settings.changed", { playerId: ctx.id });
  ctx.app.hud.toast(ctx.id, { tone: TONE.SUCCESS, title: t("ui.settings.saved"), sound: SOUND.success });
  return go.back;
};
