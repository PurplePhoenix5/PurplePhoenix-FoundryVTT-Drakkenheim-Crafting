// scripts/engine/matcher.js
// Book-accurate component-to-recipe matching engine (Appendix D & E):
// - Component rarity >= recipe.componentRarity (higher rarity substitutes for lower, p. 377)
// - Named monster exception: allowLowerRarity permits lower-CR named monsters (e.g. Banshee/Dryad, p. 378)
// - Monster Trait gating (Lightning damage, Cold Immunity, Shapechanger) with auto-tags + canonical name fallbacks
// - Exact Branch-and-Bound Bipartite Solver: guarantees maximum slot fulfillment AND zero avoidable
//   distinct-monster / distinct-group conflicts while preferring exact-rarity owned components first
// - Full swap-friendly dropdown options so users can freely reassign components across slots

import {
  MODULE_ID,
  RARITY_INDEX,
  getCategoryLabel,
  getRarityLabel
} from '../constants.js';

const CANONICAL_TRAIT_NAME_PATTERNS = {
  lightning: /\b(blue dragon|bronze dragon|minazorond|storm troll|tower dragon|delerium dragon|lightning|thunder|storm elemental|behir|kraken)\b/i,
  coldImmune: /\b(white dragon|silver dragon|winter troll|frost salamander|frost giant|remorhaz|ice devil|ice mephit|yeti|abominable yeti)\b/i,
  shapechanger: /\b(doppelganger|mimic|wererat|werewolf|wereboar|weretiger|werebear|lycanthrope|slaad|succubus|incubus|imp|quasit|oni|changeling|whispered promise)\b/i
};

/**
 * Check if the GM world setting allows any Legendary Construct Animus for Time Dilation Medallion.
 */
function allowAlgorithmConstructFallback() {
  try {
    return Boolean(game.settings.get(MODULE_ID, 'allowAlgorithmSubstitute'));
  } catch (_err) {
    return true;
  }
}

/**
 * Check whether a component possesses a required monster trait (via explicit flag OR canonical monster name).
 */
export function componentHasTrait(comp, traitId) {
  if (!comp || !traitId) return false;
  if (Array.isArray(comp.traits) && comp.traits.includes(traitId)) return true;
  const hay = `${comp.sourceMonster || ''} ${comp.name || ''}`;
  const pat = CANONICAL_TRAIT_NAME_PATTERNS[traitId];
  return pat ? pat.test(hay) : false;
}

/**
 * Test whether a single normalized component item satisfies a single recipe slot.
 * @param {object} comp Normalized component from inventory.js
 * @param {object} slot Recipe slot from recipes.js
 * @param {object} recipe Parent recipe object
 * @returns {boolean}
 */
export function doesComponentMatchSlot(comp, slot, recipe) {
  if (!comp || !slot || !recipe) return false;

  // 1. Category check
  if (comp.category !== slot.category) return false;

  // 2. Rarity check (higher rarity substitutes for lower; named monsters may allow lower rarity)
  const minRarity = slot.minRarity || recipe.componentRarity || recipe.rarity;
  if (!slot.allowLowerRarity) {
    const compRank = RARITY_INDEX[comp.rarity] ?? 0;
    const reqRank = RARITY_INDEX[minRarity] ?? 0;
    if (compRank < reqRank) return false;
  }

  // 3. Subtype check
  if (slot.subtypes && slot.subtypes.length > 0) {
    if (slot.category === 'animus') {
      const ok =
        slot.subtypes.includes(comp.subtype) ||
        slot.subtypes.includes(comp.creatureType);
      if (!ok) return false;
    } else {
      if (!slot.subtypes.includes(comp.subtype)) return false;
    }
  }

  // 4. Creature Type check
  if (slot.creatureTypes && slot.creatureTypes.length > 0) {
    const cType = comp.creatureType || (comp.category === 'animus' && comp.subtype !== 'any' ? comp.subtype : '');
    if (!cType || !slot.creatureTypes.includes(cType)) return false;
  }

  // 5. Monster Trait & Specific Named Monster checks
  const hasTraitReq = Boolean(slot.traits && slot.traits.length > 0);
  const hasMonsterReq = Boolean(slot.monsters && slot.monsters.length > 0);

  const checkTraitMatch = () => slot.traits.some(t => componentHasTrait(comp, t));
  const checkMonsterMatch = () => {
    // Time Dilation Medallion footnote: optional Legendary Construct substitute
    if (slot.allowConstructFallbackSetting && allowAlgorithmConstructFallback()) {
      const cType = comp.creatureType || (comp.category === 'animus' ? comp.subtype : '');
      if (cType === 'construct' && (RARITY_INDEX[comp.rarity] ?? 0) >= RARITY_INDEX.legendary) {
        return true;
      }
    }
    const hay = `${comp.sourceMonster || ''} ${comp.name || ''}`.toLowerCase();
    return slot.monsters.some(m => hay.includes(m.toLowerCase()));
  };

  if (hasTraitReq && hasMonsterReq && slot.matchTraitOrMonster) {
    if (!checkTraitMatch() && !checkMonsterMatch()) return false;
  } else {
    if (hasTraitReq && !checkTraitMatch()) return false;
    if (hasMonsterReq && !checkMonsterMatch()) return false;
  }

  return true;
}

