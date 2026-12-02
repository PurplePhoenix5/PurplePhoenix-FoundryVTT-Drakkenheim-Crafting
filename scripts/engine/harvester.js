// scripts/engine/harvester.js
// Parses official `Harvestable Components` blocks from Monsters of Drakkenheim actor biographies
// (including embedded JournalEntryPage @Embed[...] links into drakkenheim-monsters.guide),
// handles multiline <p> & broken tag edge cases, blocks Humanoid harvesting by default,
// auto-detects monster traits (Lightning, Cold-Immune, Shapechanger), tracks per-corpse multiplayer
// harvests on Token flags, and enforces Animus Vessel rarity & consumption.

import {
  MODULE_ID,
  SOCKET_NAME,
  RARITY_INDEX,
  ANIMUS_CAPABLE_TYPES,
  ANIMUS_VESSEL_SIZES,
  COMPONENT_CATEGORIES,
  crToRarity,
  formatUuidLink,
  getCategoryLabel,
  getRarityLabel
} from '../constants.js';
import { buildComponentItemData, findCatalogEntry } from '../data/components-catalog.js';
import {
  areComponentsStackCompatible,
  ensureComponentPouch,
  getAnimusVesselInfo
} from './inventory.js';
import { shouldPostChat, executeLocalConsumption } from './crafting.js';

/** In-memory cache for @Embed[...] JournalEntryPage HTML to eliminate repeated async lookups. */
const EMBED_HTML_CACHE = new Map();

