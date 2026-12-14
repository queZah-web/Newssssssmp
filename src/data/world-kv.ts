import { world } from "@minecraft/server";
import type { KV } from "./kv";

/** World-scoped dynamic properties: persisted inside the world save, server-side only. */
export class WorldKV implements KV {
  get(key: string): string | undefined {
    const v = world.getDynamicProperty(key);
    return typeof v === "string" ? v : undefined;
  }

  set(key: string, value: string | undefined): void {
    world.setDynamicProperty(key, value);
  }

  keys(): string[] {
    return world.getDynamicPropertyIds();
  }

  totalBytes(): number {
    return world.getDynamicPropertyTotalByteCount();
  }
}
