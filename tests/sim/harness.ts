/**
 * Test-side helpers for the simulator: read forms the add-on shows and
 * answer them like a player. Texts are flattened so assertions can look for
 * translation keys: t("ui.wallet.title") reads as "[dt.ui.wallet.title]".
 */
import { type Player, sim } from "./mc-server.ts";
import { type Control, type Shown, ui } from "./mc-server-ui.ts";

export function flat(m: unknown): string {
  if (m === undefined || m === null) return "";
  if (typeof m === "string" || typeof m === "number") return String(m);
  if (Array.isArray(m)) return m.map(flat).join("");
  if (typeof m === "object") {
    const o = m as { text?: string; translate?: string; with?: unknown; rawtext?: unknown[] };
    let s = "";
    if (o.text !== undefined) s += o.text;
    if (o.translate !== undefined) s += `[${o.translate}${o.with !== undefined ? `|${flat(o.with)}` : ""}]`;
    if (o.rawtext) s += o.rawtext.map(flat).join("");
    return s;
  }
  return String(m);
}

/** Strips formatting codes for readable assertions. */
export function plain(s: string): string {
  return s.replace(/§./g, "");
}

/** Exact translation-key match inside flattened text: "[dt.key]" or "[dt.key|args]". */
export function hasKey(text: string, key: string): boolean {
  return text.includes(`[dt.${key}]`) || text.includes(`[dt.${key}|`);
}

export class FormHandle {
  constructor(readonly shown: Shown) {}

  get kind(): Shown["kind"] {
    return this.shown.kind;
  }
  get title(): string {
    return flat(this.shown.title);
  }
  get body(): string {
    return flat(this.shown.body);
  }
  get buttons(): string[] {
    return this.shown.controls.filter((c) => c.type === "button").map((c) => flat(c.text));
  }
  get controls(): Control[] {
    return this.shown.controls;
  }
  /** Everything visible on the form, flattened. */
  get text(): string {
    return [this.title, this.body, ...this.shown.controls.map((c) => flat(c.text) + (c.options ? c.options.map(flat).join("|") : ""))].join("\n");
  }
  has(key: string): boolean {
    return hasKey(this.text, key) || plain(this.text).includes(key);
  }

  buttonIndex(key: string): number {
    return this.buttons.findIndex((b) => hasKey(b, key) || plain(b).includes(key));
  }

  click(key: string): void {
    const i = this.buttonIndex(key);
    if (i < 0) throw new Error(`no button "${key}" in form ${plain(this.title)}:\n  ${this.buttons.map(plain).join("\n  ")}`);
    this.clickAt(i);
  }

  clickAt(index: number): void {
    if (this.shown.kind === "custom") {
      const buttons = this.shown.controls.filter((c) => c.type === "button");
      buttons[index]?.onClick?.();
      return;
    }
    this.shown.answer({ canceled: false, selection: index, formValues: undefined });
  }

  close(): void {
    if (this.shown.kind === "custom") this.shown.answer("ClientClosed");
    else this.shown.answer({ canceled: true, cancelationReason: "UserClosed" });
  }

  /** Index of a dropdown option containing `text`. */
  option(labelKey: string, text: string): number {
    const c = this.findControl(labelKey);
    const i = (c.options ?? []).findIndex((o) => plain(flat(o)).includes(text) || hasKey(flat(o), text));
    if (i < 0) throw new Error(`option "${text}" not in ${labelKey}`);
    return i;
  }

  /** Submits a modal form; values are keyed by the control's label translation key. */
  submit(values: Record<string, unknown> = {}): void {
    const used = new Set<string>();
    const formValues = this.shown.controls.map((c) => {
      if (!["toggle", "slider", "dropdown", "textField"].includes(c.type)) return undefined;
      const label = flat(c.text);
      const key = Object.keys(values).find((k) => !used.has(k) && hasKey(label, k));
      if (key !== undefined) {
        used.add(key);
        return values[key];
      }
      return c.default;
    });
    const missing = Object.keys(values).filter((k) => !used.has(k));
    if (missing.length) throw new Error(`no inputs for ${missing.join(", ")} in ${plain(this.title)}`);
    this.shown.answer({ canceled: false, formValues });
  }

  private findControl(labelKey: string): Control {
    const c = this.shown.controls.find((x) => hasKey(flat(x.text), labelKey));
    if (!c) throw new Error(`no control "${labelKey}"`);
    return c;
  }
}

/** Human reaction time between two answers (ticks). */
export const REACTION_TICKS = 6;

/** Waits (advancing ticks) until `player` is shown a form, then "reads" it for a moment. */
export async function nextForm(player: Player, maxTicks = 400): Promise<FormHandle> {
  await sim.advance(REACTION_TICKS);
  for (let i = 0; i <= maxTicks; i++) {
    const s = ui.shown.find((x) => x.player === player);
    if (s) return new FormHandle(s);
    await sim.advance(1);
  }
  throw new Error(`no form shown to ${player.name} within ${maxTicks} ticks`);
}

/** True when no form is open for the player after letting the world run a little. */
export async function noForm(player: Player, ticks = 20): Promise<boolean> {
  await sim.advance(ticks);
  return !ui.shown.some((x) => x.player === player);
}

/** Titles (toasts / HUD) sent to a player, flattened. */
export function titles(player: Player): string[] {
  return player.titles.map((t) => flat(t.text));
}