export const SUBTYPE_SYNONYMS = {
  // Fluid
  'monster blood': { category: 'fluid', subtype: 'monsterBlood' },
  'blood': { category: 'fluid', subtype: 'monsterBlood' },
  'contaminated ichor': { category: 'fluid', subtype: 'contaminatedIchor' },
  'ichor': { category: 'fluid', subtype: 'contaminatedIchor' },
  'elemental fluid': { category: 'fluid', subtype: 'elementalFluid' },
  'ectoplasm': { category: 'fluid', subtype: 'ectoplasm' },
  'acidic bile': { category: 'fluid', subtype: 'acidicBile' },
  'bile': { category: 'fluid', subtype: 'acidicBile' },
  'chemical solution': { category: 'fluid', subtype: 'chemicalSolution' },
  'goopy ooze': { category: 'fluid', subtype: 'goopyOoze' },
  'goopy fluid': { category: 'fluid', subtype: 'goopyOoze' },
  'ooze': { category: 'fluid', subtype: 'goopyOoze' },
  'slime': { category: 'fluid', subtype: 'goopyOoze' },
  'mucus': { category: 'fluid', subtype: 'mucus' },
  'sap': { category: 'fluid', subtype: 'sap' },
  'venom': { category: 'fluid', subtype: 'venom' },
  'poison': { category: 'fluid', subtype: 'venom' },

  // Bones
  'bones': { category: 'bones', subtype: 'bones' },
  'bone': { category: 'bones', subtype: 'bones' },
  'femur': { category: 'bones', subtype: 'bones' },
  'skull': { category: 'bones', subtype: 'skull' },
  'skulls': { category: 'bones', subtype: 'skull' },
  'spine': { category: 'bones', subtype: 'spine' },
  'ribs': { category: 'bones', subtype: 'ribs' },
  'rib': { category: 'bones', subtype: 'ribs' },
  'stem': { category: 'bones', subtype: 'stem' },
  'stems': { category: 'bones', subtype: 'stem' },

  // Dust
  'dust': { category: 'dust', subtype: 'dust' },
  'magical dust': { category: 'dust', subtype: 'dust' },
  'aberrant dust': { category: 'dust', subtype: 'aberrantDust' },
  'aberrant': { category: 'dust', subtype: 'aberrantDust' },
  'celestial dust': { category: 'dust', subtype: 'celestialDust' },
  'celestial': { category: 'dust', subtype: 'celestialDust' },
  'draconic dust': { category: 'dust', subtype: 'draconicDust' },
  'dragon dust': { category: 'dust', subtype: 'draconicDust' },
  'elemental dust': { category: 'dust', subtype: 'elementalDust' },
  'fey dust': { category: 'dust', subtype: 'feyDust' },
  'fey': { category: 'dust', subtype: 'feyDust' },
  'fiend dust': { category: 'dust', subtype: 'fiendDust' },
  'fiendish dust': { category: 'dust', subtype: 'fiendDust' },
  'fiendish': { category: 'dust', subtype: 'fiendDust' },
  'plant dust': { category: 'dust', subtype: 'plantDust' },
  'undead dust': { category: 'dust', subtype: 'undeadDust' },

  // Hair
  'hair': { category: 'hair', subtype: 'hair' },
  'fur': { category: 'hair', subtype: 'fur' },
  'pelt': { category: 'hair', subtype: 'fur' },
  'feathers': { category: 'hair', subtype: 'feathers' },
  'feather': { category: 'hair', subtype: 'feathers' },
  'plumage': { category: 'hair', subtype: 'feathers' },
  'leaves': { category: 'hair', subtype: 'leaves' },
  'leaf': { category: 'hair', subtype: 'leaves' },
  'stitches': { category: 'hair', subtype: 'stitches' },

  // Hide
  'skin': { category: 'hide', subtype: 'skin' },
  'hide': { category: 'hide', subtype: 'skin' },
  'leather': { category: 'hide', subtype: 'skin' },
  'scales': { category: 'hide', subtype: 'scales' },
  'scale': { category: 'hide', subtype: 'scales' },
  'carapace': { category: 'hide', subtype: 'carapace' },
  'chitin': { category: 'hide', subtype: 'carapace' },
  'bark': { category: 'hide', subtype: 'bark' },
  'plates': { category: 'hide', subtype: 'plates' },
  'plate': { category: 'hide', subtype: 'plates' },
  'shell': { category: 'hide', subtype: 'shell' },
  'webbed membrane': { category: 'hide', subtype: 'webbedMembrane' },
  'wing membranes': { category: 'hide', subtype: 'webbedMembrane' },
  'wing membrane': { category: 'hide', subtype: 'webbedMembrane' },
  'membrane': { category: 'hide', subtype: 'webbedMembrane' },

  // Natural Weapons
  'blades': { category: 'naturalWeapons', subtype: 'blades' },
  'blade': { category: 'naturalWeapons', subtype: 'blades' },
  'claws': { category: 'naturalWeapons', subtype: 'claws' },
  'claw': { category: 'naturalWeapons', subtype: 'claws' },
  'talons': { category: 'naturalWeapons', subtype: 'claws' },
  'talon': { category: 'naturalWeapons', subtype: 'claws' },
  'horns': { category: 'naturalWeapons', subtype: 'horns' },
  'horn': { category: 'naturalWeapons', subtype: 'horns' },
  'antlers': { category: 'naturalWeapons', subtype: 'horns' },
  'antler': { category: 'naturalWeapons', subtype: 'horns' },
  'tusks': { category: 'naturalWeapons', subtype: 'horns' },
  'tusk': { category: 'naturalWeapons', subtype: 'horns' },
  'mandibles': { category: 'naturalWeapons', subtype: 'mandibles' },
  'mandible': { category: 'naturalWeapons', subtype: 'mandibles' },
  'pincers': { category: 'naturalWeapons', subtype: 'mandibles' },
  'beak': { category: 'naturalWeapons', subtype: 'mandibles' },
  'stinger': { category: 'naturalWeapons', subtype: 'needles' },
  'needles': { category: 'naturalWeapons', subtype: 'needles' },
  'needle': { category: 'naturalWeapons', subtype: 'needles' },
  'quills': { category: 'naturalWeapons', subtype: 'needles' },
  'quill': { category: 'naturalWeapons', subtype: 'needles' },
  'spines': { category: 'naturalWeapons', subtype: 'needles' },
  'spores': { category: 'naturalWeapons', subtype: 'spores' },
  'spore': { category: 'naturalWeapons', subtype: 'spores' },
  'teeth': { category: 'naturalWeapons', subtype: 'teeth' },
  'tooth': { category: 'naturalWeapons', subtype: 'teeth' },
  'fangs': { category: 'naturalWeapons', subtype: 'teeth' },
  'fang': { category: 'naturalWeapons', subtype: 'teeth' },
  'tentacles': { category: 'naturalWeapons', subtype: 'tentacles' },
  'tentacle': { category: 'naturalWeapons', subtype: 'tentacles' },

  // Organs
  'organ': { category: 'organs', subtype: 'organ' },
  'organs': { category: 'organs', subtype: 'organ' },
  'brain': { category: 'organs', subtype: 'brain' },
  'eyes': { category: 'organs', subtype: 'eyes' },
  'eye': { category: 'organs', subtype: 'eyes' },
  'flesh': { category: 'organs', subtype: 'flesh' },
  'flowers': { category: 'organs', subtype: 'flower' },
  'flower': { category: 'organs', subtype: 'flower' },
  'glands': { category: 'organs', subtype: 'glands' },
  'gland': { category: 'organs', subtype: 'glands' },
  'guts': { category: 'organs', subtype: 'guts' },
  'heart': { category: 'organs', subtype: 'heart' }
};

const SAFE_CATEGORY_DEFAULT_SUBTYPE = {
  animus: 'any',
  bones: 'bones',
  dust: 'dust',
  fluid: 'monsterBlood',
  hair: 'hair',
  hide: 'skin',
  naturalWeapons: 'naturalWeapon',
  organs: 'organ'
};

const VALID_SUBTYPES_BY_CATEGORY = Object.fromEntries(
  Object.entries(COMPONENT_CATEGORIES).map(([k, v]) => [k, new Set(v.subtypes.map(s => s.id))])
);

export const CREATURE_TYPE_NORMALIZE = {
  aberration: 'aberration',
  aberrant: 'aberration',
  beast: 'beast',
  celestial: 'celestial',
  construct: 'construct',
  dragon: 'dragon',
  draconic: 'dragon',
  elemental: 'elemental',
  fey: 'fey',
  fiend: 'fiend',
  fiendish: 'fiend',
  giant: 'giant',
  humanoid: 'humanoid',
  monstrosity: 'monstrosity',
  montrosity: 'monstrosity', // official typo in a MoD bio
  ooze: 'ooze',
  plant: 'plant',
  undead: 'undead'
};

