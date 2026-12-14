# Architecture

DIMENSIONAL TRADER is one behavior pack script (TypeScript, bundled by esbuild) plus a resource pack whose JSON UI,
textures, sounds and language files are generated from the same source of truth.

## Target platform

| Item | Value |
|---|---|
| Game | Minecraft Bedrock 1.26.70 or newer (`min_engine_version` 1.26.70) |
| Script modules | `@minecraft/server` 2.12.0, `@minecraft/server-ui` 2.4.0 (both stable) |
| Experiments | None required |
| Item format | `format_version` 1.26.70, data-driven components |
| Storage | World dynamic properties (the only persistent store available to scripts) |

## Module map

```
main.ts          startup registration -> worldLoad -> boot()
boot.ts          builds services, wires events/timers, greets players
app.ts           App service container (getApp / setApp)
config.ts        every tunable constant (no magic numbers elsewhere)
session.ts       openTerminal(): the single entry point to the UI
commands.ts      /dt:* slash commands (custom command registry)

core/            EventBus + typed bus, scheduler (every/after/sleep), formatting,
                 ids, Result type, logging, text sanitizing, tick meter
data/            KV interface + WorldKV, DocumentStore, Journal, PlayerRepo
economy/         currencies, WalletService (ledger), TransferService, parseAmount
security/        permissions (operator or dt.admin tag), LockManager,
                 RateLimiter (token bucket), ActionTokens (one-time confirmations)
notify/          NotificationService (inbox docs), deliver() (inbox + toast)
ui/              protocol (marker codes), theme, Menu/Modal builders, Navigator,
                 HudChannel, sounds, glyphs, labels, paging, errors, dashboard modules
screens/         one file per screen family; registerCoreModules() adds dashboard tiles
items/           custom item components (dt:terminal)
lang/            en_US source strings; i18n helpers (t, msg, raw)
```

Rules:

- A module may depend on modules listed above it, never below. `screens/` is the top layer, `core/` the bottom.
- Cross-module side effects go through the typed event bus (`core/bus.ts`). Event payloads carry ids, never live game objects.
- All constants live in `config.ts`.

## Boot sequence

1. **startup** (early execution): register the `/dt:*` commands and the `dt:terminal` item component.
2. **worldLoad**: `boot()` builds the services in dependency order: store → journal → players → wallet → notifications → limiters/locks/tokens → HUD → transfers → navigator.
3. Register the dashboard modules, wire the bus handlers and timers, run `journal.recover()`, then greet players who are already online.
4. A 40-tick fallback timer covers `/reload`, where `worldLoad` does not fire again. `boot()` is idempotent and retries up to 10 times.

| Timer | Interval | Job |
|---|---|---|
| hud | 5 ticks | Send wallet chips and toasts |
| flush | 100 ticks | Persist dirty documents |
| evict | 6000 ticks | Drop cached documents of offline players |
| tps | 20 ticks | Sample server tick rate (admin monitor) |

On shutdown, every dirty document is flushed.

## Data layer

### DocumentStore

- Documents are JSON objects with a version field `_v`, stored at `dt:<ns>:<id>`.
- Each document type declares `ns`, `version`, `create()` and an optional `migrate()`.
- Old documents are upgraded on load. A document written by a **newer** add-on version is frozen (read-only), so downgrades never destroy data.
- Dynamic property strings are capped at 32,767 bytes. A document larger than one chunk (10,000 UTF-16 units, at most 30,000 bytes) is split into `#0..#n` chunks. The head record stores the chunk count and an FNV-1a hash, and a corrupt document is quarantined instead of crashing the add-on.
- Writes are cached and flushed every 100 ticks, on shutdown, and on demand for critical operations (`flush([[type, id]])` in the same tick).

### Atomicity

Bedrock saves the world between ticks, so a transaction executed synchronously within one tick is atomic. Every economic operation (transfer, admin adjustment, starter grant) validates first and then commits all of its legs in the same tick.

Multi-tick operations (shipments, auction settlement, planned in later parts) use the **Journal**:

- `begin(op, data)` writes and flushes the entry immediately.
- `advance()` records progress.
- `complete()` removes the entry.
- On boot, `recover()` runs a registered handler for every unfinished entry.

### Documents (Part 1)

