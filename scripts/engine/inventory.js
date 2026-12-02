// scripts/engine/inventory.js
// Reads & normalizes Monster Components, Delerium crystals, Animus Vessels,
// Monster Harvesting Tools, and multi-denomination currency from a character Actor
// and (optionally) the configured dnd5e Group Actor Party Pool.

import {
  MODULE_ID,
  RARITY_INDEX,
  DELERIUM_ITEM_NAMES,
  COMPONENT_TRAIT_LABELS,
  estimateComponentValueGp,
  getCategoryLabel,
  getRarityLabel,
  getSubtypeLabel
} from '../constants.js';

export const DEFAULT_POUCH_NAME = 'Monster Components Pouch';
export const DEFAULT_POUCH_IMG = 'icons/containers/bags/pouch-cloth-tan.webp';

/** Per-actor concurrency lock so bulk drops/transfers never create duplicate pouches. */
const POUCH_CREATE_LOCKS = new Map();

/**
 * Get configured Monster Components Pouch name from world settings.
 */
export function getComponentPouchName() {
  try {
    const val = game.settings.get(MODULE_ID, 'componentPouchName');
    if (typeof val === 'string' && val.trim()) return val.trim();
  } catch (_err) {
    // ignore
  }
  return DEFAULT_POUCH_NAME;
}

/**
 * Find an existing Monster Components Pouch container on `actor` (by module flag or matching name).
 * @param {Actor} actor
 * @returns {Item|null}
 */
export function findComponentPouch(actor) {
  if (!actor?.items) return null;
  const byFlag = actor.items.find(
    i => i.type === 'container' && Boolean(i.getFlag?.(MODULE_ID, 'isComponentPouch') ?? i.flags?.[MODULE_ID]?.isComponentPouch)
  );
  if (byFlag) return byFlag;

  const targetName = getComponentPouchName().toLowerCase();
  const byName = actor.items.find(
    i => i.type === 'container' && (i.name || '').trim().toLowerCase() === targetName
  );
  return byName ?? null;
}

/**
 * Ensure `actor` has a Monster Components Pouch container; creates one automatically if missing.
 * Safe against concurrent calls on the same actor.
 * @param {Actor} actor
 * @returns {Promise<Item|null>}
 */
export async function ensureComponentPouch(actor) {
  if (!actor || !['character', 'group'].includes(actor.type)) return null;

  const existing = findComponentPouch(actor);
  if (existing) {
    if (!existing.getFlag?.(MODULE_ID, 'isComponentPouch') && actor.isOwner) {
      await existing.setFlag(MODULE_ID, 'isComponentPouch', true);
    }
    return existing;
  }

  if (!actor.isOwner) return null;

  if (POUCH_CREATE_LOCKS.has(actor.id)) {
    return POUCH_CREATE_LOCKS.get(actor.id);
  }

  const promise = (async () => {
    try {
      const recheck = findComponentPouch(actor);
      if (recheck) return recheck;

      const pouchName = getComponentPouchName();
      const [created] = await actor.createEmbeddedDocuments('Item', [
        {
          name: pouchName,
          type: 'container',
          img: DEFAULT_POUCH_IMG,
          system: {
            description: {
              value: '<p>A waxed-leather harvesting pouch fitted with airtight glass phials, wrappings, and preservative jars for storing harvested monster components (Monsters of Drakkenheim, Appendix D).</p>'
            },
            quantity: 1,
            weight: { value: 1, units: 'lb' },
            equipped: true,
            identified: true,
            capacity: {
              count: null,
              weight: { value: null, units: 'lb' },
              volume: { value: null, units: 'cubicFoot' }
            }
          },
          flags: {
            [MODULE_ID]: {
              isComponentPouch: true
            }
          }
        }
      ]);
      return created ?? null;
    } finally {
      POUCH_CREATE_LOCKS.delete(actor.id);
    }
  })();

  POUCH_CREATE_LOCKS.set(actor.id, promise);
  return promise;
}

/**
 * Retrieve the configured dnd5e Party Group Actor (if set and valid).
 * Falls back to game.actors.party if the setting is 'auto'.
 * @returns {Actor|null}
 */
