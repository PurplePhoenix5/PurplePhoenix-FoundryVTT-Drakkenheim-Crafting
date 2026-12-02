// scripts/apps/vessel-dialog.js
// Animus Vessel Crafting Dialog (Appendix D p. 379: combine 3 non-Animus components of matching rarity -> 1 Empty Animus Vessel).

import { MODULE_ID, RARITY_ORDER, RARITY_INDEX, getRarityLabel } from '../constants.js';
import { getAvailableComponents } from '../engine/inventory.js';
import { getUsePartyPool } from '../engine/knowledge.js';
import { craftAnimusVessel } from '../engine/crafting.js';
import { applyTidyThemeToElement } from '../theme.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class VesselCraftingDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ['ppdc-app', 'dnd5e2'],
    window: {
      icon: 'fa-solid fa-gem',
      title: 'Craft Animus Vessel (3 → 1)',
      resizable: true
    },
    position: { width: 480, height: 'auto' },
    actions: {
      toggleUnit: VesselCraftingDialog.#onToggleUnit,
      createVessel: VesselCraftingDialog.#onCreateVessel,
      closeDialog: function () { this.close(); }
    }
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/vessel-dialog.hbs`
    }
  };

  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.targetRarity = 'uncommon';
    this.selectedUnits = new Set();
    this._unitMap = new Map();
  }

  async _prepareContext() {
    const includeParty = getUsePartyPool(this.actor);
    const allComps = getAvailableComponents(this.actor, includeParty);
    const minRank = RARITY_INDEX[this.targetRarity] ?? 1;

    // Appendix D p. 379: "combining any three OTHER components of the same rarity" -> exclude Animus!
    this._unitMap.clear();
    const candidates = [];
    for (const c of allComps) {
      if (c.category === 'animus') continue;
      if (c.rarityRank < minRank) continue;
      const copies = Math.min(c.quantity, 3);
      for (let idx = 0; idx < copies; idx++) {
        const unitId = `${c.key}#${idx}`;
        this._unitMap.set(unitId, c);
        const checked = this.selectedUnits.has(unitId);
        candidates.push({
          unitId,
          name: copies > 1 ? `${c.name} (#${idx + 1})` : c.name,
          img: c.img,
          rarity: c.rarity,
          rarityLabel: c.rarityLabel,
          categoryLabel: c.categoryLabel,
          isPartyPool: c.isPartyPool,
          checked,
          disabled: !checked && this.selectedUnits.size >= 3
        });
      }
    }

    for (const u of [...this.selectedUnits]) {
      if (!this._unitMap.has(u)) this.selectedUnits.delete(u);
    }

    const rarLabel = getRarityLabel(this.targetRarity);
    return {
      rarityOptions: RARITY_ORDER.map(id => ({
        id,
        label: getRarityLabel(id),
        selected: id === this.targetRarity
      })),
      targetRarityLabel: rarLabel,
      hintText: game.i18n.format('PPDC.Dialogs.VesselSelectHint', { rarity: rarLabel }),
      selectedCountText: game.i18n.format('PPDC.Dialogs.VesselSelectedCount', { count: this.selectedUnits.size }),
      candidates,
      canCreate: this.selectedUnits.size === 3
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    applyTidyThemeToElement(this.element, this.actor);

    const sel = this.element.querySelector('select[data-action="changeRarity"]');
    sel?.addEventListener('change', ev => {
      this.targetRarity = ev.target.value;
      this.selectedUnits.clear();
      this.render({ force: true });
    });
  }

  static #onToggleUnit(_event, target) {
    const unitId = target.dataset.unitId;
    if (!unitId) return;
    if (this.selectedUnits.has(unitId)) {
      this.selectedUnits.delete(unitId);
    } else if (this.selectedUnits.size < 3) {
      this.selectedUnits.add(unitId);
    }
    this.render({ force: true });
  }

  static async #onCreateVessel() {
    if (this.selectedUnits.size !== 3) return;
    const chosen = [...this.selectedUnits].map(id => this._unitMap.get(id)).filter(Boolean);
    if (chosen.length !== 3) return;
    await craftAnimusVessel(this.actor, this.targetRarity, chosen);
    await this.close();
  }
}

export function openVesselDialog(actor) {
  if (!actor) return null;
  const app = new VesselCraftingDialog(actor);
  app.render(true);
  return app;
}
