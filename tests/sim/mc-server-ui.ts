/**
 * Stand-in for "@minecraft/server-ui". Forms are not rendered: `show()`
 * parks the form in `ui.shown` until the test answers it through the
 * harness (click / submit / close), exactly like a player would. A player
 * can have one form at a time; a second one is rejected as UserBusy, as in
 * the game.
 */
import type { Player } from "./mc-server.ts";

export const FormCancelationReason = { UserBusy: "UserBusy", UserClosed: "UserClosed" } as const;
export const DataDrivenScreenClosedReason = {
  ClientClosed: "ClientClosed",
  ServerClosed: "ServerClosed",
  UserBusy: "UserBusy",
} as const;

export interface Control {
  type: "button" | "label" | "header" | "divider" | "toggle" | "slider" | "dropdown" | "textField";
  text?: unknown;
  icon?: string;
  options?: unknown[];
  default?: unknown;
  onClick?: () => void;
}

export interface Shown {
  readonly player: Player;
  readonly kind: "action" | "modal" | "custom";
  readonly title: unknown;
  readonly body: unknown;
  readonly controls: Control[];
  readonly submit?: unknown;
  readonly form: object;
  answer(value: unknown): void;
}

export const ui = {
  shown: [] as Shown[],
  /** total forms presented (for assertions) */
  presented: 0,
  /** answer the next N forms of a player with UserBusy (simulates chat open) */
  busy: new Map<string, number>(),
};

function present(s: Omit<Shown, "answer">, busyValue: unknown): Promise<unknown> {
  return new Promise((resolve) => {
    const busy = ui.busy.get(s.player.id) ?? 0;
    if (busy > 0 || ui.shown.some((x) => x.player === s.player)) {
      if (busy > 0) ui.busy.set(s.player.id, busy - 1);
      resolve(busyValue);
      return;
    }
    ui.presented++;
    const entry: Shown = {
      ...s,
      answer: (value) => {
        const i = ui.shown.indexOf(entry);
        if (i >= 0) ui.shown.splice(i, 1);
        resolve(value);
      },
    };
    ui.shown.push(entry);
  });
}

const BUSY = { canceled: true, cancelationReason: FormCancelationReason.UserBusy };

export class ActionFormData {
  private titleText: unknown = "";
  private bodyText: unknown = undefined;
  readonly controls: Control[] = [];
  title(text: unknown): this {
    this.titleText = text;
    return this;
  }
  body(text: unknown): this {
    this.bodyText = text;
    return this;
  }
  button(text: unknown, icon?: string): this {
    this.controls.push({ type: "button", text, ...(icon !== undefined && { icon }) });
    return this;
  }
  label(text: unknown): this {
    this.controls.push({ type: "label", text });
    return this;
  }
  header(text: unknown): this {
    this.controls.push({ type: "header", text });
    return this;
  }
  divider(): this {
    this.controls.push({ type: "divider" });
    return this;
  }
  show(player: Player): Promise<unknown> {
    return present({ player, kind: "action", title: this.titleText, body: this.bodyText, controls: this.controls, form: this }, BUSY);
  }
}

export class ModalFormData {
  private titleText: unknown = "";
  private submitText: unknown = undefined;
  readonly controls: Control[] = [];
  title(text: unknown): this {
    this.titleText = text;
    return this;
  }
  toggle(label: unknown, options?: { defaultValue?: boolean }): this {
    this.controls.push({ type: "toggle", text: label, default: options?.defaultValue ?? false });
    return this;
  }
  slider(label: unknown, min: number, _max: number, options?: { defaultValue?: number }): this {
    this.controls.push({ type: "slider", text: label, default: options?.defaultValue ?? min });
    return this;
  }
  dropdown(label: unknown, items: unknown[], options?: { defaultValueIndex?: number }): this {
    this.controls.push({ type: "dropdown", text: label, options: items, default: options?.defaultValueIndex ?? 0 });
    return this;
  }
  textField(label: unknown, _placeholder: unknown, options?: { defaultValue?: string }): this {
    this.controls.push({ type: "textField", text: label, default: options?.defaultValue ?? "" });
    return this;
  }
  label(text: unknown): this {
    this.controls.push({ type: "label", text });
    return this;
  }
  header(text: unknown): this {
    this.controls.push({ type: "header", text });
    return this;
  }
  divider(): this {
    this.controls.push({ type: "divider" });
    return this;
  }
  submitButton(text: unknown): this {
    this.submitText = text;
    return this;
  }
  show(player: Player): Promise<unknown> {
    return present(
      { player, kind: "modal", title: this.titleText, body: undefined, controls: this.controls, submit: this.submitText, form: this },
      BUSY,
    );
  }
}

export class ObservableUIRawMessage {
  constructor(private data: unknown) {}
  getData(): unknown {
    return this.data;
  }
  setData(data: unknown): void {
    this.data = data;
  }
}

export class CustomForm {
  readonly controls: Control[] = [];
  constructor(
    private readonly player: Player,
    private readonly titleText: unknown,
  ) {}
  closeButton(): this {
    return this;
  }
  label(text: unknown): this {
    this.controls.push({ type: "label", text });
    return this;
  }
  header(text: unknown): this {
    this.controls.push({ type: "header", text });
    return this;
  }
  divider(): this {
    this.controls.push({ type: "divider" });
    return this;
  }
  button(text: unknown, onClick: () => void): this {
    this.controls.push({ type: "button", text, onClick });
    return this;
  }
  isShowing(): boolean {
    return ui.shown.some((s) => s.form === this);
  }
  close(): void {
    ui.shown.find((s) => s.form === this)?.answer(DataDrivenScreenClosedReason.ServerClosed);
  }
  show(): Promise<unknown> {
    return present(
      { player: this.player, kind: "custom", title: this.titleText, body: undefined, controls: this.controls, form: this },
      DataDrivenScreenClosedReason.UserBusy,
    );
  }
}