/**
 * Inspect an NPC Actor's statblock (immunities, subtype, features, and item damage parts)
 * to auto-detect special recipe traits: 'lightning', 'coldImmune', 'shapechanger'.
 * @param {Actor|object} monsterActor
 * @returns {string[]}
 */
export function detectMonsterTraits(monsterActor) {
  if (!monsterActor) return [];
  const traits = new Set();

  // 1. Cold damage immunity (for Cold Snap Circlet)
  const di = monsterActor.system?.traits?.di?.value;
  if (di) {
    const hasCold = Array.isArray(di)
      ? di.includes('cold')
      : typeof di.has === 'function'
        ? di.has('cold')
        : false;
    if (hasCold) traits.add('coldImmune');
  }
  const mNameLower = (monsterActor.name || '').toLowerCase();
  if (/white dragon|silver dragon|winter troll|frost|ice/i.test(mNameLower) && /dragon|troll/i.test(mNameLower)) {
    if (/white dragon|silver dragon|winter troll/.test(mNameLower)) traits.add('coldImmune');
  }

  // 2. Shapechanger trait (for Mask of Monstrous Forms)
  const subTypeStr = `${monsterActor.system?.details?.type?.subtype || ''} ${monsterActor.system?.details?.type?.custom || ''}`.toLowerCase();
  if (subTypeStr.includes('shapechanger')) {
    traits.add('shapechanger');
  }

  // 3. Embedded features/attacks/spells: Shapechanger OR deals Lightning damage (Bracers of Arc Lightning)
  const items = monsterActor.items ?? [];
  for (const item of items) {
    const iName = (item.name || '').toLowerCase();
    if (/shapechanger|change shape|shapeshift/.test(iName)) {
      traits.add('shapechanger');
    }
    try {
      const sysObj = item.system?.toObject ? item.system.toObject() : item.system;
      const sysJson = JSON.stringify(sysObj || {});
      if (/"lightning"/i.test(sysJson)) {
        traits.add('lightning');
      }
    } catch (_err) {
      // ignore serialization edge cases
    }
  }

  if (/blue dragon|bronze dragon|storm troll|tower dragon|minazorond/.test(mNameLower)) {
    traits.add('lightning');
  }
  if (/doppelganger|mimic|\bwere(rat|wolf|boar|tiger|bear)\b/.test(mNameLower)) {
    traits.add('shapechanger');
  }

  return [...traits];
}

/**
 * Resolve any @Embed[Compendium....] journal page references inside a monster's biography HTML (cached).
 * @param {string} bioHtml
 * @returns {Promise<string>}
 */
async function expandEmbeddedBioHtml(bioHtml) {
  if (!bioHtml) return '';
  let combined = bioHtml;
  const embedRegex = /@Embed\[([^\s\]]+)/gi;
  const matches = [...bioHtml.matchAll(embedRegex)];
  for (const m of matches) {
    const uuid = m[1];
    if (EMBED_HTML_CACHE.has(uuid)) {
      combined += '\n' + EMBED_HTML_CACHE.get(uuid);
      continue;
    }
    try {
      const page = await fromUuid(uuid);
      const html = page?.text?.content || '';
      EMBED_HTML_CACHE.set(uuid, html);
      if (html) combined += '\n' + html;
    } catch (_err) {
      EMBED_HTML_CACHE.set(uuid, '');
    }
  }
  return combined;
}

/**
 * Parse a `Harvestable Components` HTML section into structured harvestable option objects,
 * plus metadata for `cannotHarvest` (e.g. Void Pirates) and `bonusDelerium` (e.g. Shardmaul Manticore).
 *
 * Returns an Array of parts (with `.meta = { cannotHarvest, cannotHarvestReason, bonusDelerium }` attached
 * so callers expecting an array AND callers inspecting `.meta` both work seamlessly).
 */
