/**
 * Short-lived mutual exclusion keyed by string (usually "<action>:<playerId>").
 * Prevents the same player from running two economic flows at once
 * (double taps, command + item at the same time, lag replays).
 */
export class LockManager {
  private readonly held = new Map<string, number>();

  constructor(private readonly now: () => number = Date.now) {}

  tryAcquire(key: string, ttlMs = 10_000): boolean {
    const t = this.now();
    const until = this.held.get(key);
    if (until !== undefined && until > t) return false;
    this.held.set(key, t + ttlMs);
    return true;
  }

  release(key: string): void {
    this.held.delete(key);
  }

  isHeld(key: string): boolean {
    const until = this.held.get(key);
    return until !== undefined && until > this.now();
  }

  /** Runs fn while holding the lock; returns undefined if the lock is busy. */
  async run<T>(key: string, fn: () => Promise<T> | T, ttlMs = 10_000): Promise<T | undefined> {
    if (!this.tryAcquire(key, ttlMs)) return undefined;
    try {
      return await fn();
    } finally {
      this.release(key);
    }
  }

  releaseAll(predicate: (key: string) => boolean): void {
    for (const key of [...this.held.keys()]) if (predicate(key)) this.held.delete(key);
  }
}
