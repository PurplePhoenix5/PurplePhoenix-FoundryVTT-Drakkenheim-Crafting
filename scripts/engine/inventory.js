// scripts/engine/inventory.js
// Reads & normalizes Monster Components, Delerium crystals, and Animus Vessels
// from a character Actor and (optionally) the configured dnd5e Group Actor Party Pool.

import {
  MODULE_ID,
  RARITY_INDEX,
  DELERIUM_ITEM_NAMES,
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
 * @param {Item} item
 * @returns {object|null}
 */
export function getComponentMetadata(item) {
  if (!item) return null;
  const flag = item.getFlag?.(MODULE_ID) ?? item.flags?.[MODULE_ID];

  if (flag?.isComponent) {
    const category = flag.category || 'organs';
    const subtype = flag.subtype || (category === 'animus' ? (flag.creatureType || 'any') : category);
    const rarity = flag.rarity || item.system?.rarity || 'uncommon';
    const creatureType = String(flag.creatureType || (category === 'animus' && subtype !== 'any' ? subtype : '')).toLowerCase();
    const sourceMonster = String(flag.sourceMonster || '').trim();
    return {
      isComponent: true,
      category,
      subtype,
      rarity: RARITY_INDEX[rarity] !== undefined ? rarity : 'uncommon',
      creatureType,
      sourceMonster
    };
  }

  // Native recognition for official drakkenheim-monsters Eldritch Lily (used by Aqua Expurgo)
  if (item.name?.toLowerCase().includes('eldritch lily')) {
    return {
      isComponent: true,
      category: 'organs',
      subtype: 'flower',
      rarity: item.system?.rarity || 'rare',
      creatureType: 'plant',
      sourceMonster: 'Eldritch Lily'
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

    results.push({
      key: `${actor.id}.${item.id}`,
      itemId: item.id,
      actorId: actor.id,
      actorName: actor.name,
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
 * Sorted so exact-rarity matches and owned inventory appear first.
 *
 * @param {Actor|null} recipientActor
 * @param {string} minRarity
 * @param {{ includePartyPool?: boolean, extraActor?: Actor|null }} [options]
 * @returns {Array<object>}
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

  // Exact rarity first, then recipient's own inventory before party pool, then Empty Vessel before Delerium
  results.sort((a, b) => {
    if (a.rarityRank !== b.rarityRank) return a.rarityRank - b.rarityRank;
    if (a.isPartyPool !== b.isPartyPool) return a.isPartyPool ? 1 : -1;
    if (a.kind !== b.kind) return a.kind === 'vessel' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return results;
}

/**
 * Summarize official Delerium crystals and Empty Animus Vessels available in the pool.
 * @param {Actor} actor
 * @param {boolean} includePartyPool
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
 * Check whether two component items have identical Drakkenheim component metadata
 * (safe for stacking on transfer without losing rarity/sourceMonster/creatureType!).
 */
export function areComponentsStackCompatible(itemDataA, itemB) {
  const fA = itemDataA?.flags?.[MODULE_ID];
  const fB = itemB?.flags?.[MODULE_ID];
  if (!fA?.isComponent || !fB?.isComponent) return false;
  return (
    (itemDataA.name || '') === (itemB.name || '') &&
    (fA.category || '') === (fB.category || '') &&
    (fA.subtype || '') === (fB.subtype || '') &&
    (fA.rarity || '') === (fB.rarity || '') &&
    (fA.creatureType || '').toLowerCase() === (fB.creatureType || '').toLowerCase() &&
    (fA.sourceMonster || '').trim().toLowerCase() === (fB.sourceMonster || '').trim().toLowerCase()
  );
}
