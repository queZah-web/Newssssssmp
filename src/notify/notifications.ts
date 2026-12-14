import type { DTEvents } from "../core/bus";
import type { EventBus } from "../core/events";
import { newId } from "../core/ids";
import type { DocType, DocumentStore, VersionedDoc } from "../data/store";
import type { Msg } from "../lang/i18n";

/**
 * Persistent per-player notification inbox. Notifications are stored as
 * translatable descriptors so they render in the reader's language, and are
 * delivered later if the player is offline.
 */
export const NOTIFY_CATEGORIES = ["system", "economy", "trade", "auction", "cargo", "corp", "research", "event"] as const;
export type NotifyCategory = (typeof NOTIFY_CATEGORIES)[number];

/** 0 info, 1 success, 2 warning, 3 error, 4 rare */
export type NotifyLevel = 0 | 1 | 2 | 3 | 4;

export interface NotificationItem {
  id: string;
  t: number;
  cat: NotifyCategory;
  lvl: NotifyLevel;
  title: Msg;
  body: Msg;
  read: boolean;
}

interface InboxDoc extends VersionedDoc {
  items: NotificationItem[];
}

export const InboxType: DocType<InboxDoc> = {
  ns: "n",
  version: 1,
  create: () => ({ _v: 1, items: [] }),
};

export const INBOX_LIMIT = 40;

export interface NotifyInput {
  cat: NotifyCategory;
  lvl?: NotifyLevel;
  title: Msg;
  body: Msg;
}

export class NotificationService {
  constructor(
    private readonly store: DocumentStore,
    private readonly bus: EventBus<DTEvents>,
  ) {}

  push(playerId: string, input: NotifyInput, now = Date.now()): NotificationItem {
    const item: NotificationItem = {
      id: newId("n"),
      t: now,
      cat: input.cat,
      lvl: input.lvl ?? 0,
      title: input.title,
      body: input.body,
      read: false,
    };
    this.store.update(InboxType, playerId, (doc) => {
      doc.items.unshift(item);
      if (doc.items.length > INBOX_LIMIT) doc.items.length = INBOX_LIMIT;
    });
    this.store.flush([[InboxType, playerId]]);
    this.bus.emit("notify.created", { playerId, id: item.id });
    return item;
  }

  list(playerId: string): readonly NotificationItem[] {
    return this.store.peek(InboxType, playerId).items;
  }

  get(playerId: string, id: string): NotificationItem | undefined {
    return this.list(playerId).find((n) => n.id === id);
  }

  unread(playerId: string): number {
    let n = 0;
    for (const item of this.list(playerId)) if (!item.read) n++;
    return n;
  }

  markRead(playerId: string, id?: string): void {
    this.store.update(InboxType, playerId, (doc) => {
      for (const item of doc.items) if (id === undefined || item.id === id) item.read = true;
    });
    this.store.flush([[InboxType, playerId]]);
    this.bus.emit("notify.read", { playerId });
  }

  remove(playerId: string, id: string): void {
    this.store.update(InboxType, playerId, (doc) => {
      doc.items = doc.items.filter((n) => n.id !== id);
    });
    this.store.flush([[InboxType, playerId]]);
    this.bus.emit("notify.read", { playerId });
  }

  clear(playerId: string): void {
    this.store.update(InboxType, playerId, (doc) => {
      doc.items = [];
    });
    this.store.flush([[InboxType, playerId]]);
    this.bus.emit("notify.read", { playerId });
  }
}
