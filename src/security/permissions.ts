import { type Player, PlayerPermissionLevel } from "@minecraft/server";

/** Tag that grants add-on administration without full operator status. */
export const ADMIN_TAG = "dt.admin";

export function isAdmin(player: Player): boolean {
  try {
    if (player.playerPermissionLevel === PlayerPermissionLevel.Operator) return true;
  } catch {
    /* permission level unavailable (e.g. player leaving) */
  }
  return player.hasTag(ADMIN_TAG);
}