| ns | id | Contents |
|---|---|---|
| `p` | player id | Profile: name, first/last seen, settings, stats, flags |
| `w` | player id | Wallet: balances, sequence number, recent transaction ids |
| `l` | player id | Ledger: newest-first entries (max 60) |
| `n` | player id | Inbox: notifications (max 40) |
| `sys` | `players`, `journal` | Directory of known players, journal entries |

## Economy

- **Integer amounts only.** Every amount is a safe integer, so rounding never creates or destroys money.
- **Currencies:** `cr` Credits, `pc` Premium Credits, `at` Ancient Tokens, `dc` Dimension Coins, `et` Event Tokens. Each has a hard cap. `at` and `et` are soulbound (cannot be transferred).
- **WalletService.apply(request)** takes a list of signed legs.
  - It validates every leg first: currency, safe integer, no negative balance, cap.
  - Then it commits the balances, ledger lines and replay guard together.
  - Requests carry an idempotency id. The same id is rejected as `duplicate`, both through a session cache and through the last ids stored in every touched wallet. A replayed confirmation therefore can never pay twice, even after a restart.
- **TransferService:**
  - quote: fee = max(1, 1%).
  - Validation: min/max, currency transferable, not self, recipient exists, sender can pay amount + fee.
  - Execution: re-validates, then applies one transaction with legs payment out, payment in, and fee out. The fee is destroyed, which makes it a currency sink.
  - Rate limit: 6 transfers per minute per player.

## Security model

| Threat | Defense |
|---|---|
| Double tap / replayed form response | One-time `ActionTokens` per confirmation screen, consumed on use |
| Two flows at once (item + command) | `Navigator` allows one UI session per player; `LockManager` per action |
| Spam | Token-bucket `RateLimiter` for UI actions (4/s, burst 8, game-time clock) and transfers (6/min) |
| Client-side manipulation | Forms carry only choices. Prices, fees, balances and recipients are re-read and re-validated on the server when the action executes. |
| Duplicate transactions | Idempotency ids stored in each wallet (`recent`) |
| Formatting injection | Player text is sanitized (`§` stripped, length-limited); the reserved UI code `§v` can never appear in content (lint + sanitizer) |
| Admin abuse | Admin screens re-check permission on every screen; every adjustment carries an audit note and notifies the target player |
| Data corruption | Chunk hashes, quarantine, versioned migrations, frozen newer-version documents |

## UI framework

See [UI_SPEC.md](UI_SPEC.md) for the visual side. In code:

- A **Screen** is `async (ctx) => Step`. A Step is one of push, replace, back, home, refresh, close.
- The **Navigator** keeps the back stack, so every screen gets correct Back/Home behavior automatically.
- `Menu` builds an ActionForm, adding tiles, rows, cards, primary/secondary/danger buttons, chips, pages, headers, labels and dividers. Each button carries its own handler, so indices never drift.
- `Modal` builds a ModalForm (toggle, slider, dropdown, text) with typed keys.
- `confirm()` produces a Dialog with a one-time token.
- When the player is busy (chat still open, another UI), a form is retried every 5 ticks for up to about 10 seconds.
- **Dashboard modules:** each feature registers a tile (order, icon, badge, visibility) and a screen. Later parts add their tiles without touching the dashboard.

## Notifications

`deliver(app, playerId, input)`:

1. Stores the notification in the inbox (persistent, max 40, newest first).
2. If the player is online, queues a toast with the tone and sound of the notification's severity.

Toasts marked `defer` wait while the player has a menu open, so they are never hidden behind the window. The inbox keeps everything, so nothing is lost when a toast is dropped from a full queue.

## Testing

- `tests/*.test.ts`: unit tests (format, store, wallet, security, economy, protocol).
- `tests/sim/`: a headless simulation.
  - Node module hooks replace `@minecraft/server` and `@minecraft/server-ui` with faithful mocks: tick clock, dynamic property limits, players, inventories, forms and busy states.
  - The real `src/main.ts` runs end to end: startup registration, boot, first join, terminal use, payments, settings, inbox, admin, paging, busy retries, persistence and deferred toasts.
- `tools/lint`: a pack linter for JSON UI, bindings, textures, lang keys, item categories, sounds and manifests. It checks against an index of the vanilla resource pack.

See [TESTING.md](TESTING.md).