export function parseHarvestHtml(html, { monsterName, rarity, creatureType, traits = [], sourceCr = null } = {}) {
  const emptyWithMeta = (meta = {}) => {
    const arr = [];
    arr.meta = {
      cannotHarvest: false,
      cannotHarvestReason: '',
      bonusDelerium: null,
      ...meta
    };
    return arr;
  };

  if (!html) return emptyWithMeta();
  const idx = html.search(/Harvestable\s+Components/i);
  if (idx === -1) return emptyWithMeta();

  const tailHtml = html.slice(idx);

  // Detect explicit non-harvestable statement (e.g. Void Pirates)
  const plainSnippet = tailHtml.slice(0, 400).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (/cannot\s+be\s+harvested/i.test(plainSnippet)) {
    const reasonMatch = plainSnippet.match(/Harvestable\s+Components\s*(?:\([^)]+\))?\s*(.+?cannot\s+be\s+harvested\.?)/i);
    return emptyWithMeta({
      cannotHarvest: true,
      cannotHarvestReason: reasonMatch?.[1]?.trim() || 'This creature cannot be harvested.'
    });
  }

  // Optional rarity override inside heading e.g. "Harvestable Components (Very Rare)"
  let parsedRarity = rarity;
  const headMatch = tailHtml.slice(0, 140).match(/Harvestable\s+Components\s*\((Common|Uncommon|Rare|Very Rare|Legendary)\)/i);
  if (headMatch) {
    const raw = headMatch[1].toLowerCase().replace(/\s+/g, '');
    const map = { common: 'common', uncommon: 'uncommon', rare: 'rare', veryrare: 'veryRare', legendary: 'legendary' };
    if (map[raw]) parsedRarity = map[raw];
  }

  // Extract optional bonus Delerium line (e.g. Shardmaul Manticore: "Delerium: ... [[/r 1d6–2]] delerium fragments...")
  let bonusDelerium = null;
  const delMatch = tailHtml.slice(0, 1800).match(/<p[^>]*>\s*(?:<[^>]+>\s*)*Delerium\s*:\s*(?:<\/[^>]+>\s*)*([\s\S]*?)<\/p>/i);
  if (delMatch) {
    const rawDelText = delMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const rollTag = rawDelText.match(/\[\[\s*\/r(?:oll)?\s+([^\]]+)\]\]/i);
    const rollFormula = rollTag ? rollTag[1].replace(/[–—−]/g, '-').trim() : null;
    const cleanText = rawDelText.replace(/\[\[\s*\/r(?:oll)?\s+([^\]]+)\]\]/gi, '$1');
    bonusDelerium = {
      text: cleanText,
      rollFormula
    };
  }

  // Normalize HTML:
  // 1. Collapse raw source newlines FIRST so multiline <p><strong>Organs:</strong>\nEyes...</p> never splits!
  // 2. Turn block closing tags and <br> into clean line breaks.
  // 3. Merge dangling "Category:\nValue" (e.g. Bloated Dreg: <p>... Hair:</p><p>Hair. Hide: Skin.</p>).
  let text = tailHtml
    .slice(0, 2200)
    .replace(/[\r\n]+/g, ' ')
    .replace(/<hr\b[^>]*>/gi, '\n')
    .replace(/<\/(p|li|div|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/[ \t]+/g, ' ');

  text = text.replace(/\b(Animus|Bones?|Dust|Fluids?|Hair|Hide|Natural Weapons?|Organs?|Delerium)\s*:/gi, '\n$1:');
  text = text.replace(/\b(Animus|Bones?|Dust|Fluids?|Hair|Hide|Natural Weapons?|Organs?)\s*:\s*\n+\s*/gi, '$1: ');

  const parts = [];
  const seen = new Set();

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    const m = line.match(/^(Animus|Bones?|Dust|Fluids?|Hair|Hide|Natural Weapons?|Organs?)\s*:\s*(.+)$/i);
    if (!m) continue;

    const rawCat = m[1].toLowerCase();
    let category = 'organs';
    if (rawCat === 'animus') category = 'animus';
    else if (rawCat.startsWith('bone')) category = 'bones';
    else if (rawCat === 'dust') category = 'dust';
    else if (rawCat.startsWith('fluid')) category = 'fluid';
    else if (rawCat === 'hair') category = 'hair';
    else if (rawCat === 'hide') category = 'hide';
    else if (rawCat.startsWith('natural')) category = 'naturalWeapons';
    else if (rawCat.startsWith('organ')) category = 'organs';

    // Stop at sentence boundary if trailing lore follows
    const valuesText = m[2].split(/\.\s+[A-Z]/)[0].replace(/\.$/, '');
    const tokens = valuesText
      .split(/,|;|\bor\b/i)
      .map(t => t.replace(/\banimus\b/i, '').trim().replace(/\.$/, ''))
      .filter(Boolean);

    for (const token of tokens) {
      const lower = token.toLowerCase();
      if (category === 'animus') {
        const normType = CREATURE_TYPE_NORMALIZE[lower] || creatureType || 'monstrosity';
        const key = `animus:${normType}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const catEntry = findCatalogEntry('animus', normType);
        parts.push({
          key,
          category: 'animus',
          categoryLabel: getCategoryLabel('animus'),
          subtype: normType,
          label: `${normType.charAt(0).toUpperCase() + normType.slice(1)} Animus`,
          rarity: parsedRarity,
          rarityLabel: getRarityLabel(parsedRarity),
          creatureType: normType,
          sourceMonster: monsterName,
          sourceCr,
          traits,
          img: catEntry.img,
          vesselNote: ANIMUS_VESSEL_SIZES[parsedRarity] || ''
        });
      } else {
        const mapped = SUBTYPE_SYNONYMS[lower];
        const finalCat = mapped?.category ?? category;
        let finalSub = mapped?.subtype ?? SAFE_CATEGORY_DEFAULT_SUBTYPE[finalCat] ?? 'organ';
        if (!VALID_SUBTYPES_BY_CATEGORY[finalCat]?.has(finalSub)) {
          finalSub = SAFE_CATEGORY_DEFAULT_SUBTYPE[finalCat] ?? 'organ';
        }
        const key = `${finalCat}:${finalSub}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const catEntry = findCatalogEntry(finalCat, finalSub);
        parts.push({
          key,
          category: finalCat,
          categoryLabel: getCategoryLabel(finalCat),
          subtype: finalSub,
          label: catEntry?.name || token,
          rarity: parsedRarity,
          rarityLabel: getRarityLabel(parsedRarity),
          creatureType: creatureType || catEntry?.creatureType || '',
          sourceMonster: monsterName,
          sourceCr,
          traits,
          img: catEntry.img,
          vesselNote: ''
        });
      }
    }
  }

  parts.meta = {
    cannotHarvest: false,
    cannotHarvestReason: '',
    bonusDelerium
  };
  return parts;
}

