import { log } from "./log";

type Handler<T> = (payload: T) => void;

/**
 * Typed, synchronous event bus. Handlers are isolated: one failing handler is
 * logged and never prevents the others from running.
 */
export class EventBus<E extends object> {
  private handlers = new Map<keyof E, Set<Handler<never>>>();

  on<K extends keyof E>(event: K, handler: Handler<E[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as Handler<never>);
    return () => set?.delete(handler as Handler<never>);
  }

  emit<K extends keyof E>(event: K, payload: E[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const h of [...set]) {
      try {
        (h as Handler<E[K]>)(payload);
      } catch (e) {
        log.error(`event handler for "${String(event)}" failed`, e);
      }
    }
  }
}
