// scripts/constants.js

export const MODULE_ID = 'pp-drakkenheim-crafting';
export const SOCKET_NAME = `module.${MODULE_ID}`;
export const MOD_MODULE_ID = 'drakkenheim-monsters';
export const MOD_ITEMS_PACK = 'drakkenheim-monsters.items';
export const MOD_MONSTERS_PACK = 'drakkenheim-monsters.monsters';
export const MOD_GUIDE_PACK = 'drakkenheim-monsters.guide';
export const COMPONENTS_PACK = `${MODULE_ID}.monster-components`;

export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'veryRare', 'legendary'];

export const RARITY_INDEX = Object.fromEntries(RARITY_ORDER.map((r, i) => [r, i]));

export const RARITY_LABELS = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  veryRare: 'Very Rare',
  legendary: 'Legendary'
};

export const WORKSHOP_ORDER = ['none', ...RARITY_ORDER];

export const SCHEMATIC_PRICES_GP = {
  common: 5,
  uncommon: 50,
  rare: 500,
  veryRare: 5000,
  legendary: 50000
};

export const ANIMUS_VESSEL_SIZES = {
  common: 'Delerium Chip',
  uncommon: 'Delerium Fragment',
  rare: 'Delerium Shard',
  veryRare: 'Delerium Crystal',
  legendary: 'Delerium Geode'
};

export const DELERIUM_ITEM_NAMES = {
  common: 'Delerium Chip',
  uncommon: 'Delerium Fragment',
  rare: 'Delerium Shard',
  veryRare: 'Delerium Crystal',
  legendary: 'Delerium Geode'
};

/**
 * Special Monster Traits required by specific Appendix E recipes
 * (Bracers of Arc Lightning, Cold Snap Circlet, Mask of Monstrous Forms).
 */
export const COMPONENT_TRAITS = [
  { id: 'lightning', label: 'Deals Lightning Damage', shortLabel: 'Lightning' },
  { id: 'coldImmune', label: 'Cold Immune', shortLabel: 'Cold-Immune' },
  { id: 'shapechanger', label: 'Shapechanger Trait', shortLabel: 'Shapechanger' }
];

export const COMPONENT_TRAIT_LABELS = Object.fromEntries(
  COMPONENT_TRAITS.map(t => [t.id, t.shortLabel])
);

/**
 * Appendix D p. 380 — Component Base Price & Creature Type Price Multiplier
 */
export const COMPONENT_BASE_PRICE_DESC = {
  common: '1d4 × 10 GP (~25 GP)',
  uncommon: '1d6 × 20 GP (~70 GP)',
  rare: '3d6 × 200 GP (~2,100 GP)',
  veryRare: '1d6 × 2,000 GP (~7,000 GP)',
  legendary: '2d6 × 5,000 GP (~35,000 GP; CR 21+ Priceless)'
};

export const COMPONENT_ROLL_FORMULAS = {
  common: { dice: '1d4', baseMult: 10, label: '1d4 × 10 GP' },
  uncommon: { dice: '1d6', baseMult: 20, label: '1d6 × 20 GP' },
  rare: { dice: '3d6', baseMult: 200, label: '3d6 × 200 GP' },
  veryRare: { dice: '1d6', baseMult: 2000, label: '1d6 × 2,000 GP' },
  legendary: { dice: '2d6', baseMult: 5000, label: '2d6 × 5,000 GP' }
};

export const COMPONENT_BASE_PRICE_AVG = {
  common: 25,
  uncommon: 70,
  rare: 2100,
  veryRare: 7000,
  legendary: 35000
};

export const CREATURE_TYPE_PRICE_MULT = {
  giant: 1,
  monstrosity: 1,
  plant: 1,
  beast: 1,
  humanoid: 1,
  construct: 1.5,
  elemental: 1.5,
  ooze: 1.5,
  undead: 1.5,
  aberration: 2,
  dragon: 2,
  celestial: 3,
  fey: 3,
  fiend: 3
};

