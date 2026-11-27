// scripts/engine/knowledge.js
// Manages character recipe knowledge (learned schematics, research, instant discovery),
// automatic Tool Proficiency basic recipes (Appendix D p. 378), Long Rest research slots,
// and per-actor Party Pool toggle preference.

import { MODULE_ID, TOOL_BASIC_RECIPES } from '../constants.js';
import { RECIPES } from '../data/recipes.js';

/**
 * Return the map of recipes granted dynamically by the actor's dnd5e tool proficiencies.
 * @param {Actor} actor
 * @returns {Map<string, string[]>} recipeId -> array of tool labels granting it
 */
export function getToolGrantedRecipes(actor) {
  const granted = new Map();
  const tools = actor?.system?.tools;
  if (!tools || typeof tools !== 'object') return granted;

  for (const [toolKey, entry] of Object.entries(tools)) {
    const profLevel = Number(entry?.value ?? entry?.prof?.multiplier ?? 0);
    if (profLevel < 1) continue; // Only proficient (1) or expertise (2)

    const config = TOOL_BASIC_RECIPES[toolKey];
    if (!config) continue;

    for (const recipeId of config.recipes) {
      if (!granted.has(recipeId)) granted.set(recipeId, []);
      granted.get(recipeId).push(config.label);
    }
  }
  return granted;
}

/**
 * Return the actor's active proficient artisan tools (that grant Basic Recipes).
 * @param {Actor} actor
 * @returns {Array<{ key: string, label: string }>}
 */
export function getActorCraftingTools(actor) {
  const list = [];
  const tools = actor?.system?.tools;
  if (!tools || typeof tools !== 'object') return list;
  for (const [toolKey, entry] of Object.entries(tools)) {
    const profLevel = Number(entry?.value ?? entry?.prof?.multiplier ?? 0);
    if (profLevel < 1) continue;
    const cfg = TOOL_BASIC_RECIPES[toolKey];
    if (cfg) list.push({ key: toolKey, label: cfg.label });
  }
  return list;
}

/**
 * Return the actor's persisted manually/discovered known recipes object from flags.
 * @param {Actor} actor
 * @returns {Record<string, { source: string, learnedAt: number, studiedComponent?: string }>}
 */
export function getStoredKnownRecipes(actor) {
  const stored = actor?.getFlag?.(MODULE_ID, 'knownRecipes');
  return stored && typeof stored === 'object' ? foundry.utils.deepClone(stored) : {};
}

/**
 * Compute full known recipe map combining persisted flags + dynamic tool proficiencies.
 * @param {Actor} actor
 * @returns {Map<string, { source: string, sourceLabel: string, removable: boolean, toolLabels: string[], meta: object }>}
 */
export function getKnownRecipesMap(actor) {
  const map = new Map();
  const toolMap = getToolGrantedRecipes(actor);
  const stored = getStoredKnownRecipes(actor);

  for (const [recipeId, toolLabels] of toolMap.entries()) {
    map.set(recipeId, {
      source: 'tool',
      sourceLabel: toolLabels[0],
      removable: false,
      toolLabels,
      meta: { source: 'tool', toolLabels }
    });
  }

  for (const [recipeId, meta] of Object.entries(stored)) {
    if (!meta) continue;
    // If also granted by tool, keep tool note but allow stored source info
    const existing = map.get(recipeId);
    const sourceKey = meta.source || 'schematic';
    const localizedSource = game.i18n.localize(`PPDC.Sources.${sourceKey}`);
    if (!existing) {
      map.set(recipeId, {
        source: sourceKey,
        sourceLabel: localizedSource,
        removable: true,
        toolLabels: [],
        meta
      });
    }
  }

  return map;
}

/**
 * Check if actor already knows a given recipe ID (via flag or tool proficiency).
 */
export function isRecipeKnown(actor, recipeId) {
  return getKnownRecipesMap(actor).has(recipeId);
}

/**
 * Return all recipes NOT yet known by the actor.
 */
export function getUnknownRecipes(actor) {
  const known = getKnownRecipesMap(actor);
  return RECIPES.filter(r => !known.has(r.id));
}

/**
 * Persist one or more learned recipes on an actor.
 * @param {Actor} actor
 * @param {string|string[]} recipeIds
 * @param {string} source 'schematic' | 'research' | 'instantDiscovery' | 'gm'
 * @param {object} [extra={}]
 * @returns {Promise<string[]>} Newly added recipe IDs
 */
export async function learnRecipes(actor, recipeIds, source = 'schematic', extra = {}) {
  if (!actor) return [];
  const ids = Array.isArray(recipeIds) ? recipeIds : [recipeIds];
  const stored = getStoredKnownRecipes(actor);
  const known = getKnownRecipesMap(actor);
  const added = [];
  const now = Date.now();

  for (const id of ids) {
    if (!id || known.has(id)) continue;
    stored[id] = {
      source,
      learnedAt: now,
      ...extra
    };
    added.push(id);
  }

  if (added.length > 0) {
    await actor.setFlag(MODULE_ID, 'knownRecipes', stored);
  }
  return added;
}

/**
 * Forget a learned recipe (cannot forget recipes automatically granted by Tool Proficiency).
 */
export async function forgetRecipe(actor, recipeId) {
  if (!actor || !recipeId) return false;
  await actor.unsetFlag(MODULE_ID, `knownRecipes.${recipeId}`);
  return true;
}

/**
 * Compute Long Rest Research slot budget for an actor: max(1, INT modifier).
 * @param {Actor} actor
 * @returns {{ max: number, used: number, remaining: number, intMod: number, intModDisplay: string }}
 */
export function getResearchSlotState(actor) {
  const intMod = Number(actor?.system?.abilities?.int?.mod ?? 0);
  const max = Math.max(1, Number.isFinite(intMod) ? intMod : 0);
  const used = Math.max(0, Number(actor?.getFlag?.(MODULE_ID, 'researchUsed') ?? 0));
  const remaining = Math.max(0, max - used);
  const intModDisplay = intMod >= 0 ? `+${intMod}` : `${intMod}`;
  return { max, used, remaining, intMod, intModDisplay };
}

/**
 * Consume 1 Long Rest Research slot on the actor.
 */
export async function consumeResearchSlot(actor) {
  if (!actor) return;
  const state = getResearchSlotState(actor);
  await actor.setFlag(MODULE_ID, 'researchUsed', state.used + 1);
}

/**
 * Reset Long Rest Research slots back to 0 used.
 */
export async function resetResearchSlots(actor) {
  if (!actor) return;
  await actor.setFlag(MODULE_ID, 'researchUsed', 0);
}

/**
 * Get/Set whether this actor includes the Party Group Actor pool in crafting & research.
 */
export function getUsePartyPool(actor) {
  const flag = actor?.getFlag?.(MODULE_ID, 'usePartyPool');
  return flag === undefined ? true : Boolean(flag);
}

export async function setUsePartyPool(actor, enabled) {
  if (!actor) return;
  await actor.setFlag(MODULE_ID, 'usePartyPool', Boolean(enabled));
}
