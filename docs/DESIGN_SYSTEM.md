# Design System

One visual language for every screen, texture, icon and sound. All values come from
`tools/art/palette.ts`, the single source of truth. The texture generator and the JSON UI generator both read it,
so a texture and a label tint can never drift apart.

## 1. Color

### Core tokens

| Token | Hex | Use |
|---|---|---|
| `bg` | `#080D18` | Window background, screen dim |
| `bg2` | `#101A2B` | Secondary surfaces, inset fields |
| `panel` | `#142238` | Panels, rows, tiles |
| `panelHi` | `#1B2D49` | Hover surfaces |
| `line` | `#24406A` | Borders, dividers |
| `cyan` | `#36D9FF` | Primary accent, focus, selected state, info |
| `blue` | `#1677FF` | Primary buttons, links, gradients |
| `white` | `#F0F5FF` | Primary text |
| `text2` | `#8798B2` | Secondary text, captions |
| `silver` | `#C7D5E8` | Premium accent, metal details |
| `success` | `#3DDC84` | Success states, incoming money |
| `warning` | `#FFB84D` | Warnings (shared with Legendary) |
| `danger` | `#FF4F5E` | Errors, destructive buttons, outgoing money |

### Rarity

| # | Rarity | Hex | Text code | Card frame |
|---|---|---|---|---|
| 0 | Common | `#B4C0D3` | `§7` | `card_r0` (thin silver) |
| 1 | Uncommon | `#4ADE80` | `§a` | `card_r1` |
| 2 | Rare | `#3B9EFF` | `§9` | `card_r2` |
| 3 | Epic | `#A66CFF` | `§u` | `card_r3` + glow |
| 4 | Legendary | `#FFB84D` | `§6` | `card_r4` + glow |
| 5 | Mythical | `#FF5F91` | `§d` | `card_r5` + glow |

Rarity is always shown in **two ways**: color and a visible text label or glyph. It is never shown by color alone, so it stays accessible to color-blind players.

### Tones (dialogs and toasts)

| Tone | Hex | Icon | Sound |
|---|---|---|---|
| Info | `#36D9FF` | `info` | `dt.ui.notify` |
| Success | `#3DDC84` | `success` | `dt.ui.success` |
| Warning | `#FFB84D` | `warning` | `dt.ui.notify` |
| Error | `#FF4F5E` | `error` | `dt.ui.error` |
| Rare | `#A66CFF` | `discovery` | `dt.ui.rare` |

### Text formatting (script side, `src/ui/theme.ts`)

| Code | Meaning |
|---|---|
| `§f` | Primary text |
| `§7` | Secondary text |
| `§8` | Disabled / dim |
| `§b` | Cyan accent, Credits |
| `§9` | Electric blue |
| `§a` | Positive |
| `§c` | Negative |
| `§6` | Legendary, Ancient Tokens |
| `§u` | Epic, Premium Credits |
| `§d` | Mythical, Event Tokens |
| `§3` | Dimension Coins |

`§v` is **reserved** for the UI protocol. The linter fails the build if content ever uses it.

## 2. Typography

| Role | Font | Notes |
|---|---|---|
| Window titles | `MinecraftTen` | Bold display face, white, used for one line only |
| Body, buttons, values | `default` | Minecraft default font, so localization and Unicode work |
| Numbers | `default` | Grouped digits (`12,400`); compact mode (`12.4K`) is opt-in |
| Inline icons | glyph font `glyph_E1` | 16×16 cells at U+E100–U+E1FF: currencies, rarities, tones, feature icons |

Text hierarchy inside a row or tile:

- Line 1 is the title (`§f`).
- Line 2 is the caption (`§7`), often with a colored value.

Titles never wrap. Captions are ellipsized by the script (`ellipsize`) to keep cells aligned.

## 3. Spacing and layout

Units are GUI pixels (`tools/ui/theme.ts → SIZE`).

| Metric | Value | Notes |
|---|---|---|
| Window | Screen minus 8 margin, max 420×262 | Designed for the ~300×190 phone viewport |
| Modal form window | Max 360×262 | |
| Dialog window | Max 270 wide, height fits content | |
| Header | 22 | Title, nav strip, close button 18×18 |
| Nav button | 54×18 | Back / Home |
| List row | 30 | 32px icon area, two text lines |
| Action button | 24 | Primary / secondary / danger |
| Compact button | 20 | Chips and pager inside lists |
| Gap | 2 | Between rows, tiles and cards |
| Dashboard tile | 33.33% × 58 | 3 columns |
| Item card | 25% × 76 | 4 columns |
| Sidebar | 32% | Dashboard player panel |
| Avatar | 62 | Live player model |
| Toolbar | 22 | Grid chips, pager and actions |
| Toast | 154 wide | Right edge, below the HUD chip |

