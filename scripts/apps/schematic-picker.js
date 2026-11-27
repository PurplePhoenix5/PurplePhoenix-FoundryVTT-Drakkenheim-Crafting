// scripts/apps/schematic-picker.js
// Fast searchable Learn Schematic dialog (ApplicationV2) — no extra schematic item documents needed.

import {
  MODULE_ID,
  RARITY_ORDER,
  SCHEMATIC_PRICES_GP,
  getCategoryLabel,
  getRarityLabel
} from '../constants.js';
import { RECIPES, getRecipeById } from '../data/recipes.js';
import { getKnownRecipesMap } from '../engine/knowledge.js';
import { learnRecipeFromSchematic } from '../engine/crafting.js';
import { applyTidyThemeToElement } from '../theme.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class SchematicPickerDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ['ppdc-app', 'dnd5e2'],
    window: {
      icon: 'fa-solid fa-scroll',
      title: 'Learn Schematic',
      resizable: true
    },
    position: { width: 760, height: 600 },
    actions: {
      filterRarity: SchematicPickerDialog.#onFilterRarity,
      filterSource: SchematicPickerDialog.#onFilterSource,
      toggleHideKnown: SchematicPickerDialog.#onToggleHideKnown,
      togglePostChat: SchematicPickerDialog.#onTogglePostChat,
      toggleDeductGold: SchematicPickerDialog.#onToggleDeductGold,
      openItem: SchematicPickerDialog.#onOpenItem,
      learnRecipe: SchematicPickerDialog.#onLearnRecipe,
      closeDialog: function () { this.close(); }
    }
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/schematic-picker.hbs`
    }
  };

  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.search = '';
    this.rarity = 'all';
    this.sourceFilter = 'all';
    this.hideKnown = false;
    this.postChat = true;
    this.deductGold = false;
  }

  get title() {
    return game.i18n.format('PPDC.Dialogs.SchematicTitle', {
      actor: this.actor?.name || ''
    });
  }

  async _prepareContext() {
    const knownMap = getKnownRecipesMap(this.actor);
    const q = this.search.trim().toLowerCase();

    const filtered = RECIPES.filter(r => {
      if (this.rarity !== 'all' && r.rarity !== this.rarity) return false;
      if (this.sourceFilter !== 'all' && r.sourcePack !== this.sourceFilter) return false;
      if (this.hideKnown && knownMap.has(r.id)) return false;
      if (q) {
        const hay = `${r.name} ${r.itemType} ${r.rarity} ${r.slots.map(s => s.label).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).map(r => {
      const known = knownMap.get(r.id);
      const price = SCHEMATIC_PRICES_GP[r.rarity] ?? 50;
      const slotSummary = `${r.slots.length} Components: ${r.slots.map(s => `[${getCategoryLabel(s.category)}] ${s.label}`).join(' • ')}`;
      return {
        ...r,
        rarityLabel: getRarityLabel(r.rarity),
        priceText: `${price.toLocaleString()} GP`,
        slotSummary,
        isKnown: Boolean(known),
        knownSource: known?.sourceLabel || ''
      };
    });

    return {
      search: this.search,
      rarity: this.rarity,
      sourceFilter: this.sourceFilter,
      hideKnown: this.hideKnown,
      postChat: this.postChat,
      deductGold: this.deductGold,
      totalCount: RECIPES.length,
      rarityOptions: RARITY_ORDER.map(id => ({
        id,
        label: getRarityLabel(id),
        active: this.rarity === id
      })),
      recipes: filtered
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    applyTidyThemeToElement(this.element, this.actor);

    const searchInput = this.element.querySelector('input[data-action="searchInput"]');
    if (searchInput) {
      if (this._restoreSearchFocus) {
        searchInput.focus();
        const pos = searchInput.value.length;
        searchInput.setSelectionRange(pos, pos);
        this._restoreSearchFocus = false;
      }
      searchInput.addEventListener('input', ev => {
        this.search = ev.target.value;
        this._restoreSearchFocus = true;
        this.render({ force: true });
      });
    }
  }

  static #onFilterRarity(_event, target) {
    this.rarity = target.dataset.rarity || 'all';
    this.render({ force: true });
  }

  static #onFilterSource(_event, target) {
    this.sourceFilter = target.dataset.source || 'all';
    this.render({ force: true });
  }

  static #onToggleHideKnown(_event, target) {
    this.hideKnown = Boolean(target.checked);
    this.render({ force: true });
  }

  static #onTogglePostChat(_event, target) {
    this.postChat = Boolean(target.checked);
  }

  static #onToggleDeductGold(_event, target) {
    this.deductGold = Boolean(target.checked);
  }

  static async #onOpenItem(event, target) {
    event.preventDefault();
    const uuid = target.dataset.uuid;
    if (!uuid) return;
    const doc = await fromUuid(uuid);
    doc?.sheet?.render(true);
  }

  static async #onLearnRecipe(_event, target) {
    const recipe = getRecipeById(target.dataset.recipeId);
    if (!recipe) return;
    const ok = await learnRecipeFromSchematic(this.actor, recipe, {
      postChat: this.postChat,
      deductGold: this.deductGold
    });
    if (ok) {
      this.render({ force: true });
    }
  }
}

export function openSchematicPicker(actor) {
  if (!actor) return null;
  const app = new SchematicPickerDialog(actor);
  app.render(true);
  return app;
}
