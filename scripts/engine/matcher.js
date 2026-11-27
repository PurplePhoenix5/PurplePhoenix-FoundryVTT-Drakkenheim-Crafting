// scripts/engine/matcher.js
// Book-accurate Monsters of Drakkenheim slot matching engine:
// - Supports higher-rarity substitution (Appendix D p. 377)
// - Supports allowLowerRarity for named monsters (Appendix D p. 378)
// - Supports subtype, creatureType, and named monster matching
// - Greedy most-constrained-first assignment respecting stack quantities
// - Detects "different monsters" rule warnings

import { RARITY_INDEX } from '../constants.js';

/**
 * Check if a single component entry satisfies a single recipe slot.
 * @param {object} comp Normalized component from inventory.js
 * @param {object} slot Recipe slot definition from recipes.js
 * @param {string} requiredRarity Recipe's baseline component rarity
 * @returns {{ matches: boolean, isSubstitution: boolean, score: number }}
 */
export function componentMatchesSlot(comp, slot, requiredRarity) {
  if (!comp || !slot) return { matches: false, isSubstitution: false, score: 0 };

  // 1. Category must match
  if (comp.category !== slot.category) {
    return { matches: false, isSubstitution: false, score: 0 };
  }

  // 2. Rarity check (higher rarity substitutes; named-monster slots may allow lower rarity)
  const reqRank = RARITY_INDEX[requiredRarity] ?? 1;
  const compRank = RARITY_INDEX[comp.rarity] ?? 1;
  if (!slot.allowLowerRarity && compRank < reqRank) {
    return { matches: false, isSubstitution: false, score: 0 };
  }
  const isSubstitution = compRank > reqRank;

  // 3. Subtype check (if slot specifies subtypes)
  if (Array.isArray(slot.subtypes) && slot.subtypes.length > 0) {
    if (!slot.subtypes.includes(comp.subtype)) {
      return { matches: false, isSubstitution: false, score: 0 };
    }
  }

  // 4. Creature type check
  if (Array.isArray(slot.creatureTypes) && slot.creatureTypes.length > 0) {
    const cType = (comp.creatureType || '').toLowerCase();
    // For Animus, subtype may carry the creature type (e.g. 'aberration')
    const effectiveType = cType || (comp.category === 'animus' && comp.subtype !== 'any' ? comp.subtype : '');
    if (!effectiveType || !slot.creatureTypes.includes(effectiveType)) {
      return { matches: false, isSubstitution: false, score: 0 };
    }
  }

  // 5. Named monster check (matches sourceMonster or item name)
  if (Array.isArray(slot.monsters) && slot.monsters.length > 0) {
    const haystack = `${comp.sourceMonster || ''} ${comp.name || ''}`.toLowerCase();
    const hit = slot.monsters.some(m => haystack.includes(m.toLowerCase()));
    if (!hit) {
      return { matches: false, isSubstitution: false, score: 0 };
    }
  }

  // Prefer exact rarity matches over higher-rarity substitutions, own inventory over party pool,
  // and less-specific components for generic slots so specialized components remain free!
  let score = 100;
  if (isSubstitution) score -= (compRank - reqRank) * 20;
  if (comp.isPartyPool) score -= 5;
  if ((!slot.monsters || slot.monsters.length === 0) && comp.sourceMonster) score -= 3;
  if ((!slot.subtypes || slot.subtypes.length === 0) && comp.subtype !== comp.category && comp.subtype !== 'any') score -= 2;

  return { matches: true, isSubstitution, score };
}

/**
 * Check whether a single component can be used in at least one slot of a recipe.
 * Used for Research matching & Instant Discovery trigger filtering.
 */
export function componentMatchesAnySlotOfRecipe(comp, recipe) {
  if (!comp || !recipe?.slots?.length) return false;
  return recipe.slots.some(slot => componentMatchesSlot(comp, slot, recipe.componentRarity || recipe.rarity).matches);
}

/**
 * Evaluate a recipe against all available components and compute an optimal slot assignment.
 * Optionally respects explicit user overrides `manualSelections` (`{ [slotIndex]: componentKey }`).
 *
 * @param {object} recipe
 * @param {Array<object>} components
 * @param {Record<number, string>} [manualSelections={}]
 * @returns {{
 *   craftable: boolean,
 *   matchedCount: number,
 *   totalSlots: number,
 *   slotResults: Array<object>,
 *   distinctMonsterWarning: boolean
 * }}
 */
