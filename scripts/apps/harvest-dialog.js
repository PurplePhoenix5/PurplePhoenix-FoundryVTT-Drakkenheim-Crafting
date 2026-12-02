// scripts/apps/harvest-dialog.js
// Focused Monster Token Harvest Selection Dialog (ApplicationV2):
// - Enforces strict Multiplayer Per-Corpse Locks stored on Token flags (Collector's Choice, p. 379)
// - Blocks Humanoid harvesting by default with GM Override checkbox & Reset Corpse button
// - Checks Monster Harvesting Tools (50 GP) ownership (non-blocking warning)
// - Supports 1-click Bonus Delerium rolls (e.g. Shardmaul Manticore)
// - Enforces Animus Vessel / Delerium selection & consumption

import { MODULE_ID, MOD_MONSTERS_PACK, ANIMUS_VESSEL_SIZES, getRarityLabel } from '../constants.js';
import {
  getHarvestProfileForMonster,
  grantHarvestedComponent,
  getCorpseHarvestEntries,
  resetCorpseHarvest
} from '../engine/harvester.js';
import {
  getPartyGroupActor,
  getEligibleAnimusVessels,
  hasMonsterHarvestingTools
} from '../engine/inventory.js';
import { startHarvestTokenPicker } from './harvest-picker.js';
import { applyTidyThemeToElement } from '../theme.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** Module-level cache for GM Monster Compendium dropdown index */
let CACHED_MONSTER_INDEX = null;

