/**
 * DIMENSIONAL TRADER - script entry point.
 *
 *  startup    register slash commands and custom item components (early execution)
 *  worldLoad  build services and start the add-on (src/boot.ts)
 *
 * The fallback timer covers /reload, where the world is already loaded.
 */
import { system, world } from "@minecraft/server";
import { getApp } from "./app";
import { boot } from "./boot";
import { registerCommands } from "./commands";
import { log } from "./core/log";
import { registerItemComponents } from "./items/terminal";

system.beforeEvents.startup.subscribe((event) => {
  registerCommands(event.customCommandRegistry);
  registerItemComponents(event.itemComponentRegistry);
});

const MAX_ATTEMPTS = 10;
let attempts = 0;

function start(): void {
  if (getApp()) return;
  attempts++;
  try {
    boot();
  } catch (e) {
    if (attempts < MAX_ATTEMPTS) {
      log.warn(`start attempt ${attempts} failed, retrying: ${String(e)}`);
      system.runTimeout(start, 20);
    } else {
      log.error("Dimensional Trader failed to start", e);
    }
  }
}

world.afterEvents.worldLoad.subscribe(() => start());
system.runTimeout(() => start(), 40);
