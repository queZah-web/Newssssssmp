import type { Ctx, Screen } from "./navigator";
import type { TileSpec } from "./screen";

/**
 * Dashboard module registry. Every feature (wallet, inbox, and later the
 * marketplace, dimensions, cargo, corporations...) registers one tile here,
 * so new parts of the add-on plug into the dashboard without editing it.
 */
export interface DashboardModule {
  readonly id: string;
  /** Position on the dashboard; lower comes first. */
  readonly order: number;
  /** Tile for this player, or undefined to hide the module (e.g. not unlocked, no permission). */
  tile(ctx: Ctx): TileSpec | undefined;
  /** Screen opened by the tile. */
  readonly screen: Screen;
}

const registry = new Map<string, DashboardModule>();

export function registerModule(module: DashboardModule): void {
  registry.set(module.id, module);
}

export function dashboardModules(): DashboardModule[] {
  return [...registry.values()].sort((a, b) => a.order - b.order);
}
