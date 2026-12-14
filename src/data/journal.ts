import { newId } from "../core/ids";
import { log } from "../core/log";
import type { DocType, DocumentStore } from "./store";

/**
 * Write-ahead journal for operations that span several ticks (shipments,
 * auction settlement, batched jobs). Single-tick operations do not need it:
 * the world can only be saved between ticks, so a fully synchronous
 * transaction is always persisted atomically.
 *
 * Usage:
 *   const id = journal.begin("auction.settle", { auctionId });
 *   ... perform steps, journal.advance(id, 1) ...
 *   journal.complete(id);
 * On startup, recover() replays every unfinished entry through its handler.
 */
export interface JournalEntry {
  id: string;
  op: string;
  ts: number;
  step: number;
  data: unknown;
}

interface JournalDoc {
  _v: number;
  entries: JournalEntry[];
}

const JournalType: DocType<JournalDoc> = {
  ns: "sys",
  version: 1,
  create: () => ({ _v: 1, entries: [] }),
};
const JOURNAL_ID = "journal";

/** Result of a recovery handler: finished (drop entry) or retry on next boot. */
export type RecoveryOutcome = "done" | "retry";
export type RecoveryHandler = (entry: JournalEntry) => RecoveryOutcome;

export class Journal {
  private readonly handlers = new Map<string, RecoveryHandler>();

  constructor(private readonly store: DocumentStore) {}

  register(op: string, handler: RecoveryHandler): void {
    this.handlers.set(op, handler);
  }

  begin(op: string, data: unknown): string {
    const id = newId("j");
    this.store.update(JournalType, JOURNAL_ID, (doc) => {
      doc.entries.push({ id, op, ts: Date.now(), step: 0, data });
    });
    this.store.flush([[JournalType, JOURNAL_ID]]);
    return id;
  }

  advance(id: string, step: number, data?: unknown): void {
    this.store.update(JournalType, JOURNAL_ID, (doc) => {
      const e = doc.entries.find((x) => x.id === id);
      if (!e) return;
      e.step = step;
      if (data !== undefined) e.data = data;
    });
    this.store.flush([[JournalType, JOURNAL_ID]]);
  }

  complete(id: string): void {
    this.store.update(JournalType, JOURNAL_ID, (doc) => {
      doc.entries = doc.entries.filter((x) => x.id !== id);
    });
    this.store.flush([[JournalType, JOURNAL_ID]]);
  }

  pending(): readonly JournalEntry[] {
    return this.store.peek(JournalType, JOURNAL_ID).entries;
  }

  /** Replays unfinished entries. Unknown ops are kept (a later module may own them). */
  recover(): { done: number; retry: number; unknown: number } {
    const result = { done: 0, retry: 0, unknown: 0 };
    for (const entry of [...this.pending()]) {
      const handler = this.handlers.get(entry.op);
      if (!handler) {
        result.unknown++;
        continue;
      }
      let outcome: RecoveryOutcome = "retry";
      try {
        outcome = handler(entry);
      } catch (e) {
        log.error(`journal recovery for ${entry.op}#${entry.id} failed`, e);
      }
      if (outcome === "done") {
        this.complete(entry.id);
        result.done++;
      } else {
        result.retry++;
      }
    }
    return result;
  }
}
