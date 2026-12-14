import { log } from "../core/log";
import { fnv1a } from "./hash";
import type { KV } from "./kv";

/** Every key this add-on writes starts with this namespace. */
export const NS = "dt:";

/**
 * Dynamic property strings are limited to 32,767 bytes. A chunk of 10,000
 * UTF-16 code units can never exceed 30,000 UTF-8 bytes, so it always fits.
 */
export const CHUNK_SIZE = 10_000;

const ID_PATTERN = /^[A-Za-z0-9_.:\-]{1,96}$/;

export interface VersionedDoc {
  _v: number;
}

/**
 * Describes one kind of persistent document. Documents are stored as JSON at
 * `dt:<ns>:<id>`; large ones are split into integrity-checked chunks.
 */
export interface DocType<T extends VersionedDoc> {
  readonly ns: string;
  readonly version: number;
  create(id: string): T;
  /** Upgrades an older document. Must return a document with `_v === version`. */
  migrate?(doc: Record<string, unknown>, from: number): T;
}

interface Entry {
  doc: VersionedDoc;
  dirty: boolean;
  chunks: number;
  /** Written by a newer version of the add-on: never overwrite it. */
  frozen: boolean;
}

export class StorageError extends Error {}

export interface StoreStats {
  cached: number;
  dirty: number;
  reads: number;
  writes: number;
  quarantined: number;
  bytes: number;
  keys: number;
}

export class DocumentStore {
  private readonly cache = new Map<string, Entry>();
  private reads = 0;
  private writes = 0;
  private quarantined = 0;

  constructor(private readonly kv: KV) {}

  static key<T extends VersionedDoc>(type: DocType<T>, id: string): string {
    if (!ID_PATTERN.test(id)) throw new StorageError(`invalid document id "${id}"`);
    return `${type.ns}:${id}`;
  }

  /** Returns the cached (or loaded / created) document. Treat it as read-only. */
  peek<T extends VersionedDoc>(type: DocType<T>, id: string): Readonly<T> {
    return this.entry(type, id).doc as T;
  }

  /** True if the document exists in storage or in the write cache. */
  exists<T extends VersionedDoc>(type: DocType<T>, id: string): boolean {
    const key = DocumentStore.key(type, id);
    if (this.cache.has(key)) return true;
    return this.kv.get(NS + key) !== undefined;
  }

  /** Mutates a document; the change is persisted on the next flush. */
  update<T extends VersionedDoc, R>(type: DocType<T>, id: string, fn: (doc: T) => R): R {
    const entry = this.entry(type, id);
    if (entry.frozen) {
      throw new StorageError(`document ${type.ns}:${id} was written by a newer add-on version and is read-only`);
    }
    const result = fn(entry.doc as T);
    entry.dirty = true;
    return result;
  }

  /** Replaces a document entirely. */
  replace<T extends VersionedDoc>(type: DocType<T>, id: string, doc: T): void {
    this.update(type, id, () => undefined);
    const entry = this.cache.get(DocumentStore.key(type, id)) as Entry;
    entry.doc = doc;
    entry.dirty = true;
  }

  delete<T extends VersionedDoc>(type: DocType<T>, id: string): void {
    const key = DocumentStore.key(type, id);
    const entry = this.cache.get(key);
    const head = this.kv.get(NS + key);
    let chunks = entry?.chunks ?? 0;
    if (head?.startsWith("C")) chunks = Math.max(chunks, Number.parseInt(head.slice(1), 10) || 0);
    for (let i = 0; i < chunks; i++) this.kv.set(`${NS}${key}#${i}`, undefined);
    this.kv.set(NS + key, undefined);
    this.cache.delete(key);
    this.writes++;
  }

  /** Writes dirty documents. With `only`, writes just those documents (same tick). */
  flush(only?: Array<[DocType<VersionedDoc>, string]>): number {
    let n = 0;
    if (only) {
      for (const [type, id] of only) {
        const key = DocumentStore.key(type, id);
        const entry = this.cache.get(key);
        if (entry?.dirty) {
          this.persist(key, entry);
          n++;
        }
      }
      return n;
    }
    for (const [key, entry] of this.cache) {
      if (entry.dirty) {
        this.persist(key, entry);
        n++;
      }
    }
    return n;
  }

