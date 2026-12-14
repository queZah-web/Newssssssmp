# UI Specification

## 1. Architecture

Bedrock does not run HTML, CSS, DOM or React. The supported tools are server forms (`@minecraft/server-ui`),
resource-pack JSON UI, textures, glyph fonts and the title/actionbar channels. DIMENSIONAL TRADER combines them in
three layers:

| Layer | Technology | Used for |
|---|---|---|
| **A. Skinned server forms** | `ActionFormData` / `ModalFormData` + JSON UI override of `server_form.json` (namespace `dt_forms`) | Every menu screen: dashboard, lists, item grids, dialogs, input forms |
| **B. HUD channel** | Title text + JSON UI override of `hud_screen.json` (namespace `dt_hud`) | Persistent wallet chip and animated toasts |
| **C. Data-driven forms** | `CustomForm` + `ObservableUIRawMessage` (stable in server-ui 2.4.0) | Screens whose values update live while open (admin monitor; later auctions and shipment tracking) |

Why this is the most capable valid architecture:

- **Server forms are server-authoritative.** The client only returns a button index or form values, and the script re-validates everything.
- **JSON UI turns those forms into a custom-designed interface:** templates, textures, rarity frames, animations and a live player model. The behavior pack still works without the skin.
- **Graceful fallback.** Layout intent travels as invisible formatting codes. With the resource pack missing, or with *Classic menus* turned on (`/dt:ui classic`), every screen shows as a clean vanilla form with the same actions.

## 2. Wire protocol

Defined in `src/ui/protocol.ts` and consumed by the generated JSON UI. A marker is a run of formatting codes that
renders invisibly. JSON UI detects markers with substring tests: `(not ((#text - 'MARKER') = #text))`.

| Group | Codes | Placement |
|---|---|---|
| Add-on mark | `§d§t§q§i` | Every form title and HUD string of this add-on |
| Template | `§0§1` dashboard, `§0§2` list, `§0§3` grid, `§0§4` dialog | After the mark in a title |
| Tone | `§v§n§0..4` info, success, warning, error, rare | Title (dialogs) or toast |
| Kind | `§v§1` tile, `§v§2` row, `§v§3` card, `§v§4` back, `§v§5` primary, `§v§6` secondary, `§v§7` danger, `§v§8` chip, `§v§9` page | Start of a button text |
| Flags | `§v§j` disabled, `§v§s` selected, `§v§e` accent | After the kind |
| Rarity | `§v§g§0..5` | After the kind (rows, cards) |
| HUD | `§v§h§0/1` chip left/right, `§v§h§8` chip off, `§v§t` toast | HUD title strings |

`§v` is reserved. The linter rejects it anywhere outside the protocol, and player input is sanitized.

**Ordering contract** (the skin relies on it, and the builder enforces it):

1. Content buttons: tiles, rows or cards.
2. Toolbar buttons: chips, pager, actions.
3. Header navigation: Back and Home, added automatically.

## 3. Templates

```
DASHBOARD                                   LIST
┌──────────────────────────────────────┐   ┌──────────────────────────────────────┐
│ ◆ TITLE                     [‹][⌂][×]│   │ ◆ TITLE                     [‹][⌂][×]│
├────────────┬─────────────────────────┤   ├──────────────────────────────────────┤
│  (avatar)  │ ┌──────┐┌──────┐┌──────┐│   │ ┌ body text well ─────────────────┐  │
│   Name     │ │ icon ││ icon ││ icon ││   │ └─────────────────────────────────┘  │
│ Member…    │ │Title ││Title ││Title ││   │ ▌[icon] Title                 ›     │
│ Balance    │ │ sub  ││ sub  ││ sub  ││   │ ▌       caption                     │
│  12.4K   │ └──────┘└──────┘└──────┘│   │ ▌[icon] Title                 ›     │
│  50      │ ┌──────┐┌──────┐┌──────┐│   │ ── section ──────────────────────    │
│ ● 2 new    │ │      ││      ││ ●    ││   │ [ chip ][ chip ]   Page 1 / 3 [‹][›]│
│            │ └──────┘└──────┘└──────┘│   │ [■■■■■■ PRIMARY ■■■■■■■■■■■■■■■■■■] │
└────────────┴─────────────────────────┘   └──────────────────────────────────────┘

GRID                                        DIALOG
┌──────────────────────────────────────┐        ┌───────────────────────────┐
│ ◆ TITLE                     [‹][⌂][×]│        │▀▀▀▀▀▀ tone bar ▀▀▀▀▀▀▀▀▀▀▀│
├──────────────────────────────────────┤        │ (i) TITLE              [×]│
│ ┌─────┐┌─────┐┌─────┐┌─────┐         │        │ Body text, values,        │
│ │ ✦   ││ ✦   ││ ✦   ││ ✦   │ rarity  │        │ receipts…                 │
│ │name ││name ││name ││name │ frames  │        │ [■■■■ PRIMARY ■■■■■■■■■■] │
│ │price││price││price││price│ + glow  │        │ [ secondary             ] │
│ └─────┘└─────┘└─────┘└─────┘         │        └───────────────────────────┘
│ [All][Rare+]      [‹] 1/4 [›]  [Sell]│
└──────────────────────────────────────┘
```

