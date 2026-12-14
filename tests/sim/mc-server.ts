/**
 * Minimal, deterministic stand-in for "@minecraft/server" used by the
 * headless simulator (tests/sim.test.ts). It implements exactly the surface
 * the add-on uses, with the same semantics that matter for correctness:
 *
 *  - ticks only advance when the test calls `sim.advance()`;
 *  - system.run / runTimeout / runInterval fire on later ticks, never inline;
 *  - dynamic properties enforce the 32,767-byte string limit;
 *  - players record every title, sound, message and item they receive.
 */
type Fn = () => void;

class Signal<T> {
  private readonly subs: Array<(e: T) => void> = [];
  subscribe(fn: (e: T) => void): (e: T) => void {
    this.subs.push(fn);
    return fn;
  }
  unsubscribe(fn: (e: T) => void): void {
    const i = this.subs.indexOf(fn);
    if (i >= 0) this.subs.splice(i, 1);
  }
  fire(e: T): void {
    for (const s of [...this.subs]) s(e);
  }
  get count(): number {
    return this.subs.length;
  }
}

export const CommandPermissionLevel = { Any: 0, GameDirectors: 1, Admin: 2, Host: 3, Owner: 4 } as const;
export const CustomCommandStatus = { Success: 0, Failure: 1 } as const;
export const CustomCommandParamType = {
  Boolean: 0,
  Integer: 1,
  Float: 2,
  String: 3,
  EntitySelector: 4,
  PlayerSelector: 5,
  Location: 6,
  BlockType: 7,
  ItemType: 8,
  Enum: 9,
  EntityType: 10,
} as const;
export const PlayerPermissionLevel = { Visitor: 0, Member: 1, Operator: 2, Custom: 3 } as const;

export class ItemStack {
  constructor(
    readonly typeId: string,
    public amount = 1,
  ) {}
}

class Container {
  readonly items: ItemStack[] = [];
  constructor(readonly size: number) {}
  get emptySlotsCount(): number {
    return this.size - this.items.length;
  }
  addItem(item: ItemStack): ItemStack | undefined {
    if (this.items.length >= this.size) return item;
    this.items.push(item);
    return undefined;
  }
}

export interface TitleCall {
  tick: number;
  text: unknown;
  options: unknown;
}

export class Player {
  readonly typeId = "minecraft:player";
  isValid = true;
  playerPermissionLevel: number = PlayerPermissionLevel.Member;
  readonly tags = new Set<string>();
  readonly messages: unknown[] = [];
  readonly sounds: string[] = [];
  readonly titles: TitleCall[] = [];
  readonly actionbar: unknown[] = [];
  readonly inventory = new Container(36);
  readonly location = { x: 0, y: 64, z: 0 };
  readonly dimension = {
    id: "minecraft:overworld",
    spawnItem: (item: ItemStack) => {
      sim.dropped.push(item);
      return item;
    },
  };
  readonly onScreenDisplay = {
    setTitle: (text: unknown, options?: unknown) => {
      this.titles.push({ tick: sim.tick, text, options });
    },
    setActionBar: (text: unknown) => {
      this.actionbar.push(text);
    },
  };

  constructor(
    readonly id: string,
    readonly name: string,
  ) {}

  sendMessage(message: unknown): void {
    this.messages.push(message);
  }
  playSound(id: string): void {
    this.sounds.push(id);
  }
  hasTag(tag: string): boolean {
    return this.tags.has(tag);
  }
  getComponent(id: string): { container: Container } | undefined {
    return id === "minecraft:inventory" || id === "inventory" ? { container: this.inventory } : undefined;
  }
}

interface Task {
  at: number;
  every?: number;
  fn: Fn;
}

const MAX_STRING_BYTES = 32_767;

function utf8Length(s: string): number {
  return new TextEncoder().encode(s).length;
}

class Sim {
  tick = 0;
  private nextTask = 1;
  readonly tasks = new Map<number, Task>();
  readonly props = new Map<string, string | number | boolean>();
  readonly players: Player[] = [];
  readonly dropped: ItemStack[] = [];
  readonly errors: unknown[] = [];

  schedule(fn: Fn, delay: number, every?: number): number {
    const id = this.nextTask++;
    this.tasks.set(id, { at: this.tick + Math.max(1, Math.trunc(delay)), ...(every !== undefined && { every: Math.max(1, every) }), fn });
    return id;
  }

  /** Advances the world by `ticks`, running due tasks and settling promises after each tick. */
  async advance(ticks = 1): Promise<void> {
    for (let i = 0; i < ticks; i++) {
      this.tick++;
      for (const [id, task] of [...this.tasks]) {
        if (task.at > this.tick || !this.tasks.has(id)) continue;
        if (task.every !== undefined) task.at = this.tick + task.every;
        else this.tasks.delete(id);
        try {
          task.fn();
        } catch (e) {
          this.errors.push(e);
        }
      }
      await settle();
    }
  }

  join(id: string, name: string): Player {
    const p = new Player(id, name);
    this.players.push(p);
    world.afterEvents.playerSpawn.fire({ player: p, initialSpawn: true });
    return p;
  }

  leave(p: Player): void {
    p.isValid = false;
    const i = this.players.indexOf(p);
    if (i >= 0) this.players.splice(i, 1);
    world.afterEvents.playerLeave.fire({ playerId: p.id, playerName: p.name });
  }
}

/** Lets every pending promise continuation run (forms resolve through several awaits). */
export async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) await new Promise<void>((r) => setImmediate(r));
}

export const sim = new Sim();

export const system = {
  get currentTick(): number {
    return sim.tick;
  },
  run(fn: Fn): number {
    return sim.schedule(fn, 1);
  },
  runTimeout(fn: Fn, ticks = 1): number {
    return sim.schedule(fn, ticks);
  },
  runInterval(fn: Fn, ticks = 1): number {
    return sim.schedule(fn, ticks, ticks);
  },
  clearRun(id: number): void {
    sim.tasks.delete(id);
  },
  beforeEvents: {
    startup: new Signal<unknown>(),
    shutdown: new Signal<unknown>(),
  },
};

export const world = {
  getDynamicProperty(key: string): string | number | boolean | undefined {
    return sim.props.get(key);
  },
  setDynamicProperty(key: string, value?: string | number | boolean): void {
    if (value === undefined) {
      sim.props.delete(key);
      return;
    }
    if (typeof value === "string" && utf8Length(value) > MAX_STRING_BYTES)
      throw new Error(`dynamic property ${key} exceeds ${MAX_STRING_BYTES} bytes`);
    sim.props.set(key, value);
  },
  getDynamicPropertyIds(): string[] {
    return [...sim.props.keys()];
  },
  getDynamicPropertyTotalByteCount(): number {
    let n = 0;
    for (const [k, v] of sim.props) n += utf8Length(k) + (typeof v === "string" ? utf8Length(v) : 8);
    return n;
  },
  getPlayers(): Player[] {
    return sim.players.filter((p) => p.isValid);
  },
  afterEvents: {
    worldLoad: new Signal<unknown>(),
    playerSpawn: new Signal<{ player: Player; initialSpawn: boolean }>(),
    playerLeave: new Signal<{ playerId: string; playerName: string }>(),
  },
  beforeEvents: {
    playerLeave: new Signal<unknown>(),
  },
};