export function getPartyGroupActor() {
  let settingVal = '';
  try {
    settingVal = game.settings.get(MODULE_ID, 'partyGroupActor') || '';
  } catch (_err) {
    settingVal = '';
  }
  if (!settingVal || settingVal === 'none') return null;
  if (settingVal === 'auto') {
    const primary = game.actors?.party;
    if (primary && primary.type === 'group') return primary;
    return game.actors?.find(a => a.type === 'group') ?? null;
  }
  const actor = game.actors?.get(settingVal);
  return actor?.type === 'group' ? actor : null;
}

/**
 * Extract normalized Monster Component metadata from a Foundry Item (or null if not a component).
 * Also recognizes official Eldritch Lily from drakkenheim-monsters as a Plant Flower organ!
 *
 * @param {Item|object} item
 * @param {object} [rawData] Optional raw creation payload (e.g. from preCreateItem)
 * @returns {object|null}
 */
export function getComponentMetadata(item, rawData = null) {
  if (!item && !rawData) return null;
  const flag =
    item?.getFlag?.(MODULE_ID) ??
    item?.flags?.[MODULE_ID] ??
    rawData?.flags?.[MODULE_ID];

  if (flag?.isComponent) {
    const category = flag.category || 'organs';
    const subtype = flag.subtype || (category === 'animus' ? (flag.creatureType || 'any') : category);
    const rarity = flag.rarity || item?.system?.rarity || rawData?.system?.rarity || 'uncommon';
    const creatureType = String(flag.creatureType || (category === 'animus' && subtype !== 'any' ? subtype : '')).toLowerCase();
    const sourceMonster = String(flag.sourceMonster || '').trim();
    const traits = Array.isArray(flag.traits) ? [...new Set(flag.traits.filter(Boolean))] : [];
    const sourceCr = flag.sourceCr !== undefined && flag.sourceCr !== null ? Number(flag.sourceCr) : null;
    return {
      isComponent: true,
      category,
      subtype,
      rarity: RARITY_INDEX[rarity] !== undefined ? rarity : 'uncommon',
      creatureType,
      sourceMonster,
      sourceCr: Number.isFinite(sourceCr) ? sourceCr : null,
      traits
    };
  }

  const itemName = item?.name || rawData?.name || '';
  // Native recognition for official drakkenheim-monsters Eldritch Lily (used by Aqua Expurgo)
  if (itemName.toLowerCase().includes('eldritch lily')) {
    return {
      isComponent: true,
      category: 'organs',
      subtype: 'flower',
      rarity: item?.system?.rarity || rawData?.system?.rarity || 'rare',
      creatureType: 'plant',
      sourceMonster: 'Eldritch Lily',
      sourceCr: null,
      traits: []
    };
  }

  return null;
}

/**
 * Normalize an actor's monster components into lightweight descriptor objects.
 * @param {Actor} actor
 * @param {boolean} [isPartyPool=false]
 * @returns {Array<object>}
 */
export function getActorComponents(actor, isPartyPool = false) {
  if (!actor?.items) return [];
  const results = [];
  for (const item of actor.items) {
    const meta = getComponentMetadata(item);
    if (!meta) continue;
    const qty = Math.max(0, Math.floor(Number(item.system?.quantity ?? 1)));
    if (qty <= 0) continue;

    const traits = meta.traits || [];
    const traitLabels = traits.map(t => COMPONENT_TRAIT_LABELS[t] || t).filter(Boolean);

    results.push({
      key: `${actor.id}.${item.id}`,
      itemId: item.id,
      actorId: actor.id,
      actorName: actor.name,
      isActorOwner: Boolean(actor.isOwner),
      isPartyPool,
      item,
      name: item.name,
      img: item.img || 'icons/svg/item-bag.svg',
      quantity: qty,
      category: meta.category,
      categoryLabel: getCategoryLabel(meta.category),
      subtype: meta.subtype,
      subtypeLabel: getSubtypeLabel(meta.category, meta.subtype),
      rarity: meta.rarity,
      rarityLabel: getRarityLabel(meta.rarity),
      rarityRank: RARITY_INDEX[meta.rarity] ?? 1,
      creatureType: meta.creatureType,
      creatureTypeLabel: meta.creatureType
        ? meta.creatureType.charAt(0).toUpperCase() + meta.creatureType.slice(1)
        : '',
      sourceMonster: meta.sourceMonster,
      sourceCr: meta.sourceCr,
      traits,
      traitLabels,
      estimatedValueGp: estimateComponentValueGp(meta.rarity, meta.creatureType)
    });
  }

  results.sort((a, b) => {
    if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.name.localeCompare(b.name);
  });

  return results;
}

