import { newId } from "../core/ids";

/**
 * One-time action tokens. A confirmation screen gets a token when it is
 * built; the action executes only if the token is redeemed exactly once and
 * before it expires. Stale or replayed form responses are ignored.
 */
interface Token {
  owner: string;
  expires: number;
  payload: unknown;
}

export class ActionTokens {
  private readonly tokens = new Map<string, Token>();

  constructor(private readonly now: () => number = Date.now) {}

  issue(owner: string, payload: unknown, ttlMs = 120_000): string {
    this.sweep();
    const id = newId("a");
    this.tokens.set(id, { owner, expires: this.now() + ttlMs, payload });
    return id;
  }

  /** Returns the payload if the token is valid for this owner, consuming it. */
  redeem<T>(id: string, owner: string): T | undefined {
    const t = this.tokens.get(id);
    if (!t) return undefined;
    this.tokens.delete(id);
    if (t.owner !== owner || t.expires < this.now()) return undefined;
    return t.payload as T;
  }

  revokeOwner(owner: string): void {
    for (const [id, t] of this.tokens) if (t.owner === owner) this.tokens.delete(id);
  }

  private sweep(): void {
    const t = this.now();
    for (const [id, tok] of this.tokens) if (tok.expires < t) this.tokens.delete(id);
  }
}