/**
 * Fallback harvestable parts generator for standard SRD / homebrew non-humanoid monsters
 * that do not have an explicit Monsters of Drakkenheim `Harvestable Components` block.
 */
export function buildFallbackHarvestParts({ monsterName, rarity, creatureType, traits = [], sourceCr = null }) {
  const cType = (creatureType || 'monstrosity').toLowerCase();
  const list = [];

  const pushPart = (category, subtype) => {
    const entry = findCatalogEntry(category, subtype);
    list.push({
      key: `${category}:${subtype}`,
      category,
      categoryLabel: getCategoryLabel(category),
      subtype,
      label: entry.name,
      rarity,
      rarityLabel: getRarityLabel(rarity),
      creatureType: cType,
      sourceMonster: monsterName,
      sourceCr,
      traits,
      img: entry.img,
      vesselNote: category === 'animus' ? (ANIMUS_VESSEL_SIZES[rarity] || '') : ''
    });
  };

  if (ANIMUS_CAPABLE_TYPES.has(cType)) {
    pushPart('animus', cType);
  }

  if (cType === 'plant') {
    pushPart('fluid', 'sap');
    pushPart('hide', 'bark');
    pushPart('hair', 'leaves');
    pushPart('bones', 'stem');
    pushPart('organs', 'flower');
    pushPart('dust', 'plantDust');
  } else if (cType === 'ooze') {
    pushPart('fluid', 'goopyOoze');
    pushPart('fluid', 'acidicBile');
    pushPart('fluid', 'mucus');
  } else if (cType === 'elemental') {
    pushPart('fluid', 'elementalFluid');
    pushPart('dust', 'elementalDust');
    pushPart('hide', 'plates');
  } else if (cType === 'construct') {
    pushPart('hide', 'plates');
    pushPart('fluid', 'chemicalSolution');
    pushPart('organs', 'eyes');
  } else if (cType === 'undead') {
    pushPart('dust', 'undeadDust');
    pushPart('fluid', 'ectoplasm');
    pushPart('bones', 'skull');
    pushPart('bones', 'spine');
    pushPart('fluid', 'monsterBlood');
  } else if (cType === 'dragon') {
    pushPart('hide', 'scales');
    pushPart('fluid', 'monsterBlood');
    pushPart('dust', 'draconicDust');
    pushPart('organs', 'heart');
    pushPart('organs', 'glands');
    pushPart('naturalWeapons', 'teeth');
    pushPart('naturalWeapons', 'claws');
    pushPart('bones', 'spine');
  } else {
    pushPart('fluid', 'monsterBlood');
    pushPart('bones', 'skull');
    pushPart('bones', 'spine');
    pushPart('hide', 'skin');
    pushPart('naturalWeapons', 'claws');
    pushPart('naturalWeapons', 'teeth');
    pushPart('organs', 'heart');
    pushPart('organs', 'eyes');
    if (cType === 'aberration') pushPart('dust', 'aberrantDust');
    if (cType === 'fey') pushPart('dust', 'feyDust');
    if (cType === 'fiend') pushPart('dust', 'fiendDust');
    if (cType === 'celestial') pushPart('dust', 'celestialDust');
  }

  return list;
}

/**
 * Extract complete harvest profile for any NPC Actor (canvas token or compendium monster).
 * @param {Actor} monsterActor
 */
export async function getHarvestProfileForMonster(monsterActor) {
  if (!monsterActor) return null;
  const cr = monsterActor.system?.details?.cr ?? 0;
  const rarity = crToRarity(cr);
  const rawType = monsterActor.system?.details?.type?.value || 'monstrosity';
  const creatureType = CREATURE_TYPE_NORMALIZE[String(rawType).toLowerCase()] || String(rawType).toLowerCase();
  const monsterName = monsterActor.name || 'Unknown Monster';
  const traits = detectMonsterTraits(monsterActor);

  const bioHtml = `${monsterActor.system?.details?.biography?.value || ''}\n${monsterActor.system?.details?.biography?.public || ''}`;
  const expanded = await expandEmbeddedBioHtml(bioHtml);
  const parsed = parseHarvestHtml(expanded, { monsterName, rarity, creatureType, traits, sourceCr: cr });
  const meta = parsed.meta || {};
  const parsedFromMod = parsed.length > 0;

  // Humanoid creatures & explicit "cannot be harvested" creatures are blocked by default (Appendix D)
  if (meta.cannotHarvest || (!parsedFromMod && creatureType === 'humanoid')) {
    const overrideParts = buildFallbackHarvestParts({ monsterName, rarity, creatureType, traits, sourceCr: cr });
    return {
      name: monsterName,
      img: monsterActor.img || 'icons/svg/mystery-man.svg',
      cr,
      rarity,
      rarityLabel: getRarityLabel(rarity),
      creatureType,
      creatureTypeLabel: creatureType.charAt(0).toUpperCase() + creatureType.slice(1),
      traits,
      parsedFromMod: Boolean(meta.cannotHarvest),
      cannotHarvest: true,
      cannotHarvestReason: meta.cannotHarvestReason || 'Due to their humanoid origins, humanoid creatures cannot be harvested for magical components (Appendix D).',
      bonusDelerium: meta.bonusDelerium || null,
      parts: [],
      overrideParts
    };
  }

  const parts = parsedFromMod
    ? [...parsed]
    : buildFallbackHarvestParts({ monsterName, rarity, creatureType, traits, sourceCr: cr });

  return {
    name: monsterName,
    img: monsterActor.img || 'icons/svg/mystery-man.svg',
    cr,
    rarity: parts[0]?.rarity || rarity,
    rarityLabel: getRarityLabel(parts[0]?.rarity || rarity),
    creatureType,
    creatureTypeLabel: creatureType.charAt(0).toUpperCase() + creatureType.slice(1),
    traits,
    parsedFromMod,
    cannotHarvest: false,
    cannotHarvestReason: '',
    bonusDelerium: meta.bonusDelerium || null,
    parts,
    overrideParts: parts
  };
}