/**
 * Appendix D p. 377 — Component Rarity by Monster Challenge Rating
 * @param {number|string|null|undefined} cr
 * @returns {string}
 */
export function crToRarity(cr) {
  const num = Number(cr ?? 0);
  if (!Number.isFinite(num) || num < 1) return 'common';
  if (num <= 4) return 'uncommon';
  if (num <= 10) return 'rare';
  if (num <= 16) return 'veryRare';
  return 'legendary';
}

/**
 * Estimate average market value in GP for a monster component (Appendix D p. 380).
 */
export function estimateComponentValueGp(rarity, creatureType = '') {
  const base = COMPONENT_BASE_PRICE_AVG[rarity] ?? 70;
  const mult = CREATURE_TYPE_PRICE_MULT[String(creatureType).toLowerCase()] ?? 1;
  return Math.round(base * mult);
}

/**
 * Build an HTML-safe Foundry @UUID[...] string for triple-brace {{{uuidLink}}} rendering
 * without turning apostrophes (e.g. Champion's Weapon) into &#x27;.
 */
export function formatUuidLink(uuid, label) {
  if (!uuid) return '';
  const safeUuid = String(uuid).replace(/[\[\]<>"]/g, '');
  const safeLabel = String(label || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\}/g, ')');
  return `@UUID[${safeUuid}]{${safeLabel}}`;
}

/**
 * The 8 Official Component Categories (Appendix D p. 378)
 */
export const COMPONENT_CATEGORIES = {
  animus: {
    id: 'animus',
    label: 'Animus',
    icon: 'fa-solid fa-wand-magic-sparkles',
    subtypes: [
      { id: 'any', label: 'Any Animus' },
      { id: 'aberration', label: 'Aberration Animus' },
      { id: 'celestial', label: 'Celestial Animus' },
      { id: 'construct', label: 'Construct Animus' },
      { id: 'dragon', label: 'Dragon Animus' },
      { id: 'elemental', label: 'Elemental Animus' },
      { id: 'fey', label: 'Fey Animus' },
      { id: 'fiend', label: 'Fiend Animus' },
      { id: 'giant', label: 'Giant Animus' },
      { id: 'monstrosity', label: 'Monstrosity Animus' },
      { id: 'ooze', label: 'Ooze Animus' },
      { id: 'plant', label: 'Plant Animus' },
      { id: 'undead', label: 'Undead Animus' }
    ]
  },
  bones: {
    id: 'bones',
    label: 'Bones',
    icon: 'fa-solid fa-bone',
    subtypes: [
      { id: 'bones', label: 'Bones (Generic)' },
      { id: 'skull', label: 'Skull' },
      { id: 'spine', label: 'Spine' },
      { id: 'ribs', label: 'Ribs' },
      { id: 'stem', label: 'Stem' }
    ]
  },
  dust: {
    id: 'dust',
    label: 'Dust',
    icon: 'fa-solid fa-wind',
    subtypes: [
      { id: 'dust', label: 'Magical Dust (Generic)' },
      { id: 'aberrantDust', label: 'Aberrant Dust' },
      { id: 'celestialDust', label: 'Celestial Dust' },
      { id: 'draconicDust', label: 'Draconic Dust' },
      { id: 'elementalDust', label: 'Elemental Dust' },
      { id: 'feyDust', label: 'Fey Dust' },
      { id: 'fiendDust', label: 'Fiend Dust' },
      { id: 'plantDust', label: 'Plant Dust' },
      { id: 'undeadDust', label: 'Undead Dust' }
    ]
  },
  fluid: {
    id: 'fluid',
    label: 'Fluid',
    icon: 'fa-solid fa-droplet',
    subtypes: [
      { id: 'monsterBlood', label: 'Monster Blood' },
      { id: 'contaminatedIchor', label: 'Contaminated Ichor' },
      { id: 'elementalFluid', label: 'Elemental Fluid' },
      { id: 'ectoplasm', label: 'Ectoplasm' },
      { id: 'acidicBile', label: 'Acidic Bile' },
      { id: 'chemicalSolution', label: 'Chemical Solution' },
      { id: 'goopyOoze', label: 'Goopy Ooze' },
      { id: 'mucus', label: 'Mucus' },
      { id: 'sap', label: 'Sap' },
      { id: 'venom', label: 'Venom' }
    ]
  },
  hair: {
    id: 'hair',
    label: 'Hair',
    icon: 'fa-solid fa-feather',
    subtypes: [
      { id: 'hair', label: 'Hair' },
      { id: 'fur', label: 'Fur' },
      { id: 'feathers', label: 'Feathers' },
      { id: 'leaves', label: 'Leaves' },
      { id: 'stitches', label: 'Stitches' }
    ]
  },
  hide: {
    id: 'hide',
    label: 'Hide',
    icon: 'fa-solid fa-shield-halved',
    subtypes: [
      { id: 'skin', label: 'Skin' },
      { id: 'scales', label: 'Scales' },
      { id: 'carapace', label: 'Carapace' },
      { id: 'bark', label: 'Bark' },
      { id: 'plates', label: 'Plates' },
      { id: 'shell', label: 'Shell' },
      { id: 'webbedMembrane', label: 'Webbed Membrane' }
    ]
  },
  naturalWeapons: {
    id: 'naturalWeapons',
    label: 'Natural Weapons',
    icon: 'fa-solid fa-paw',
    subtypes: [
      { id: 'naturalWeapon', label: 'Natural Weapon (Generic)' },
      { id: 'blades', label: 'Blades' },
      { id: 'claws', label: 'Claws' },
      { id: 'horns', label: 'Horns' },
      { id: 'mandibles', label: 'Mandibles' },
      { id: 'needles', label: 'Needles' },
      { id: 'spores', label: 'Spores' },
      { id: 'teeth', label: 'Teeth' },
      { id: 'tentacles', label: 'Tentacles' }
    ]
  },
  organs: {
    id: 'organs',
    label: 'Organs',
    icon: 'fa-solid fa-heart',
    subtypes: [
      { id: 'organ', label: 'Organ (Generic)' },
      { id: 'brain', label: 'Brain' },
      { id: 'eyes', label: 'Eyes' },
      { id: 'flesh', label: 'Flesh' },
      { id: 'flower', label: 'Flower' },
      { id: 'glands', label: 'Glands' },
      { id: 'guts', label: 'Guts' },
      { id: 'heart', label: 'Heart' }
    ]
  }
};

export const CREATURE_TYPES = [
  'aberration',
  'beast',
  'celestial',
  'construct',
  'dragon',
  'elemental',
  'fey',
  'fiend',
  'giant',
  'humanoid',
  'monstrosity',
  'ooze',
  'plant',
  'undead'
];

export const ANIMUS_CAPABLE_TYPES = new Set([
  'aberration',
  'celestial',
  'construct',
  'dragon',
  'elemental',
  'fey',
  'fiend',
  'giant',
  'monstrosity',
  'ooze',
  'plant',
  'undead'
]);

/**
 * Appendix D p. 378 — Tool Proficiency Basic Recipes
 * Keys match CONFIG.DND5E.tools keys in dnd5e v6.x
 */
export const TOOL_BASIC_RECIPES = {
  alchemist: {
    label: "Alchemist's Supplies",
    recipes: [
      'srd-potion-of-healing',
      'srd-potion-of-greater-healing',
      'srd-potion-of-superior-healing',
      'srd-potion-of-supreme-healing',
      'srd-potion-of-resistance',
      'mod-potion-of-controlled-mutation'
    ]
  },
  brewer: {
    label: "Brewer's Supplies",
    recipes: [
      'srd-potion-of-healing',
      'srd-potion-of-greater-healing',
      'srd-potion-of-superior-healing',
      'srd-potion-of-supreme-healing',
      'srd-potion-of-resistance',
      'mod-everhot-stew-pot'
    ]
  },
  calligrapher: {
    label: "Calligrapher's Supplies",
    recipes: [
      'srd-spell-scroll-common',
      'srd-spell-scroll-uncommon',
      'srd-spell-scroll-rare',
      'srd-spell-scroll-very-rare',
      'srd-spell-scroll-legendary',
      'mod-scroll-of-spell-power'
    ]
  },
  carpenter: {
    label: "Carpenter's Tools",
    recipes: [
      'srd-shield-1',
      'srd-weapon-1',
      'mod-wand-of-the-precocious-apprentice'
    ]
  },
  cartographer: {
    label: "Cartographer's Supplies",
    recipes: [
      'srd-spell-scroll-common',
      'srd-spell-scroll-uncommon',
      'srd-spell-scroll-rare',
      'srd-spell-scroll-very-rare',
      'srd-spell-scroll-legendary',
      'mod-scroll-of-spell-power'
    ]
  },
  cobbler: {
    label: "Cobbler's Tools",
    recipes: [
      'mod-retracer-boots',
      'mod-swashbucklers-boots'
    ]
  },
  cook: {
    label: "Cook's Utensils",
    recipes: [
      'srd-potion-of-healing',
      'srd-potion-of-greater-healing',
      'srd-potion-of-superior-healing',
      'srd-potion-of-supreme-healing',
      'srd-potion-of-resistance',
      'mod-everhot-stew-pot'
    ]
  },
  glassblower: {
    label: "Glassblower's Tools",
    recipes: [
      'mod-charm-of-swarms',
      'mod-familiar-figurine'
    ]
  },
  jeweler: {
    label: "Jeweler's Tools",
    recipes: [
      'mod-pendant-of-prismatic-protection'
    ]
  },
  leatherworker: {
    label: "Leatherworker's Tools",
    recipes: [
      'mod-hazewind-cape',
      'mod-swashbucklers-boots'
    ]
  },
  mason: {
    label: "Mason's Tools",
    recipes: [
      'mod-dazing-hammer',
      'mod-familiar-figurine'
    ]
  },
  painter: {
    label: "Painter's Supplies",
    recipes: [
      'srd-spell-scroll-common',
      'srd-spell-scroll-uncommon',
      'srd-spell-scroll-rare',
      'srd-spell-scroll-very-rare',
      'srd-spell-scroll-legendary',
      'mod-scroll-of-spell-power'
    ]
  },
  potter: {
    label: "Potter's Tools",
    recipes: [
      'mod-charm-of-swarms',
      'mod-familiar-figurine'
    ]
  },
  smith: {
    label: "Smith's Tools",
    recipes: [
      'srd-weapon-1',
      'srd-shield-1',
      'mod-champions-weapon'
    ]
  },
  tinker: {
    label: "Tinker's Tools",
    recipes: [
      'srd-ammunition-1',
      'mod-pendant-of-prismatic-protection'
    ]
  },
  weaver: {
    label: "Weaver's Tools",
    recipes: [
      'mod-hazewind-cape',
      'mod-swashbucklers-boots'
    ]
  },
  woodcarver: {
    label: "Woodcarver's Tools",
    recipes: [
      'mod-wand-of-the-precocious-apprentice',
      'mod-wand-of-jinxes'
    ]
  }
};

export function getSubtypeLabel(category, subtype) {
  const cat = COMPONENT_CATEGORIES[category];
  if (!cat) return subtype || category || '';
  const hit = cat.subtypes.find(s => s.id === subtype);
  return hit?.label ?? subtype ?? cat.label;
}

export function getCategoryLabel(category) {
  return COMPONENT_CATEGORIES[category]?.label ?? category ?? '';
}

export function getRarityLabel(rarity) {
  return RARITY_LABELS[rarity] ?? rarity ?? '';
}
