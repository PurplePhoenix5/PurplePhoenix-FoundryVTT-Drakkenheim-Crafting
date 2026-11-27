// scripts/engine/crafting.js
// Executes item crafting, Animus Vessel creation (3 -> 1), schematic learning,
// and native dnd5e2-styled chat card posting.

import {
  MODULE_ID,
  SOCKET_NAME,
  RARITY_INDEX,
  SCHEMATIC_PRICES_GP,
  getRarityLabel
} from '../constants.js';
import { getAvailableComponents, ensureComponentPouch } from './inventory.js';
import { evaluateRecipe } from './matcher.js';
import { learnRecipes, isRecipeKnown } from './knowledge.js';

export function shouldPostChat() {
  try {
    return Boolean(game.settings.get(MODULE_ID, 'postChatMessages'));
  } catch (_err) {
    return true;
  }
}

export function getCurrentPartyWorkshop() {
  try {
    return game.settings.get(MODULE_ID, 'partyWorkshop') || 'uncommon';
  } catch (_err) {
    return 'uncommon';
  }
}

/**
 * Check whether current Party Workshop is lower than required workshop (warning-only).
 */
export function getWorkshopWarning(requiredWorkshopRarity) {
  const current = getCurrentPartyWorkshop();
  if (current === 'none') {
    return {
      isWarning: true,
      current,
      required: requiredWorkshopRarity
    };
  }
  const curRank = RARITY_INDEX[current] ?? -1;
  const reqRank = RARITY_INDEX[requiredWorkshopRarity] ?? 0;
  return {
    isWarning: curRank < reqRank,
    current,
    required: requiredWorkshopRarity
  };
}

/**
 * Deduct a batch of `{ actorId, itemId, qty }` entries safely.
 * Items on actors the current user owns are updated locally;
 * items on the Party Group Actor (if user lacks OWNER) are delegated via active GM socket.
 */
export async function consumeComponentBatches(consumptions) {
  // Aggregate by actorId + itemId
  const aggregated = new Map();
  for (const c of consumptions) {
    const key = `${c.actorId}.${c.itemId}`;
    const prev = aggregated.get(key) ?? { actorId: c.actorId, itemId: c.itemId, qty: 0 };
    prev.qty += c.qty ?? 1;
    aggregated.set(key, prev);
  }

  const localOps = [];
  const remoteOps = [];

  for (const entry of aggregated.values()) {
    const actor = game.actors.get(entry.actorId);
    if (!actor) continue;
    if (actor.isOwner) localOps.push(entry);
    else remoteOps.push(entry);
  }

  if (remoteOps.length > 0 && !game.users.activeGM) {
    ui.notifications.warn(game.i18n.localize('PPDC.Notifications.NoActiveGM'));
    return false;
  }

  await executeLocalConsumption(localOps);

  if (remoteOps.length > 0) {
    const activeGM = game.users.activeGM;
    game.socket.emit(SOCKET_NAME, {
      action: 'consumePartyComponents',
      processorUserId: activeGM.id,
      payload: { operations: remoteOps }
    });
  }

  return true;
}

/**
 * Execute component deduction directly on an authorized client (owner or active GM).
 */
export async function executeLocalConsumption(operations) {
  for (const op of operations) {
    const actor = game.actors.get(op.actorId);
    const item = actor?.items?.get(op.itemId);
    if (!item) continue;
    const currentQty = Math.max(1, Math.floor(Number(item.system?.quantity ?? 1)));
    const removeQty = Math.max(1, Math.floor(Number(op.qty ?? 1)));
    if (removeQty >= currentQty) {
      await item.delete();
    } else {
      await item.update({ 'system.quantity': currentQty - removeQty });
    }
  }
}

/**
 * Craft a magic item from a known recipe using the selected (or auto-matched) components.
 */