| Template | Content area | Toolbar |
|---|---|---|
| Dashboard | Sidebar (32%): live player model, `#form_text` profile summary. Grid of tiles (3 columns, 58 px). | None: every button is a tile |
| List | Scrollable body well, rows (30 px), headers, labels, dividers | Compact chips and pager (20 px), full-width primary/secondary/danger (24 px) |
| Grid | Body well, card grid (4 columns, 76 px), rarity frame and glow | 22 px toolbar: chips, pager, actions |
| Dialog | Compact window (max 270 wide), tone icon, tone bar, body | Stacked action buttons |

## 4. Components

| Component | Builder | Visual |
|---|---|---|
| Tile | `menu.tile({title, sub, icon, badge})` | 32 px icon, title, caption; badge dot for news |
| Row | `menu.row({title, sub, icon, rarity, accent, disabled})` | Icon, two lines, rarity stripe at the left edge, accent background for unread items |
| Card | `menu.card({title, sub, icon, rarity})` | Rarity frame, halo glow, icon, name, price |
| Primary | `menu.primary(text, fn, icon?, disabled?)` | Electric-blue gradient, white text |
| Secondary | `menu.secondary(...)` | Navy, cyan border on hover |
| Danger | `menu.danger(...)` | Red, used only for destructive actions, always followed by a confirm dialog |
| Chip | `menu.chip(text, selected, fn)` | Pill; the selected chip is filled cyan |
| Pager | `addPager(menu, page, goto)` | "Page x / y" plus ‹ › buttons, disabled at the bounds |
| Header / label / divider | `menu.header()`, `.label()`, `.divider()` | Section title with cyan line, text, thin rule |
| Back / Home / Close | Automatic | Header strip: Back at depth > 1, Home at depth > 2, × always |
| Input form | `new Modal(title).toggle/slider/dropdown/text/header/label/divider` | Skinned modal window, same header |
| Confirm | `confirm(ctx, {title, body, yes, no, tone})` | Dialog plus a one-time action token |

## 5. Interaction behavior

| Situation | Behavior |
|---|---|
| Hover / pressed | State textures (see DESIGN_SYSTEM §4); click sound `dt.ui.click` |
| Selected | Chip filled; tile with a cyan bar |
| Disabled | Rendered with the locked texture and dim text. A tap plays `dt.ui.deny` and re-renders the screen; the handler never runs. |
| Accent | Unread / new item: row tinted, tile badge |
| Loading | If the add-on has not finished booting, the terminal answers in chat ("Dimensional Trader is still starting…") instead of showing an empty form |
| Busy client | When chat is closing or another UI is open, the form is retried every 5 ticks for up to about 10 seconds |
| Rate limit | Over 4 actions per second (burst 8): the action is ignored, `dt.ui.deny` plays and the screen re-renders |
| Confirmation | Every spend shows a review dialog with the amount, fee and total (setting "Confirm before spending"). Confirming redeems a one-time token. |
| Errors | Error dialog with a clear message. *Edit* returns to the form with the previous values kept. |
| Success | Success dialog (Done / Do another) plus a coin or success sound; the HUD chip updates |
| Notifications | Inbox entry plus a toast (right side). Toasts wait while a menu is open and appear when it closes. |
| Close (×) | Full windows end the session. Dialogs at depth > 1 go back one step. |
| Pagination | 8 items per page; the page sound plays; filters are kept while paging |
| Search (Part 4) | ModalForm text field → results grid; the query is kept as a removable chip |