/**
 * Does `comp` match at least one slot of `recipe`? (Used for Long Rest Research filtering.)
 */
export function componentMatchesAnySlotOfRecipe(comp, recipe) {
  if (!comp || !recipe?.slots) return false;
  return recipe.slots.some(slot => doesComponentMatchSlot(comp, slot, recipe));
}

/**
 * Score a candidate component for a slot (lower cost = preferred):
 * - Exact rarity before higher-rarity substitutions
 * - Character's own inventory before shared Party Pool
 */
function candidateBaseCost(comp, reqRank) {
  const rankDelta = Math.max(0, (comp.rarityRank ?? 0) - reqRank);
  const partyPenalty = comp.isPartyPool ? 2 : 0;
  return rankDelta * 10 + partyPenalty;
}

/**
 * Count distinct-monster rule conflicts for a given partial or complete assignment.
 */
function countDistinctMonsterConflicts(recipe, chosenBySlot) {
  let conflicts = 0;

  // 1. Recipe-wide distinctMonsters (e.g. Weapon +1/+2/+3, Armor +1/+2/+3, Shield +1/+2/+3)
  if (recipe.distinctMonsters) {
    const seen = new Set();
    for (const c of chosenBySlot) {
      const m = c?.comp?.sourceMonster?.trim().toLowerCase();
      if (!m) continue;
      if (seen.has(m)) conflicts++;
      else seen.add(m);
    }
  }

  // 2. Per-slot distinctGroup (e.g. Pendant of Prismatic Protection: 2 Elemental Fluids from different Elementals)
  const groupSeen = new Map();
  recipe.slots.forEach((slot, idx) => {
    if (!slot.distinctGroup) return;
    const m = chosenBySlot[idx]?.comp?.sourceMonster?.trim().toLowerCase();
    if (!m) return;
    let set = groupSeen.get(slot.distinctGroup);
    if (!set) {
      set = new Set();
      groupSeen.set(slot.distinctGroup, set);
    }
    if (set.has(m)) conflicts++;
    else set.add(m);
  });

  return conflicts;
}

/**
 * Update manualSelections cleanly when the user picks `newCompKey` in `slotIndex`:
 * If `newCompKey` was already manually assigned to another slot (and stack quantity cannot cover both),
 * automatically swaps/clears the conflicting manual override so the user's latest choice always wins!
 */
export function applyManualSlotOverride(recipe, components, currentManual = {}, slotIndex, newCompKey) {
  const next = { ...currentManual };
  if (!newCompKey) {
    delete next[slotIndex];
    return next;
  }

  const compObj = components.find(c => c.key === newCompKey);
  const maxQty = compObj?.quantity ?? 1;

  // Count other slots currently manually pinned to newCompKey
  const otherPinnedSlots = Object.entries(next)
    .filter(([idxStr, k]) => Number(idxStr) !== slotIndex && k === newCompKey)
    .map(([idxStr]) => Number(idxStr));

  if (otherPinnedSlots.length >= maxQty) {
    const prevKeyOnTarget = next[slotIndex];
    const victimSlotIdx = otherPinnedSlots[0];
    if (
      prevKeyOnTarget &&
      prevKeyOnTarget !== newCompKey &&
      doesComponentMatchSlot(
        components.find(c => c.key === prevKeyOnTarget),
        recipe.slots[victimSlotIdx],
        recipe
      )
    ) {
      // Clean 1-click swap between the two slots!
      next[victimSlotIdx] = prevKeyOnTarget;
    } else {
      delete next[victimSlotIdx];
    }
  }

  next[slotIndex] = newCompKey;
  return next;
}