export class HarvestDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: 'ppdc-harvest-dialog',
    classes: ['ppdc-app', 'dnd5e2'],
    window: {
      icon: 'fa-solid fa-skull',
      title: 'Harvest Monster Component',
      resizable: true
    },
    position: { width: 620, height: 'auto' },
    actions: {
      selectPart: HarvestDialog.#onSelectPart,
      addComponent: HarvestDialog.#onAddComponent,
      pickAnotherToken: HarvestDialog.#onPickAnotherToken,
      resetCorpse: HarvestDialog.#onResetCorpse,
      rollBonusDelerium: HarvestDialog.#onRollBonusDelerium,
      closeDialog: function () { this.close(); }
    }
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/harvest-dialog.hbs`
    }
  };

  constructor({ token = null, monsterActor = null, defaultRecipientId = null } = {}, options = {}) {
    super(options);
    this.token = token;
    this.monsterActor = monsterActor || token?.actor || null;
    this.defaultRecipientId = defaultRecipientId;
    this.selectedMonsterUuid = this.monsterActor?.uuid || null;
    this.profile = null;
    this.selectedPartKey = null;
    this.selectedRecipientId = defaultRecipientId;
    this.selectedVesselKey = null;
    this.eligibleVessels = [];
    this.gmOverride = false;
    this._loadedUuid = null;
  }

  get tokenDoc() {
    if (!this.token) return null;
    return this.token.document ?? (this.token.documentName === 'Token' ? this.token : null);
  }

  get title() {
    const mName = this.token?.name || this.monsterActor?.name;
    return mName
      ? `${game.i18n.localize('PPDC.Dialogs.HarvestTitle')} — ${mName}`
      : game.i18n.localize('PPDC.Dialogs.HarvestTitle');
  }

  async _prepareContext() {
    const isGM = game.user.isGM;

    // Cached compendium switcher for GM only
    if (isGM && !CACHED_MONSTER_INDEX) {
      const pack = game.packs.get(MOD_MONSTERS_PACK);
      if (pack) {
        const idx = await pack.getIndex({ fields: ['system.details.cr'] });
        CACHED_MONSTER_INDEX = [...idx]
          .map(e => ({
            uuid: `Compendium.${MOD_MONSTERS_PACK}.Actor.${e._id}`,
            label: `${e.name} (CR ${e.system?.details?.cr ?? '?'})`,
            name: e.name
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
      } else {
        CACHED_MONSTER_INDEX = [];
      }
    }

    // Load harvest profile for the selected token/monster
    if (this.monsterActor && this._loadedUuid !== (this.selectedMonsterUuid || this.monsterActor.uuid)) {
      this.profile = await getHarvestProfileForMonster(this.monsterActor);
      if (this.profile && this.token?.name) {
        this.profile.displayName = this.token.name;
      }
      this._loadedUuid = this.selectedMonsterUuid || this.monsterActor.uuid;
      this.selectedPartKey = null;
    } else if (!this.monsterActor && this.selectedMonsterUuid && this._loadedUuid !== this.selectedMonsterUuid) {
      try {
        const doc = await fromUuid(this.selectedMonsterUuid);
        this.monsterActor = doc;
        this.profile = doc ? await getHarvestProfileForMonster(doc) : null;
        this._loadedUuid = this.selectedMonsterUuid;
        this.selectedPartKey = null;
      } catch (_err) {
        this.profile = null;
      }
    }

    // Build eligible recipients
    const recipients = [];
    const pcs = game.actors
      .filter(a => a.type === 'character' && (isGM || a.isOwner))
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const pc of pcs) {
      recipients.push({
        id: pc.id,
        label: pc.name,
        selected: false
      });
    }

    const partyGroup = getPartyGroupActor();
    if (partyGroup) {
      recipients.push({
        id: partyGroup.id,
        label: `[Party Pool] ${partyGroup.name}`,
        selected: false
      });
    }

    if (!this.selectedRecipientId || !recipients.some(r => r.id === this.selectedRecipientId)) {
      this.selectedRecipientId =
        this.defaultRecipientId && recipients.some(r => r.id === this.defaultRecipientId)
          ? this.defaultRecipientId
          : (game.user.character?.id && recipients.some(r => r.id === game.user.character.id)
            ? game.user.character.id
            : recipients[0]?.id ?? null);
    }

    for (const r of recipients) {
      r.selected = r.id === this.selectedRecipientId;
    }

    // Read live multiplayer corpse harvest log from Token flags
    const corpseEntries = this.tokenDoc ? getCorpseHarvestEntries(this.tokenDoc) : [];
    const takenByPartKey = new Map();
    for (const entry of corpseEntries) {
      if (!takenByPartKey.has(entry.partKey)) {
        takenByPartKey.set(entry.partKey, []);
      }
      takenByPartKey.get(entry.partKey).push(entry.actorName);
    }

    const isRecipientPartyPool = Boolean(partyGroup && this.selectedRecipientId === partyGroup.id);
    const existingActorEntry =
      !this.gmOverride && !isRecipientPartyPool && this.selectedRecipientId
        ? corpseEntries.find(e => e.actorId === this.selectedRecipientId) ?? null
        : null;

    const effectiveOverride = Boolean(isGM && this.gmOverride);
    const cannotHarvestBlocked = Boolean(this.profile?.cannotHarvest && !effectiveOverride);

    const rawParts = this.profile
      ? (this.profile.cannotHarvest && effectiveOverride ? this.profile.overrideParts : this.profile.parts)
      : [];

    const decoratedParts = rawParts.map(p => {
      const harvesters = takenByPartKey.get(p.key) || [];
      const lockedByPart = !effectiveOverride && harvesters.length > 0;
      const lockedByActor = Boolean(existingActorEntry);
      const locked = lockedByPart || lockedByActor;
      return {
        ...p,
        harvestersText: harvesters.length ? `Harvested by ${harvesters.join(', ')}` : '',
        locked,
        selected: false
      };
    });

    // Ensure selectedPartKey points to an unlocked part if available
    const currentSelObj = decoratedParts.find(p => p.key === this.selectedPartKey);
    if (!currentSelObj || currentSelObj.locked) {
      const firstUnlocked = decoratedParts.find(p => !p.locked);
      this.selectedPartKey = firstUnlocked?.key ?? null;
    }
    for (const p of decoratedParts) {
      p.selected = p.key === this.selectedPartKey && !p.locked;
    }

    const profile = this.profile
      ? {
          ...this.profile,
          name: this.profile.displayName || this.profile.name,
          cannotHarvestBlocked,
          parts: decoratedParts
        }
      : null;

    // Check Monster Harvesting Tools (50 GP) ownership (warning-only)
    const recipientActor = this.selectedRecipientId ? game.actors.get(this.selectedRecipientId) : null;
    const defaultActor = this.defaultRecipientId ? game.actors.get(this.defaultRecipientId) : game.user.character;
    const missingHarvestTools =
      Boolean(profile && !cannotHarvestBlocked && recipientActor) &&
      !hasMonsterHarvestingTools(recipientActor, { includePartyPool: true, extraActor: defaultActor });

    // Check Animus Vessel / Delerium requirement when the selected part is an Animus
    const selectedPart = decoratedParts.find(p => p.key === this.selectedPartKey && !p.locked) ?? null;
    const isAnimusSelected = selectedPart?.category === 'animus';
    let eligibleVessels = [];
    let vesselMissingText = '';

    if (isAnimusSelected) {
      eligibleVessels = getEligibleAnimusVessels(recipientActor, selectedPart.rarity, {
        includePartyPool: true,
        extraActor: defaultActor
      });
      if (!this.selectedVesselKey || !eligibleVessels.some(v => v.key === this.selectedVesselKey)) {
        this.selectedVesselKey = eligibleVessels[0]?.key ?? null;
      }
      if (!eligibleVessels.length) {
        vesselMissingText = game.i18n.format('PPDC.Dialogs.HarvestVesselMissingWarn', {
          rarity: getRarityLabel(selectedPart.rarity),
          delerium: ANIMUS_VESSEL_SIZES[selectedPart.rarity] || 'Delerium'
        });
      }
    } else {
      this.selectedVesselKey = null;
    }

    this.eligibleVessels = eligibleVessels;
    const hasRequiredVessel = !isAnimusSelected || Boolean(this.selectedVesselKey && eligibleVessels.length > 0);

    return {
      isGM,
      gmOverride: effectiveOverride,
      hasTokenCorpse: Boolean(this.tokenDoc),
      compendiumMonsters: isGM
        ? (CACHED_MONSTER_INDEX || []).map(m => ({ ...m, selected: m.uuid === this.selectedMonsterUuid }))
        : [],
      profile,
      recipients,
      existingActorLockText: existingActorEntry
        ? `${existingActorEntry.actorName} already harvested ${existingActorEntry.partLabel} from this corpse (Collector's Choice: 1 component per character per corpse).`
        : '',
      missingHarvestTools,
      isAnimusSelected,
      eligibleVessels: eligibleVessels.map(v => ({
        ...v,
        selected: v.key === this.selectedVesselKey
      })),
      vesselMissingText,
      corpseEntries,
      canAdd: Boolean(
        profile &&
        !cannotHarvestBlocked &&
        selectedPart &&
        !selectedPart.locked &&
        this.selectedRecipientId &&
        hasRequiredVessel
      )
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const recipientActor = this.selectedRecipientId ? game.actors.get(this.selectedRecipientId) : null;
    applyTidyThemeToElement(this.element, recipientActor);

    const monsterSel = this.element.querySelector('select[data-action="selectCompendiumMonster"]');
    monsterSel?.addEventListener('change', ev => {
      if (!ev.target.value) return;
      this.token = null;
      this.monsterActor = null;
      this.selectedMonsterUuid = ev.target.value;
      this._loadedUuid = null;
      this.selectedVesselKey = null;
      this.render({ force: true });
    });

    const recipSel = this.element.querySelector('select[data-action="selectRecipient"]');
    recipSel?.addEventListener('change', ev => {
      this.selectedRecipientId = ev.target.value;
      this.selectedVesselKey = null;
      this.render({ force: true });
    });

    const vesselSel = this.element.querySelector('select[data-action="selectVessel"]');
    vesselSel?.addEventListener('change', ev => {
      this.selectedVesselKey = ev.target.value;
    });

    const overrideChk = this.element.querySelector('input[data-gm-override]');
    overrideChk?.addEventListener('change', ev => {
      this.gmOverride = Boolean(ev.target.checked);
      this.render({ force: true });
    });

    // Double-click an unlocked component card to harvest immediately
    this.element.querySelectorAll('.ppdc-harvest-card:not(.locked)').forEach(card => {
      card.addEventListener('dblclick', () => {
        const key = card.dataset.partKey;
        if (this.selectedPartKey !== key) {
          this.selectedPartKey = key;
          this.render({ force: true });
          return;
        }
        HarvestDialog.#onAddComponent.call(this);
      });
    });
  }

  static #onSelectPart(_event, target) {
    if (target.classList.contains('locked')) return;
    const key = target.dataset.partKey;
    if (!key) return;
    this.selectedPartKey = key;
    this.selectedVesselKey = null;
    this.render({ force: true });
  }

  static async #onResetCorpse() {
    if (!this.tokenDoc) return;
    await resetCorpseHarvest(this.tokenDoc);
    this.render({ force: true });
  }

  static async #onRollBonusDelerium() {
    const formula = this.profile?.bonusDelerium?.rollFormula;
    if (!formula) return;
    const roll = await new Roll(formula).evaluate();
    const clamped = Math.max(0, roll.total);
    await roll.toMessage({
      flavor: `<strong>Bonus Delerium Harvest — ${foundry.utils.escapeHTML(this.profile.name)}</strong><br/><span style="font-size:11.5px;">Collected: <strong>${clamped}</strong> Delerium (minimum 0)</span>`
    });
  }

  static async #onPickAnotherToken() {
    const defaultRecipientId = this.selectedRecipientId || this.defaultRecipientId;
    await this.close();
    startHarvestTokenPicker({ defaultRecipientId });
  }

  static async #onAddComponent() {
    if (!this.profile || !this.selectedPartKey || !this.selectedRecipientId) return;
    const effectiveOverride = Boolean(game.user.isGM && this.gmOverride);
    const pool = this.profile.cannotHarvest && effectiveOverride ? this.profile.overrideParts : this.profile.parts;
    const part = pool.find(p => p.key === this.selectedPartKey);
    if (!part) return;

    let vessel = null;
    if (part.category === 'animus') {
      const chosenKey = this.element?.querySelector('select[data-action="selectVessel"]')?.value || this.selectedVesselKey;
      const found = this.eligibleVessels.find(v => v.key === chosenKey);
      if (!found) {
        ui.notifications.warn(
          game.i18n.format('PPDC.Notifications.HarvestVesselRequired', {
            vessel: ANIMUS_VESSEL_SIZES[part.rarity] || 'Animus Vessel',
            rarity: getRarityLabel(part.rarity)
          })
        );
        return;
      }
      vessel = { actorId: found.actorId, itemId: found.itemId, name: found.name };
    }

    const ok = await grantHarvestedComponent(this.selectedRecipientId, part, {
      vessel,
      tokenRef: this.tokenDoc,
      gmOverride: effectiveOverride
    });

    if (ok) {
      if (!game.user.isGM) {
        await this.close();
      } else {
        this.selectedVesselKey = null;
        this.render({ force: true });
      }
    }
  }
}

export function openHarvestDialog(opts = {}) {
  const app = new HarvestDialog(opts);
  app.render(true);
  return app;
}
