/**
 * Tunable gameplay and performance constants. Values are integers in game
 * units (ticks, credits) unless noted. Change here, never inline.
 */
export const CONFIG = {
  /** Credits granted once on a player's first join. */
  starterCredits: 2_500,
  /** Dimension Coins granted once on first join. */
  starterDimensionCoins: 50,

  transfer: {
    /** Minimum amount per transfer. */
    min: 1,
    /** Maximum amount per transfer (anti-mistake / anti-laundering guard). */
    max: 1_000_000,
    /** Fee in basis points (100 = 1%). Fees are destroyed: a currency sink. */
    feeBps: 100,
    /** Fee is never below this many units. */
    minFee: 1,
    /** Transfers per player per minute. */
    perMinute: 6,
  },

  ui: {
    /** UI actions per second a player may trigger (token bucket refill). */
    actionsPerSecond: 4,
    /** Burst size for UI actions. */
    actionBurst: 8,
    /** Ticks between retries while a player is busy (chat still closing, another UI open). */
    busyRetryTicks: 5,
    /** Give up after this many busy retries (~10 s). */
    busyRetries: 40,
    /** Items per page in long lists (history, players, notifications). */
    pageSize: 8,
    /** Cooldown (ticks) for the terminal item. */
    terminalCooldown: 10,
  },

  hud: {
    /** HUD pump interval (ticks). */
    pumpTicks: 5,
    /** Ticks a toast stays on screen (must cover the JSON UI animation: 3.65 s). */
    toastTicks: 74,
    /** Max queued toasts per player; older ones are dropped (they stay in the inbox). */
    toastQueue: 4,
  },

  storage: {
    /** Flush dirty documents at least this often (ticks). */
    flushTicks: 100,
    /** Evict cached documents of offline players this often (ticks). */
    evictTicks: 6_000,
  },
} as const;