/**
 * Get the combined component pool for an actor (character + optional Party Group Actor).
 * @param {Actor} actor
 * @param {boolean} includePartyPool
 * @returns {Array<object>}
 */
export function getAvailableComponents(actor, includePartyPool = false) {
  const own = getActorComponents(actor, false);
  if (!includePartyPool) return own;
  const partyActor = getPartyGroupActor();
  if (!partyActor || partyActor.id === actor?.id) return own;
  const shared = getActorComponents(partyActor, true);
  return [...own, ...shared];
}

const DELERIUM_SIZE_PATTERNS = [
  { rarity: 'common', regex: /\bdel[ei]rium\s+chip\b/i, label: 'Delerium Chip' },
  { rarity: 'uncommon', regex: /\bdel[ei]rium\s+fragment\b/i, label: 'Delerium Fragment' },
  { rarity: 'rare', regex: /\bdel[ei]rium\s+shard\b/i, label: 'Delerium Shard' },
  { rarity: 'veryRare', regex: /\bdel[ei]rium\s+crystal\b/i, label: 'Delerium Crystal' },
  { rarity: 'legendary', regex: /\bdel[ei]rium\s+geode\b/i, label: 'Delerium Geode' }
];

/**
 * Determine if an Item can serve as an Animus Vessel (either an Empty Animus Vessel or a Delerium crystal)
 * and return its effective rarity tier, or null if not a vessel.
 * @param {Item} item
 * @returns {{ kind: 'vessel'|'delerium', rarity: string, rarityRank: number }|null}
 */
export function getAnimusVesselInfo(item) {
  if (!item) return null;
  const qty = Math.max(0, Math.floor(Number(item.system?.quantity ?? 0)));
  if (qty <= 0) return null;

  const flag = item.getFlag?.(MODULE_ID) ?? item.flags?.[MODULE_ID];
  if (flag?.isAnimusVessel) {
    const rar = flag.vesselRarity || item.system?.rarity || 'uncommon';
    if (RARITY_INDEX[rar] !== undefined) {
      return { kind: 'vessel', rarity: rar, rarityRank: RARITY_INDEX[rar] };
    }
  }

  const name = item.name || '';
  for (const pat of DELERIUM_SIZE_PATTERNS) {
    if (pat.regex.test(name)) {
      return { kind: 'delerium', rarity: pat.rarity, rarityRank: RARITY_INDEX[pat.rarity] };
    }
  }
  return null;
}

/**
 * Find all eligible Animus Vessels & Delerium crystals of `minRarity` or higher across
 * `recipientActor` (and optionally the Party Group Actor and/or a secondary player actor).
 */