**Mobile-first rules:**

- No touch target is smaller than 18 px high. Primary actions are 24 px, rows 30 px.
- At most 8 items per page (`CONFIG.ui.pageSize`).
- Lists page instead of scrolling endlessly.
- Every screen shows its primary action without scrolling on a 320×210 viewport.

## 4. Surfaces (nine-slice textures)

All of these are generated in `tools/art/ui-textures.ts`:

| Texture | Size / 9-slice | Use and states |
|---|---|---|
| `window` | 32×32 / 6 | Main and dialog windows |
| `header` | 32×16 / 5,5,5,4 | Header bar with cyan underline |
| `hero` | 32×32 / 6 | Dashboard player sidebar |
| `inset` | 16×16 / 4 | Body text well, input areas |
| `btn_*` | 16×16 / 4 | Secondary: default, hover, pressed, locked |
| `btn_primary_*` | 16×16 / 4 | Primary: default, hover, pressed (locked reuses `btn_locked`) |
| `btn_danger_*` | 16×16 / 4 | Destructive: default, hover, pressed |
| `row_*` | 16×16 / 4 | List rows: default, hover, pressed, locked, accent (unread / new) |
| `tile_*` | 24×24 / 6 | Dashboard tiles: default, hover, pressed, selected, locked |
| `chip_*` | 16×16 / 6 | Filter chips: default, hover, selected |
| `card_r0..5`, `card_hover` | 24×24 / 6 | Rarity frames for item cards |
| `glow_r0..5` | 32×32 | Rarity halo behind card icons |
| `toast_bg`, `toast_t0..4` | 32×24 / 6 (tone edge 7) | Toast body and tone accent edge |
| `hud_chip` | 16×16 / 5 | Wallet chip |
| `badge` | 16×16 / 7 | Unread / new dot on tiles |
| `divider`, `section_line` | 16×1, 16×2 | Separators, section headers |
| `scroll_track`, `scroll_handle` | 3×8, 4×8 | Slim cyan scrollbar |
| `progress_bg`, `progress_fill` | 16×6 / 2 | Progress bars (research, shipments, from Part 2) |

**State language:**

- Hover lifts the surface (`panelHi`) and brightens the border to cyan.
- Pressed darkens the surface and deepens the border.
- Selected adds a cyan fill line.
- Locked/disabled is desaturated navy with `§8` text and no hover.

## 5. Iconography

| Set | Resolution | Count | Path |
|---|---|---|---|
| Feature icons | 32×32 | 49 | `textures/dt/icons/<name>` |
| Item icons | 16×16 | 1 (Part 1) | `textures/dt/items/<name>` |
| Inline glyphs | 16×16 cells | 30 | `font/glyph_E1.png` |
| Pack icons | 128×128 | 2 | `pack_icon.png` |

**Icon style:**

- 1 px dark outline (`#070A12`).
- Two-tone shading lit from the top-left.
- One accent color per icon from the palette.
- Pixel-aligned and readable at 50% size.

Feature icons cover dimensions, portals, all five currencies, trading, items, NPCs, shipping, warehouses,
corporations, research, auctions, discovery, settings, notifications, wallet, history, profile, stats, tones and
rarities. Icons for later parts already exist, so the library is complete from day one.

## 6. Motion

| Element | Motion |
|---|---|
| Toast | Slides in from the right with a fade in 0.25 s, stays 3.0 s, fades out 0.4 s |
| Buttons | Instant texture swap between states (JSON UI buttons do not tween) |
| HUD chip | Updates in place; updates pause while a toast is on screen (both share the title channel) |
| Dialogs | Compact centered window with a tone icon and a tone-colored top bar |

## 7. Sound

All sounds are layered remixes of vanilla samples (`packs/RP/sounds/sound_definitions.json`, category `ui`), so no
audio files are shipped. Players can mute them in Settings.

| Event | Use |
|---|---|
| `dt.ui.open` | Terminal opens |
| `dt.ui.click` | Any button |
| `dt.ui.back` | Back / Home |
| `dt.ui.page` | Pagination |
| `dt.ui.success` | Saved, completed |
| `dt.ui.error` | Failed action |
| `dt.ui.deny` | Rate limit, permission denied |
| `dt.ui.coin` | Money sent or received |
| `dt.ui.notify` | Notification |
| `dt.ui.rare` | Rare reward, welcome |
| `dt.ui.portal` | Dimension travel (reserved for Part 5) |

## 8. Voice

- **Tone:** confident, short and helpful, in the voice of a premium trading terminal ("Payment sent", "Not enough Credits").
- **Errors** say what happened and what to do next. Codes are never shown to players.
- **Numbers** always carry their currency glyph and color.
