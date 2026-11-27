# PurplePhoenix Drakkenheim Crafting

A clean, native Foundry VTT v14 (D&D 5e v6.x + Tidy 5e Sheets) crafting and harvesting companion for **Monsters of Drakkenheim** (Appendix D & Appendix E).

## Requirements
- **Foundry VTT:** v14 (verified on `14.370`)
- **System:** `dnd5e` v6.x
- **Required Module:** Official *Monsters of Drakkenheim* (`drakkenheim-monsters`)
- **Recommended Module:** *Tidy 5e Sheets* (`tidy5e-sheet` v15+) — integrates natively as a Character Sheet **Crafting** tab and dynamically inherits your Tidy 5e accent and rarity preference colors. Also includes a standalone Pop-Out Window and left Scene Control quick buttons as a fallback.

## Features
- **Complete Official Recipe Registry (78 Recipes):**
  - All 54 official *Monsters of Drakkenheim* magic items (58 tiered entries including *Manual of Occult Anatomy +1/+2/+3* and *Monster Hunter's Weapon +1/+2/+3*) linked directly via compendium UUID to `drakkenheim-monsters.items`.
  - All 20 official Appendix E & Basic Recipes SRD entries (*Potion of Healing* tiers, *Potion of Resistance*, *Spell Scrolls*, *+1/+2/+3 Weapons/Armor/Shields*, *+1 Ammunition*).
- **Automatic Tool Proficiencies (Appendix D, p. 378):** All 17 Artisan's Tools automatically unlock their corresponding Basic Recipes straight from `actor.system.tools`.
- **Frictionless Schematic Learning:** Searchable *Learn Schematic* modal (no inventory document clutter) with rarity/pack filters, official item preview, suggested schematic GP pricing (p. 377), and optional automatic GP deduction.
- **GM-Mediated Long Rest Research & Automatic Slot Tracking:**
  - Tracks `max(1, INT mod)` Long Rest research slots and resets automatically when a dnd5e Long Rest finishes (`dnd5e.restCompleted`).
  - Researching a component opens a **GM Research Decision Popup** (over sockets) displaying all matching unknown recipes with current owned-part counts plus a **Pick Random** button.
- **Strict-by-Book Bundled Instant Discovery (Appendix D, p. 378):**
  - When researching a component that completes one or more unknown recipes using collected parts, all completed recipes unlock simultaneously with a bundled Instant Discovery Popup and a native `dnd5e2` Chat Card.
- **Shared Party Component Pool:** Toggleable integration with a configured `dnd5e` **Group Actor** for recipes, crafting consumption, research, and Instant Discovery.
- **Single & Bulk Component Sending:** Send individual or multiple selected Monster Components between player characters and the Party Group Actor (socket-enabled, with component-safe stacking).
- **Monster-Token Harvest Helper:** Parses `Harvestable Components` directly from official `drakkenheim-monsters` actor bios, derives CR → Rarity, and grants ready-to-use component items to any player or the Party Pool.
- **Animus Vessel Crafting (3 → 1, p. 379):** Combine 3 components of matching rarity (or higher) into an Empty Animus Vessel, with live tracking of Delerium crystals (`Chip` → `Geode`).
- **Monster Components Compendium:** Includes a full compendium (`Drakkenheim Monster Components`) organized into 9 folders covering all 8 component categories plus *Monster Harvesting Tools* and *Empty Animus Vessel*, with an inline Component Properties editor on Loot Item sheets to adjust rarity, creature type, and source monster on the fly.

## Rebuilding the Compendium Pack
```bash
node tools/build-packs.mjs
```
