import type { Player } from "@minecraft/server";

/**
 * UI sound events (RP/sounds/sound_definitions.json, category "ui").
 * Each is a layered remix of vanilla samples so the add-on needs no audio files.
 */
export const SOUND = {
  click: "dt.ui.click",
  open: "dt.ui.open",
  back: "dt.ui.back",
  success: "dt.ui.success",
  error: "dt.ui.error",
  deny: "dt.ui.deny",
  coin: "dt.ui.coin",
  notify: "dt.ui.notify",
  rare: "dt.ui.rare",
  portal: "dt.ui.portal",
  page: "dt.ui.page",
} as const;
export type SoundId = (typeof SOUND)[keyof typeof SOUND];

/** Plays a UI sound to one player (respecting their sound setting). */
export function playUi(player: Player, sound: SoundId, enabled: boolean, pitch = 1): void {
  if (!enabled) return;
  try {
    player.playSound(sound, { volume: 0.85, pitch });
  } catch {
    // player left between scheduling and playing: ignore
  }
}
