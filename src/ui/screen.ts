import type { RawMessage } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { log } from "../core/log";
import { raw, t, type Text } from "../lang/i18n";
import { presentForm } from "./forms";
import { go, type Ctx, type Step } from "./navigator";
import {
  buttonPrefix,
  KIND,
  type Kind,
  type RarityIndex,
  RESET,
  TEMPLATE,
  type Template,
  titlePrefix,
  TONE,
  type Tone,
} from "./protocol";
import { playUi, SOUND } from "./sound";
import { icon } from "./theme";

/**
 * Skinned form builders.
 *
 * Menu  -> ActionFormData rendered by the dt_forms skin (DASHBOARD, LIST,
 *          GRID, DIALOG templates). Buttons carry handlers that return the
 *          next navigation Step.
 * Modal -> ModalFormData (inputs) rendered inside the themed window.
 * confirm()/notice() -> DIALOG helpers.
 *
 * In classic mode no protocol markers are emitted and the vanilla forms are
 * shown (fallback when another pack overrides the form UI).
 */
export type Handler = () => Step | Promise<Step>;

interface Entry {
  type: "button" | "header" | "label" | "divider";
  kind: Kind;
  text: Text;
  sub?: Text;
  iconPath?: string;
  rarity?: RarityIndex;
  disabled?: boolean;
  selected?: boolean;
  accent?: boolean;
  handler?: Handler;
}

export interface TileSpec {
  title: Text;
  sub?: Text;
  icon: string;
  badge?: boolean;
  selected?: boolean;
  disabled?: boolean;
}

export interface RowSpec {
  title: Text;
  sub?: Text;
  icon?: string;
  rarity?: RarityIndex;
  accent?: boolean;
  disabled?: boolean;
}

export interface CardSpec {
  title: Text;
  sub?: Text;
  icon: string;
  rarity: RarityIndex;
  selected?: boolean;
  disabled?: boolean;
}

export interface ShowOptions {
  /** add the header Back/Home navigation (default: true below the root screen) */
  nav?: boolean;
}

const GRID_KINDS: ReadonlySet<Kind> = new Set([KIND.TILE, KIND.ROW, KIND.CARD]);

export class Menu {
  private readonly entries: Entry[] = [];
  private bodyParts: Text[] = [];

  constructor(
    private readonly template: Template,
    private readonly titleText: Text,
    private readonly tone?: Tone,
  ) {}

  body(...parts: Text[]): this {
    this.bodyParts = parts;
    return this;
  }

  tile(spec: TileSpec, handler: Handler): this {
    return this.add({
      type: "button",
      kind: KIND.TILE,
      text: spec.title,
      ...(spec.sub !== undefined && { sub: spec.sub }),
      iconPath: spec.icon,
      ...(spec.badge && { accent: true }),
      ...(spec.selected && { selected: true }),
      ...(spec.disabled && { disabled: true }),
      handler,
    });
  }

  row(spec: RowSpec, handler: Handler): this {
    return this.add({
      type: "button",
      kind: KIND.ROW,
      text: spec.title,
      ...(spec.sub !== undefined && { sub: spec.sub }),
      ...(spec.icon !== undefined && { iconPath: spec.icon }),
      ...(spec.rarity !== undefined && { rarity: spec.rarity }),
      ...(spec.accent && { accent: true }),
      ...(spec.disabled && { disabled: true }),
      handler,
    });
  }

  card(spec: CardSpec, handler: Handler): this {
    return this.add({
      type: "button",
      kind: KIND.CARD,
      text: spec.title,
      ...(spec.sub !== undefined && { sub: spec.sub }),
      iconPath: spec.icon,
      rarity: spec.rarity,
      ...(spec.selected && { selected: true }),
      ...(spec.disabled && { disabled: true }),
      handler,
    });
  }

  primary(text: Text, handler: Handler, iconPath?: string, disabled = false): this {
    return this.action(KIND.PRIMARY, text, handler, iconPath, disabled);
  }

  secondary(text: Text, handler: Handler, iconPath?: string, disabled = false): this {
    return this.action(KIND.SECONDARY, text, handler, iconPath, disabled);
  }

  danger(text: Text, handler: Handler, iconPath?: string, disabled = false): this {
    return this.action(KIND.DANGER, text, handler, iconPath, disabled);
  }

  chip(text: Text, selected: boolean, handler: Handler): this {
    return this.add({ type: "button", kind: KIND.CHIP, text, ...(selected && { selected: true }), handler });
  }

  page(text: Text, handler: Handler, disabled = false): this {
    return this.add({ type: "button", kind: KIND.PAGE, text, ...(disabled && { disabled: true }), handler });
  }

  header(text: Text): this {
    return this.add({ type: "header", kind: KIND.ROW, text });
  }

  label(text: Text): this {
    return this.add({ type: "label", kind: KIND.ROW, text });
  }

  divider(): this {
    return this.add({ type: "divider", kind: KIND.ROW, text: "" });
  }

  get size(): number {
    return this.entries.length;
  }

