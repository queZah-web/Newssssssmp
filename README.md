# DIMENSIONAL TRADER

**Explore. Discover. Trade. Build. Dominate the Multiverse.**

An interdimensional trading, economy and exploration add-on for **Minecraft Bedrock Edition 1.26.70+**,
built only on stable Script APIs (`@minecraft/server` 2.12.0, `@minecraft/server-ui` 2.4.0).

> Status: **Part 1 of 16: Foundation & Premium UI** (v0.1.0). See [docs/ROADMAP.md](docs/ROADMAP.md).

## What Part 1 contains

| Area | Contents |
|---|---|
| Premium UI | A custom JSON UI skin over server forms with four templates (Dashboard, List, Grid, Dialog), rarity cards, chips, pagination, toned dialogs, header navigation and a vanilla fallback. |
| HUD | A wallet chip (left or right, with a second currency) and animated toast notifications. Toasts wait while a menu is open. |
| Multiverse Terminal | A craftable item that opens the dashboard. Every new player receives one. |
| Wallet | Five currencies (Credits, Premium Credits, Ancient Tokens, Dimension Coins, Event Tokens) on an integer ledger with balance caps. |
| Transfers | Pay any known player, online or offline. Each payment has a 1% fee (destroyed, so it acts as a currency sink), a review screen, a one-time confirmation, locks and rate limits. |
| History | A per-player ledger with currency filters, receipts and paging. |
| Inbox | Persistent notifications with severity, unread badges, mark all read, delete and clear. |
| Settings | HUD on/off, position, second currency, pop-ups, sounds, compact numbers, spend confirmation, and classic (vanilla) menus. |
| Profile & Guide | Player statistics and seven in-game guide topics. |
| Admin console | Grant, deduct or set balances (with an audit note), a player browser, storage & health, broadcasts, a live monitor and a UI component showcase. |
| Data layer | Versioned documents on world dynamic properties, chunking, integrity hashes, migrations, a write-ahead journal and crash recovery. |

## Install

1. Download `DimensionalTrader-v0.1.0.mcaddon` and open it. Minecraft imports both packs.
2. Create or edit a world and activate **Dimensional Trader BP**. The resource pack is linked and activates with it.
3. No experimental toggles are required.

## Use

- Use the **Multiverse Terminal** item, or type `/dt:menu`.
- Recipe (crafting table):

  ```
  I G I     I = Iron Ingot      G = Glass Pane
  A R A     A = Amethyst Shard  R = Redstone
  I I I
  ```

| Command | Effect |
|---|---|
| `/dt:menu` | Open the dashboard |
| `/dt:wallet` | Open the wallet |
| `/dt:pay <player> <amount> [cr\|pc\|dc]` | Review a payment |
| `/dt:inbox` | Open notifications |
| `/dt:settings` | Open settings |
| `/dt:ui <premium\|classic>` | Switch menu look (use `classic` if another UI pack conflicts) |
| `/dt:hud <on\|off>` | Show or hide the wallet chip |
| `/dt:admin` | Admin console (operators, or the `dt.admin` tag) |

## Build from source

Requires Node.js 20+.

```bash
npm install
npm run check      # typecheck + tests + build
npm run lint       # pack linter (JSON UI, textures, lang, items, sounds)
npm run build      # -> dist/*.mcaddon, dist/*.mcpack and unpacked packs
```

The build regenerates the textures (`tools/art`), the JSON UI (`tools/ui`) and the `.lang` files (`tools/lang.ts`), bundles
`src/` with esbuild into `packs/BP/scripts/main.js`, validates everything, and packages the add-on.

## Project layout

```
src/            TypeScript sources (bundled into packs/BP/scripts/main.js)
  core/         events, scheduler, formatting, ids, logging, tick meter
  data/         KV, document store, journal, player profiles
  economy/      currencies, wallet ledger, transfers, amount parsing
  security/     permissions, locks, rate limits, one-time action tokens
  notify/       inbox service and delivery
  ui/           protocol, theme, screen builders, navigator, HUD, sounds
  screens/      every screen (dashboard, wallet, pay, history, ...)
  items/        custom item components
  lang/         English source strings (-> .lang)
packs/BP, RP    behavior and resource packs (generated files included)
tools/          art generator, JSON UI generator, lang tool, linter, build
tests/          unit tests and a headless game simulation
docs/           architecture, design system, UI specification, testing
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN_SYSTEM.md): colors, typography, spacing, icons, sounds
- [UI specification](docs/UI_SPEC.md): protocol, templates, navigation map, screens
- [Naming conventions](docs/NAMING.md)
- [Testing checklist](docs/TESTING.md)
- [Roadmap](docs/ROADMAP.md)