// =========================================================================
// MULTIPLAYER PER-CORPSE TOKEN TRACKING (Collector's Choice, Appendix D p. 379)
// =========================================================================

/**
 * Resolve a TokenDocument from `{ sceneId, tokenId }` or a Token/TokenDocument object.
 */
export function resolveCorpseTokenDoc(tokenRef) {
  if (!tokenRef) return null;
  if (tokenRef.documentName === 'Token') return tokenRef;
  if (tokenRef.document?.documentName === 'Token') return tokenRef.document;
  if (tokenRef.sceneId && tokenRef.tokenId) {
    const scene = game.scenes?.get(tokenRef.sceneId);
    return scene?.tokens?.get(tokenRef.tokenId) ?? null;
  }
  return null;
}

/**
 * Read harvested entries recorded on a TokenDocument.
 * @returns {Array<{ partKey: string, partLabel: string, actorId: string, actorName: string, userId?: string, timestamp?: number }>}
 */
export function getCorpseHarvestEntries(tokenRef) {
  const tokenDoc = resolveCorpseTokenDoc(tokenRef);
  if (!tokenDoc) return [];
  const raw = tokenDoc.getFlag?.(MODULE_ID, 'harvested') ?? tokenDoc.flags?.[MODULE_ID]?.harvested;
  return Array.isArray(raw) ? raw : [];
}

/**
 * Append a harvest entry to a TokenDocument (called on an authorized GM/owner client).
 */
export async function appendCorpseHarvestOnAuthorized(tokenRef, entry) {
  const tokenDoc = resolveCorpseTokenDoc(tokenRef);
  if (!tokenDoc || !tokenDoc.isOwner) return false;
  const current = foundry.utils.deepClone(getCorpseHarvestEntries(tokenDoc));
  current.push({
    partKey: entry.partKey,
    partLabel: entry.partLabel,
    actorId: entry.actorId,
    actorName: entry.actorName,
    userId: entry.userId || game.user.id,
    timestamp: Date.now()
  });
  await tokenDoc.setFlag(MODULE_ID, 'harvested', current);
  return true;
}

/**
 * Clear all recorded harvests on a TokenDocument (GM Reset Corpse button).
 */
export async function resetCorpseHarvest(tokenRef) {
  const tokenDoc = resolveCorpseTokenDoc(tokenRef);
  if (!tokenDoc) return false;
  if (tokenDoc.isOwner) {
    await tokenDoc.unsetFlag(MODULE_ID, 'harvested');
    return true;
  }
  const activeGM = game.users.activeGM;
  if (!activeGM) return false;
  game.socket.emit(SOCKET_NAME, {
    action: 'resetCorpseHarvest',
    processorUserId: activeGM.id,
    payload: { sceneId: tokenDoc.parent?.id, tokenId: tokenDoc.id }
  });
  return true;
}

/**
 * Validate whether `recipientActorId` is blocked from harvesting `partKey` on `tokenRef`
 * under strict Collector's Choice rules (unless `gmOverride` is true).
 * @returns {{ blocked: boolean, reason: string }}
 */
export function checkCorpseHarvestLock(tokenRef, recipientActorId, partKey, { gmOverride = false } = {}) {
  if (gmOverride) return { blocked: false, reason: '' };
  const entries = getCorpseHarvestEntries(tokenRef);
  if (!entries.length) return { blocked: false, reason: '' };

  // 1. Has this specific character already harvested a part from this corpse?
  const partyId = game.settings?.get?.(MODULE_ID, 'partyGroupActor');
  if (recipientActorId && recipientActorId !== partyId) {
    const byActor = entries.find(e => e.actorId === recipientActorId);
    if (byActor) {
      return {
        blocked: true,
        reason: `${byActor.actorName} already harvested ${byActor.partLabel} from this corpse (1 component per character per corpse).`
      };
    }
  }

  // 2. Has another character already taken this exact body part from this corpse?
  const byPart = entries.find(e => e.partKey === partKey);
  if (byPart) {
    return {
      blocked: true,
      reason: `${byPart.partLabel} was already harvested from this corpse by ${byPart.actorName}.`
    };
  }

  return { blocked: false, reason: '' };
}

