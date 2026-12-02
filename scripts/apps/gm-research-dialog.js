// scripts/apps/gm-research-dialog.js
// GM Research Decision Popup (ApplicationV2) showing all matching unknown recipes + Pick Random button.

import { MODULE_ID, getRarityLabel } from '../constants.js';
import { getRecipeById } from '../data/recipes.js';
import { applyTidyThemeToElement } from '../theme.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class GMResearchDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ['ppdc-app', 'dnd5e2'],
    window: {
      icon: 'fa-solid fa-crown',
      title: 'GM Research Decision',
      resizable: true
    },
    position: { width: 540, height: 520 },
    actions: {
      openItem: GMResearchDialog.#onOpenItem,
      pickCandidate: GMResearchDialog.#onPickCandidate,
      pickRandom: GMResearchDialog.#onPickRandom,
      grantSelected: GMResearchDialog.#onGrantSelected
    }
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/gm-research-dialog.hbs`
    }
  };

  constructor(payload, options = {}) {
    super(options);
    this.payload = payload;
    this.actor = game.actors.get(payload.actorId) ?? null;
    this.selectedRecipeId = payload.candidates?.[0]?.recipeId ?? null;
    this._granted = false;
  }

  get title() {
    return game.i18n.format('PPDC.Dialogs.GMResearchTitle', {
      actor: this.payload.actorName || this.actor?.name || 'Character'
    });
  }

  async _prepareContext() {
    const comp = this.payload.component || {};
    const candidates = (this.payload.candidates || [])
      .map(c => {
        const recipe = getRecipeById(c.recipeId);
        if (!recipe) return null;
        return {
          id: recipe.id,
          name: recipe.name,
          img: recipe.img,
          uuid: recipe.uuid,
          rarity: recipe.rarity,
          rarityLabel: getRarityLabel(recipe.rarity),
          itemType: recipe.itemType,
          packLabel: recipe.sourcePack === 'mod' ? 'MoD' : 'SRD',
          matchedCount: c.matchedCount,
          totalSlots: c.totalSlots,
          selected: recipe.id === this.selectedRecipeId
        };
      })
      .filter(Boolean);

    const promptHtml = game.i18n.format('PPDC.Dialogs.GMResearchPrompt', {
      actor: `<strong>${foundry.utils.escapeHTML(this.payload.actorName || '')}</strong>`,
      component: `<strong>${foundry.utils.escapeHTML(comp.name || '')}</strong>`,
      rarity: `<span class="ppdc-rarity-text r-${comp.rarity || 'uncommon'}">${foundry.utils.escapeHTML(comp.rarityLabel || '')}</span>`,
      category: foundry.utils.escapeHTML(comp.categoryLabel || '')
    });

    return {
      component: comp,
      promptHtml,
      matchingHeader: game.i18n.format('PPDC.Dialogs.MatchingUnknownRecipes', {
        count: candidates.length
      }),
      candidates
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    applyTidyThemeToElement(this.element, this.actor);
  }

  async _onClose(options) {
    if (!this._granted) {
      const { cancelGMResearchRequest } = await import('../engine/research.js');
      await cancelGMResearchRequest(this.payload);
    }
    return super._onClose(options);
  }

  static async #onOpenItem(event, target) {
    event.preventDefault();
    event.stopPropagation();
    const uuid = target.dataset.uuid;
    if (!uuid) return;
    const doc = await fromUuid(uuid);
    doc?.sheet?.render(true);
  }

  static #onPickCandidate(_event, target) {
    const id = target.dataset.recipeId;
    if (!id) return;
    this.selectedRecipeId = id;
    this.element.querySelectorAll('.ppdc-row').forEach(row => {
      const isMatch = row.dataset.recipeId === id;
      row.classList.toggle('selected', isMatch);
      const radio = row.querySelector('input[type="radio"]');
      if (radio) radio.checked = isMatch;
    });
  }

  static async #onPickRandom() {
    const list = this.payload.candidates || [];
    if (!list.length) return;
    const pick = list[Math.floor(Math.random() * list.length)];
    await this.#grant(pick.recipeId);
  }

  static async #onGrantSelected() {
    if (!this.selectedRecipeId) return;
    await this.#grant(this.selectedRecipeId);
  }

  async #grant(recipeId) {
    this._granted = true;
    const { resolveGMResearchGrant } = await import('../engine/research.js');
    await resolveGMResearchGrant({
      requestId: this.payload.requestId,
      actorId: this.payload.actorId,
      recipeId,
      component: this.payload.component,
      requesterUserId: this.payload.requesterUserId
    });
    await this.close();
  }
}

export function openGMResearchDialog(payload) {
  const app = new GMResearchDialog(payload);
  app.render(true);
  return app;
}
