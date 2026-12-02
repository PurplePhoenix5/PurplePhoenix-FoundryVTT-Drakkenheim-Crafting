// scripts/engine/transfer.js
// Single & Bulk Monster Component sending between players and the Party Group Actor.
// Uses atomic batched EmbeddedDocument writes (1 delete batch + 1 update batch + 1 create batch per actor)
// and component-flag-aware stacking so components of different rarity/monster/traits never merge.

import { MODULE_ID, SOCKET_NAME, getRarityLabel } from '../constants.js';
import { getPartyGroupActor, areComponentsStackCompatible, ensureComponentPouch } from './inventory.js';
import { shouldPostChat } from './crafting.js';

/**
 * Collect eligible recipient actors (PCs, party members, and the configured Party Group Actor).
 * @param {Actor} sourceActor
 * @returns {Array<{ actor: Actor, subtitle: string, isPartyGroup: boolean }>}
 */
export function getComponentRecipients(sourceActor) {
  if (!game.actors) return [];
  const partyGroup = getPartyGroupActor();

  const partyMemberIds = new Set();
  for (const grp of [partyGroup, game.actors.party].filter(Boolean)) {
    const members = grp.system?.members;
    if (members) {
      for (const m of members) {
        const id = m.actor?.id ?? m.actor;
        if (id) partyMemberIds.add(id);
      }
    }
  }

  if (canvas?.ready && canvas.tokens?.placeables) {
    for (const token of canvas.tokens.placeables) {
      const a = token.actor;
      if (a && (a.type === 'character' || a.hasPlayerOwner)) {
        partyMemberIds.add(a.id);
      }
    }
  }

  const recipients = [];

  if (partyGroup && partyGroup.id !== sourceActor?.id) {
    recipients.push({
      actor: partyGroup,
      subtitle: 'Shared Party Pool (Group)',
      isPartyGroup: true
    });
  }

  for (const actor of game.actors) {
    if (actor.id === sourceActor?.id) continue;
    if (partyGroup && actor.id === partyGroup.id) continue;
    const isPC = actor.type === 'character' && (actor.hasPlayerOwner || partyMemberIds.has(actor.id) || game.user.isGM);
    const isMember = partyMemberIds.has(actor.id);
    if (!isPC && !isMember) continue;

    const ownerUsers = game.users.filter(
      u => !u.isGM && actor.testUserPermission(u, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER)
    );
    const owners = ownerUsers.map(u => u.name).join(', ') || (actor.hasPlayerOwner ? 'Player' : 'Party Member');
    recipients.push({
      actor,
      subtitle: owners,
      isPartyGroup: false
    });
  }

  const [first, ...rest] = recipients;
  if (first?.isPartyGroup) {
    rest.sort((a, b) => a.actor.name.localeCompare(b.actor.name));
    return [first, ...rest];
  }
  recipients.sort((a, b) => a.actor.name.localeCompare(b.actor.name));
  return recipients;
}

/**
 * Request a single or bulk transfer of component items from `sourceActorId` to `targetActorId`.
 */
export async function requestBulkComponentTransfer(payload) {
  const sourceActor = game.actors.get(payload.sourceActorId);
  const targetActor = game.actors.get(payload.targetActorId);
  if (!sourceActor || !targetActor || !payload.entries?.length) return false;

  const fullPayload = {
    ...payload,
    senderUserId: payload.senderUserId || game.user.id
  };

  // Tier 1: Local client owns both actors
  if (sourceActor.isOwner && targetActor.isOwner) {
    await executeBulkTransferAuthorized(fullPayload);
    return true;
  }

  // Tier 2: Active GM handles full atomic transfer
  const activeGM = game.users.activeGM;
  if (activeGM) {
    game.socket.emit(SOCKET_NAME, {
      action: 'bulkTransferComponents',
      processorUserId: activeGM.id,
      payload: fullPayload
    });
    const totalCount = payload.entries.reduce((sum, e) => sum + e.quantity, 0);
    ui.notifications.info(
      game.i18n.format('PPDC.Notifications.SendSuccess', {
        summary: `${totalCount} component(s)`,
        target: targetActor.name
      })
    );
    return true;
  }

  // Tier 3: No GM online, but recipient owner is online
  const targetOwner = game.users.find(
    u => u.active && targetActor.testUserPermission(u, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER)
  );
  if (targetOwner && sourceActor.isOwner) {
    const extracted = await deductEntriesFromSource(sourceActor, payload.entries);
    if (!extracted.length) return false;
    game.socket.emit(SOCKET_NAME, {
      action: 'receiveBulkComponentsOnTarget',
      processorUserId: targetOwner.id,
      payload: {
        sourceActorId: sourceActor.id,
        targetActorId: targetActor.id,
        transferredItems: extracted,
        senderUserId: fullPayload.senderUserId
      }
    });
    const totalCount = extracted.reduce((sum, e) => sum + e.quantity, 0);
    ui.notifications.info(
      game.i18n.format('PPDC.Notifications.SendSuccess', {
        summary: `${totalCount} component(s)`,
        target: targetActor.name
      })
    );
    return true;
  }

  ui.notifications.warn(game.i18n.localize('PPDC.Notifications.SendNoOnlineHandler'));
  return false;
}

/**
 * Deduct multiple component entries from sourceActor in ONE batched delete + ONE batched update.
 */