/**
 * Validate Animus Vessel item & rarity rank (>= required Animus rarity).
 */
function validateVesselForPart(part, vessel) {
  if (part.category !== 'animus') return { ok: true, vesselItem: null, info: null };
  if (!vessel?.actorId || !vessel?.itemId) {
    return {
      ok: false,
      error: game.i18n.format('PPDC.Notifications.HarvestVesselRequired', {
        vessel: ANIMUS_VESSEL_SIZES[part.rarity] || 'Animus Vessel',
        rarity: getRarityLabel(part.rarity)
      })
    };
  }
  const vesselActor = game.actors.get(vessel.actorId);
  const vesselItem = vesselActor?.items?.get(vessel.itemId);
  const info = getAnimusVesselInfo(vesselItem);
  const minRank = RARITY_INDEX[part.rarity] ?? 0;
  if (!vesselItem || !info || info.rarityRank < minRank) {
    return {
      ok: false,
      error: game.i18n.localize('PPDC.Notifications.HarvestVesselMissing')
    };
  }
  return { ok: true, vesselActor, vesselItem, info };
}

/**
 * Grant a harvested component item to a recipient actor (locally if owned, or via active GM socket).
 * Enforces Animus Vessel rarity & consumption + per-corpse multiplayer lock.
 */
export async function grantHarvestedComponent(
  targetActorId,
  part,
  { vessel = null, tokenRef = null, gmOverride = false } = {}
) {
  const targetActor = game.actors.get(targetActorId);
  if (!targetActor || !part) return false;

  const tokenDoc = resolveCorpseTokenDoc(tokenRef);
  const corpseRefPayload = tokenDoc
    ? { sceneId: tokenDoc.parent?.id, tokenId: tokenDoc.id }
    : null;

  // Enforce per-corpse lock before proceeding
  if (tokenDoc) {
    const lock = checkCorpseHarvestLock(tokenDoc, targetActorId, part.key, { gmOverride });
    if (lock.blocked) {
      ui.notifications.warn(lock.reason);
      return false;
    }
  }

  // Strictly enforce Animus Vessel / Delerium requirement & rarity rank
  const vCheck = validateVesselForPart(part, vessel);
  if (!vCheck.ok) {
    ui.notifications.warn(vCheck.error);
    return false;
  }

  const itemData = buildComponentItemData({
    category: part.category,
    subtype: part.subtype,
    rarity: part.rarity,
    creatureType: part.creatureType,
    sourceMonster: part.sourceMonster,
    sourceCr: part.sourceCr ?? null,
    traits: part.traits || [],
    img: part.img,
    quantity: 1
  });

  const requiresVessel = part.category === 'animus';
  const canUpdateTokenLocally = !tokenDoc || tokenDoc.isOwner;
  const canExecuteLocally =
    targetActor.isOwner &&
    (!requiresVessel || vCheck.vesselActor?.isOwner) &&
    canUpdateTokenLocally;

  if (canExecuteLocally) {
    if (requiresVessel) {
      await executeLocalConsumption([{ actorId: vessel.actorId, itemId: vessel.itemId, qty: 1 }]);
    }
    const createdItem = await addComponentStackToActor(targetActor, itemData);
    if (tokenDoc) {
      await appendCorpseHarvestOnAuthorized(tokenDoc, {
        partKey: part.key,
        partLabel: part.label,
        actorId: targetActor.id,
        actorName: targetActor.name,
        userId: game.user.id
      });
    }
    ui.notifications.info(
      game.i18n.format('PPDC.Notifications.HarvestAdded', {
        component: itemData.name,
        rarity: getRarityLabel(part.rarity),
        actor: targetActor.name
      })
    );
    if (shouldPostChat()) {
      await postHarvestChatCard({
        actor: targetActor,
        itemData,
        createdItem,
        part,
        consumedVesselName: vessel?.name || ''
      });
    }
    return true;
  }

  const activeGM = game.users.activeGM;
  if (!activeGM) {
    ui.notifications.warn(game.i18n.localize('PPDC.Notifications.NoActiveGM'));
    return false;
  }

  // Note: Even if player owns targetActor + vesselActor, if tokenDoc is unowned (enemy corpse),
  // we either run item grant locally + emit corpse log to GM, OR let GM execute atomically!
  // Letting GM execute atomically guarantees zero race conditions on shared corpses & Party Pool vessels!
  game.socket.emit(SOCKET_NAME, {
    action: 'grantHarvestedComponent',
    processorUserId: activeGM.id,
    payload: {
      targetActorId,
      itemData,
      part,
      vessel: requiresVessel ? { actorId: vessel.actorId, itemId: vessel.itemId, name: vessel.name } : null,
      corpseRef: corpseRefPayload,
      gmOverride: Boolean(gmOverride && game.user.isGM),
      requesterUserId: game.user.id
    }
  });
  ui.notifications.info(game.i18n.localize('PPDC.Notifications.HarvestRequestSent'));
  return true;
}

