import { system } from "@minecraft/server";

/**
 * Server tick rate meter. `sample()` is called every 20 ticks; the value is
 * smoothed so a single slow tick does not make the monitor jump around.
 */
export class TickMeter {
  private lastTime = Date.now();
  private lastTick = system.currentTick;
  private value = 20;

  sample(): void {
    const now = Date.now();
    const tick = system.currentTick;
    const ms = now - this.lastTime;
    const ticks = tick - this.lastTick;
    if (ms > 0 && ticks > 0) {
      const measured = Math.min(20, (ticks * 1000) / ms);
      this.value = this.value * 0.6 + measured * 0.4;
    }
    this.lastTime = now;
    this.lastTick = tick;
  }

  /** Smoothed ticks per second (20 = full speed). */
  get tps(): number {
    return this.value;
  }
}
