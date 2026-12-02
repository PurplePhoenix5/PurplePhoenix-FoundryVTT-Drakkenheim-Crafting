# Changelog

## v1.1.0 — Template Crafting, Multiplayer Corpse Locks, Trait Gating & Performance Overhaul (2026-12-02)

### New Features
- **Magic Item Template & Variant Crafting Window (36 Template/Variant Recipes):**
  - Automatically opens a native `ApplicationV2` configuration window when crafting any Magic Item Template or Variant recipe before consuming components.
  - **Weapons, Armor, Shields, Crossbows, Instruments & Ammunition:** Choose either a mundane base item supplied free by the Workshop (`dnd5e.equipment24`, per Appendix D p. 381) or an owned mundane item from inventory, and automatically apply the official `dnd5e` v6 Enchantment (activities, ActiveEffects, AC/attack bonuses, mastery, and attunement).
  - **Spell Scrolls (Cantrip–9th Level):** Level-filtered, searchable spell picker across PHB/SRD, Drakkenheim, and World spells using `Item.createScrollFromSpell` to create castable `dnd5e` Spell Scrolls.
  - **Variant Selectors:** Damage resistance picker for *Potion of Resistance*, elemental dust damage selector for *Giant Femur Club* (auto-detected from Troll source), studied creature-type selector for *Manual of Occult Anatomy (+1/+2/+3)*, and Monstrosity form customization for *Mask of Monstrous Forms*.
- **Multiplayer Per-Corpse Harvest Locks & Rules Enforcement (Appendix D, p. 378–379):**
  - Harvested parts are tracked live on the corpse Token (`flags.pp-drakkenheim-crafting.harvested`) across all connected clients.
  - Strictly locks already-harvested single body parts and enforces 1 component per character per corpse (*Collector's Choice*), with a **GM Override** toggle and **Reset Corpse** button.
  - Blocks harvesting from Humanoid creatures by default (with GM Override support), warns when *Monster Harvesting Tools (50 GP)* are missing, and adds a 1-click **Bonus Delerium Roll** button on creatures with bonus Delerium entries (e.g. *Shardmaul Manticore*).
- **Monster Trait Gating (`Lightning`, `Cold-Immune`, `Shapechanger`):**
  - Automatically detects and tags monster traits from NPC statblocks during harvesting, adds trait checkboxes on the Loot Item Sheet editor, and enforces trait gates on *Bracers of Arc Lightning*, *Cold Snap Circlet*, and *Mask of Monstrous Forms*.
- **Inventory Context Menu & QoL Tools:**
  - Right-click any Monster Component in the character sheet Inventory tab to **Send Component**, **Research Component**, or **Roll Market Price (p. 380)**, or right-click the **Monster Components Pouch** to bulk-send all components inside.
  - Added **Share Schematic** with party members, bidirectional Party Group Actor sending, **Roll Market Price** dice appraisal (Appendix D, p. 380), and header quick-launch controls on Character and Group Actor sheets.

### Bug Fixes, Recipe Accuracy & Performance
- Fixed GitHub Actions release workflow (`tag_name` resolution & `make_latest`) so manual `workflow_dispatch` and tag pushes always publish `module.json` and `pp-drakkenheim-crafting.zip` cleanly.
- Replaced greedy slot assignment with an **Exact Branch-and-Bound Bipartite Solver** that guarantees maximum slot matching, avoids avoidable `distinctMonsters` / `distinctGroup` conflicts, and allows 1-click conflict-swapping in slot dropdowns.
- Fixed multiline `<p>` and split-tag parsing in official MoD biographies (*The World Ender*, *Shardmaul Manticore*, *Bloated Dreg*).
- Added `pendingResearch` locks & GM close cancellation over sockets to prevent duplicate research requests; hardened Animus Vessel rarity & race checks with bidirectional player notifications; excluded bottled Animus from `3 → 1` Empty Animus Vessel crafting; added full multi-coin (`PP/GP/EP/SP/CP`) conversion when purchasing schematics; fixed apostrophe escaping in Chat Card `@UUID` links.
- Batched all `EmbeddedDocument` deletes/updates/creates per actor, added memoized lazy sub-tab evaluation, 0ms client-side DOM search filtering, filtered `updateActor` combat noise, and debounced UI refreshes.

---

## v1.0.0 — Initial Release (2026-11-28)

### Highlights
- **Foundry VTT v14 (`14.370`) & D&D 5e v6.x** native crafting and harvesting companion for **Monsters of Drakkenheim** (Appendix D & Appendix E).
- **Native Tidy 5e Sheets v15 Integration:** Registers a **Crafting** tab directly on character sheets, dynamically inherits Tidy 5e world & per-actor accent and rarity preference colors (Dark & Light Mode), and includes a Pop-Out `ApplicationV2` window plus left Scene Control quick buttons.
- **Complete Recipe Registry (78 Recipes):**
  - All 54 official *Monsters of Drakkenheim* magic items (58 tiered entries) linked via official `drakkenheim-monsters.items` compendium UUIDs.
  - All 20 official Appendix E & Basic Recipes SRD entries linked to `dnd5e.equipment24`.
- **Automatic Tool Proficiencies (p. 378):** All 17 Artisan's Tools automatically unlock their Basic Recipes from `actor.system.tools`.
- **Frictionless Schematic Learning:** Searchable *Learn Schematic* modal with rarity/pack filters, official item preview, suggested GP prices (p. 377), and optional GP deduction.
- **GM-Mediated Long Rest Research & Strict Bundled Instant Discovery (p. 378)**
- **Shared Party Pool & Single/Bulk Component Transfer**
- **Automatic Monster Components Pouch, On-Canvas Monster Token Harvesting, Animus Vessel Crafting (3 → 1) & 68-Item Monster Components Compendium**