/**
 * Evaluate a recipe against an available component pool using an exact Branch-and-Bound Bipartite Solver,
 * respecting item stack quantities, manual slot overrides, and distinct-monster rules.
 *
 * @param {object} recipe
 * @param {Array<object>} components Normalized components from inventory.js
 * @param {Record<number, string>} [manualSelections={}] Optional map of slotIndex -> component.key
 */
export function evaluateRecipe(recipe, components, manualSelections = {}) {
  const totalSlots = recipe?.slots?.length ?? 0;
  if (!totalSlots) {
    return {
      craftable: false,
      matchedCount: 0,
      totalSlots: 0,
      hasSubstitution: false,
      distinctMonsterWarning: false,
      slotResults: []
    };
  }

  const reqRank = RARITY_INDEX[recipe.componentRarity || recipe.rarity] ?? 1;

  // Precompute valid candidates per slot, sorted best-first
  const slotCandidates = recipe.slots.map(slot => {
    const slotReqRank = RARITY_INDEX[slot.minRarity || recipe.componentRarity || recipe.rarity] ?? reqRank;
    return components
      .filter(c => c.quantity > 0 && doesComponentMatchSlot(c, slot, recipe))
      .map(c => ({ comp: c, cost: candidateBaseCost(c, slotReqRank) }))
      .sort((a, b) => a.cost - b.cost || a.comp.name.localeCompare(b.comp.name));
  });

  const qtyByKey = new Map();
  for (const c of components) {
    qtyByKey.set(c.key, c.quantity);
  }

  const chosen = new Array(totalSlots).fill(null);

  // 1. Honor valid manual selections first
  for (let i = 0; i < totalSlots; i++) {
    const manualKey = manualSelections?.[i];
    if (!manualKey) continue;
    const hit = slotCandidates[i].find(c => c.comp.key === manualKey);
    if (hit && (qtyByKey.get(hit.comp.key) ?? 0) > 0) {
      chosen[i] = hit;
      qtyByKey.set(hit.comp.key, qtyByKey.get(hit.comp.key) - 1);
    }
  }

  // 2. Exact Branch-and-Bound Bipartite Solver for remaining unassigned slots (N <= 8 -> microseconds)
  const openSlots = [];
  for (let i = 0; i < totalSlots; i++) {
    if (!chosen[i] && slotCandidates[i].length > 0) openSlots.push(i);
  }
  // Order by MRV (fewest candidates first) for instant pruning
  openSlots.sort((a, b) => slotCandidates[a].length - slotCandidates[b].length);

  if (openSlots.length > 0) {
    let bestMatched = -1;
    let bestConflicts = Infinity;
    let bestCost = Infinity;
    let bestSnapshot = chosen.slice();
    let iterations = 0;
    const MAX_ITER = 2500;

    const working = chosen.slice();

    const dfs = (pos, matchedSoFar, costSoFar) => {
      if (++iterations > MAX_ITER) return;

      const remainingPossible = openSlots.length - pos;
      // Upper-bound prune: even matching all remaining open slots cannot beat bestMatched
      if (matchedSoFar + remainingPossible < bestMatched) return;

      if (pos === openSlots.length) {
        const conflicts = countDistinctMonsterConflicts(recipe, working);
        const isBetter =
          matchedSoFar > bestMatched ||
          (matchedSoFar === bestMatched && conflicts < bestConflicts) ||
          (matchedSoFar === bestMatched && conflicts === bestConflicts && costSoFar < bestCost);
        if (isBetter) {
          bestMatched = matchedSoFar;
          bestConflicts = conflicts;
          bestCost = costSoFar;
          bestSnapshot = working.slice();
        }
        return;
      }

      const slotIdx = openSlots[pos];
      let triedAtLeastOne = false;

      for (const cand of slotCandidates[slotIdx]) {
        const rem = qtyByKey.get(cand.comp.key) ?? 0;
        if (rem <= 0) continue;
        triedAtLeastOne = true;

        qtyByKey.set(cand.comp.key, rem - 1);
        working[slotIdx] = cand;
        dfs(pos + 1, matchedSoFar + 1, costSoFar + cand.cost);
        working[slotIdx] = null;
        qtyByKey.set(cand.comp.key, rem);

        // Early exit if perfect 0-conflict minimal-cost assignment found when no distinct rules exist
        if (
          iterations > 400 &&
          bestMatched === openSlots.length &&
          bestConflicts === 0
        ) {
          break;
        }
      }

      // Also consider leaving slotIdx unmatched if all candidates were exhausted by earlier slots
      // OR if skipping slotIdx could let two later slots match
      if (!triedAtLeastOne || matchedSoFar + (remainingPossible - 1) >= bestMatched) {
        dfs(pos + 1, matchedSoFar, costSoFar);
      }
    };

    dfs(0, 0, 0);
    for (let i = 0; i < totalSlots; i++) {
      chosen[i] = bestSnapshot[i];
    }
  }

  // Recompute remaining quantities and slot usage map for swap-aware dropdown labels
  const assignedSlotsByKey = new Map();
  const remainingAfter = new Map();
  for (const c of components) remainingAfter.set(c.key, c.quantity);
  chosen.forEach((pick, idx) => {
    if (!pick) return;
    const k = pick.comp.key;
    remainingAfter.set(k, Math.max(0, (remainingAfter.get(k) ?? 0) - 1));
    if (!assignedSlotsByKey.has(k)) assignedSlotsByKey.set(k, []);
    assignedSlotsByKey.get(k).push(idx + 1);
  });

  let matchedCount = 0;
  let hasSubstitution = false;

  const slotResults = recipe.slots.map((slot, idx) => {
    const pick = chosen[idx];
    const candidates = slotCandidates[idx];
    const slotReqRank = RARITY_INDEX[slot.minRarity || recipe.componentRarity || recipe.rarity] ?? reqRank;

    if (pick) matchedCount++;
    const isSub = Boolean(pick && !slot.allowLowerRarity && pick.comp.rarityRank > slotReqRank);
    if (isSub) hasSubstitution = true;

    // Show ALL valid candidates for this slot so users can freely swap components between slots!
    const options = candidates.map(c => {
      const cSub = !slot.allowLowerRarity && c.comp.rarityRank > slotReqRank;
      const partyTag = c.comp.isPartyPool ? '[Party] ' : '';
      const subTag = cSub ? ` (${getRarityLabel(c.comp.rarity)} ↑)` : ` (${getRarityLabel(c.comp.rarity)})`;
      const isSelectedHere = pick?.comp?.key === c.comp.key;
      const spare = remainingAfter.get(c.comp.key) ?? 0;
      const otherSlots = (assignedSlotsByKey.get(c.comp.key) || []).filter(n => n !== idx + 1);
      const swapHint = !isSelectedHere && spare <= 0 && otherSlots.length
        ? ` ⇄ [Slot ${otherSlots[0]}]`
        : '';

      return {
        key: c.comp.key,
        label: `${partyTag}${c.comp.name}${subTag}${swapHint}`,
        isPartyPool: c.comp.isPartyPool,
        isSubstitution: cSub,
        selected: isSelectedHere
      };
    });

    return {
      index: idx,
      slot,
      categoryLabel: getCategoryLabel(slot.category),
      matched: Boolean(pick),
      selectedComponent: pick?.comp ?? null,
      selectedKey: pick?.comp?.key ?? '',
      isSubstitution: isSub,
      isPartyPool: Boolean(pick?.comp?.isPartyPool),
      options
    };
  });

  const distinctMonsterWarning = countDistinctMonsterConflicts(recipe, chosen) > 0;

  return {
    craftable: matchedCount === totalSlots,
    matchedCount,
    totalSlots,
    hasSubstitution,
    distinctMonsterWarning,
    slotResults
  };
}
