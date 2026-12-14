import { system } from "@minecraft/server";
import { log } from "./log";

/**
 * Thin, error-safe wrappers over system timers. A thrown error inside a
 * repeating task is logged and the task keeps running.
 */
export function every(ticks: number, label: string, fn: () => void): number {
  return system.runInterval(() => {
    try {
      fn();
    } catch (e) {
      log.error(`task "${label}" failed`, e);
    }
  }, ticks);
}

export function after(ticks: number, label: string, fn: () => void): number {
  return system.runTimeout(() => {
    try {
      fn();
    } catch (e) {
      log.error(`delayed task "${label}" failed`, e);
    }
  }, ticks);
}

export function nextTick(label: string, fn: () => void): number {
  return system.run(() => {
    try {
      fn();
    } catch (e) {
      log.error(`tick task "${label}" failed`, e);
    }
  });
}

export function cancel(id: number | undefined): void {
  if (id !== undefined) system.clearRun(id);
}

/** Promise that resolves after the given number of ticks. */
export function sleep(ticks: number): Promise<void> {
  return new Promise((resolve) => system.runTimeout(() => resolve(), ticks));
}