/**
 * Executed on the active GM client to atomically validate corpse lock + vessel rarity,
 * deduct the vessel, create the component in the pouch, record corpse harvest, and notify the player.
 */
export async function executeGrantHarvestedComponentAuthorized(payload) {
  const {
    targetActorId,
    itemData,
    part,
    vessel,
    corpseRef,
    gmOverride,
    requesterUserId
  } = payload || {};

  const sendFeedback = (ok, message) => {
    if (requesterUserId && requesterUserId !== game.user.id) {
      game.socket.emit(SOCKET_NAME, {
        action: ok ? 'harvestResolved' : 'harvestFailed',
        targetUserId: requesterUserId,
        payload: { message }
      });
    }
  };

  const targetActor = game.actors.get(targetActorId);
  if (!targetActor || !itemData || !part) {
    sendFeedback(false, 'Harvest failed: target actor or component data missing.');
    return false;
  }

  // Re-verify corpse lock on GM (prevents simultaneous 2-player click race!)
  const tokenDoc = resolveCorpseTokenDoc(corpseRef);
  if (tokenDoc) {
    const lock = checkCorpseHarvestLock(tokenDoc, targetActorId, part.key, { gmOverride });
    if (lock.blocked) {
      sendFeedback(false, lock.reason);
      return false;
    }
  }

  // Re-verify vessel existence & rarity rank on GM (prevents simultaneous vessel race!)
  const vCheck = validateVesselForPart(part, vessel);
  if (!vCheck.ok) {
    sendFeedback(false, vCheck.error);
    return false;
  }

  if (part.category === 'animus' && vessel) {
    await executeLocalConsumption([{ actorId: vessel.actorId, itemId: vessel.itemId, qty: 1 }]);
  }

  const createdItem = await addComponentStackToActor(targetActor, itemData);

  if (tokenDoc) {
    await appendCorpseHarvestOnAuthorized(tokenDoc, {
      partKey: part.key,
      partLabel: part.label,
      actorId: targetActor.id,
      actorName: targetActor.name,
      userId: requesterUserId || game.user.id
    });
  }

  const successMsg = game.i18n.format('PPDC.Notifications.HarvestAdded', {
    component: itemData.name,
    rarity: getRarityLabel(part.rarity),
    actor: targetActor.name
  });
  sendFeedback(true, successMsg);

  if (shouldPostChat()) {
    await postHarvestChatCard({
      actor: targetActor,
      itemData,
      createdItem,
      part,
      consumedVesselName: vessel?.name || ''
    });
  }
  return true;
}

/**
 * Post a clean native dnd5e2-styled chat card when a monster component is harvested.
 */
export async function postHarvestChatCard({ actor, itemData, createdItem = null, part, consumedVesselName = '' }) {
  const rarity = part?.rarity || itemData?.system?.rarity || 'uncommon';
  const vesselSuffix = consumedVesselName ? ` (Contained in ${consumedVesselName}, consumed)` : '';
  const uuidLink = createdItem?.uuid ? formatUuidLink(createdItem.uuid, itemData.name) : '';
  const content = await foundry.applications.handlebars.renderTemplate(
    `modules/${MODULE_ID}/templates/chat/crafted-item-card.hbs`,
    {
      kicker: 'Component Harvested',
      title: itemData.name,
      img: itemData.img,
      rarity,
      rarityLabel: getRarityLabel(rarity),
      body: `${actor.name} harvested ${itemData.name} (${getRarityLabel(rarity)} ${getCategoryLabel(part?.category || '')}) from ${part?.sourceMonster || 'a defeated monster'}.${vesselSuffix}`,
      uuidLink,
      consumptions: consumedVesselName ? [{ name: consumedVesselName }] : []
    }
  );
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content,
    flags: { [MODULE_ID]: { cardType: 'harvest', actorId: actor.id } }
  });
}

/**
 * Add a component item payload to an actor's Monster Components Pouch (auto-creating the pouch if missing),
 * stacking ONLY if all component flags (including traits) match identically.
 */
export async function addComponentStackToActor(targetActor, itemData) {
  if (!targetActor || !itemData) return null;
  const qty = Math.max(1, Math.floor(Number(itemData.system?.quantity ?? 1)));

  const pouch = await ensureComponentPouch(targetActor);
  const pouchId = pouch?.id ?? null;

  const existing =
    targetActor.items.find(i => i.system?.container === pouchId && areComponentsStackCompatible(itemData, i)) ??
    targetActor.items.find(i => areComponentsStackCompatible(itemData, i));

  if (existing) {
    const cur = Math.max(0, Math.floor(Number(existing.system?.quantity ?? 0)));
    const update = { 'system.quantity': cur + qty };
    if (pouchId && existing.system?.container !== pouchId) {
      update['system.container'] = pouchId;
    }
    await existing.update(update);
    return existing;
  }

  const clone = foundry.utils.deepClone(itemData);
  if (pouchId) {
    clone.system ??= {};
    clone.system.container = pouchId;
  }

  const created = await targetActor.createEmbeddedDocuments('Item', [clone]);
  return created?.[0] ?? null;
}
