// scripts/apps/discovery-popup.js
// Bundled Instant Discovery Popup (ApplicationV2) triggered strictly on Research (Appendix D p. 378).

import { MODULE_ID, getRarityLabel } from '../constants.js';
import { applyTidyThemeToElement } from '../theme.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class InstantDiscoveryPopup extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: 'ppdc-instant-discovery',
    classes: ['ppdc-app', 'dnd5e2'],
    window: {
      icon: 'fa-solid fa-bolt',
      title: 'Instant Discovery',
      resizable: true
    },
    position: { width: 580, height: 'auto' },
    actions: {
      openItem: InstantDiscoveryPopup.#onOpenItem,
      openCrafting: InstantDiscoveryPopup.#onOpenCrafting,
      closeDialog: function () { this.close(); }
    }
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/discovery-popup.hbs`
    }
  };

  constructor({ actor, studiedComponent, discoveries }, options = {}) {
    super(options);
    this.actor = actor;
    this.studiedComponent = studiedComponent;
    this.discoveries = discoveries || [];
  }

  get title() {
    return game.i18n.format('PPDC.Dialogs.InstantDiscoveryTitle', {
      actor: this.actor?.name || ''
    });
  }

  async _prepareContext() {
    const studiedKey = this.studiedComponent?.key;
    const discoveries = this.discoveries.map(({ recipe, evaluation }) => {
      const parts = (evaluation?.slotResults || []).map(sr => {
        const comp = sr.selectedComponent;
        const isStudied = comp?.key === studiedKey;
        const suffix = isStudied
          ? ' (Studied)'
          : sr.isSubstitution
            ? ' (↑Sub)'
            : comp?.isPartyPool
              ? ' (Party)'
              : '';
        return {
          label: `${comp?.name || sr.slot.label}${suffix}`,
          isStudied
        };
      });
      return {
        recipe,
        rarityLabel: getRarityLabel(recipe.rarity),
        workshopLabel: game.i18n.localize(`PPDC.Workshop.${recipe.workshopRarity}`),
        parts
      };
    });

    return {
      kicker: game.i18n.format('PPDC.Dialogs.InstantDiscoveryKicker', {
        count: discoveries.length
      }),
      subtitle: game.i18n.format('PPDC.Dialogs.InstantDiscoverySubtitle', {
        component: `${this.studiedComponent?.name || 'component'} (${this.studiedComponent?.rarityLabel || ''})`
      }),
      discoveries
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    applyTidyThemeToElement(this.element, this.actor);
  }

  static async #onOpenItem(_event, target) {
    const uuid = target.dataset.uuid;
    if (!uuid) return;
    const doc = await fromUuid(uuid);
    doc?.sheet?.render(true);
  }

  static async #onOpenCrafting() {
    const firstId = this.discoveries[0]?.recipe?.id ?? null;
    await this.close();
    if (this.actor) {
      const { openActorCrafting } = await import('./crafting-window.js');
      openActorCrafting(this.actor, { subTab: 'recipes', recipeId: firstId });
    }
  }
}

export function openInstantDiscoveryPopup(params) {
  const app = new InstantDiscoveryPopup(params);
  app.render(true);
  return app;
}