export function getEligibleAnimusVessels(recipientActor, minRarity = 'common', { includePartyPool = true, extraActor = null } = {}) {
  const minRank = RARITY_INDEX[minRarity] ?? 0;
  const partyGroup = includePartyPool ? getPartyGroupActor() : null;

  const sources = [];
  const seenActorIds = new Set();
  const addSource = (actor, isPartyPool) => {
    if (!actor || seenActorIds.has(actor.id)) return;
    seenActorIds.add(actor.id);
    sources.push({ actor, isPartyPool });
  };

  addSource(recipientActor, Boolean(partyGroup && recipientActor?.id === partyGroup.id));
  if (extraActor) addSource(extraActor, Boolean(partyGroup && extraActor.id === partyGroup.id));
  if (partyGroup) addSource(partyGroup, true);

  const results = [];
  for (const { actor, isPartyPool } of sources) {
    if (!actor?.items) continue;
    for (const item of actor.items) {
      const info = getAnimusVesselInfo(item);
      if (!info || info.rarityRank < minRank) continue;
      const qty = Math.max(1, Math.floor(Number(item.system?.quantity ?? 1)));
      const isLarger = info.rarityRank > minRank;
      const rarLabel = getRarityLabel(info.rarity);
      const prefix = isPartyPool ? '[Party] ' : (actor.id !== recipientActor?.id ? `[${actor.name}] ` : '');
      const suffix = isLarger ? ` (${rarLabel} ↑)` : ` (${rarLabel})`;

      results.push({
        key: `${actor.id}.${item.id}`,
        actorId: actor.id,
        actorName: actor.name,
        itemId: item.id,
        name: item.name,
        img: item.img || 'icons/commodities/gems/gem-cluster-purple.webp',
        kind: info.kind,
        rarity: info.rarity,
        rarityLabel: rarLabel,
        rarityRank: info.rarityRank,
        isLarger,
        isPartyPool,
        quantity: qty,
        optionLabel: `${prefix}${item.name}${suffix} ×${qty}`
      });
    }
  }

  results.sort((a, b) => {
    if (a.rarityRank !== b.rarityRank) return a.rarityRank - b.rarityRank;
    if (a.isPartyPool !== b.isPartyPool) return a.isPartyPool ? 1 : -1;
    if (a.kind !== b.kind) return a.kind === 'vessel' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return results;
}

/**
 * Check whether `actor` (or the Party Group Actor / extraActor) carries Monster Harvesting Tools (Appendix D p. 378).
 */
export function hasMonsterHarvestingTools(actor, { includePartyPool = true, extraActor = null } = {}) {
  const checkSingle = a => {
    if (!a?.items) return false;
    return a.items.some(item => {
      const qty = Math.max(0, Math.floor(Number(item.system?.quantity ?? 1)));
      if (qty <= 0) return false;
      const flag = item.getFlag?.(MODULE_ID) ?? item.flags?.[MODULE_ID];
      if (flag?.isHarvestKit) return true;
      const n = (item.name || '').toLowerCase();
      return n.includes('harvesting tools') || n.includes('harvesting kit') || n.includes('monster harvesting');
    });
  };

  if (checkSingle(actor)) return true;
  if (extraActor && checkSingle(extraActor)) return true;
  if (includePartyPool) {
    const party = getPartyGroupActor();
    if (party && checkSingle(party)) return true;
  }
  return false;
}

/**
 * Summarize official Delerium crystals and Empty Animus Vessels available in the pool.
 */
export function getDeleriumAndVessels(actor, includePartyPool = false) {
  const actors = [actor];
  if (includePartyPool) {
    const party = getPartyGroupActor();
    if (party && party.id !== actor?.id) actors.push(party);
  }

  const delerium = { common: 0, uncommon: 0, rare: 0, veryRare: 0, legendary: 0 };
  const vessels = { common: 0, uncommon: 0, rare: 0, veryRare: 0, legendary: 0 };

  for (const a of actors) {
    if (!a?.items) continue;
    for (const item of a.items) {
      const qty = Math.max(0, Math.floor(Number(item.system?.quantity ?? 0)));
      if (qty <= 0) continue;
      const lower = (item.name || '').toLowerCase();

      for (const [rar, dName] of Object.entries(DELERIUM_ITEM_NAMES)) {
        if (lower === dName.toLowerCase() || lower.includes(dName.toLowerCase())) {
          delerium[rar] += qty;
        }
      }

      const flag = item.getFlag?.(MODULE_ID) ?? item.flags?.[MODULE_ID];
      if (flag?.isAnimusVessel) {
        const vRar = flag.vesselRarity || item.system?.rarity || 'uncommon';
        if (vRar in vessels) vessels[vRar] += qty;
      }
    }
  }

  return { delerium, vessels };
}

/**
 * Compute total wealth in copper pieces (1 GP = 100 CP) across PP, GP, EP, SP, CP.
 */
export function getActorWealthCp(actor) {
  const cur = actor?.system?.currency || {};
  return (
    Math.max(0, Math.floor(Number(cur.pp ?? 0))) * 1000 +
    Math.max(0, Math.floor(Number(cur.gp ?? 0))) * 100 +
    Math.max(0, Math.floor(Number(cur.ep ?? 0))) * 50 +
    Math.max(0, Math.floor(Number(cur.sp ?? 0))) * 10 +
    Math.max(0, Math.floor(Number(cur.cp ?? 0)))
  );
}

/**
 * Deduct `costGp` from an actor's currency across all D&D 5e coin denominations (PP/GP/EP/SP/CP),
 * automatically making change when e.g. paying 5,000 GP from 500 PP.
 * @returns {Promise<boolean>} true if actor had sufficient wealth and was updated.
 */
export async function deductActorCurrencyGp(actor, costGp) {
  const costCp = Math.round(Number(costGp || 0) * 100);
  if (costCp <= 0) return true;
  if (!actor) return false;

  const cur = actor.system?.currency || {};
  let pp = Math.max(0, Math.floor(Number(cur.pp ?? 0)));
  let gp = Math.max(0, Math.floor(Number(cur.gp ?? 0)));
  let ep = Math.max(0, Math.floor(Number(cur.ep ?? 0)));
  let sp = Math.max(0, Math.floor(Number(cur.sp ?? 0)));
  let cp = Math.max(0, Math.floor(Number(cur.cp ?? 0)));

  const totalCp = pp * 1000 + gp * 100 + ep * 50 + sp * 10 + cp;
  if (totalCp < costCp) return false;

  let rem = costCp;

  // 1. Spend direct GP first (most natural for schematic prices)
  const useGp = Math.min(gp, Math.floor(rem / 100));
  gp -= useGp;
  rem -= useGp * 100;

  // 2. Spend smaller coins (EP -> SP -> CP) if needed
  if (rem > 0) {
    const useEp = Math.min(ep, Math.floor(rem / 50));
    ep -= useEp;
    rem -= useEp * 50;
  }
  if (rem > 0) {
    const useSp = Math.min(sp, Math.floor(rem / 10));
    sp -= useSp;
    rem -= useSp * 10;
  }
  if (rem > 0) {
    const useCp = Math.min(cp, rem);
    cp -= useCp;
    rem -= useCp;
  }

  // 3. Spend PP if needed
  if (rem > 0) {
    const usePp = Math.min(pp, Math.floor(rem / 1000));
    pp -= usePp;
    rem -= usePp * 1000;
  }

  // 4. If fractional remainder still exists, break 1 larger coin and return exact change
  if (rem > 0) {
    if (sp * 10 >= rem && sp > 0) {
      const needed = Math.ceil(rem / 10);
      sp -= needed;
      cp += needed * 10 - rem;
      rem = 0;
    } else if (ep * 50 >= rem && ep > 0) {
      const needed = Math.ceil(rem / 50);
      ep -= needed;
      let change = needed * 50 - rem;
      sp += Math.floor(change / 10);
      cp += change % 10;
      rem = 0;
    } else if (gp * 100 >= rem && gp > 0) {
      const needed = Math.ceil(rem / 100);
      gp -= needed;
      let change = needed * 100 - rem;
      sp += Math.floor(change / 10);
      cp += change % 10;
      rem = 0;
    } else {
      // Consolidate remaining pool and make exact change
      const poolAfter = pp * 1000 + gp * 100 + ep * 50 + sp * 10 + cp - rem;
      pp = Math.floor(poolAfter / 1000);
      let left = poolAfter % 1000;
      gp = Math.floor(left / 100);
      left %= 100;
      ep = 0;
      sp = Math.floor(left / 10);
      cp = left % 10;
      rem = 0;
    }
  }

  await actor.update({
    'system.currency.pp': pp,
    'system.currency.gp': gp,
    'system.currency.ep': ep,
    'system.currency.sp': sp,
    'system.currency.cp': cp
  });
  return true;
}

/**
 * Check whether two component items have identical Drakkenheim component metadata
 * (safe for stacking on transfer/harvest without losing rarity/sourceMonster/creatureType/traits!).
 */
export function areComponentsStackCompatible(itemDataA, itemB) {
  const fA = itemDataA?.flags?.[MODULE_ID];
  const fB = itemB?.getFlag?.(MODULE_ID) ?? itemB?.flags?.[MODULE_ID];
  if (!fA?.isComponent || !fB?.isComponent) return false;
  const traitsA = [...new Set((Array.isArray(fA.traits) ? fA.traits : []).filter(Boolean))].sort().join(',');
  const traitsB = [...new Set((Array.isArray(fB.traits) ? fB.traits : []).filter(Boolean))].sort().join(',');
  return (
    (itemDataA.name || '') === (itemB.name || '') &&
    (fA.category || '') === (fB.category || '') &&
    (fA.subtype || '') === (fB.subtype || '') &&
    (fA.rarity || '') === (fB.rarity || '') &&
    (fA.creatureType || '').toLowerCase() === (fB.creatureType || '').toLowerCase() &&
    (fA.sourceMonster || '').trim().toLowerCase() === (fB.sourceMonster || '').trim().toLowerCase() &&
    traitsA === traitsB
  );
}
