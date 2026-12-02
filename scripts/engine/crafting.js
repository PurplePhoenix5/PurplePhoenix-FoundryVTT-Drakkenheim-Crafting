// scripts/engine/crafting.js
// Executes item crafting (including full dnd5e v6 Enchantment Templates, Spell Scrolls, & Variants),
// Animus Vessel creation (3 -> 1), schematic learning & party sharing, downtime market price rolls,
// batched document updates, and native dnd5e2-styled chat cards.

import {
  MODULE_ID,
  SOCKET_NAME,
  RARITY_INDEX,
  SCHEMATIC_PRICES_GP,
  COMPONENT_ROLL_FORMULAS,
  CREATURE_TYPE_PRICE_MULT,
  formatUuidLink,
  getRarityLabel
} from '../constants.js';
import {
  getAvailableComponents,
  ensureComponentPouch,
  deductActorCurrencyGp,
  getComponentMetadata
} from './inventory.js';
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
 * Deduct a batch of `{ actorId, itemId, qty }` entries safely using batched EmbeddedDocument writes.
 */
export async function consumeComponentBatches(consumptions) {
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
 * Execute component deduction directly on an authorized client using ONE batched delete + ONE batched update per actor!
 */
export async function executeLocalConsumption(operations) {
  if (!operations?.length) return;
  const byActor = new Map();

  for (const op of operations) {
    if (!op?.actorId || !op?.itemId) continue;
    if (!byActor.has(op.actorId)) byActor.set(op.actorId, []);
    byActor.get(op.actorId).push(op);
  }

  for (const [actorId, ops] of byActor.entries()) {
    const actor = game.actors.get(actorId);
    if (!actor) continue;
    const deleteIds = [];
    const updates = [];

    for (const op of ops) {
      const item = actor.items?.get(op.itemId);
      if (!item) continue;
      const currentQty = Math.max(1, Math.floor(Number(item.system?.quantity ?? 1)));
      const removeQty = Math.max(1, Math.floor(Number(op.qty ?? 1)));
      if (removeQty >= currentQty) {
        deleteIds.push(item.id);
      } else {
        updates.push({ _id: item.id, 'system.quantity': currentQty - removeQty });
      }
    }

    if (deleteIds.length > 0) {
      await actor.deleteEmbeddedDocuments('Item', deleteIds);
    }
    if (updates.length > 0) {
      await actor.updateEmbeddedDocuments('Item', updates);
    }
  }
}

/**
 * Prepare or apply a customized template/variant item onto `actor` after components are verified.
 * Supports:
 * - 'enchant' & 'giantFemur': dnd5e v6 native `EnchantActivity#applyEnchantment` onto Inventory or Workshop SRD base item!
 * - 'spellScroll': dnd5e v6 native `Item.implementation.createScrollFromSpell(spell)`!
 * - 'resistancePotion': filters Potion of Resistance down to the chosen damage type!
 * - 'manualOccult': configures Manual of Occult Anatomy (+1/+2/+3) for the chosen creature type!
 * - 'monstrousMask': records the bound Monstrosity form on Mask of Monstrous Forms!
 */
async function createCraftedItemOnActor(actor, recipe, sourceDoc, customization = null) {
  const tpl = recipe.templateConfig;

  // 1. SPELL SCROLL (Cantrip - 9th Level)
  if (tpl?.kind === 'spellScroll' && customization?.spellUuid) {
    const spellDoc = await fromUuid(customization.spellUuid);
    if (spellDoc && typeof Item.implementation?.createScrollFromSpell === 'function') {
      const scrollObj = await Item.implementation.createScrollFromSpell(spellDoc, {
        identified: true
      });
      if (scrollObj) {
        const raw = scrollObj instanceof Item ? scrollObj.toObject() : foundry.utils.deepClone(scrollObj);
        raw.system ??= {};
        raw.system.rarity = recipe.rarity;
        raw.system.identified = true;
        const created = await actor.createEmbeddedDocuments('Item', [raw]);
        return created?.[0] ?? null;
      }
    }
  }

  // 2. ENCHANTMENT TEMPLATES (Weapons, Armor, Shields, Instruments, Ammunition, Giant Femur Club)
  if ((tpl?.kind === 'enchant' || tpl?.kind === 'giantFemur') && sourceDoc && customization) {
    const profileId = customization.profileId || tpl.profileId;
    let targetItem = null;

    if (customization.baseSource === 'inventory' && customization.inventoryItemId) {
      const existing = actor.items.get(customization.inventoryItemId);
      if (existing) {
        const curQty = Math.max(1, Math.floor(Number(existing.system?.quantity ?? 1)));
        const isAmmo = existing.type === 'consumable' && existing.system?.type?.value === 'ammo';
        const takeQty = isAmmo ? Math.min(curQty, 20) : 1;

        if (curQty > takeQty) {
          await existing.update({ 'system.quantity': curQty - takeQty });
          const splitData = existing.toObject();
          delete splitData._id;
          splitData.system.quantity = takeQty;
          const created = await actor.createEmbeddedDocuments('Item', [splitData]);
          targetItem = created?.[0] ?? null;
        } else {
          targetItem = existing;
        }
      }
    } else if (customization.baseUuid) {
      const baseCompDoc = await fromUuid(customization.baseUuid);
      if (baseCompDoc) {
        const baseData = game.items.fromCompendium(baseCompDoc);
        baseData.system ??= {};
        baseData.system.identified = true;
        if (baseData.type === 'consumable' && baseData.system?.type?.value === 'ammo') {
          baseData.system.quantity = 20;
        } else {
          baseData.system.quantity = 1;
        }
        const created = await actor.createEmbeddedDocuments('Item', [baseData]);
        targetItem = created?.[0] ?? null;
      }
    }

    if (targetItem) {
      const activities = sourceDoc.system?.activities;
      const enchantActivity = activities?.find
        ? activities.find(a => a.type === 'enchant')
        : Object.values(activities || {}).find(a => a?.type === 'enchant');

      if (enchantActivity && typeof enchantActivity.applyEnchantment === 'function' && profileId) {
        await enchantActivity.applyEnchantment(profileId, targetItem, { strict: false });
      }
      // Guarantee exact recipe rarity (e.g. Monster Hunter's Weapon +1 = Uncommon) & identified status
      const postUpdates = { 'system.identified': true };
      if (recipe.rarity) postUpdates['system.rarity'] = recipe.rarity;
      await targetItem.update(postUpdates);
      return targetItem;
    }
  }

  // 3. POTION OF RESISTANCE (10 Damage Types)
  if (tpl?.kind === 'resistancePotion' && sourceDoc && customization?.damageType) {
    const itemData = game.items.fromCompendium(sourceDoc);
    const dmgKey = customization.damageType.toLowerCase();
    const dmgLabel = customization.damageLabel || (dmgKey.charAt(0).toUpperCase() + dmgKey.slice(1));
    itemData.name = `Potion of ${dmgLabel} Resistance`;
    itemData.system ??= {};
    itemData.system.rarity = recipe.rarity;
    itemData.system.identified = true;

    if (Array.isArray(itemData.effects)) {
      const matchingEffects = itemData.effects.filter(e =>
        (e.name || '').toLowerCase().includes(dmgKey) ||
        (e.system?.changes || []).some(ch => String(ch.value).toLowerCase() === dmgKey)
      );
      if (matchingEffects.length > 0) {
        const keepIds = new Set(matchingEffects.map(e => e._id));
        itemData.effects = matchingEffects;
        for (const act of Object.values(itemData.system.activities || {})) {
          if (Array.isArray(act.effects)) {
            act.effects = act.effects.filter(ref => keepIds.has(ref._id));
          }
        }
      }
    }

    const created = await actor.createEmbeddedDocuments('Item', [itemData]);
    return created?.[0] ?? null;
  }

  // 4. MANUAL OF OCCULT ANATOMY (+1 / +2 / +3 + Studied Creature Type)
  if (tpl?.kind === 'manualOccult' && sourceDoc) {
    const itemData = game.items.fromCompendium(sourceDoc);
    const bonus = tpl.bonus || 1;
    const cLabel = customization?.creatureTypeLabel || 'Monsters';
    itemData.name = `Manual of Occult Anatomy: ${cLabel} (+${bonus})`;
    itemData.system ??= {};
    itemData.system.rarity = recipe.rarity;
    itemData.system.identified = true;
    itemData.system.attunement = 'required';

    // Remove the template 'enchant' activity and keep ONLY the matching +bonus base ActiveEffect
    if (itemData.system.activities) {
      for (const [actId, act] of Object.entries(itemData.system.activities)) {
        if (act?.type === 'enchant') delete itemData.system.activities[actId];
      }
    }
    if (Array.isArray(itemData.effects)) {
      itemData.effects = itemData.effects.filter(
        e => e.type !== 'enchantment' && (e.name || '').includes(`+${bonus}`)
      );
      for (const eff of itemData.effects) {
        eff.disabled = false;
        eff.transfer = true;
      }
    }
    const prefix = `<p><strong>Studied Creature Type:</strong> ${foundry.utils.escapeHTML(cLabel)} (+${bonus} bonus)</p>`;
    itemData.system.description = {
      value: `${prefix}${itemData.system.description?.value || ''}`
    };

    const created = await actor.createEmbeddedDocuments('Item', [itemData]);
    return created?.[0] ?? null;
  }

  // 5. MASK OF MONSTROUS FORMS (Monstrosity Skull Form)
  if (tpl?.kind === 'monstrousMask' && sourceDoc) {
    const itemData = game.items.fromCompendium(sourceDoc);
    const formName = (customization?.monstrosityForm || '').trim();
    if (formName) {
      itemData.name = `Mask of Monstrous Forms (${formName})`;
      const prefix = `<p><strong>Bound Monstrosity Form:</strong> ${foundry.utils.escapeHTML(formName)}</p>`;
      itemData.system ??= {};
      itemData.system.description = {
        value: `${prefix}${itemData.system.description?.value || ''}`
      };
    }
    itemData.system ??= {};
    itemData.system.identified = true;
    const created = await actor.createEmbeddedDocuments('Item', [itemData]);
    return created?.[0] ?? null;
  }

  // 6. STANDARD FIXED ITEM
  let itemData = null;
  if (sourceDoc) {
    itemData = game.items.fromCompendium(sourceDoc);
    if (recipe.sourcePack === 'srd' || recipe.name.includes('(+')) {
      itemData.name = recipe.name;
      if (itemData.system) itemData.system.rarity = recipe.rarity;
    }
    if (itemData.system && 'identified' in itemData.system) {
      itemData.system.identified = true;
    }
  } else {
    itemData = {
      name: recipe.name,
      type: 'loot',
      img: recipe.img,
      system: { rarity: recipe.rarity, quantity: 1, identified: true }
    };
  }

  const created = await actor.createEmbeddedDocuments('Item', [itemData]);
  return created?.[0] ?? null;
}

/**
 * Craft a magic item from a known recipe using the selected (or auto-matched) components.
 * If the recipe is a Magic Item Template / Variant and `customization` is not yet provided,
 * automatically opens `CraftCustomizationDialog` first (as requested by the user) before consuming parts!
 */
export async function craftRecipeItem(
  actor,
  recipe,
  { includePartyPool = false, manualSelections = {}, customization = null } = {}
) {
  if (!actor || !recipe) return null;

  const components = getAvailableComponents(actor, includePartyPool);
  const evalResult = evaluateRecipe(recipe, components, manualSelections);
  if (!evalResult.craftable) {
    ui.notifications.warn(
      game.i18n.format('PPDC.Notifications.CraftMissingParts', { item: recipe.name })
    );
    return null;
  }

  // Open dedicated Craft Customization Window for all 32 Template / Variant recipes before consuming components!
  if (recipe.templateConfig && !customization) {
    const { openCraftCustomizationDialog } = await import('../apps/craft-customization-dialog.js');
    openCraftCustomizationDialog({
      actor,
      recipe,
      evaluation: evalResult,
      includePartyPool,
      manualSelections
    });
    return null;
  }

  const consumptions = evalResult.slotResults.map(s => ({
    actorId: s.selectedComponent.actorId,
    itemId: s.selectedComponent.itemId,
    name: s.selectedComponent.name,
    rarityLabel: s.selectedComponent.rarityLabel,
    isPartyPool: s.selectedComponent.isPartyPool,
    qty: 1
  }));

  let sourceDoc = null;
  try {
    sourceDoc = await fromUuid(recipe.uuid);
  } catch (err) {
    console.warn(`${MODULE_ID} | Could not resolve compendium item ${recipe.uuid}:`, err);
  }

  const consumedOk = await consumeComponentBatches(consumptions);
  if (!consumedOk) return null;

  const craftedItem = await createCraftedItemOnActor(actor, recipe, sourceDoc, customization);
  const finalItemName = craftedItem?.name || recipe.name;

  ui.notifications.info(
    game.i18n.format('PPDC.Notifications.CraftSuccess', {
      actor: actor.name,
      item: finalItemName
    })
  );

  if (shouldPostChat()) {
    await postCraftedChatCard({ actor, recipe, craftedItem, consumptions });
  }

  return craftedItem;
}

/**
 * Learn a recipe via Schematic Picker (optionally deducting suggested GP across all coin denominations).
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
    const paid = await deductActorCurrencyGp(actor, price);
    if (!paid) {
      ui.notifications.warn(
        game.i18n.format('PPDC.Notifications.NotEnoughGold', {
          actor: actor.name,
          price: price.toLocaleString()
        })
      );
      return false;
    }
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
 * Share a known recipe with one or more party member actors (executes locally for owned actors, via GM socket for others).
 */
export async function shareRecipeWithParty(sourceActor, recipe, targetActorIds) {
  if (!recipe || !Array.isArray(targetActorIds) || !targetActorIds.length) return false;
  const localTargets = [];
  const remoteTargetIds = [];

  for (const id of targetActorIds) {
    const target = game.actors.get(id);
    if (!target || target.type !== 'character') continue;
    if (isRecipeKnown(target, recipe.id)) continue;
    if (target.isOwner) localTargets.push(target);
    else remoteTargetIds.push(target.id);
  }

  if (remoteTargetIds.length > 0 && !game.users.activeGM) {
    ui.notifications.warn(game.i18n.localize('PPDC.Notifications.NoActiveGM'));
    return false;
  }

  const sharedNames = [];
  for (const t of localTargets) {
    const added = await learnRecipes(t, recipe.id, 'schematic', {
      sharedBy: sourceActor?.name || game.user.name
    });
    if (added.length) sharedNames.push(t.name);
  }

  if (remoteTargetIds.length > 0) {
    for (const id of remoteTargetIds) {
      const a = game.actors.get(id);
      if (a) sharedNames.push(a.name);
    }
    game.socket.emit(SOCKET_NAME, {
      action: 'shareRecipeWithActors',
      processorUserId: game.users.activeGM.id,
      payload: {
        recipeId: recipe.id,
        targetActorIds: remoteTargetIds,
        sharedBy: sourceActor?.name || game.user.name
      }
    });
  }

  if (!sharedNames.length) {
    ui.notifications.info(`All party members already know ${recipe.name}.`);
    return false;
  }

  ui.notifications.info(`Shared ${recipe.name} with ${sharedNames.join(', ')}.`);
  if (shouldPostChat() && sourceActor) {
    await postSimpleRecipeChatCard({
      actor: sourceActor,
      kicker: 'Schematic Shared',
      body: `${sourceActor.name} shared the crafting schematic with ${sharedNames.join(', ')}:`,
      recipes: [recipe]
    });
  }
  return true;
}

/**
 * Roll the official Downtime Component Market Value (Appendix D, p. 380) and post a native chat card.
 * @param {Item|object} itemOrComp Either a Foundry Item or normalized component descriptor
 */
export async function rollComponentMarketPrice(itemOrComp) {
  const item = itemOrComp?.item ?? itemOrComp;
  const meta = itemOrComp?.isComponent ? itemOrComp : getComponentMetadata(item);
  if (!meta) return null;

  const name = itemOrComp?.name || item?.name || 'Monster Component';
  const img = itemOrComp?.img || item?.img || 'icons/svg/item-bag.svg';
  const rarity = meta.rarity || 'uncommon';
  const rarityLabel = getRarityLabel(rarity);
  const cType = (meta.creatureType || '').toLowerCase();
  const cTypeLabel = cType ? cType.charAt(0).toUpperCase() + cType.slice(1) : 'Standard';
  const mult = CREATURE_TYPE_PRICE_MULT[cType] ?? 1;
  const sourceCr = meta.sourceCr;

  // CR 21+ Priceless rule (Appendix D p. 380)
  if (sourceCr !== null && sourceCr !== undefined && Number(sourceCr) >= 21) {
    const content = await foundry.applications.handlebars.renderTemplate(
      `modules/${MODULE_ID}/templates/chat/crafted-item-card.hbs`,
      {
        kicker: 'Downtime Market Appraisal (p. 380)',
        title: `${name} — Priceless`,
        img,
        rarity,
        rarityLabel,
        body: `CR ${sourceCr} Legendary Component (${cTypeLabel}): Considered Priceless under Appendix D (requires epic buyers or planar trade).`,
        uuidLink: item?.uuid ? formatUuidLink(item.uuid, name) : '',
        consumptions: []
      }
    );
    await ChatMessage.create({ content });
    return null;
  }

  const spec = COMPONENT_ROLL_FORMULAS[rarity] || COMPONENT_ROLL_FORMULAS.uncommon;
  const effectiveMult = Math.round(spec.baseMult * mult);
  const formula = `${spec.dice} * ${effectiveMult}`;
  const roll = await new Roll(formula).evaluate();

  const daysHint = sourceCr !== null && sourceCr !== undefined
    ? ` • Buyer search time: ~${Math.max(1, Math.ceil(Number(sourceCr)))} day(s)`
    : '';
  const multHint = mult > 1 ? ` (includes ×${mult} ${cTypeLabel} multiplier)` : '';

  await roll.toMessage({
    speaker: ChatMessage.getSpeaker({ actor: item?.actor }),
    flavor: `<strong>Market Appraisal — ${foundry.utils.escapeHTML(name)}</strong><br/><span style="font-size:11.5px;opacity:0.85;">${rarityLabel} Component${multHint} → <strong>${roll.total.toLocaleString()} GP</strong>${daysHint}</span>`
  });

  return roll.total;
}

/**
 * Craft an Empty Animus Vessel by combining 3 non-Animus components of equal or higher rarity (Appendix D p. 379).
 */
export async function craftAnimusVessel(actor, targetRarity, selectedComponents) {
  if (!actor || !Array.isArray(selectedComponents) || selectedComponents.length !== 3) return null;
  if (selectedComponents.some(c => c.category === 'animus')) {
    ui.notifications.warn('Animus components cannot be consumed to create an Empty Animus Vessel (Appendix D, p. 379).');
    return null;
  }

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
  const vesselItem = created?.[0] ?? null;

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
        uuidLink: vesselItem?.uuid ? formatUuidLink(vesselItem.uuid, vesselData.name) : '',
        consumptions
      }
    );
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content,
      flags: { [MODULE_ID]: { cardType: 'vessel', actorId: actor.id } }
    });
  }

  return vesselItem;
}

/**
 * Post native dnd5e2-styled Chat Card for a crafted magic item.
 */
async function postCraftedChatCard({ actor, recipe, craftedItem, consumptions }) {
  const targetUuid = craftedItem?.uuid || recipe.uuid;
  const displayName = craftedItem?.name || recipe.name;
  const displayImg = craftedItem?.img || recipe.img;
  const content = await foundry.applications.handlebars.renderTemplate(
    `modules/${MODULE_ID}/templates/chat/crafted-item-card.hbs`,
    {
      kicker: game.i18n.localize('PPDC.Chat.CraftedKicker'),
      title: displayName,
      img: displayImg,
      rarity: recipe.rarity,
      rarityLabel: getRarityLabel(recipe.rarity),
      body: game.i18n.format('PPDC.Chat.CraftedBody', { actor: actor.name }),
      uuidLink: targetUuid ? formatUuidLink(targetUuid, displayName) : '',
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
        uuidLink: formatUuidLink(r.uuid, r.name),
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
