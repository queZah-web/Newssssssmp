import { type Player, world } from "@minecraft/server";
import type { App } from "../app";
import { fromMsg, type Text } from "../lang/i18n";
import { LEVEL_SOUND, LEVEL_TONE } from "../ui/hud";
import { TONE } from "../ui/protocol";
import { SOUND, type SoundId } from "../ui/sound";
import type { NotificationItem, NotifyInput } from "./notifications";

/** The online player with this id, if any. */
export function onlinePlayer(id: string): Player | undefined {
  for (const p of world.getPlayers()) if (p.id === id) return p;
  return undefined;
}

export interface DeliverOptions {
  /** Toast body. Defaults to the notification body; null shows the title only. */
  toastBody?: Text | null;
  /** Toast sound. Defaults to the sound of the notification level. */
  sound?: SoundId;
  /** Store in the inbox only, without a pop-up. */
  silent?: boolean;
}

/**
 * Stores a notification in the player's inbox and, when they are online,
 * announces it with a toast. Offline players find it in the inbox (the
 * dashboard shows the unread badge).
 */
export function deliver(app: App, playerId: string, input: NotifyInput, options: DeliverOptions = {}): NotificationItem {
  const item = app.notify.push(playerId, input);
  if (!options.silent && onlinePlayer(playerId)) {
    const body = options.toastBody === undefined ? fromMsg(item.body) : options.toastBody;
    app.hud.toast(playerId, {
      tone: LEVEL_TONE[item.lvl] ?? TONE.INFO,
      title: fromMsg(item.title),
      ...(body !== null && { body }),
      sound: options.sound ?? LEVEL_SOUND[item.lvl] ?? SOUND.notify,
      defer: true,
    });
  }
  return item;
}
