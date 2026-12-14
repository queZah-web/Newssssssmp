# Testing

## 1. Automated checks (run on every change)

```bash
npm run check     # typecheck + all tests + full build with validation
npm run lint      # pack linter only
```

| Suite | What it proves |
|---|---|
| `format.test.ts` | Number grouping, compact numbers, durations, text sanitizing |
| `store.test.ts` | Document chunking at the 32,767-byte limit, checksums, quarantine, migrations, frozen newer versions |
| `wallet.test.ts` | Multi-leg atomic transactions, caps, insufficient funds, idempotency across restarts |
| `security.test.ts` | Locks, rate limiter refill, one-time tokens (owner, expiry, replay) |
| `economy.test.ts` | Amount parsing, fee math, transfer boundaries, single execution, ledger order |
| `protocol.test.ts` | Marker validity, no marker collisions, glyph table in sync with the art generator |
| `sim.test.ts` | Headless game simulation of the real add-on: startup registration, boot, first join, terminal item, payments, `/dt:pay`, settings/HUD/classic, inbox, admin/monitor/showcase, paging, busy retries, deferred toasts, leave and persistence, zero script errors |
| `tools/lint` | JSON validity, JSON UI references resolved against the vanilla UI index, binding syntax, control types, anchors, fonts, animations, textures, item icons, creative categories/groups, sound files, lang keys (missing and unused), reserved `§v`, manifest versions |

## 2. In-game test plan

Run on **Bedrock 1.26.70 or newer**. Test on a phone (touch) and on Windows (mouse) if possible.
Report problems with a screenshot plus the **Content Log**: Settings → Creator → enable Content Log GUI.

### A. Installation

- [ ] The `.mcaddon` imports both packs without errors.
- [ ] Activating the BP in a world also activates the RP.
- [ ] No red errors in the Content Log on world load.
- [ ] Chat shows no "still starting" message 3 seconds after the world loads.

### B. First join

- [ ] A **Multiverse Terminal** is placed in the inventory (or dropped at your feet if the inventory is full).
- [ ] About 3 seconds after spawning, the welcome toast appears on the right with a sound.
- [ ] The wallet chip shows 2,500 Credits in the top-left corner.
- [ ] Rejoining does not grant the starter funds or the terminal again.

### C. Skin rendering (the highest-risk area; screenshots please)

- [ ] **Dashboard:**
  - The player model renders in the left sidebar.
  - Tiles appear in a 3-column grid with icons, titles and captions.
  - The Inbox tile shows a badge when there are unread messages.
- [ ] **List** (Wallet): rows with icons and two text lines; the Send Money (blue) and History buttons are full width.
- [ ] **Grid** (Admin → Showcase → Cards): 4-column cards with rarity frames and glows; the All / Rare+ chips sit in the toolbar.
- [ ] **Dialog** (any receipt): compact window, tone icon and colored top bar.
- [ ] The header shows the title, Back (from the second screen) and Home (from the third), and × closes.
- [ ] Disabled buttons look locked, and tapping them does nothing except a deny sound.
- [ ] Hover / pressed states change on mouse and touch.
- [ ] Currency glyphs appear next to amounts (not as empty boxes).
- [ ] Long lists scroll with the slim scrollbar, and nothing overlaps on a phone screen.
- [ ] **Settings** (input form) uses the skinned window with readable toggles, dropdowns and text fields.
- [ ] **Admin → Live Monitor** (data-driven form): values update every second.

### D. Classic fallback

- [ ] `/dt:ui classic`: all screens show as vanilla forms, with every button readable and working.
- [ ] `/dt:ui premium` restores the skin.
- [ ] With only the BP active (RP removed), the menus are still fully usable.

### E. Economy

- [ ] **Send money to an online player:**
  - The review shows amount, fee and total.
  - Confirming moves the money.
  - Both players hear a coin sound.
  - The recipient gets a toast and an inbox entry.
- [ ] Sending to an offline player by typed name works; they see the inbox entry on their next join.
- [ ] Rejections:
  - Paying yourself.
  - An amount above your balance, or one where amount + fee is 1 more than your balance.
  - Invalid text (`abc`, `-5`, `1.5`).
  - Ancient Tokens (soulbound).
- [ ] Rate limit: the 7th transfer in quick succession is refused (one more is allowed every 10 seconds).
- [ ] **Double tap Confirm quickly: the payment happens only once.** Repeat with lag if possible.
- [ ] `/dt:pay <player> 100` opens the review directly.
- [ ] History shows the payment and fee as separate lines; filters and paging work.

### F. HUD and notifications

- [ ] Settings: hiding the wallet chip, moving it left/right and choosing a second currency apply immediately.
- [ ] A toast that arrives while a menu is open appears **after** the menu closes.
- [ ] Several toasts in a row queue one after another (Admin → Showcase → Toasts).
- [ ] The vanilla `/title @s title Hello` still displays normally.

### G. Admin (operator)

- [ ] A non-operator cannot open `/dt:admin`; the Admin tile is hidden for them.
- [ ] Grant, deduct and set balances; the target is notified with the note.
- [ ] Storage & Health shows numbers, and Save Now reports the saved documents.
- [ ] Broadcast reaches every online player.

### H. Persistence and robustness

- [ ] Balances, settings and inbox survive leaving and rejoining, `/reload`, and a world restart.
- [ ] Closing the game right after a payment (within 5 s), then reopening: the balances are consistent.
- [ ] Using the terminal while another form (e.g. an NPC dialog) is open does not stack windows.
- [ ] With 2+ players paying each other at the same time, no balance goes negative or duplicates.

## 3. Known risks to verify in-game

These are areas where Bedrock JSON UI behavior cannot be verified outside the game:

| Risk | Fallback if it fails |
|---|---|
| `live_player_renderer` inside server forms | Replace with a 64 px logo in the sidebar |
| Second `hud_title_text_factory` for toasts | Move toasts to the actionbar channel |
| Grid item limit (`#maximum_grid_items`) | Fixed 12-item pages |
| ActionForm selection counting labels/headers | The index mapping is isolated in `Menu.show`, so a one-line change fixes it |
| Default font rendering of the glyph sheet | Swap to text abbreviations (`cr`, `pc`) |
| Data-driven `CustomForm` styling | Data-driven forms are used only for the admin monitor in Part 1 |
| Other UI packs overriding `server_form.json` | `/dt:ui classic` |
