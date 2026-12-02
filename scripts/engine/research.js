// scripts/engine/research.js
// Implements strict-by-book Appendix D (p. 378) Research & Instant Discovery:
// 1. When a character researches a component:
//    - If the character (+ optional Party Pool) already holds ALL components required for one or more
//      unknown recipes that use this component -> INSTANT DISCOVERY triggers immediately, unlocking ALL
//      matching complete recipes in ONE bundled Popup + ONE bundled dnd5e2 Chat Card.
//    - Otherwise -> reserves a pending research lock (preventing double-click / multi-popup slot exploits!)
//      and opens the GM Research Decision Popup (locally if GM, via socket to activeGM if player)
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
 * Per-actor in-flight GM research requests so players cannot double-click Research
 * to open multiple GM dialogs or exceed their INT slot budget while awaiting GM approval.
 * Map<actorId, Map<requestId, { componentKey: string, componentName: string, createdAt: number }>>
 */
const PENDING_RESEARCH = new Map();

export function getPendingResearchCount(actorId) {
  if (!actorId) return 0;
  const map = PENDING_RESEARCH.get(actorId);
  if (!map) return 0;
  // Auto-expire stale entries older than 10 minutes
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [reqId, info] of map.entries()) {
    if (info.createdAt < cutoff) map.delete(reqId);
  }
  return map.size;
}

export function isComponentResearchPending(actorId, componentKey) {
  if (!actorId || !componentKey) return false;
  getPendingResearchCount(actorId);
  const map = PENDING_RESEARCH.get(actorId);
  if (!map) return false;
  for (const info of map.values()) {
    if (info.componentKey === componentKey) return true;
  }
  return false;
}

export function addPendingResearch(actorId, requestId, componentKey, componentName) {
  if (!actorId || !requestId) return;
  let map = PENDING_RESEARCH.get(actorId);
  if (!map) {
    map = new Map();
    PENDING_RESEARCH.set(actorId, map);
  }
  map.set(requestId, {
    componentKey,
    componentName,
    createdAt: Date.now()
  });
}

export function clearPendingResearch(actorId, requestId = null) {
  if (!actorId) return;
  const map = PENDING_RESEARCH.get(actorId);
  if (!map) return;
  if (!requestId) {
    PENDING_RESEARCH.delete(actorId);
    return;
  }
  map.delete(requestId);
  if (map.size === 0) PENDING_RESEARCH.delete(actorId);
}

/**
 * Find all unknown recipes that use `component`, along with their current completion status.
 * @param {Actor} actor
 * @param {object} component Normalized component from inventory.js
 * @param {boolean} includePartyPool
 * @param {Array<object>|null} [preloadedPool=null]
 * @param {Array<object>|null} [preloadedUnknown=null]
 */
export function evaluateResearchCandidates(
  actor,
  component,
  includePartyPool = false,
  preloadedPool = null,
  preloadedUnknown = null
) {
  const unknown = preloadedUnknown ?? getUnknownRecipes(actor);
  const pool = preloadedPool ?? getAvailableComponents(actor, includePartyPool);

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
  const pendingCount = getPendingResearchCount(actor.id);
  if (slotState.remaining - pendingCount <= 0) {
    ui.notifications.warn(
      pendingCount > 0
        ? `Awaiting GM decision on ${pendingCount} pending research request(s) for ${actor.name}.`
        : game.i18n.format('PPDC.Notifications.NoResearchSlots', { actor: actor.name })
    );
    return false;
  }

  if (isComponentResearchPending(actor.id, component.key)) {
    ui.notifications.info(`Research for ${component.name} is already awaiting GM decision.`);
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

    openInstantDiscoveryPopup({
      actor,
      studiedComponent: component,
      discoveries: finalEntries
    });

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
  // CASE B: STANDARD RESEARCH -> GM DECISION POPUP (with Pick Random & Pending Lock)
  // =========================================================================
  const requestId = foundry.utils.randomID(12);
  const requestPayload = {
    requestId,
    actorId: actor.id,
    actorName: actor.name,
    requesterUserId: game.user.id,
    component: {
      key: component.key,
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
    addPendingResearch(actor.id, requestId, component.key, component.name);
    openGMResearchDialog(requestPayload);
    return true;
  }

  const activeGM = game.users.activeGM;
  if (!activeGM) {
    ui.notifications.warn(game.i18n.localize('PPDC.Notifications.NoActiveGM'));
    return false;
  }

  addPendingResearch(actor.id, requestId, component.key, component.name);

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
export async function resolveGMResearchGrant({ requestId, actorId, recipeId, component, requesterUserId }) {
  clearPendingResearch(actorId, requestId);

  const actor = game.actors.get(actorId);
  const recipe = getRecipeById(recipeId);
  if (!actor || !recipe) return false;

  // Guard against exceeding research slot limit if multiple requests raced
  const slotState = getResearchSlotState(actor);
  if (slotState.remaining <= 0) {
    ui.notifications.warn(
      game.i18n.format('PPDC.Notifications.NoResearchSlots', { actor: actor.name })
    );
    if (requesterUserId && requesterUserId !== game.user.id) {
      game.socket.emit(SOCKET_NAME, {
        action: 'researchCancelled',
        targetUserId: requesterUserId,
        payload: { requestId, actorId, componentName: component?.name || '' }
      });
    }
    return false;
  }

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

  if (requesterUserId && requesterUserId !== game.user.id) {
    game.socket.emit(SOCKET_NAME, {
      action: 'researchResolved',
      targetUserId: requesterUserId,
      payload: {
        requestId,
        actorId: actor.id,
        recipeId: recipe.id,
        recipeName: recipe.name,
        componentName: component?.name || ''
      }
    });
  }

  return added.length > 0;
}

/**
 * Executed on the GM client if the GM closes the Research dialog without granting a recipe,
 * releasing the player's pending research slot lock.
 */
export async function cancelGMResearchRequest({ requestId, actorId, component, requesterUserId } = {}) {
  clearPendingResearch(actorId, requestId);
  if (requesterUserId && requesterUserId !== game.user.id) {
    game.socket.emit(SOCKET_NAME, {
      action: 'researchCancelled',
      targetUserId: requesterUserId,
      payload: {
        requestId,
        actorId,
        componentName: component?.name || 'component'
      }
    });
  } else {
    const { refreshOpenCraftingUIs } = await import('../apps/crafting-window.js');
    refreshOpenCraftingUIs(actorId);
  }
}