  /** Lists stored ids of a document type (scans keys; use sparingly). */
  ids<T extends VersionedDoc>(type: DocType<T>): string[] {
    const prefix = `${NS}${type.ns}:`;
    const out = new Set<string>();
    for (const k of this.kv.keys()) {
      if (k.startsWith(prefix) && !k.includes("#")) out.add(k.slice(prefix.length));
    }
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${type.ns}:`)) out.add(key.slice(type.ns.length + 1));
    }
    return [...out];
  }

  /** Drops clean cache entries matching the predicate (e.g. when a player leaves). */
  evict(predicate: (key: string) => boolean): number {
    let n = 0;
    for (const [key, entry] of this.cache) {
      if (!entry.dirty && predicate(key)) {
        this.cache.delete(key);
        n++;
      }
    }
    return n;
  }

  stats(): StoreStats {
    let dirty = 0;
    for (const e of this.cache.values()) if (e.dirty) dirty++;
    return {
      cached: this.cache.size,
      dirty,
      reads: this.reads,
      writes: this.writes,
      quarantined: this.quarantined,
      bytes: this.kv.totalBytes(),
      keys: this.kv.keys().length,
    };
  }

  // ---------------------------------------------------------------- internals

  private entry<T extends VersionedDoc>(type: DocType<T>, id: string): Entry {
    const key = DocumentStore.key(type, id);
    const cached = this.cache.get(key);
    if (cached) return cached;

    const raw = this.loadRaw(key);
    let entry: Entry;
    if (!raw) {
      entry = { doc: type.create(id), dirty: false, chunks: 0, frozen: false };
    } else if (raw.corrupt) {
      // Already quarantined by loadRaw: start fresh and overwrite the bad copy on next flush.
      entry = { doc: type.create(id), dirty: true, chunks: raw.chunks, frozen: false };
    } else {
      let parsed: Record<string, unknown> | undefined;
      try {
        const value: unknown = JSON.parse(raw.json);
        if (value && typeof value === "object" && !Array.isArray(value)) parsed = value as Record<string, unknown>;
      } catch {
        parsed = undefined;
      }
      if (!parsed) {
        this.quarantine(key, raw.json, "unparseable JSON");
        entry = { doc: type.create(id), dirty: true, chunks: raw.chunks, frozen: false };
      } else {
        const v = typeof parsed._v === "number" ? parsed._v : 0;
        if (v > type.version) {
          log.warn(`document ${key} has version ${v} > supported ${type.version}; opened read-only`);
          entry = { doc: parsed as unknown as T, dirty: false, chunks: raw.chunks, frozen: true };
        } else if (v < type.version) {
          const migrated = type.migrate ? type.migrate(parsed, v) : { ...type.create(id), ...parsed };
          migrated._v = type.version;
          entry = { doc: migrated, dirty: true, chunks: raw.chunks, frozen: false };
          log.info(`migrated ${key} v${v} -> v${type.version}`);
        } else {
          entry = { doc: parsed as unknown as T, dirty: false, chunks: raw.chunks, frozen: false };
        }
      }
    }
    this.cache.set(key, entry);
    return entry;
  }

  private loadRaw(key: string): { json: string; chunks: number; corrupt: boolean } | undefined {
    const head = this.kv.get(NS + key);
    if (head === undefined) return undefined;
    this.reads++;
    if (head.startsWith("J")) return { json: head.slice(1), chunks: 0, corrupt: false };
    if (head.startsWith("C")) {
      const match = /^C(\d+):([0-9a-f]{8})$/.exec(head);
      if (!match) {
        this.quarantine(key, head, "bad chunk header");
        return { json: "", chunks: 0, corrupt: true };
      }
      const n = Number.parseInt(match[1] as string, 10);
      let json = "";
      for (let i = 0; i < n; i++) {
        const part = this.kv.get(`${NS}${key}#${i}`);
        if (part === undefined) {
          this.quarantine(key, json, `missing chunk ${i}/${n}`);
          return { json: "", chunks: n, corrupt: true };
        }
        json += part;
      }
      if (fnv1a(json) !== match[2]) {
        this.quarantine(key, json, "checksum mismatch");
        return { json: "", chunks: n, corrupt: true };
      }
      return { json, chunks: n, corrupt: false };
    }
    this.quarantine(key, head, "unknown format");
    return { json: "", chunks: 0, corrupt: true };
  }

  private persist(key: string, entry: Entry): void {
    const json = JSON.stringify(entry.doc);
    let chunks = 0;
    if (json.length <= CHUNK_SIZE) {
      this.kv.set(NS + key, `J${json}`);
    } else {
      chunks = Math.ceil(json.length / CHUNK_SIZE);
      for (let i = 0; i < chunks; i++) {
        this.kv.set(`${NS}${key}#${i}`, json.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
      }
      this.kv.set(NS + key, `C${chunks}:${fnv1a(json)}`);
    }
    for (let i = chunks; i < entry.chunks; i++) this.kv.set(`${NS}${key}#${i}`, undefined);
    entry.chunks = chunks;
    entry.dirty = false;
    this.writes++;
  }

  private quarantine(key: string, raw: string, reason: string): void {
    this.quarantined++;
    log.error(`storage: ${key} is corrupt (${reason}); a backup copy was kept`);
    try {
      this.kv.set(`${NS}bad:${key}:${Date.now()}`, raw.slice(0, CHUNK_SIZE));
    } catch (e) {
      log.error("storage: could not write quarantine copy", e);
    }
  }
}
