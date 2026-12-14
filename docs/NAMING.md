# Naming Conventions

One namespace, one pattern per asset type. Anyone can replace a texture, sound or model by dropping a file with the
same name. No code changes are needed.

## Identifiers

| Asset | Pattern | Example |
|---|---|---|
| Namespace | `dt` | |
| Item | `dt:<name>` | `dt:multiverse_terminal`, `dt:forest_crystal` |
| Block | `dt:<dimension>_<material>[_<shape>]` | `dt:crystal_quartz_bricks`, `dt:volcanic_basalt_tiles_slab` |
| Entity | `dt:<species>[_<role>]` | `dt:sylvan_merchant`, `dt:cargo_drone` |
| Custom component | `dt:<behavior>` | `dt:terminal` |
| Slash command | `dt:<verb>` | `/dt:menu`, `/dt:pay` |
| Command enum | `dt:<name>` | `dt:currency`, `dt:ui_mode` |
| Item tag | `dt:<group>` | `dt:terminal`, `dt:currency_item` |
| Cooldown category | `dt:<group>` | `dt:terminal` |
| Player tag | `dt.<role>` | `dt.admin` |
| Dimension key | Lowercase word | `capital commerce forest ocean tech crystal desert ice sky volcanic mushroom shadow alien` |
| Currency code | Two letters | `cr pc at dc et` |
| Rarity index | `0..5` | common, uncommon, rare, epic, legendary, mythical |

## Files and textures

| Kind | Path |
|---|---|
| Item definition | `packs/BP/items/<name>.json` |
| Recipe | `packs/BP/recipes/<name>.json` |
| Item texture | `packs/RP/textures/dt/items/<name>.png` (atlas short name `dt_<name>`) |
| Block texture | `packs/RP/textures/dt/blocks/<dimension>/<name>.png` (atlas short name `dt_<name>`) |
| Entity texture | `packs/RP/textures/dt/entity/<species>/<variant>.png` |
| Feature icon (32×32) | `packs/RP/textures/dt/icons/<feature>.png` |
| UI surface | `packs/RP/textures/dt/ui/<component>[_<variant>]_<state>.png` + `.json` nine-slice |
| Rarity variant | `<name>_r<0..5>` |
| Tone variant | `<name>_t<0..4>` |
| Glyph sheet | `packs/RP/font/glyph_E1.png` (U+E100–U+E1FF) |
| Structure | `packs/BP/structures/dt/<dimension>/<name>.mcstructure` → `dt:<dimension>/<name>` |
| Geometry | `geometry.dt.<species>` |
| Animation | `animation.dt.<species>.<action>` |
| Animation controller | `controller.animation.dt.<species>.<state>` |
| Render controller | `controller.render.dt.<species>` |
| UI file | `packs/RP/ui/dt/dt_<area>.json` (namespace `dt_<area>`) |

## Sounds

`dt.<category>.<event>`. Examples:

- `dt.ui.click`
- `dt.portal.activate`
- `dt.npc.sylvan.greet`
- `dt.cargo.depart`

## Language keys

| Prefix | Used for | Example |
|---|---|---|
| `pack.` | Pack name and description | `pack.name` |
| `item.dt:` | Item display names | `item.dt:multiverse_terminal` |
| `app.` | Product name, tagline, status | `app.loading` |
| `ui.<screen>.` | Screen text | `ui.wallet.send` |
| `ui.common.` | Shared buttons | `ui.common.ok` |
| `tile.` | Dashboard tiles | `tile.inbox` |
| `cur.` | Currency names and descriptions | `cur.cr.name` |
| `tx.` | Ledger reasons | `tx.transfer_out` |
| `notify.<event>.` | Notification title, body and toast | `notify.welcome.title` |
| `err.` | Player-facing errors | `err.insufficient_funds` |
| `guide.<topic>.` | Guide topics | `guide.pay.body` |
| `cmd.` | Command replies | `cmd.hud.on` |
| `rarity.` / `tone.` | Rarity and tone names | `rarity.4` |

Strings are written once in `src/lang/en_US.ts`. The build generates the `.lang` files (`packs/RP/texts/en_US.lang`; the BP file holds only the pack name and description).
The linter reports any key used in code but missing, and any key defined but never used.

## Storage keys

Dynamic properties use `dt:<ns>:<id>`; chunks use `dt:<ns>:<id>#<n>`; quarantine copies use `dt:bad:<ns>:<id>:<time>`.

| ns | Document |
|---|---|
| `p` | Player profile |
| `w` | Wallet |
| `l` | Ledger |
| `n` | Inbox |
| `sys` | System documents (`players` directory, `journal`) |

## Code

- **Files:** lowercase, one concept per file (`wallet.ts`, `transfer.ts`).
- **Identifiers:** classes in `PascalCase`, functions in `camelCase`, constants in `UPPER_SNAKE` (`CONFIG`, `TEMPLATE`).
- **Bus events:** `<domain>.<event>` (`wallet.changed`, `player.ready`).
- **Idempotency ids:** `<prefix><time36><seq36><rand36>` with a domain prefix (`tx`, `adm:`); one-off grants use fixed ids (`starter:<player>`).