  /** Shows the menu and resolves to the next navigation step. */
  async show(ctx: Ctx, options: ShowOptions = {}): Promise<Step> {
    const entries = this.layout(ctx, options);
    const form = new ActionFormData().title(this.title(ctx));
    if (this.bodyParts.length) form.body(raw(...this.bodyParts));
    const buttons: Entry[] = [];
    for (const e of entries) {
      switch (e.type) {
        case "header":
          form.header(e.text);
          break;
        case "label":
          form.label(e.text);
          break;
        case "divider":
          form.divider();
          break;
        case "button":
          buttons.push(e);
          if (e.iconPath) form.button(this.buttonText(ctx, e), e.iconPath);
          else form.button(this.buttonText(ctx, e));
          break;
      }
    }

    const response = await presentForm(ctx.player, form);
    if (!response) return go.close;
    // closing a dialog that sits on top of another screen returns to that screen;
    // closing a full window (X / Esc) ends the session
    if (response.canceled || response.selection === undefined)
      return this.template === TEMPLATE.DIALOG && ctx.depth > 1 ? go.back : go.close;
    const entry = buttons[response.selection];
    if (!entry?.handler) return go.refresh;
    if (entry.disabled) {
      playUi(ctx.player, SOUND.deny, ctx.settings.sounds);
      return go.refresh;
    }
    if (!ctx.app.limiter.take(`ui:${ctx.id}`)) {
      playUi(ctx.player, SOUND.deny, ctx.settings.sounds);
      return go.refresh;
    }
    playUi(ctx.player, entry.kind === KIND.BACK ? SOUND.back : entry.kind === KIND.PAGE ? SOUND.page : SOUND.click, ctx.settings.sounds);
    return entry.handler();
  }

  // ---------------------------------------------------------------- internals

  private action(kind: Kind, text: Text, handler: Handler, iconPath?: string, disabled = false): this {
    return this.add({
      type: "button",
      kind,
      text,
      ...(iconPath !== undefined && { iconPath }),
      ...(disabled && { disabled: true }),
      handler,
    });
  }

  private add(entry: Entry): this {
    this.entries.push(entry);
    return this;
  }

  private title(ctx: Ctx): RawMessage | string {
    if (ctx.classic) return typeof this.titleText === "string" ? this.titleText : raw(this.titleText);
    return raw(titlePrefix(this.template, this.tone), this.titleText);
  }

  /**
   * Final entry order. Grid templates (DASHBOARD, GRID) must list grid cells
   * first, toolbar buttons next and navigation last, so hidden cells only
   * trail at the end of the grid (see tools/ui/forms.ts).
   */
  private layout(ctx: Ctx, options: ShowOptions): Entry[] {
    const nav: Entry[] = [];
    const wantNav = (options.nav ?? true) && ctx.depth > 1 && this.template !== TEMPLATE.DIALOG;
    if (wantNav) {
      nav.push({ type: "button", kind: KIND.BACK, text: t("ui.nav.back"), iconPath: icon("back"), handler: () => go.back });
      if (ctx.depth > 2)
        nav.push({ type: "button", kind: KIND.BACK, text: t("ui.nav.home"), iconPath: icon("dashboard"), handler: () => go.home });
    }
    let body = this.entries;
    if (this.template === TEMPLATE.DIALOG) {
      // dialogs have no header nav: show back-style buttons as secondary actions
      body = body.map((e) => (e.kind === KIND.BACK ? { ...e, kind: KIND.SECONDARY } : e));
    }
    if (this.template === TEMPLATE.DASHBOARD || this.template === TEMPLATE.GRID) {
      const dropped = body.filter((e) => e.type !== "button");
      if (dropped.length) log.warn(`menu: ${dropped.length} header/label/divider entries ignored in a grid template`);
      const buttons = body.filter((e) => e.type === "button");
      return [...buttons.filter((e) => GRID_KINDS.has(e.kind)), ...buttons.filter((e) => !GRID_KINDS.has(e.kind)), ...nav];
    }
    return [...body, ...nav];
  }

  private buttonText(ctx: Ctx, e: Entry): RawMessage {
    if (ctx.classic) {
      // vanilla buttons are light with dark text: keep default color, dim the subtitle
      return e.sub !== undefined ? raw(e.text, "\n§8", e.sub) : raw(e.text);
    }
    const prefix = buttonPrefix(e.kind, {
      ...(e.rarity !== undefined && { rarity: e.rarity }),
      ...(e.disabled && { disabled: true }),
      ...(e.selected && { selected: true }),
      ...(e.accent && { accent: true }),
    });
    const color = e.disabled ? "§8" : "§f";
    return e.sub !== undefined ? raw(prefix, color, e.text, "\n§r§7", e.sub) : raw(prefix, color, e.text);
  }
}

// ==================================================================== Modal

type FieldValue = boolean | number | string;
type Field =
  | { kind: "toggle"; key: string; label: Text; value: boolean; tooltip?: Text }
  | { kind: "slider"; key: string; label: Text; min: number; max: number; step: number; value: number }
  | { kind: "dropdown"; key: string; label: Text; options: Text[]; index: number; tooltip?: Text }
  | { kind: "text"; key: string; label: Text; placeholder: Text; value: string; tooltip?: Text }
  | { kind: "header" | "label"; text: Text }
  | { kind: "divider" };

