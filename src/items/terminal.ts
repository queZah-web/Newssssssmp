import { type ItemComponentRegistry, system } from "@minecraft/server";
import { log } from "../core/log";
import { openTerminal } from "../session";

/** Item identifier of the Multiverse Terminal (BP/items/multiverse_terminal.json). */
export const TERMINAL_ITEM = "dt:multiverse_terminal";

/**
 * Custom item components. "dt:terminal" opens the dashboard when the item is
 * used (right click / long press). The item's minecraft:cooldown prevents
 * spam; the navigator ignores a second open while a session is running.
 */
export function registerItemComponents(registry: ItemComponentRegistry): void {
  registry.registerCustomComponent("dt:terminal", {
    onUse: ({ source }) => {
      system.run(() => {
        try {
          if (source.isValid) openTerminal(source);
        } catch (e) {
          log.error("terminal use failed", e);
        }
      });
    },
  });
}
