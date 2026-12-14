import type { Player } from "@minecraft/server";
import { FormCancelationReason, type FormResponse } from "@minecraft/server-ui";
import { CONFIG } from "../config";
import { log } from "../core/log";
import { sleep } from "../core/scheduler";

/**
 * Shows a server form, transparently retrying while the player is busy
 * (chat open after typing a command, another screen on top). Resolves to
 * undefined when the player left, the form was rejected, or they stayed busy.
 */
export async function presentForm<R extends FormResponse>(
  player: Player,
  form: { show(player: Player): Promise<R> },
): Promise<R | undefined> {
  for (let attempt = 0; attempt <= CONFIG.ui.busyRetries; attempt++) {
    if (!player.isValid) return undefined;
    let response: R;
    try {
      response = await form.show(player);
    } catch (e) {
      // FormRejectError (player quit / server shutdown / malformed) or invalid player
      log.debug(`form rejected for ${safeName(player)}: ${String(e)}`);
      return undefined;
    }
    if (response.canceled && response.cancelationReason === FormCancelationReason.UserBusy) {
      await sleep(CONFIG.ui.busyRetryTicks);
      continue;
    }
    return response;
  }
  return undefined;
}

function safeName(player: Player): string {
  try {
    return player.name;
  } catch {
    return "?";
  }
}