export class Modal<K extends string = string> {
  private readonly fields: Field[] = [];
  private submitText: Text = t("ui.common.save");

  constructor(private readonly titleText: Text) {}

  toggle(key: K, label: Text, value: boolean, tooltip?: Text): this {
    this.fields.push({ kind: "toggle", key, label, value, ...(tooltip !== undefined && { tooltip }) });
    return this;
  }

  slider(key: K, label: Text, min: number, max: number, step: number, value: number): this {
    this.fields.push({ kind: "slider", key, label, min, max, step, value });
    return this;
  }

  dropdown(key: K, label: Text, options: Text[], index: number, tooltip?: Text): this {
    this.fields.push({ kind: "dropdown", key, label, options, index, ...(tooltip !== undefined && { tooltip }) });
    return this;
  }

  text(key: K, label: Text, placeholder: Text, value = "", tooltip?: Text): this {
    this.fields.push({ kind: "text", key, label, placeholder, value, ...(tooltip !== undefined && { tooltip }) });
    return this;
  }

  header(text: Text): this {
    this.fields.push({ kind: "header", text });
    return this;
  }

  label(text: Text): this {
    this.fields.push({ kind: "label", text });
    return this;
  }

  divider(): this {
    this.fields.push({ kind: "divider" });
    return this;
  }

  submit(text: Text): this {
    this.submitText = text;
    return this;
  }

  /** Resolves to the entered values, or undefined when the player closed the form. */
  async show(ctx: Ctx): Promise<Partial<Record<K, FieldValue>> | undefined> {
    const form = new ModalFormData().title(
      ctx.classic ? raw(this.titleText) : raw(titlePrefix(TEMPLATE.LIST), this.titleText),
    );
    const inputs: Array<{ key: string; position: number }> = [];
    this.fields.forEach((f, position) => {
      switch (f.kind) {
        case "toggle":
          form.toggle(f.label, { defaultValue: f.value, ...(f.tooltip !== undefined && { tooltip: f.tooltip }) });
          inputs.push({ key: f.key, position });
          break;
        case "slider":
          form.slider(f.label, f.min, f.max, { defaultValue: f.value, valueStep: f.step });
          inputs.push({ key: f.key, position });
          break;
        case "dropdown":
          form.dropdown(f.label, f.options, {
            defaultValueIndex: f.index,
            ...(f.tooltip !== undefined && { tooltip: f.tooltip }),
          });
          inputs.push({ key: f.key, position });
          break;
        case "text":
          form.textField(f.label, f.placeholder, {
            defaultValue: f.value,
            ...(f.tooltip !== undefined && { tooltip: f.tooltip }),
          });
          inputs.push({ key: f.key, position });
          break;
        case "header":
          form.header(f.text);
          break;
        case "label":
          form.label(f.text);
          break;
        case "divider":
          form.divider();
          break;
      }
    });
    form.submitButton(this.submitText);

    const response = await presentForm(ctx.player, form);
    if (!response || response.canceled || !response.formValues) return undefined;
    playUi(ctx.player, SOUND.click, ctx.settings.sounds);
    // formValues has one slot per control (undefined for labels/headers) in
    // current versions; older clients sent inputs only. Support both.
    const values = response.formValues;
    const byPosition = values.length === this.fields.length;
    const out: Partial<Record<K, FieldValue>> = {};
    inputs.forEach((input, i) => {
      const v = values[byPosition ? input.position : i];
      if (v !== undefined) out[input.key as K] = v;
    });
    return out;
  }
}

// ==================================================================== dialogs

export interface ConfirmOptions {
  title: Text;
  body: Text[];
  confirm?: Text;
  cancel?: Text;
  tone?: Tone;
  /** destructive action: red confirm button */
  danger?: boolean;
}

/** Yes/no dialog. Closing the dialog counts as "no". */
export async function confirm(ctx: Ctx, o: ConfirmOptions): Promise<boolean> {
  let accepted = false;
  const menu = new Menu(TEMPLATE.DIALOG, o.title, o.tone ?? TONE.WARNING).body(...o.body);
  const yes = () => {
    accepted = true;
    return go.close;
  };
  if (o.danger) menu.danger(o.confirm ?? t("ui.common.confirm"), yes);
  else menu.primary(o.confirm ?? t("ui.common.confirm"), yes);
  menu.secondary(o.cancel ?? t("ui.common.cancel"), () => go.close);
  await menu.show(ctx, { nav: false });
  return accepted;
}

/** Message dialog with a single OK button. */
export async function notice(ctx: Ctx, title: Text, body: Text[], tone: Tone = TONE.INFO): Promise<void> {
  await new Menu(TEMPLATE.DIALOG, title, tone)
    .body(...body)
    .primary(t("ui.common.ok"), () => go.close)
    .show(ctx, { nav: false });
}

/** Builds a "label: value" line for bodies. */
export function line(label: Text, value: Text): RawMessage {
  return raw("§7", label, "§7: §f", value, RESET, "\n");
}
