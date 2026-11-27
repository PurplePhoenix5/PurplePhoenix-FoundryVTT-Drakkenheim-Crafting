// scripts/apps/harvest-dialog.js
// Focused Monster Token Harvest Selection Dialog (ApplicationV2):
// Opens immediately after clicking a monster token on the canvas so players/GMs can choose
// one component to harvest straight into their Monster Components Pouch.

import { MODULE_ID, MOD_MONSTERS_PACK, ANIMUS_VESSEL_SIZES, getRarityLabel } from '../constants.js';
import { getHarvestProfileForMonster, grantHarvestedComponent } from '../engine/harvester.js';
import { getPartyGroupActor, getEligibleAnimusVessels } from '../engine/inventory.js';
import { startHarvestTokenPicker } from './harvest-picker.js';
import { applyTidyThemeToElement } from '../theme.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class HarvestDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: 'ppdc-harvest-dialog',
    classes: ['ppdc-app', 'dnd5e2'],
    window: {
      icon: 'fa-solid fa-skull',
      title: 'Harvest Monster Component',
      resizable: true
    },
    position: { width: 600, height: 'auto' },
    actions: {
      selectPart: HarvestDialog.#onSelectPart,
      addComponent: HarvestDialog.#onAddComponent,
      pickAnotherToken: HarvestDialog.#onPickAnotherToken,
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
    this.harvestedLog = [];
    this._loadedUuid = null;
    this._compendiumIndex = null;
  }

  get title() {
    const mName = this.token?.name || this.monsterActor?.name;
    return mName
      ? `${game.i18n.localize('PPDC.Dialogs.HarvestTitle')} — ${mName}`
      : game.i18n.localize('PPDC.Dialogs.HarvestTitle');
  }

  async _prepareContext() {
    const isGM = game.user.isGM;

    // Optional compendium switcher for GM only (never spoils compendium monsters for players)
    if (isGM && !this._compendiumIndex) {
      const pack = game.packs.get(MOD_MONSTERS_PACK);
      if (pack) {
        const idx = await pack.getIndex({ fields: ['system.details.cr'] });
        this._compendiumIndex = [...idx]
          .map(e => ({
            uuid: `Compendium.${MOD_MONSTERS_PACK}.Actor.${e._id}`,
            label: `${e.name} (CR ${e.system?.details?.cr ?? '?'})`,
            name: e.name
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
      } else {
        this._compendiumIndex = [];
      }
    }

    // Load harvest profile for the selected token/monster
    if (this.monsterActor && this._loadedUuid !== (this.selectedMonsterUuid || this.monsterActor.uuid)) {
      this.profile = await getHarvestProfileForMonster(this.monsterActor);
      if (this.profile && this.token?.name) {
        this.profile.displayName = this.token.name;
      }
      this._loadedUuid = this.selectedMonsterUuid || this.monsterActor.uuid;
      this.selectedPartKey = this.profile?.parts?.[0]?.key ?? null;
    } else if (!this.monsterActor && this.selectedMonsterUuid && this._loadedUuid !== this.selectedMonsterUuid) {
      try {
        const doc = await fromUuid(this.selectedMonsterUuid);
        this.monsterActor = doc;
        this.profile = doc ? await getHarvestProfileForMonster(doc) : null;
        this._loadedUuid = this.selectedMonsterUuid;
        this.selectedPartKey = this.profile?.parts?.[0]?.key ?? null;
      } catch (_err) {
        this.profile = null;
      }
    }

    // Build eligible recipients (players see their own owned character(s) + Party Pool; GM sees all PCs + Party Pool)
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

    const profile = this.profile
      ? {
          ...this.profile,
          name: this.profile.displayName || this.profile.name,
          parts: this.profile.parts.map(p => ({
            ...p,
            selected: p.key === this.selectedPartKey
          }))
        }
      : null;

    // Check Animus Vessel / Delerium requirement when the selected part is an Animus
    const selectedPart = this.profile?.parts?.find(p => p.key === this.selectedPartKey) ?? null;
    const isAnimusSelected = selectedPart?.category === 'animus';
    let eligibleVessels = [];
    let vesselMissingText = '';

    if (isAnimusSelected) {
      const recipientActor = this.selectedRecipientId ? game.actors.get(this.selectedRecipientId) : null;
      const defaultActor = this.defaultRecipientId ? game.actors.get(this.defaultRecipientId) : game.user.character;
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
      compendiumMonsters: isGM
        ? (this._compendiumIndex || []).map(m => ({ ...m, selected: m.uuid === this.selectedMonsterUuid }))
        : [],
      profile,
      recipients,
      isAnimusSelected,
      eligibleVessels: eligibleVessels.map(v => ({
        ...v,
        selected: v.key === this.selectedVesselKey
      })),
      vesselMissingText,
      harvestedLog: this.harvestedLog,
      canAdd: Boolean(profile && this.selectedPartKey && this.selectedRecipientId && hasRequiredVessel)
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
      this.harvestedLog = [];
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

    // Convenience: double-click a component card to harvest it immediately (blocked if Animus lacks vessel)
    this.element.querySelectorAll('.ppdc-harvest-card').forEach(card => {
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
    const key = target.dataset.partKey;
    if (!key) return;
    this.selectedPartKey = key;
    this.selectedVesselKey = null;
    this.render({ force: true });
  }

  static async #onPickAnotherToken() {
    const defaultRecipientId = this.selectedRecipientId || this.defaultRecipientId;
    await this.close();
    startHarvestTokenPicker({ defaultRecipientId });
  }

  static async #onAddComponent() {
    if (!this.profile || !this.selectedPartKey || !this.selectedRecipientId) return;
    const part = this.profile.parts.find(p => p.key === this.selectedPartKey);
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

    const recipient = game.actors.get(this.selectedRecipientId);
    const ok = await grantHarvestedComponent(this.selectedRecipientId, part, { vessel });
    if (ok) {
      this.harvestedLog.push({
        recipientName: recipient?.name || 'Recipient',
        partLabel: vessel ? `${part.label} (${vessel.name})` : part.label
      });
      // For players (1 component per encounter), close cleanly after harvesting; GMs keep open to harvest for other players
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
