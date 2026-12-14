import { type Player, system, world } from "@minecraft/server";
import { CONFIG } from "../config";
import { log } from "../core/log";
import type { PlayerRepo } from "../data/players";
import type { WalletService } from "../economy/wallet";
import { raw, type Text } from "../lang/i18n";
import { hudPrefix, toastPrefix, TONE, type Tone } from "./protocol";
import { playUi, SOUND, type SoundId } from "./sound";
import { money, TX } from "./theme";

/**
 * HUD channel: drives the wallet chip and toasts of the resource pack HUD
 * (tools/ui/hud.ts) through the title display.
 *
 * The title display is a single slot, so the channel serializes it:
 *  - a toast owns the slot for CONFIG.hud.toastTicks; queued toasts follow
 *  - wallet chip updates are coalesced and only sent while no toast shows
 *    (a data title would otherwise replace the toast control)
 * In classic mode the chip is disabled and toasts use the action bar.
 */
export interface Toast {
  tone: Tone;
  title: Text;
  body?: Text;
  sound?: SoundId;
  /**
   * Hold the toast while the player has a terminal screen open (it would be
   * hidden behind the window). Used for asynchronous notifications, which
   * are also stored in the inbox; direct feedback toasts are shown at once.
   */
  defer?: boolean;
}

interface PlayerHud {
  busyUntil: number;
  queue: Toast[];
  dirty: boolean;
  parity: boolean;
  /** last chip content, to skip identical updates */
  last: string;
}

export class HudChannel {
  private readonly state = new Map<string, PlayerHud>();

  constructor(
    private readonly players: PlayerRepo,
    private readonly wallet: WalletService,
    /** true while the player has a terminal session open */
    private readonly inSession: (playerId: string) => boolean = () => false,
  ) {}

  /** Wallet or settings changed: refresh the chip at the next opportunity. */
  markDirty(playerId: string): void {
    this.get(playerId).dirty = true;
  }

  toast(playerId: string, toast: Toast): void {
    const s = this.get(playerId);
    s.queue.push(toast);
    if (s.queue.length > CONFIG.hud.toastQueue) s.queue.splice(0, s.queue.length - CONFIG.hud.toastQueue);
  }

  forget(playerId: string): void {
    this.state.delete(playerId);
  }

  /** Called every CONFIG.hud.pumpTicks. */
  pump(): void {
    const now = system.currentTick;
    for (const player of world.getPlayers()) {
      const s = this.state.get(player.id);
      if (!s || now < s.busyUntil) continue;
      try {
        const busy = this.inSession(player.id);
        const index = s.queue.findIndex((toast) => !(toast.defer && busy));
        const next = index >= 0 ? s.queue.splice(index, 1)[0] : undefined;
        if (next) {
          this.showToast(player, next);
          s.busyUntil = now + CONFIG.hud.toastTicks;
        } else if (s.dirty) {
          s.dirty = false;
          this.sendChip(player, s);
        }
      } catch (e) {
        log.warn(`hud update failed for ${player.name}: ${String(e)}`);
      }
    }
  }

  private get(playerId: string): PlayerHud {
    let s = this.state.get(playerId);
    if (!s) {
      s = { busyUntil: 0, queue: [], dirty: true, parity: false, last: "" };
      this.state.set(playerId, s);
    }
    return s;
  }

  private showToast(player: Player, toast: Toast): void {
    const settings = this.players.settings(player.id);
    if (toast.sound) playUi(player, toast.sound, settings.sounds);
    if (!settings.toasts) return;
    const body = toast.body !== undefined ? ["\n§r§7", toast.body] : [];
    if (settings.classic) {
      player.onScreenDisplay.setActionBar(raw("§l", toast.title, "§r", ...(toast.body !== undefined ? [" §7", toast.body] : [])));
      return;
    }
    player.onScreenDisplay.setTitle(raw(toastPrefix(toast.tone), "§l§f", toast.title, ...body), {
      fadeInDuration: 5,
      stayDuration: CONFIG.hud.toastTicks - 13,
      fadeOutDuration: 8,
    });
  }

  private sendChip(player: Player, s: PlayerHud): void {
    const settings = this.players.settings(player.id);
    // classic mode (or HUD off) sends an OFF marker so a previously shown chip disappears
    const hidden = !settings.hud || settings.classic;
    const bal = this.wallet.balances(player.id);
    const content = hidden
      ? ""
      : `${money("cr", bal.cr, settings.compact)}${settings.hudAlt !== "cr" ? `  ${money(settings.hudAlt, bal[settings.hudAlt], settings.compact)}` : ""}`;
    const key = `${settings.hudPos}|${hidden}|${content}`;
    if (key === s.last) return;
    s.last = key;
    s.parity = !s.parity;
    player.onScreenDisplay.setTitle(`${hudPrefix(settings.hudPos, s.parity, hidden)}${TX.text}${content}`, {
      fadeInDuration: 0,
      stayDuration: 2,
      fadeOutDuration: 0,
    });
  }
}

/** Default tone for a notification level (0 info .. 4 rare). */
export const LEVEL_TONE: readonly Tone[] = [TONE.INFO, TONE.SUCCESS, TONE.WARNING, TONE.ERROR, TONE.RARE];
export const LEVEL_SOUND: readonly SoundId[] = [SOUND.notify, SOUND.success, SOUND.notify, SOUND.error, SOUND.rare];
