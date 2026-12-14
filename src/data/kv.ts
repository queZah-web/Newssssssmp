/**
 * Minimal key/value backend abstraction. Production uses world dynamic
 * properties (see world-kv.ts); tests use MemoryKV.
 */
export interface KV {
  get(key: string): string | undefined;
  /** Setting `undefined` deletes the key. */
  set(key: string, value: string | undefined): void;
  keys(): string[];
  totalBytes(): number;
}

export class MemoryKV implements KV {
  readonly map = new Map<string, string>();

  get(key: string): string | undefined {
    return this.map.get(key);
  }

  set(key: string, value: string | undefined): void {
    if (value === undefined) this.map.delete(key);
    else this.map.set(key, value);
  }

  keys(): string[] {
    return [...this.map.keys()];
  }

  totalBytes(): number {
    let n = 0;
    for (const [k, v] of this.map) n += k.length + v.length;
    return n;
  }
}
