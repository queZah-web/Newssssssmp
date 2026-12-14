import type { Player } from "@minecraft/server";
import type { App } from "../app";
import { log } from "../core/log";
import type { PlayerSettings } from "../data/players";

/**
 * Per-player screen navigation.
 *
 * A screen is an async function that shows one form and returns a Step
 * describing where to go next. The navigator keeps a back stack, so every
 * screen gets correct Back/Home behavior for free, and only one session per
 * player can run at a time (double taps / item + command cannot stack forms).
 */
export type Step =
  | { readonly t: "push"; readonly screen: Screen }
  | { readonly t: "replace"; readonly screen: Screen }
  | { readonly t: "back" }
  | { readonly t: "home" }
  | { readonly t: "refresh" }
  | { readonly t: "close" };

export type Screen = (ctx: Ctx) => Promise<Step>;

export interface Ctx {
  readonly app: App;
  readonly player: Player;
  /** player id */
  readonly id: string;
  /** stack depth, 1 = root screen */
  readonly depth: number;
  readonly settings: Readonly<PlayerSettings>;
  /** vanilla look requested (no skin markers) */
  readonly classic: boolean;
}

export const go = {
  push: (screen: Screen): Step => ({ t: "push", screen }),
  replace: (screen: Screen): Step => ({ t: "replace", screen }),
  back: { t: "back" } as Step,
  home: { t: "home" } as Step,
  refresh: { t: "refresh" } as Step,
  close: { t: "close" } as Step,
};

const MAX_SCREENS_PER_SESSION = 2_000;

export class Navigator {
  private readonly active = new Set<string>();

  constructor(
    private readonly app: () => App,
    private readonly onError: (player: Player, error: unknown) => void,
  ) {}

  isOpen(playerId: string): boolean {
    return this.active.has(playerId);
  }

  /** Opens `root` (optionally with `first` pushed on top). No-op if a session is running. */
  async open(player: Player, root: Screen, first?: Screen): Promise<void> {
    const id = player.id;
    if (this.active.has(id)) return;
    this.active.add(id);
    const stack: Screen[] = first ? [root, first] : [root];
    try {
      for (let shown = 0; stack.length > 0 && shown < MAX_SCREENS_PER_SESSION; shown++) {
        if (!player.isValid) break;
        const app = this.app();
        const settings = app.players.settings(id);
        const ctx: Ctx = { app, player, id, depth: stack.length, settings, classic: settings.classic };
        const screen = stack[stack.length - 1] as Screen;
        const step = await screen(ctx);
        switch (step.t) {
          case "push":
            stack.push(step.screen);
            break;
          case "replace":
            stack[stack.length - 1] = step.screen;
            break;
          case "back":
            stack.pop();
            break;
          case "home":
            stack.length = 1;
            break;
          case "refresh":
            break;
          case "close":
            stack.length = 0;
            break;
        }
      }
    } catch (e) {
      log.error(`screen session failed for ${id}`, e);
      if (player.isValid) this.onError(player, e);
    } finally {
      this.active.delete(id);
    }
  }
}