async function deductEntriesFromSource(sourceActor, entries) {
  const transferred = [];
  const deleteIds = [];
  const updates = [];

  for (const entry of entries) {
    const item = sourceActor.items.get(entry.itemId);
    if (!item) continue;
    const avail = Math.max(1, Math.floor(Number(item.system?.quantity ?? 1)));
    const qty = Math.clamp(Math.floor(Number(entry.quantity) || 1), 1, avail);

    const obj = item.toObject();
    delete obj._id;
    if (obj.system) {
      obj.system.quantity = qty;
      obj.system.container = null;
      if ('equipped' in obj.system) obj.system.equipped = false;
    }

    if (qty >= avail) {
      deleteIds.push(item.id);
    } else {
      updates.push({ _id: item.id, 'system.quantity': avail - qty });
    }

    transferred.push({ itemData: obj, quantity: qty });
  }

  if (deleteIds.length > 0) {
    await sourceActor.deleteEmbeddedDocuments('Item', deleteIds);
  }
  if (updates.length > 0) {
    await sourceActor.updateEmbeddedDocuments('Item', updates);
  }

  return transferred;
}

/**
 * Add an array of `{ itemData, quantity }` entries to targetActor's Monster Components Pouch
 * using ONE batched update + ONE batched create, safely coalescing identical stacks!
 */
export async function addTransferredEntriesToTarget(targetActor, transferredItems) {
  if (!targetActor || !transferredItems?.length) return;
  const pouch = await ensureComponentPouch(targetActor);
  const pouchId = pouch?.id ?? null;

  // Track accumulated updates on existing items and pending new creates so duplicate stacks merge cleanly
  const pendingQtyByItemId = new Map();
  const updatesById = new Map();
  const pendingCreates = [];

  for (const { itemData, quantity } of transferredItems) {
    const existing =
      targetActor.items.find(i => i.system?.container === pouchId && areComponentsStackCompatible(itemData, i)) ??
      targetActor.items.find(i => areComponentsStackCompatible(itemData, i));

    if (existing) {
      const baseQty = pendingQtyByItemId.has(existing.id)
        ? pendingQtyByItemId.get(existing.id)
        : Math.max(0, Math.floor(Number(existing.system?.quantity ?? 0)));
      const nextQty = baseQty + quantity;
      pendingQtyByItemId.set(existing.id, nextQty);

      const upd = updatesById.get(existing.id) ?? { _id: existing.id };
      upd['system.quantity'] = nextQty;
      if (pouchId && existing.system?.container !== pouchId) {
        upd['system.container'] = pouchId;
      }
      updatesById.set(existing.id, upd);
    } else {
      // Also check if an earlier entry in this same batch already queued an identical create!
      const matchingPending = pendingCreates.find(p => areComponentsStackCompatible(itemData, p));
      if (matchingPending) {
        matchingPending.system.quantity = (matchingPending.system.quantity || 1) + quantity;
      } else {
        const clone = foundry.utils.deepClone(itemData);
        clone.system ??= {};
        clone.system.quantity = quantity;
        if (pouchId) clone.system.container = pouchId;
        pendingCreates.push(clone);
      }
    }
  }

  if (updatesById.size > 0) {
    await targetActor.updateEmbeddedDocuments('Item', [...updatesById.values()]);
  }
  if (pendingCreates.length > 0) {
    await targetActor.createEmbeddedDocuments('Item', pendingCreates);
  }
}

/**
 * Execute full atomic bulk transfer on an authorized client (local dual-owner or active GM).
 */
export async function executeBulkTransferAuthorized(payload) {
  const sourceActor = game.actors.get(payload.sourceActorId);
  const targetActor = game.actors.get(payload.targetActorId);
  if (!sourceActor || !targetActor) return;

  const extracted = await deductEntriesFromSource(sourceActor, payload.entries);
  if (!extracted.length) return;

  await addTransferredEntriesToTarget(targetActor, extracted);

  if (payload.senderUserId === game.user.id) {
    const totalCount = extracted.reduce((sum, e) => sum + e.quantity, 0);
    ui.notifications.info(
      game.i18n.format('PPDC.Notifications.SendSuccess', {
        summary: `${totalCount} component(s)`,
        target: targetActor.name
      })
    );
  }

  if (shouldPostChat()) {
    await postTransferChatCard({
      sourceActor,
      targetActor,
      transferredItems: extracted
    });
  }
}

export async function postTransferChatCard({ sourceActor, targetActor, transferredItems }) {
  const rows = transferredItems.map(({ itemData, quantity }) => {
    const rarity = itemData.flags?.[MODULE_ID]?.rarity || itemData.system?.rarity || 'uncommon';
    return {
      name: itemData.name,
      img: itemData.img || 'icons/svg/item-bag.svg',
      quantity,
      rarity,
      rarityLabel: getRarityLabel(rarity)
    };
  });

  const content = await foundry.applications.handlebars.renderTemplate(
    `modules/${MODULE_ID}/templates/chat/transfer-card.hbs`,
    {
      kicker: game.i18n.localize('PPDC.Chat.TransferKicker'),
      title: `${sourceActor.name} → ${targetActor.name}`,
      body: game.i18n.format('PPDC.Chat.TransferBody', {
        source: sourceActor.name,
        target: targetActor.name
      }),
      items: rows
    }
  );

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: sourceActor }),
    content,
    flags: { [MODULE_ID]: { cardType: 'transfer' } }
  });
}