export function evaluateRecipe(recipe, components, manualSelections = {}) {
  const requiredRarity = recipe.componentRarity || recipe.rarity;
  const slots = recipe.slots || [];

  // Track remaining quantities per component stack key
  const remainingQty = new Map();
  for (const c of components) {
    remainingQty.set(c.key, c.quantity);
  }

  // Compute all candidate components per slot
  const candidatesPerSlot = slots.map((slot, index) => {
    const candidates = [];
    for (const comp of components) {
      const check = componentMatchesSlot(comp, slot, requiredRarity);
      if (check.matches) {
        candidates.push({ comp, isSubstitution: check.isSubstitution, score: check.score });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    return { index, slot, candidates };
  });

  // Assign manual selections first (if still valid & available), then most-constrained slots first
  const assigned = new Array(slots.length).fill(null);

  for (let i = 0; i < slots.length; i++) {
    const desiredKey = manualSelections[i];
    if (!desiredKey) continue;
    const hit = candidatesPerSlot[i].candidates.find(c => c.comp.key === desiredKey);
    if (hit && (remainingQty.get(desiredKey) ?? 0) > 0) {
      assigned[i] = hit;
      remainingQty.set(desiredKey, remainingQty.get(desiredKey) - 1);
    }
  }

  // Sort unassigned slots by fewest candidates first (classic MRV heuristic)
  const unassignedOrder = candidatesPerSlot
    .filter(s => !assigned[s.index])
    .sort((a, b) => a.candidates.length - b.candidates.length);

  // Track used source monsters when distinctMonsters is enabled
  const usedMonsters = new Set(
    assigned
      .map(a => a?.comp?.sourceMonster?.trim().toLowerCase())
      .filter(Boolean)
  );

  for (const slotInfo of unassignedOrder) {
    let pick = null;
    if (recipe.distinctMonsters) {
      // First pass: prefer a component from a different monster
      pick = slotInfo.candidates.find(c => {
        if ((remainingQty.get(c.comp.key) ?? 0) <= 0) return false;
        const m = c.comp.sourceMonster?.trim().toLowerCase();
        return !m || !usedMonsters.has(m);
      });
    }
    if (!pick) {
      pick = slotInfo.candidates.find(c => (remainingQty.get(c.comp.key) ?? 0) > 0);
    }
    if (pick) {
      assigned[slotInfo.index] = pick;
      remainingQty.set(pick.comp.key, remainingQty.get(pick.comp.key) - 1);
      const m = pick.comp.sourceMonster?.trim().toLowerCase();
      if (m) usedMonsters.add(m);
    }
  }

  // Build final slot results including dropdown options for UI
  let matchedCount = 0;
  const chosenMonsters = [];

  const slotResults = slots.map((slot, index) => {
    const pick = assigned[index];
    if (pick) {
      matchedCount++;
      const m = pick.comp.sourceMonster?.trim().toLowerCase();
      if (m) chosenMonsters.push(m);
    }

    // Build selectable options for dropdown: include currently selected + any candidate with remaining qty > 0
    const options = candidatesPerSlot[index].candidates
      .filter(c => c.comp.key === pick?.comp?.key || (remainingQty.get(c.comp.key) ?? 0) > 0)
      .map(c => ({
        key: c.comp.key,
        label: formatComponentOptionLabel(c.comp, c.isSubstitution),
        isSubstitution: c.isSubstitution,
        isPartyPool: c.comp.isPartyPool,
        selected: c.comp.key === pick?.comp?.key
      }));

    return {
      index,
      slot,
      matched: Boolean(pick),
      selectedComponent: pick?.comp ?? null,
      selectedKey: pick?.comp?.key ?? '',
      isSubstitution: pick?.isSubstitution ?? false,
      options
    };
  });

  // Check distinct monsters rule warning
  let distinctMonsterWarning = false;
  if (recipe.distinctMonsters && chosenMonsters.length > 1) {
    distinctMonsterWarning = new Set(chosenMonsters).size < chosenMonsters.length;
  }

  return {
    craftable: matchedCount === slots.length && slots.length > 0,
    matchedCount,
    totalSlots: slots.length,
    slotResults,
    distinctMonsterWarning
  };
}

function formatComponentOptionLabel(comp, isSubstitution) {
  const parts = [];
  if (comp.isPartyPool) parts.push('[Party]');
  parts.push(comp.name);
  parts.push(`(${comp.rarityLabel}${isSubstitution ? ' ↑Sub' : ''})`);
  if (comp.quantity > 1) parts.push(`×${comp.quantity}`);
  return parts.join(' ');
}
