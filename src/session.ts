import type { Player } from "@minecraft/server";
import { getApp } from "./app";
import { t } from "./lang/i18n";
import { dashboard } from "./screens";
import type { Screen } from "./ui/navigator";
import { playUi, SOUND } from "./ui/sound";

export interface OpenOptions {
  /** open `screen` on its own (no dashboard underneath; Back closes the terminal) */
  standalone?: boolean;
}

/**
 * Opens the Multiverse Terminal for a player: the dashboard, optionally with
 * another screen on top (commands such as /dt:wallet). Ignored while a
 * session is already open for that player (double taps, item + command).
 */
export function openTerminal(player: Player, screen?: Screen, options: OpenOptions = {}): void {
  const app = getApp();
  if (!app) {
    player.sendMessage(t("app.loading"));
    return;
  }
  if (app.nav.isOpen(player.id)) return;
  playUi(player, SOUND.open, app.players.settings(player.id).sounds);
  if (screen && options.standalone) void app.nav.open(player, screen);
  else void app.nav.open(player, dashboard, screen);
}
