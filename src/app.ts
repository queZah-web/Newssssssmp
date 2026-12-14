import type { EventBus } from "./core/events";
import type { TickMeter } from "./core/tps";
import type { DTEvents } from "./core/bus";
import type { Journal } from "./data/journal";
import type { PlayerRepo } from "./data/players";
import type { DocumentStore } from "./data/store";
import type { TransferService } from "./economy/transfer";
import type { WalletService } from "./economy/wallet";
import type { NotificationService } from "./notify/notifications";
import type { LockManager } from "./security/locks";
import type { RateLimiter } from "./security/ratelimit";
import type { ActionTokens } from "./security/tokens";
import type { HudChannel } from "./ui/hud";
import type { Navigator } from "./ui/navigator";

/**
 * Service container. Built once in boot.ts after the world loads; every
 * screen and command receives it through its context instead of importing
 * mutable singletons.
 */
export interface App {
  readonly version: string;
  readonly bus: EventBus<DTEvents>;
  readonly store: DocumentStore;
  readonly journal: Journal;
  readonly players: PlayerRepo;
  readonly wallet: WalletService;
  readonly transfers: TransferService;
  readonly notify: NotificationService;
  readonly locks: LockManager;
  readonly limiter: RateLimiter;
  readonly tokens: ActionTokens;
  readonly hud: HudChannel;
  readonly nav: Navigator;
  readonly tps: TickMeter;
  /** world tick when the add-on finished booting */
  readonly bootTick: number;
}

let current: App | undefined;

export function setApp(app: App): void {
  current = app;
}

/** The booted app, or undefined before the world finished loading. */
export function getApp(): App | undefined {
  return current;
}