export async function craftRecipeItem(actor, recipe, { includePartyPool = false, manualSelections = {} } = {}) {
  if (!actor || !recipe) return null;

  const components = getAvailableComponents(actor, includePartyPool);
  const evalResult = evaluateRecipe(recipe, components, manualSelections);
  if (!evalResult.craftable) {
    ui.notifications.warn(
      game.i18n.format('PPDC.Notifications.CraftMissingParts', { item: recipe.name })
    );
    return null;
  }

  // Prepare consumption list
  const consumptions = evalResult.slotResults.map(s => ({
    actorId: s.selectedComponent.actorId,
    itemId: s.selectedComponent.itemId,
    name: s.selectedComponent.name,
    rarityLabel: s.selectedComponent.rarityLabel,
    isPartyPool: s.selectedComponent.isPartyPool,
    qty: 1
  }));

  // Resolve official compendium item first so we don't consume parts if UUID fails
  let itemData = null;
  try {
    const sourceDoc = await fromUuid(recipe.uuid);
    if (sourceDoc) {
      itemData = game.items.fromCompendium(sourceDoc);
    }
  } catch (err) {
    console.warn(`${MODULE_ID} | Could not resolve compendium item ${recipe.uuid}:`, err);
  }

  if (!itemData) {
    // Graceful fallback if compendium pack is missing an SRD entry
    itemData = {
      name: recipe.name,
      type: 'loot',
      img: recipe.img,
      system: { rarity: recipe.rarity, quantity: 1, identified: true }
    };
  } else {
    // Ensure tiered recipes (e.g. Manual of Occult Anatomy (+2), Weapon +2) keep clear name & rarity
    if (recipe.sourcePack === 'srd' || recipe.name.includes('(+')) {
      itemData.name = recipe.name;
      if (itemData.system) itemData.system.rarity = recipe.rarity;
    }
    if (itemData.system && 'identified' in itemData.system) {
      itemData.system.identified = true;
    }
  }

  const consumedOk = await consumeComponentBatches(consumptions);
  if (!consumedOk) return null;

  const created = await actor.createEmbeddedDocuments('Item', [itemData]);
  const craftedItem = created?.[0] ?? null;

  ui.notifications.info(
    game.i18n.format('PPDC.Notifications.CraftSuccess', {
      actor: actor.name,
      item: recipe.name
    })
  );

  if (shouldPostChat()) {
    await postCraftedChatCard({ actor, recipe, craftedItem, consumptions });
  }

  return craftedItem;
}

/**
 * Learn a recipe via Schematic Picker (optionally deducting suggested GP & posting to chat).
 */
export async function learnRecipeFromSchematic(actor, recipe, { postChat = true, deductGold = false } = {}) {
  if (!actor || !recipe) return false;
  if (isRecipeKnown(actor, recipe.id)) {
    ui.notifications.info(
      game.i18n.format('PPDC.Notifications.RecipeAlreadyKnown', {
        actor: actor.name,
        recipe: recipe.name
      })
    );
    return false;
  }

  const price = SCHEMATIC_PRICES_GP[recipe.rarity] ?? 50;
  if (deductGold) {
    const currentGp = Number(actor.system?.currency?.gp ?? 0);
    if (currentGp < price) {
      ui.notifications.warn(
        game.i18n.format('PPDC.Notifications.NotEnoughGold', {
          actor: actor.name,
          price: price.toLocaleString()
        })
      );
      return false;
    }
    await actor.update({ 'system.currency.gp': currentGp - price });
  }

  const added = await learnRecipes(actor, recipe.id, 'schematic');
  if (added.length === 0) return false;

  ui.notifications.info(
    game.i18n.format('PPDC.Notifications.RecipeLearned', {
      actor: actor.name,
      recipe: recipe.name
    })
  );

  if (postChat && shouldPostChat()) {
    await postSimpleRecipeChatCard({
      actor,
      kicker: game.i18n.localize('PPDC.Chat.SchematicKicker'),
      body: game.i18n.format('PPDC.Chat.SchematicBody', { actor: actor.name }),
      recipes: [recipe],
      extraNote: deductGold ? `Paid ${price.toLocaleString()} GP.` : ''
    });
  }

  return true;
}

/**
 * Craft an Empty Animus Vessel by combining 3 components of equal or higher rarity (Appendix D p. 379).
 */
