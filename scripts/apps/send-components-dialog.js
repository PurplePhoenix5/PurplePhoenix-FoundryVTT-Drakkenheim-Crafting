// scripts/apps/send-components-dialog.js
// Single & Bulk Monster Component Transfer Dialog (ApplicationV2) modeled on Easy Send.

import { MODULE_ID, getRarityLabel } from '../constants.js';
import { getComponentMetadata } from '../engine/inventory.js';
import { getComponentRecipients, requestBulkComponentTransfer } from '../engine/transfer.js';
import { applyTidyThemeToElement } from '../theme.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class SendComponentsDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ['ppdc-app', 'dnd5e2'],
    window: {
      icon: 'fa-solid fa-paper-plane',
      title: 'Send Monster Components',
      resizable: true
    },
    position: { width: 520, height: 'auto' },
    actions: {
      setAllOne: SendComponentsDialog.#onSetAllOne,
      setAllMax: SendComponentsDialog.#onSetAllMax,
      confirmSend: SendComponentsDialog.#onConfirmSend,
      closeDialog: function () { this.close(); }
    }
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/send-components-dialog.hbs`
    }
  };

  constructor(sourceActor, itemIds, options = {}) {
    super(options);
    this.actor = sourceActor;
    this.itemIds = Array.isArray(itemIds) ? itemIds : [itemIds];
    this.recipients = getComponentRecipients(sourceActor);
    this.selectedTargetId = this.recipients[0]?.actor?.id ?? null;
    this.quantities = new Map();
    for (const id of this.itemIds) {
      const item = sourceActor?.items?.get(id);
      if (!item) continue;
      const max = Math.max(1, Math.floor(Number(item.system?.quantity ?? 1)));
      // Single item defaults to 1 (Easy Send convention); bulk defaults to full stack for fast handoff
      this.quantities.set(id, this.itemIds.length > 1 ? max : 1);
    }
  }

  get title() {
    return game.i18n.format('PPDC.Dialogs.SendTitle', {
      actor: this.actor?.name || ''
    });
  }

  async _prepareContext() {
    const items = [];
    let totalCount = 0;
    for (const id of this.itemIds) {
      const item = this.actor?.items?.get(id);
      if (!item) continue;
      const meta = getComponentMetadata(item);
      const maxQty = Math.max(1, Math.floor(Number(item.system?.quantity ?? 1)));
      const sendQty = Math.clamp(this.quantities.get(id) ?? 1, 1, maxQty);
      this.quantities.set(id, sendQty);
      totalCount += sendQty;
      const rarity = meta?.rarity || item.system?.rarity || 'uncommon';
      items.push({
        itemId: id,
        name: item.name,
        img: item.img || 'icons/svg/item-bag.svg',
        rarity,
        rarityLabel: getRarityLabel(rarity),
        maxQty,
        sendQty
      });
    }

    return {
      recipients: this.recipients.map(r => ({
        id: r.actor.id,
        name: r.actor.name,
        img: r.actor.img || 'icons/svg/mystery-man.svg',
        subtitle: r.subtitle,
        isPartyGroup: r.isPartyGroup,
        selected: r.actor.id === this.selectedTargetId
      })),
      items,
      sendButtonLabel: game.i18n.format('PPDC.Dialogs.SendButton', { count: totalCount })
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    applyTidyThemeToElement(this.element, this.actor);

    this.element.querySelectorAll('input[name="targetActorId"]').forEach(radio => {
      radio.addEventListener('change', ev => {
        this.selectedTargetId = ev.target.value;
      });
    });

    this.element.querySelectorAll('input[data-qty-item]').forEach(inp => {
      inp.addEventListener('input', ev => {
        const id = ev.target.dataset.qtyItem;
        const max = Number(ev.target.max) || 1;
        const val = Math.clamp(Math.floor(Number(ev.target.value) || 1), 1, max);
        this.quantities.set(id, val);
        this.#updateSendButtonCount();
      });
    });
  }

  #updateSendButtonCount() {
    let sum = 0;
    for (const v of this.quantities.values()) sum += v;
    const btn = this.element?.querySelector('[data-action="confirmSend"]');
    if (btn) {
      btn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> ${game.i18n.format('PPDC.Dialogs.SendButton', { count: sum })}`;
    }
  }

  static #onSetAllOne() {
    for (const id of this.quantities.keys()) this.quantities.set(id, 1);
    this.render({ force: true });
  }

  static #onSetAllMax() {
    for (const id of this.quantities.keys()) {
      const item = this.actor?.items?.get(id);
      const max = Math.max(1, Math.floor(Number(item?.system?.quantity ?? 1)));
      this.quantities.set(id, max);
    }
    this.render({ force: true });
  }

  static async #onConfirmSend() {
    const targetId = this.element.querySelector('input[name="targetActorId"]:checked')?.value || this.selectedTargetId;
    if (!targetId) return;

    const entries = [];
    for (const [itemId, qty] of this.quantities.entries()) {
      if (qty > 0) entries.push({ itemId, quantity: qty });
    }
    if (!entries.length) return;

    await requestBulkComponentTransfer({
      sourceActorId: this.actor.id,
      targetActorId: targetId,
      entries
    });
    await this.close();
  }
}

export function openSendComponentsDialog(sourceActor, itemIds) {
  if (!sourceActor) return null;
  const recipients = getComponentRecipients(sourceActor);
  if (!recipients.length) {
    ui.notifications.warn(game.i18n.localize('PPDC.Notifications.SendNoRecipients'));
    return null;
  }
  const app = new SendComponentsDialog(sourceActor, itemIds);
  app.render(true);
  return app;
}