Every visible button maps to a real handler. The builder has no way to add a button without one.

## 6. Navigation map (Part 1)

```
Multiverse Terminal (item) / /dt:menu
└── Dashboard
    ├── Wallet ──────────────── Currency detail (dialog) ── Send / History
    │   ├── Send Money ──────── Review (dialog) ── Success / Error (dialog)
    │   └── History ─────────── Receipt (dialog)            [filter chip, pager]
    ├── Send ─────────────────── (same flow as Send Money)
    ├── History
    ├── Inbox ────────────────── Message (dialog) ── Delete
    │   ├── Mark all read
    │   └── Clear inbox ──────── Confirm (dialog)
    ├── Profile ──────────────── Wallet / History / Settings
    ├── Settings (form) ──────── saved toast
    ├── Guide ────────────────── 7 topics (dialog)
    └── Admin (operators) ───── Adjust balance (form) ── Confirm ── Result
                                 Players ── Player detail ── Adjust / History
                                 Live monitor (data-driven)
                                 Storage & health ── Flush
                                 Broadcast (form)
                                 Showcase ── Cards grid / Dialog tones / Toasts / Rows / Form

Direct entry: /dt:wallet, /dt:inbox, /dt:settings, /dt:admin (dashboard underneath)
              /dt:pay <player> <amount> [currency] (standalone review)
```

## 7. Screen specifications (Part 1)

### Dashboard: `TEMPLATE.DASHBOARD`
- **Sidebar:**
  - Live player model.
  - Name (bold).
  - "Member since" date.
  - Balances in compact form: Credits, Premium, Dimension Coins, Ancient Tokens.
  - Inbox state ("2 new" in red with a bell glyph, or "All read" dimmed).
- **Tiles**, in registry order:

  | Order | Tile | Caption |
  |---|---|---|
  | 10 | Wallet | Credits balance |
  | 20 | Send | Pay a player |
  | 30 | History | Your ledger |
  | 40 | Inbox | Unread count; badge when unread |
  | 50 | Profile | Your stats |
  | 60 | Settings | Personalize |
  | 70 | Guide | How to play |
  | 900 | Admin | Operators only |

- Later parts register their own tiles (Market, Dimensions, Corporation, …).

### Wallet: `LIST`
- One row per currency. Each row has the currency icon, name, colored amount and a Transferable / Soulbound tag.
- **Primary:** Send Money. **Secondary:** History.
- Tapping a currency opens a dialog with its purpose, full balance, wallet limit and type, plus Send (transferable only), History (pre-filtered) and Close.

### Send Money: `Modal → DIALOG`
- **Form:**
  - Fee note.
  - Online-player dropdown, or a name field for offline players.
  - Currency dropdown (transferable currencies only).
  - Amount, which accepts `2500`, `2,500`, `2.5k` or `1m`.
- **Review:** recipient, amount, fee (1%, min 1) and total. Confirm (one-time token) or Edit.
- **Result:** success dialog with the new balance (Done / Send Another), or an error with Edit.
- Execution takes a lock and re-validates everything at the moment of execution.

### History: `LIST`
- Filter chip cycles: All → Credits → Premium → Ancient → Dimension → Event.
- Rows show the transaction type and counterparty, a signed colored amount (`+` green / `−` red) and the age. Fees appear as separate lines.
- Receipt dialog shows the transaction id, time, amount, balance after, reason and note.
- 8 per page, with a pager.

### Inbox: `LIST`
- Rows show the category icon, title, category and age. A severity stripe marks the level, and unread rows are accented.
- **Secondary:** Mark all read (disabled when nothing is unread). **Danger:** Clear inbox (confirm).
- Message dialog in the tone of its level; opening it marks it read. Options: OK, Delete.

### Settings: `Modal`
- **Sections:**
  - Heads-up display: show wallet, position, second currency.
  - Feedback: pop-ups, sounds.
  - Interface: compact numbers, confirm before spending, classic menus (with tooltip).
- Saving shows a toast and refreshes the HUD immediately.

### Profile: `LIST`
- Stat lines: member since, visits, transfers sent/received, Credits sent/received, fees paid.
- Rows: Wallet (balance), Transaction History (record count), Settings.

