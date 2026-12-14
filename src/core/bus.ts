import type { CurrencyId } from "../economy/currencies";
import { EventBus } from "./events";

/** Every cross-module event in the add-on. Payloads carry ids, never live objects. */
export interface DTEvents {
  "wallet.changed": { playerId: string; currency: CurrencyId; delta: number; balance: number; reason: string };
  "notify.created": { playerId: string; id: string };
  "notify.read": { playerId: string };
  "settings.changed": { playerId: string };
  "player.ready": { playerId: string; firstJoin: boolean };
  "player.left": { playerId: string };
}

export const bus = new EventBus<DTEvents>();
