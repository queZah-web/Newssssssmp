import type { CurrencyId } from "../economy/currencies";
import type { DocType, DocumentStore, VersionedDoc } from "./store";

export interface PlayerSettings {
  /** Wallet HUD visible. */
  hud: boolean;
  /** 0 = top-left, 1 = top-right. */
  hudPos: 0 | 1;
  /** Secondary currency shown on the HUD next to Credits. */
  hudAlt: CurrencyId;
  /** Toast notifications on screen. */
  toasts: boolean;
  /** Interface sounds. */
  sounds: boolean;
  /** Compact numbers (12.4K). */
  compact: boolean;
  /** Ask for confirmation before spending. */
  confirm: boolean;
}

export const DEFAULT_SETTINGS: Readonly<PlayerSettings> = {
  hud: true,
  hudPos: 0,
  hudAlt: "pc",
  toasts: true,
  sounds: true,
  compact: false,
  confirm: true,
};

export interface PlayerProfile extends VersionedDoc {
  id: string;
  name: string;
  firstSeen: number;
  lastSeen: number;
  joins: number;
  flags: { starter?: boolean; terminal?: boolean };
  settings: PlayerSettings;
}

export const ProfileType: DocType<PlayerProfile> = {
  ns: "p",
  version: 1,
  create: (id) => ({
    _v: 1,
    id,
    name: "",
    firstSeen: 0,
    lastSeen: 0,
    joins: 0,
    flags: {},
    settings: { ...DEFAULT_SETTINGS },
  }),
};

interface PlayerIndexDoc extends VersionedDoc {
  /** id -> [name, lastSeen] */
  p: Record<string, [string, number]>;
}

const IndexType: DocType<PlayerIndexDoc> = {
  ns: "sys",
  version: 1,
  create: () => ({ _v: 1, p: {} }),
};
const INDEX_ID = "players";

export interface KnownPlayer {
  id: string;
  name: string;
  lastSeen: number;
}

/** Player profiles, settings and the name index used for offline lookups. */
export class PlayerRepo {
  constructor(private readonly store: DocumentStore) {}

  profile(id: string): Readonly<PlayerProfile> {
    return this.store.peek(ProfileType, id);
  }

  settings(id: string): Readonly<PlayerSettings> {
    return { ...DEFAULT_SETTINGS, ...this.profile(id).settings };
  }

  /** Records a join. Returns true on the very first join of this player. */
  touch(id: string, name: string, now = Date.now()): boolean {
    const first = this.store.update(ProfileType, id, (p) => {
      const isFirst = p.firstSeen === 0;
      if (isFirst) p.firstSeen = now;
      p.name = name;
      p.lastSeen = now;
      p.joins++;
      p.settings = { ...DEFAULT_SETTINGS, ...p.settings };
      return isFirst;
    });
    this.store.update(IndexType, INDEX_ID, (doc) => {
      doc.p[id] = [name, now];
    });
    this.store.flush([
      [ProfileType, id],
      [IndexType, INDEX_ID],
    ]);
    return first;
  }

  seen(id: string, now = Date.now()): void {
    this.store.update(ProfileType, id, (p) => {
      p.lastSeen = now;
    });
    this.store.update(IndexType, INDEX_ID, (doc) => {
      const e = doc.p[id];
      if (e) e[1] = now;
    });
  }

  setFlag(id: string, flag: keyof PlayerProfile["flags"], value: boolean): void {
    this.store.update(ProfileType, id, (p) => {
      p.flags[flag] = value;
    });
    this.store.flush([[ProfileType, id]]);
  }

  updateSettings(id: string, patch: Partial<PlayerSettings>): PlayerSettings {
    const next = this.store.update(ProfileType, id, (p) => {
      p.settings = { ...DEFAULT_SETTINGS, ...p.settings, ...patch };
      return { ...p.settings };
    });
    this.store.flush([[ProfileType, id]]);
    return next;
  }

  known(): KnownPlayer[] {
    const doc = this.store.peek(IndexType, INDEX_ID);
    return Object.entries(doc.p)
      .map(([id, [name, lastSeen]]) => ({ id, name, lastSeen }))
      .sort((a, b) => b.lastSeen - a.lastSeen);
  }

  findByName(name: string): KnownPlayer | undefined {
    const needle = name.trim().toLowerCase();
    return this.known().find((p) => p.name.toLowerCase() === needle);
  }

  nameOf(id: string): string {
    return this.store.peek(IndexType, INDEX_ID).p[id]?.[0] ?? this.profile(id).name ?? id;
  }
}