export async function craftAnimusVessel(actor, targetRarity, selectedComponents) {
  if (!actor || !Array.isArray(selectedComponents) || selectedComponents.length !== 3) return null;

  const consumptions = selectedComponents.map(c => ({
    actorId: c.actorId,
    itemId: c.itemId,
    name: c.name,
    qty: 1
  }));

  const ok = await consumeComponentBatches(consumptions);
  if (!ok) return null;

  const pouch = await ensureComponentPouch(actor);
  const rarLabel = getRarityLabel(targetRarity);
  const vesselData = {
    name: `Empty Animus Vessel (${rarLabel})`,
    type: 'loot',
    img: 'icons/commodities/gems/gem-cluster-purple.webp',
    system: {
      description: {
        value: `<p><strong>Animus Vessel (${rarLabel}).</strong> Handcrafted from 3 ${rarLabel} monster components (1 hour, Appendix D p. 379). Ready to contain a harvested Animus of up to ${rarLabel} rarity.</p>`
      },
      quantity: 1,
      weight: { value: 1, units: 'lb' },
      rarity: targetRarity,
      identified: true,
      container: pouch?.id ?? null
    },
    flags: {
      [MODULE_ID]: {
        isAnimusVessel: true,
        vesselRarity: targetRarity
      }
    }
  };

  const created = await actor.createEmbeddedDocuments('Item', [vesselData]);
  ui.notifications.info(
    game.i18n.format('PPDC.Notifications.VesselCreated', {
      actor: actor.name,
      rarity: rarLabel
    })
  );

  if (shouldPostChat()) {
    const content = await foundry.applications.handlebars.renderTemplate(
      `modules/${MODULE_ID}/templates/chat/crafted-item-card.hbs`,
      {
        kicker: 'Animus Vessel Crafted',
        title: vesselData.name,
        img: vesselData.img,
        rarity: targetRarity,
        rarityLabel: rarLabel,
        body: `${actor.name} combined 3 monster components into an Empty Animus Vessel (${rarLabel}).`,
        uuid: null,
        consumptions
      }
    );
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content,
      flags: { [MODULE_ID]: { cardType: 'vessel', actorId: actor.id } }
    });
  }

  return created?.[0] ?? null;
}

/**
 * Post native dnd5e2-styled Chat Card for a crafted magic item.
 */
async function postCraftedChatCard({ actor, recipe, craftedItem, consumptions }) {
  const targetUuid = craftedItem?.uuid || recipe.uuid;
  const content = await foundry.applications.handlebars.renderTemplate(
    `modules/${MODULE_ID}/templates/chat/crafted-item-card.hbs`,
    {
      kicker: game.i18n.localize('PPDC.Chat.CraftedKicker'),
      title: recipe.name,
      img: recipe.img,
      rarity: recipe.rarity,
      rarityLabel: getRarityLabel(recipe.rarity),
      body: game.i18n.format('PPDC.Chat.CraftedBody', { actor: actor.name }),
      uuidLink: targetUuid ? `@UUID[${targetUuid}]{${recipe.name}}` : '',
      consumptions
    }
  );
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content,
    flags: { [MODULE_ID]: { cardType: 'crafted', actorId: actor.id, recipeId: recipe.id } }
  });
}

/**
 * Post native dnd5e2-styled Chat Card for learned / researched / discovered recipes.
 */
export async function postSimpleRecipeChatCard({
  actor,
  kicker,
  title = null,
  body,
  recipes,
  headerImg = null,
  headerRarity = null,
  extraNote = '',
  cardType = 'recipe'
}) {
  const primary = recipes[0];
  const content = await foundry.applications.handlebars.renderTemplate(
    `modules/${MODULE_ID}/templates/chat/recipe-card.hbs`,
    {
      kicker,
      title: title || (recipes.length === 1 ? primary.name : `${recipes.length} Recipes Discovered`),
      img: headerImg || primary?.img || 'icons/svg/book.svg',
      rarity: headerRarity || primary?.rarity || 'rare',
      body,
      extraNote,
      actorId: actor.id,
      recipes: recipes.map(r => ({
        id: r.id,
        name: r.name,
        img: r.img,
        uuid: r.uuid,
        uuidLink: `@UUID[${r.uuid}]{${r.name}}`,
        rarity: r.rarity,
        rarityLabel: getRarityLabel(r.rarity)
      }))
    }
  );

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content,
    flags: {
      [MODULE_ID]: {
        cardType,
        actorId: actor.id,
        recipeIds: recipes.map(r => r.id)
      }
    }
  });
}
