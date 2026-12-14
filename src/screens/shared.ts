import type { RawMessage } from "@minecraft/server";
import { t, type Text } from "../lang/i18n";
import { isAdmin } from "../security/permissions";
import { go, type Ctx, type Step } from "../ui/navigator";
import { TEMPLATE, TONE, type Tone } from "../ui/protocol";
import { Menu } from "../ui/screen";
import { playUi, SOUND } from "../ui/sound";
import { icon } from "../ui/theme";

/**
 * Small dialogs shared by several screens. Each returns the navigation step
 * chosen by the player, so screens can `return` them directly.
 */

/** Operator gate: shows "Access Denied" and goes back when the player is not an admin. */
export async function requireAdmin(ctx: Ctx): Promise<Step | undefined> {
  if (isAdmin(ctx.player)) return undefined;
  playUi(ctx.player, SOUND.deny, ctx.settings.sounds);
  await new Menu(TEMPLATE.DIALOG, t("ui.denied.title"), TONE.ERROR)
    .body(t("ui.denied.body"))
    .primary(t("ui.common.ok"), () => go.close)
    .show(ctx, { nav: false });
  return go.back;
}

export interface ResultDialog {
  title: Text;
  body: Text[];
  tone: Tone;
  /** primary button: label and the step it leads to */
  primary?: { text: Text; step: Step };
  /** secondary button (defaults to "OK" -> back) */
  secondary?: { text: Text; step: Step };
}

/**
 * Outcome dialog (success / failure). The chosen step is returned; closing
 * the dialog goes back.
 */
export async function resultDialog(ctx: Ctx, d: ResultDialog): Promise<Step> {
  let step: Step = go.back;
  const menu = new Menu(TEMPLATE.DIALOG, d.title, d.tone).body(...d.body);
  if (d.primary) {
    const p = d.primary;
    menu.primary(p.text, () => {
      step = p.step;
      return go.close;
    });
  }
  const s = d.secondary ?? { text: t("ui.common.ok"), step: go.back };
  menu.secondary(s.text, () => {
    step = s.step;
    return go.close;
  });
  await menu.show(ctx, { nav: false });
  return step;
}

/** Error dialog with an optional "Edit" action that reopens a form. */
export async function errorDialog(ctx: Ctx, title: Text, message: RawMessage, edit?: Step): Promise<Step> {
  playUi(ctx.player, SOUND.error, ctx.settings.sounds);
  return resultDialog(ctx, {
    title,
    body: [message],
    tone: TONE.ERROR,
    ...(edit && { primary: { text: t("ui.common.edit"), step: edit } }),
    secondary: { text: t("ui.common.cancel"), step: go.back },
  });
}

export const ICONS = {
  back: icon("back"),
  send: icon("send"),
  history: icon("history"),
  trash: icon("trash"),
  success: icon("success"),
  refresh: icon("refresh"),
} as const;