### Guide: `LIST → DIALOG`
- Seven topics: Getting Started, Currencies, Sending Money, Notifications, Wallet Display, Commands, About.
- About shows the version.

### Admin console: `LIST` (operator or tag `dt.admin`; re-checked on every screen)
- **Adjust balance:** player (recent 40 in a dropdown or typed name), Grant / Deduct / Set, currency, amount, audit note → confirm → result. The target is notified.
- **Players:** paginated directory with online markers. Player detail shows balances and a history shortcut.
- **Live monitor:** data-driven form with players online, server TPS (colored by health), add-on uptime and world data used, updated every second while open; Credits in circulation refreshes every 5 seconds. Includes Save Now.
- **Storage & health:** cached and unsaved documents, world data used, stored keys, quarantined records, pending journal operations, money supply; Save Now and Refresh.
- **Broadcast:** message to every online player (inbox + toast).
- **Showcase:** every component in every state, used for visual QA.

### HUD
- **Wallet chip:** top-left or top-right, Credits plus an optional second currency.
- **Toasts:** right edge with a tone-colored edge and icon, two lines, 3.65 s. At most 4 queued; extras stay in the inbox.

## 8. Planned screens (complete list from the master spec)

| # | Screen | Template | Part |
|---|---|---|---|
| 1 | Main Dashboard | Dashboard | 1 ✅ |
| 2 | Dimension Explorer | Grid (dimension cards with preview art) | 5 |
| 3 | Galaxy Map | Grid map (3×4 node layout) + dialog | 5 |
| 4 | Dimension Details | List + hero header | 5 |
| 5 | Marketplace | Grid + filter chips + search | 4 |
| 6 | Merchant Profile | Dashboard variant (portrait sidebar) | 7 |
| 7 | Item Details | Dialog (large icon, price history bars) | 4 |
| 8 | Buying Confirmation | Dialog + quantity form | 4 |
| 9 | Selling Interface | Grid of inventory items | 4 |
| 10 | Currency Exchange | Modal + review dialog | 2 |
| 11 | Player Wallet | List | 1 ✅ |
| 12 | Shipping Management | List | 12 |
| 13 | Cargo Tracking | Data-driven (live progress) | 12 |
| 14 | Warehouse Management | Grid | 12 |
| 15 | Corporation Dashboard | Dashboard variant | 13 |
| 16 | Corporation Employees | List + role dialogs | 13 |
| 17 | Corporation Finances | List with bars | 13 |
| 18 | Auction House | Grid | 14 |
| 19 | Auction Details | Data-driven (live bids) | 14 |
| 20 | Discovery Encyclopedia | Grid | 15 |
| 21 | Research Center | List with progress bars | 15 |
| 22 | Quest Board | List | 15 |
| 23 | Notifications | List | 1 ✅ |
| 24 | Trading Statistics | List | 4 |
| 25 | Player Trading Profile | List | 1 ✅ (extended in 16) |
| 26 | Settings | Modal | 1 ✅ |

## 9. Mobile layout rules

- Designed for a ~300×190 GUI viewport (phones at default GUI scale). Larger screens get a centered window capped at 420×262.
- **Minimum touch heights:** 18 px for navigation, 20 px for chips, 24 px for actions, 30 px for rows, 58 px for tiles.
- **One primary action per screen**, always at the bottom of the content and full width.
- **No dense tables.** Two text lines per row at most; details go to a dialog.
- **8 rows or 8 cards per page.** Paging is preferred over long scrolling.
- **Numbers:** the sidebar always uses compact numbers; lists follow the player's setting.

## 10. Known platform limitations and solutions

| Limitation | Solution |
|---|---|
| Forms cannot update while open (ActionForm) | Data-driven `CustomForm` with observables for live screens; ActionForms refresh on action |
| No free-text field inside an ActionForm | Search opens a ModalForm text field, and results return to the grid |
| No drag-and-drop | Tap-to-select plus quantity forms; inventory selection grids for selling and listing |
| No custom TTF fonts | Display font `MinecraftTen` plus a 16×16 glyph sheet for icons inside text |
| Live item renders inside forms are limited | 32×32 generated icons for every add-on item; vanilla item textures by path |
| Title channel shared with `/title` | Our strings carry the mark and are hidden from the vanilla title display; vanilla titles are preserved |
| Other UI packs may override `server_form.json` | `/dt:ui classic` switches to vanilla forms without losing any feature |
