# Roadmap

Sixteen parts. Each part is playable on its own, ships as a new `.mcaddon` version, keeps all data from earlier
versions (versioned documents with migrations) and adds its own dashboard tiles.

| Part | Name | Contents | Status |
|---|---|---|---|
| 1 | **Foundation & Premium UI** | Architecture, storage, security, design system, JSON UI skin (4 templates), HUD, terminal, wallet, transfers, history, inbox, settings, profile, guide, admin console, test simulation | ✅ v0.1.0 |
| 2 | Economy | Currency exchange with fees, exchange-rate engine, price engine (supply/demand, min/max bounds, decay), currency sinks and sources, economy balancing document | Next |
| 3 | Item catalog | 300+ items in 6 rarities: data, generated icons, descriptions, weight/volume, uses, recipes; custom creative category | |
| 4 | Marketplace | Search, categories, sorting, rarity/price/dimension filters, item details with price history, buy/sell with quantity, trading statistics | |
| 5 | Dimension engine | Dimension registry, terrain generators, atmosphere, safe arrival, travel costs, Dimension Explorer, Galaxy Map, details screens | |
| 6 | Dimensional Capital | Hub city with 12 districts and full building specifications | |
| 7 | NPC system | 20 professions, unique Blockbench models and animations, dialogue trees, reputation, merchant levels, restocking | |
| 8 | Dimensions 1–4 | Commercial, Ancient Forest, Ocean, Technology: terrain, structures, inhabitants, blocks, items, mechanics | |
| 9 | Dimensions 5–8 | Crystal, Ancient Desert, Eternal Ice, Sky | |
| 10 | Dimensions 9–12 | Volcanic, Mushroom, Shadow, Alien Civilization | |
| 11 | Transportation | Dimensional gates, personal devices, ancient portals, stations, spacecraft, cargo ships | |
| 12 | Cargo & logistics | Shipments (5 types), warehouses, tracking, journaled server-side delivery | |
| 13 | Corporations | Roles and permissions, finances, employees, contracts, fleet, rankings | |
| 14 | Auction house | Listings, bidding with escrow, buyout, expiry, notifications | |
| 15 | Research & discovery | Laboratory, projects, encyclopedia, quest board, unlocks | |
| 16 | Progression & polish | Trader/Explorer levels, titles, achievements, cosmetics, audio pass, final balance and security audit | |

## Extension points already in place

- **Dashboard modules:** `registerModule({ id, order, tile, screen })` adds a tile and its screen.
- **Ledger reasons:** `purchase`, `sale`, `exchange`, `reward`, `refund`, `travel`, `shipping`, `auction`, `corporation`, `research` are already defined and labeled.
- **Notification categories:** `trade`, `auction`, `cargo`, `corp`, `research`, `event` exist with icons.
- **Journal:** multi-tick operations (shipments, auction settlement) register a recovery handler.
- **Icon library:** icons for every planned system are already generated.
- **UI templates:** Grid (cards with rarity), List, Dialog and data-driven live forms cover every planned screen (see UI_SPEC §8).
