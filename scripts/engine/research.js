// scripts/engine/research.js
// Implements strict-by-book Appendix D (p. 378) Research & Instant Discovery:
// 1. When a character researches a component:
//    - If the character (+ optional Party Pool) already holds ALL components required for one or more
//      unknown recipes that use this component -> INSTANT DISCOVERY triggers immediately, unlocking ALL
//      matching complete recipes in ONE bundled Popup + ONE bundled dnd5e2 Chat Card.
//    - Otherwise -> opens the GM Research Decision Popup (locally if GM, via socket to activeGM if player)
//      showing all matching unknown recipes + a "Pick Random" button.
// 2. Automatically tracks Long Rest research slots (max(1, INT mod)), reset via dnd5e.restCompleted.

import { MODULE_ID, SOCKET_NAME, RARITY_INDEX } from '../constants.js';
import { getRecipeById } from '../data/recipes.js';
import { getAvailableComponents } from './inventory.js';
import { componentMatchesAnySlotOfRecipe, evaluateRecipe } from './matcher.js';
import {
  getUnknownRecipes,
  getResearchSlotState,
  consumeResearchSlot,
  learnRecipes
} from './knowledge.js';
import { shouldPostChat, postSimpleRecipeChatCard } from './crafting.js';
import { openInstantDiscoveryPopup } from '../apps/discovery-popup.js';
import { openGMResearchDialog } from '../apps/gm-research-dialog.js';

/**
 * Find all unknown recipes that use `component`, along with their current completion status.
 * @param {Actor} actor
 * @param {object} component Normalized component from inventory.js
 * @param {boolean} includePartyPool
 */
export function evaluateResearchCandidates(actor, component, includePartyPool = false) {
  const unknown = getUnknownRecipes(actor);
  const pool = getAvailableComponents(actor, includePartyPool);

  const allMatching = [];
  for (const recipe of unknown) {
    if (!componentMatchesAnySlotOfRecipe(component, recipe)) continue;
    const evaluation = evaluateRecipe(recipe, pool);
    allMatching.push({ recipe, evaluation });
  }

  // Sort: highest completion ratio first, then MoD before SRD, then rarity, then name
  allMatching.sort((a, b) => {
    const ratioA = a.evaluation.totalSlots ? a.evaluation.matchedCount / a.evaluation.totalSlots : 0;
    const ratioB = b.evaluation.totalSlots ? b.evaluation.matchedCount / b.evaluation.totalSlots : 0;
    if (ratioB !== ratioA) return ratioB - ratioA;
    if (a.recipe.sourcePack !== b.recipe.sourcePack) return a.recipe.sourcePack === 'mod' ? -1 : 1;
    const rDiff = (RARITY_INDEX[b.recipe.rarity] ?? 0) - (RARITY_INDEX[a.recipe.rarity] ?? 0);
    if (rDiff !== 0) return rDiff;
    return a.recipe.name.localeCompare(b.recipe.name);
  });

  const instantDiscoveries = allMatching.filter(m => m.evaluation.craftable);
  return { allMatching, instantDiscoveries };
}

/**
 * Start researching a component for `actor`.
 */
