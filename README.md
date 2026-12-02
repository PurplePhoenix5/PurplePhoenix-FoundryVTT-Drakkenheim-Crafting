# PurplePhoenix Drakkenheim Crafting

A clean, native **Foundry VTT v14** (**D&D 5e v6.x** + **Tidy 5e Sheets v15**) crafting and harvesting companion for **Monsters of Drakkenheim** (*Appendix D: Crafting & Harvesting* and *Appendix E: Magic Items*).

Designed to feel 100% native to Foundry VTT, D&D 5e, and Tidy 5e Sheets — automatically inheriting your Tidy 5e world and per-actor preference colors (accent color, rarity colors, and Dark/Light theme).

---

## Requirements

- **Foundry VTT:** v14 (verified on `14.370`)
- **System:** `dnd5e` v6.x
- **Required Module:** Official *Monsters of Drakkenheim* (`drakkenheim-monsters`)
- **Recommended Module:** *Tidy 5e Sheets* (`tidy5e-sheet` v15+) — adds a native **Crafting** tab directly on Character Sheets. Also works standalone via the Pop-Out window and left Token Scene Control buttons.

---

## Features

### 1. Recipes, Exact Matching & True Magic Item Crafting
- **78 Official Recipes:** All 54 official *Monsters of Drakkenheim* magic items (58 tiered entries including *Manual of Occult Anatomy +1/+2/+3* and *Monster Hunter's Weapon +1/+2/+3*) linked directly to `drakkenheim-monsters.items` via compendium UUID, plus all 20 official Appendix E & Basic Recipes SRD entries (*Potion of Healing* tiers, *Potion of Resistance*, *Spell Scrolls*, *+1/+2/+3 Weapons/Armor/Shields*, *+1 Ammunition*).
- **Template & Variant Crafting Window (36 Recipes):** Crafting any Weapon, Armor, Shield, Crossbow, Instrument, Ammunition, *Spell Scroll*, *Potion of Resistance*, *Giant Femur Club*, *Manual of Occult Anatomy*, or *Mask of Monstrous Forms* opens a native configuration window to pick the mundane base item (supplied free by the Workshop or from inventory), spell, or variant — automatically applying `dnd5e` v6 Enchantments or `createScrollFromSpell` so a complete, ready-to-equip item is created.
- **Automatic Tool Proficiencies (p. 378):** All 17 Artisan's Tools automatically unlock their corresponding Basic Recipes directly from `actor.system.tools`.
- **Exact Bipartite Component Matcher & Trait Gating:** Uses an exact solver across categories, subtypes, creature types, named monsters (including boss aliases like *Minazorond*), and monster traits (`Lightning`, `Cold-Immune`, `Shapechanger`), with higher-rarity substitution (`↑ Sub`), named-monster lower-rarity exceptions (p. 378), `distinctMonsters` / `distinctGroup` checks, and 1-click conflict-swapping slot dropdowns.
- **Resizable Split View & Schematic Sharing:** Drag the vertical handle between *Ready to Craft* and *Missing Components*, and share learned schematics with party members in 1 click.
- **Non-Blocking Workshop Warning:** Displays a clear warning when the configured Party Workshop tier is lower than required without hard-blocking crafting.

### 2. Frictionless Schematic Learning
- Click **Learn Schematic** to open a fast searchable picker across all 78 recipes (filter by rarity, MoD/SRD, or hide already known) — no schematic item clutter in inventories.
- Shows official item previews, component summaries, suggested schematic pricing (p. 377), and optional automatic GP deduction & chat posting.

### 3. GM-Mediated Long Rest Research & Strict Bundled Instant Discovery
- **Automatic Long Rest Tracking:** Tracks `max(1, INT mod)` research slots per Long Rest and resets automatically via `dnd5e.restCompleted`.
- **Strict-by-Book Instant Discovery (p. 378):** When researching a component that completes one or more unknown recipes using collected parts, all completed recipes unlock simultaneously in a bundled **Instant Discovery Popup** and a native `dnd5e2` Chat Card.
- **GM Research Decision Popup:** Otherwise sends a socket request to the active GM displaying all matching unknown recipes (with current owned-part counts) plus a **Pick Random** button.

### 4. Interactive On-Canvas Monster Token Harvesting & Animus Vessels
- **Click-to-Harvest on Canvas:** Click **Harvest Token** (in the Crafting tab or left Token Controls) and click any visible monster token on the battlemap — works even when players have no ownership of enemy NPC tokens.
- **Official Bio Parsing:** Parses `Harvestable Components` directly from `drakkenheim-monsters` actor biographies and embedded guide pages, derives CR → Rarity, and opens a focused component picker for that exact monster.
- **Strict Animus Vessel / Delerium Requirement (p. 379):** Harvesting an **Animus** checks inventory and the Party Pool for an eligible **Delerium crystal** (`Chip` → `Geode`) or **Empty Animus Vessel**, lets the player choose which one to consume, and deducts it automatically.
- **Animus Vessel Crafting (3 → 1):** Combine any 3 components of matching (or higher) rarity into an *Empty Animus Vessel*.

### 5. Automatic Monster Components Pouch, Party Pool & Bulk Component Transfer
- **Automatic Monster Components Pouch:** Every monster component (or Empty Animus Vessel) added via harvesting, transfer, crafting, or compendium drag-and-drop is automatically placed inside a dedicated `Monster Components Pouch` container (auto-created if missing; name configurable in settings).
- **Toggleable Shared Party Pool:** Connect a `dnd5e` **Group Actor** in Module Settings and toggle **Party Pool** on/off right in the Crafting tab for shared matching, crafting, research, and Animus Vessels.
- **Single & Bulk Send:** Select one or multiple monster components in the **Components** sub-tab to send them to another player character or directly to the Party Group Actor over sockets, with metadata-safe stacking and chat summaries.

### 6. Monster Components Compendium
- Includes **Drakkenheim Monster Components** (`68` items across `9` folders covering all 8 official categories plus *Monster Harvesting Tools* and *Empty Animus Vessel*), with an inline **Component Properties** editor on Loot Item sheets to customize rarity, category, subtype, creature type, and source monster on the fly.

---

## Module Settings

| Setting | Scope | Description |
|---|---|---|
| **Party Pool (Group Actor)** | World | Select a `dnd5e` Group Actor (or auto-detect Primary Party) as the shared Party Component Pool. |
| **Current Party Workshop** | World | Highest workshop rarity currently available (`None` – `Legendary`). Used as a non-blocking warning. |
| **Monster Components Pouch Name** | World | Default container name automatically created for storing monster components (`Monster Components Pouch`). |
| **Allow Players to Harvest Tokens** | World | Allows players to use the on-canvas Harvest Token picker (resolved via active GM socket). |
| **Post Crafting & Transfer Chat Cards** | World | Posts native `dnd5e2`-styled chat cards for schematics, research, Instant Discovery, crafting, harvesting, and transfers. |
| **Show Left Toolbar Button** | Client | Shows Crafting & Harvest Token quick buttons under the Token scene controls. |

---

## Installation

### Manifest URL (Recommended)
Paste the following URL into Foundry VTT's **Install Module → Manifest URL** field:
```text
https://github.com/PurplePhoenix5/PurplePhoenix-FoundryVTT-Drakkenheim-Crafting/releases/latest/download/module.json
```

### Manual / Local Installation
Download `pp-drakkenheim-crafting.zip` from the latest GitHub Release and extract its contents into:
```text
<FoundryData>/Data/modules/pp-drakkenheim-crafting/
```

---

## Development & Packaging

- Rebuild the LevelDB components compendium pack:
  ```bash
  node tools/build-packs.mjs
  ```
- Package a release zip (`pp-drakkenheim-crafting.zip`):
  ```bash
  node tools/package-release.mjs
  ```

---

## Credits & Legal
- *Monsters of Drakkenheim* rules, items, and monster content belong to **Ghostfire Gaming** & **The Dungeon Dudes**. This module requires the official `drakkenheim-monsters` Foundry VTT module and links directly to its official compendium entries rather than redistributing proprietary item text.
- Licensed under the [MIT License](LICENSE).
