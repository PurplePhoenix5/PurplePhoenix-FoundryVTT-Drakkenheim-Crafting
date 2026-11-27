# Changelog

## v1.0.0 — Initial Release (2026-11-28)

### Highlights
- **Foundry VTT v14 (`14.370`) & D&D 5e v6.x** native crafting and harvesting companion for **Monsters of Drakkenheim** (Appendix D & Appendix E).
- **Native Tidy 5e Sheets v15 Integration:** Registers a **Crafting** tab directly on character sheets, dynamically inherits Tidy 5e world & per-actor accent and rarity preference colors (Dark & Light Mode), and includes a Pop-Out `ApplicationV2` window plus left Scene Control quick buttons.
- **Complete Recipe Registry (78 Recipes):**
  - All 54 official *Monsters of Drakkenheim* magic items (58 tiered entries) linked via official `drakkenheim-monsters.items` compendium UUIDs.
  - All 20 official Appendix E & Basic Recipes SRD entries linked to `dnd5e.equipment24`.
- **Automatic Tool Proficiencies (p. 378):** All 17 Artisan's Tools automatically unlock their Basic Recipes from `actor.system.tools`.
- **Frictionless Schematic Learning:** Searchable *Learn Schematic* modal (no inventory document clutter) with rarity/pack filters, official item preview, suggested GP prices (p. 377), and optional GP deduction.
- **GM-Mediated Long Rest Research & Strict Bundled Instant Discovery (p. 378):**
  - Automatic `max(1, INT mod)` Long Rest slot tracking with auto-reset on `dnd5e.restCompleted`.
  - Studying a component that completes one or more unknown recipes triggers a bundled **Instant Discovery Popup** + native `dnd5e2` Chat Card.
  - Otherwise sends a socket request to the active GM opening the **GM Research Decision Popup** with all matching unknown recipes and a **Pick Random** button.
- **Shared Party Pool & Single/Bulk Component Transfer:**
  - Toggleable shared component pool via a configured `dnd5e` **Group Actor**.
  - Single and bulk component sending between player characters and the Party Group Actor over sockets with metadata-safe stacking.
- **Automatic Monster Components Pouch:** All harvested, transferred, crafted, or dragged monster components and empty Animus Vessels are automatically organized inside an actor's **Monster Components Pouch** (auto-created if missing; name configurable in settings).
- **Interactive On-Canvas Monster Token Harvesting + Animus Vessel Enforcement:**
  - Click **Harvest Token** and click any visible monster token on the battlemap (even without NPC token ownership) to open a focused harvest selection dialog parsed directly from official `drakkenheim-monsters` biographies.
  - Harvesting an **Animus** strictly checks for, lets the player select, and consumes an eligible **Delerium crystal** (`Chip` → `Geode`) or **Empty Animus Vessel** (p. 379).
- **Animus Vessel Crafting (3 → 1, p. 379):** Combine 3 components of matching or higher rarity into an Empty Animus Vessel.
- **Monster Components Compendium (`Drakkenheim Monster Components`):** 68 ready-to-use items across 9 folders (all 8 categories + *Monster Harvesting Tools* & *Empty Animus Vessel*) with an inline Component Properties editor on Loot Item sheets.
- **Resizable Recipe List:** Drag the vertical splitter between **Ready to Craft** and **Missing Components** (saved per user, double-click to reset).