export async function initiateComponentResearch(actor, component, { includePartyPool = false } = {}) {
  if (!actor || !component) return false;

  const slotState = getResearchSlotState(actor);
  if (slotState.remaining <= 0) {
    ui.notifications.warn(
      game.i18n.format('PPDC.Notifications.NoResearchSlots', { actor: actor.name })
    );
    return false;
  }

  const { allMatching, instantDiscoveries } = evaluateResearchCandidates(actor, component, includePartyPool);

  if (allMatching.length === 0) {
    ui.notifications.info(
      game.i18n.format('PPDC.Notifications.NoMatchingUnknown', { component: component.name })
    );
    return false;
  }

  // =========================================================================
  // CASE A: INSTANT DISCOVERY (Appendix D p. 378 — triggered strictly on Research!)
  // =========================================================================
  if (instantDiscoveries.length > 0) {
    const discoveredRecipes = instantDiscoveries.map(d => d.recipe);
    const addedIds = await learnRecipes(
      actor,
      discoveredRecipes.map(r => r.id),
      'instantDiscovery',
      { studiedComponent: component.name }
    );
    await consumeResearchSlot(actor);

    const unlockedEntries = instantDiscoveries.filter(d => addedIds.includes(d.recipe.id));
    const finalEntries = unlockedEntries.length ? unlockedEntries : instantDiscoveries;
    const names = finalEntries.map(d => d.recipe.name).join(', ');

    ui.notifications.info(
      game.i18n.format('PPDC.Notifications.InstantDiscoveryToast', { recipes: names })
    );

    // Show bundled Instant Discovery popup on this client
    openInstantDiscoveryPopup({
      actor,
      studiedComponent: component,
      discoveries: finalEntries
    });

    // Post ONE bundled native dnd5e2 Chat Card
    if (shouldPostChat()) {
      await postSimpleRecipeChatCard({
        actor,
        kicker: game.i18n.localize('PPDC.Chat.InstantDiscoveryKicker'),
        title: game.i18n.format('PPDC.Chat.InstantDiscoveryTitle', { count: finalEntries.length }),
        body: game.i18n.format('PPDC.Chat.InstantDiscoveryBody', {
          component: `${component.name} (${component.rarityLabel})`,
          actor: actor.name
        }),
        recipes: finalEntries.map(d => d.recipe),
        headerImg: component.img,
        headerRarity: component.rarity,
        cardType: 'instantDiscovery'
      });
    }

    return true;
  }

  // =========================================================================
  // CASE B: STANDARD RESEARCH -> GM DECISION POPUP (with Pick Random)
  // =========================================================================
  const requestPayload = {
    actorId: actor.id,
    actorName: actor.name,
    requesterUserId: game.user.id,
    component: {
      name: component.name,
      img: component.img,
      rarity: component.rarity,
      rarityLabel: component.rarityLabel,
      category: component.category,
      categoryLabel: component.categoryLabel,
      sourceMonster: component.sourceMonster
    },
    candidates: allMatching.map(m => ({
      recipeId: m.recipe.id,
      matchedCount: m.evaluation.matchedCount,
      totalSlots: m.evaluation.totalSlots
    }))
  };

  if (game.user.isGM) {
    openGMResearchDialog(requestPayload);
    return true;
  }

  const activeGM = game.users.activeGM;
  if (!activeGM) {
    ui.notifications.warn(game.i18n.localize('PPDC.Notifications.NoActiveGM'));
    return false;
  }

  game.socket.emit(SOCKET_NAME, {
    action: 'researchRequest',
    processorUserId: activeGM.id,
    payload: requestPayload
  });

  ui.notifications.info(
    game.i18n.format('PPDC.Notifications.ResearchSentToGM', { component: component.name })
  );
  return true;
}

/**
 * Executed on the GM client once the GM picks a recipe (or clicks Pick Random).
 */
export async function resolveGMResearchGrant({ actorId, recipeId, component, requesterUserId }) {
  const actor = game.actors.get(actorId);
  const recipe = getRecipeById(recipeId);
  if (!actor || !recipe) return false;

  const added = await learnRecipes(actor, recipe.id, 'research', {
    studiedComponent: component?.name || ''
  });
  await consumeResearchSlot(actor);

  const msg = game.i18n.format('PPDC.Notifications.ResearchGranted', {
    actor: actor.name,
    component: component?.name || 'component',
    recipe: recipe.name
  });
  ui.notifications.info(msg);

  if (shouldPostChat()) {
    await postSimpleRecipeChatCard({
      actor,
      kicker: game.i18n.localize('PPDC.Chat.ResearchKicker'),
      body: game.i18n.format('PPDC.Chat.ResearchBody', {
        component: `${component?.name || 'a component'} (${component?.rarityLabel || ''})`.trim(),
        actor: actor.name
      }),
      recipes: [recipe],
      headerImg: recipe.img,
      headerRarity: recipe.rarity,
      cardType: 'research'
    });
  }

  // Notify requesting player via socket if remote
  if (requesterUserId && requesterUserId !== game.user.id) {
    game.socket.emit(SOCKET_NAME, {
      action: 'researchResolved',
      targetUserId: requesterUserId,
      payload: {
        actorId: actor.id,
        recipeId: recipe.id,
        recipeName: recipe.name,
        componentName: component?.name || ''
      }
    });
  }

  return added.length > 0;
}
