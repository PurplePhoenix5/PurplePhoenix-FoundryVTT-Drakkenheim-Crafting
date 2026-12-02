// scripts/data/recipes.js
// Complete book-accurate recipe database for Monsters of Drakkenheim (Appendix D & Appendix E)
// plus all official SRD Recipes listed in Appendix E & Basic Recipes table (p. 378).
// Every recipe links directly to the official compendium item UUID (drakkenheim-monsters.items / dnd5e.equipment24).

/**
 * Slot Schema:
 * {
 *   label: string,                // Human-readable requirement from the book
 *   category: string,             // 'animus' | 'bones' | 'dust' | 'fluid' | 'hair' | 'hide' | 'naturalWeapons' | 'organs'
 *   subtypes?: string[],          // Accepted subtypes (empty/omitted = any subtype in category)
 *   creatureTypes?: string[],     // Accepted creature types (empty/omitted = any)
 *   monsters?: string[],          // Substring match against component sourceMonster (lowercase, OR match)
 *   allowLowerRarity?: boolean,   // Appendix D p. 378 exception (e.g. Dryad Skull / Banshee Hair for Ghost Sight Bow)
 *   note?: string                 // Extra flavor or GM guidance note
 * }
 */

export const RECIPES = [
  // =========================================================================
  // MONSTERS OF DRAKKENHEIM — 54 OFFICIAL MAGIC ITEMS (58 Tiered Entries)
  // =========================================================================
  {
    id: 'mod-amulet-of-incineration',
    name: 'Amulet of Incineration',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.gIsMccjfLJh1S4V5',
    img: 'modules/drakkenheim-monsters/assets/icons/amulet-of-incineration.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Animus from an Elemental', category: 'animus', creatureTypes: ['elemental'] },
      { label: 'Spine from a Monstrosity', category: 'bones', subtypes: ['spine'], creatureTypes: ['monstrosity'] },
      { label: 'Elemental Dust from an Entropic Flame', category: 'dust', subtypes: ['elementalDust'], monsters: ['entropic flame'] },
      { label: 'Monster Blood from an Aberration', category: 'fluid', subtypes: ['monsterBlood'], creatureTypes: ['aberration'] }
    ]
  },
  {
    id: 'mod-amulet-of-primal-wisdom',
    name: 'Amulet of Primal Wisdom',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.sHLwCReEMCLN9Sv7',
    img: 'modules/drakkenheim-monsters/assets/icons/amulet-of-primal-wisdom.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Plant Animus', category: 'animus', creatureTypes: ['plant'] },
      { label: 'Plant Dust', category: 'dust', subtypes: ['plantDust'] },
      { label: 'Sap', category: 'fluid', subtypes: ['sap'] },
      { label: 'Leaves', category: 'hair', subtypes: ['leaves'] },
      { label: 'Flower', category: 'organs', subtypes: ['flower'] }
    ]
  },
  {
    id: 'mod-aqua-delerium',
    name: 'Aqua Delerium',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.f9zVzGekUR4u3ql5',
    img: 'modules/drakkenheim-monsters/assets/icons/aqua-deletirum.webp',
    itemType: 'Potion',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Aberrant Dust', category: 'dust', subtypes: ['aberrantDust'] },
      { label: 'Contaminated Ichor', category: 'fluid', subtypes: ['contaminatedIchor'] },
      { label: 'Any Glands', category: 'organs', subtypes: ['glands'] }
    ]
  },
  {
    id: 'mod-aqua-expurgo',
    name: 'Aqua Expurgo',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.K19TDUF3SXrbbMrG',
    img: 'modules/drakkenheim-monsters/assets/icons/aqua-expurgo.webp',
    itemType: 'Potion',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Aberrant Dust', category: 'dust', subtypes: ['aberrantDust'] },
      { label: 'Contaminated Ichor', category: 'fluid', subtypes: ['contaminatedIchor'] },
      { label: 'Flower from a Plant (traditionally an Eldritch Lily)', category: 'organs', subtypes: ['flower'], creatureTypes: ['plant'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-blade-of-retribution',
    name: 'Blade of Retribution',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.a9ld4WgNddS9rP5A',
    img: 'icons/weapons/swords/sword-flanged-lightning.webp',
    itemType: 'Weapon (Any Melee)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'lEYy6DaVdGuHO4Va',
      baseType: 'weapon',
      categories: ['simpleM', 'martialM'],
      defaultBaseItem: 'longsword',
      sublabel: 'Any Melee Weapon'
    },
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Celestial Dust', category: 'dust', subtypes: ['celestialDust'] },
      { label: 'Monster Blood', category: 'fluid', subtypes: ['monsterBlood'] },
      { label: 'Skin from a Fiend', category: 'hide', subtypes: ['skin'], creatureTypes: ['fiend'] },
      { label: 'Eye from a Dragon', category: 'organs', subtypes: ['eyes'], creatureTypes: ['dragon'] }
    ]
  },
  {
    id: 'mod-bracers-of-arc-lightning',
    name: 'Bracers of Arc Lightning',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.HnvRZ2lsX8yU3YdB',
    img: 'icons/equipment/wrist/bracer-banded-leather-blue.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      {
        label: 'Animus from a creature dealing Lightning damage (e.g., Blue Dragon)',
        category: 'animus',
        traits: ['lightning'],
        note: 'Requires Lightning-damage trait (auto-tagged on harvest or toggleable on item sheet)'
      },
      { label: 'Elemental Dust', category: 'dust', subtypes: ['elementalDust'] },
      { label: 'Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Contaminated Ichor', category: 'fluid', subtypes: ['contaminatedIchor'] },
      { label: 'Skin', category: 'hide', subtypes: ['skin'] },
      { label: 'Scales', category: 'hide', subtypes: ['scales'] }
    ]
  },
  {
    id: 'mod-champions-weapon',
    name: "Champion's Weapon",
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.DPDHIpGBisEfAZUx',
    img: 'modules/drakkenheim-monsters/assets/icons/champions-weapon.webp',
    itemType: 'Weapon (Any)',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    templateConfig: {
      kind: 'enchant',
      profileId: 'eLexGoJwQVFPfD11',
      baseType: 'weapon',
      categories: ['simpleM', 'martialM', 'simpleR', 'martialR'],
      defaultBaseItem: 'longsword',
      sublabel: 'Any Simple or Martial Weapon'
    },
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Any Bones', category: 'bones' },
      { label: 'Sap', category: 'fluid', subtypes: ['sap'] },
      { label: 'Plates', category: 'hide', subtypes: ['plates'] }
    ]
  },
  {
    id: 'mod-charged-gauntlets',
    name: 'Charged Gauntlets',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.gYenXq5i0qbH2HjA',
    img: 'modules/drakkenheim-monsters/assets/icons/charged-gauntlets.webp',
    itemType: 'Wondrous Item',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: true,
    slots: [
      { label: 'Aberrant Animus', category: 'animus', creatureTypes: ['aberration'] },
      { label: 'Undead Dust', category: 'dust', subtypes: ['undeadDust'] },
      { label: 'Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Hair from a Fiend', category: 'hair', subtypes: ['hair'], creatureTypes: ['fiend'] },
      { label: 'Scales from a Blue or Bronze Dragon', category: 'hide', subtypes: ['scales'], creatureTypes: ['dragon'], monsters: ['blue dragon', 'bronze dragon', 'minazorond'] }
    ]
  },
  {
    id: 'mod-charm-of-swarms',
    name: 'Charm of Swarms',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.sJzBoXYZH4fQK92e',
    img: 'modules/drakkenheim-monsters/assets/icons/charm-of-swarms.webp',
    itemType: 'Wondrous Item',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Acidic Bile', category: 'fluid', subtypes: ['acidicBile'] },
      { label: 'Mucus', category: 'fluid', subtypes: ['mucus'] },
      { label: 'Spores', category: 'naturalWeapons', subtypes: ['spores'] },
      { label: 'Mandibles', category: 'naturalWeapons', subtypes: ['mandibles'] }
    ]
  },
  {
    id: 'mod-circlet-of-valor',
    name: 'Circlet of Valor',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.Z3n01OsHLaU6GK5s',
    img: 'modules/drakkenheim-monsters/assets/icons/circlet-of-valor.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Animus from a Fiend', category: 'animus', creatureTypes: ['fiend'] },
      { label: 'Any Dust', category: 'dust' },
      { label: 'Plates from a Construct', category: 'hide', subtypes: ['plates'], creatureTypes: ['construct'] },
      { label: 'Glands from a Dragon', category: 'organs', subtypes: ['glands'], creatureTypes: ['dragon'] }
    ]
  },
  {
    id: 'mod-cold-snap-circlet',
    name: 'Cold Snap Circlet',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.B25OZDI0sYN01uvU',
    img: 'icons/equipment/neck/pendant-faceted-silver-green.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Animus from an Elemental', category: 'animus', creatureTypes: ['elemental'] },
      { label: 'Ribs from an Undead', category: 'bones', subtypes: ['ribs'], creatureTypes: ['undead'] },
      { label: 'Contaminated Ichor', category: 'fluid', subtypes: ['contaminatedIchor'] },
      {
        label: 'Heart from a White/Silver Dragon, Winter Troll, or Cold-Immune Monster',
        category: 'organs',
        subtypes: ['heart'],
        traits: ['coldImmune'],
        monsters: ['white dragon', 'silver dragon', 'winter troll'],
        matchTraitOrMonster: true,
        note: 'Requires Cold-Immune trait or White/Silver Dragon / Winter Troll (auto-tagged on harvest)'
      }
    ]
  },
  {
    id: 'mod-crest-of-the-sacred-flame',
    name: 'Crest of the Sacred Flame',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.qrHMfnAvzRWmUygv',
    img: 'modules/drakkenheim-monsters/assets/icons/crest-of-the-sacred-flame.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Spine or Ribs', category: 'bones', subtypes: ['spine', 'ribs'] },
      { label: 'Fiend Dust', category: 'dust', subtypes: ['fiendDust'] },
      { label: 'Acidic Bile', category: 'fluid', subtypes: ['acidicBile'] },
      { label: 'Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] }
    ]
  },
  {
    id: 'mod-crimson-blade',
    name: 'Crimson Blade',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.erxRUvC6v8fglMw2',
    img: 'modules/drakkenheim-monsters/assets/icons/crimson-blade.webp',
    itemType: 'Weapon (Any Melee)',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: '8go5FbQ1n8EtQUzt',
      baseType: 'weapon',
      categories: ['simpleM', 'martialM'],
      defaultBaseItem: 'rapier',
      sublabel: 'Any Melee Weapon'
    },
    slots: [
      { label: 'Undead Animus from a Sanguine Witch', category: 'animus', creatureTypes: ['undead'], monsters: ['sanguine witch'], allowLowerRarity: true },
      { label: 'Undead Dust from any Vampire', category: 'dust', subtypes: ['undeadDust'], monsters: ['vampire'], allowLowerRarity: true },
      { label: 'Monster Blood from an Undead', category: 'fluid', subtypes: ['monsterBlood'], creatureTypes: ['undead'] },
      { label: 'Teeth from any Vampire', category: 'naturalWeapons', subtypes: ['teeth'], monsters: ['vampire'], allowLowerRarity: true },
      { label: 'Heart from a Dragon', category: 'organs', subtypes: ['heart'], creatureTypes: ['dragon'] }
    ]
  },
  {
    id: 'mod-dazing-hammer',
    name: 'Dazing Hammer',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.xWNW8PE8pfHZuzrA',
    img: 'modules/drakkenheim-monsters/assets/icons/dazing-hammer.webp',
    itemType: 'Weapon (Hammer / Bludgeon)',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'zEShy4yA1d2NtdMP',
      baseType: 'weapon',
      baseItems: ['lighthammer', 'warhammer', 'maul', 'mace', 'club', 'greatclub'],
      defaultBaseItem: 'warhammer',
      sublabel: 'Any Hammer or Bludgeoning Weapon'
    },
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Skull from a Giant', category: 'bones', subtypes: ['skull'], creatureTypes: ['giant'] },
      { label: 'Undead Dust', category: 'dust', subtypes: ['undeadDust'] },
      { label: 'Monster Blood', category: 'fluid', subtypes: ['monsterBlood'] }
    ]
  },
  {
    id: 'mod-electric-charge-ring',
    name: 'Electric Charge Ring',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.w6otIsuxpJIZ1W5O',
    img: 'modules/drakkenheim-monsters/assets/icons/electric-charge-ring.webp',
    itemType: 'Ring',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Animus from an Elemental', category: 'animus', creatureTypes: ['elemental'] },
      { label: 'Elemental Dust', category: 'dust', subtypes: ['elementalDust'] },
      { label: 'Eye from a Construct', category: 'organs', subtypes: ['eyes'], creatureTypes: ['construct'] },
      { label: 'Glands', category: 'organs', subtypes: ['glands'] }
    ]
  },
  {
    id: 'mod-everhot-stew-pot',
    name: 'Everhot Stew Pot',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.mqurJP6qf1Y5P31h',
    img: 'modules/drakkenheim-monsters/assets/icons/everhot-stew-pot.webp',
    itemType: 'Wondrous Item',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Animus from a Dragon', category: 'animus', creatureTypes: ['dragon'] },
      { label: 'Ribs from a Monstrosity', category: 'bones', subtypes: ['ribs'], creatureTypes: ['monstrosity'] },
      { label: 'Elemental Dust', category: 'dust', subtypes: ['elementalDust'] },
      { label: 'Plates', category: 'hide', subtypes: ['plates'] }
    ]
  },
  {
    id: 'mod-familiar-figurine',
    name: 'Familiar Figurine',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.MFB6mUSn5tqmeYRt',
    img: 'modules/drakkenheim-monsters/assets/icons/familiar-figurine.webp',
    itemType: 'Wondrous Item',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Bones from a Giant', category: 'bones', creatureTypes: ['giant'] },
      { label: 'Dust from an Elemental or Fey', category: 'dust', subtypes: ['dust', 'elementalDust', 'feyDust'], creatureTypes: ['elemental', 'fey'] }
    ]
  },
  {
    id: 'mod-fractal-key',
    name: 'Fractal Key',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.KVXcUZlC7gp7RlzC',
    img: 'icons/sundries/misc/key-ring-long-silver.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Animus from a Fractal Lepidoptera', category: 'animus', monsters: ['fractal lepidoptera'], allowLowerRarity: true },
      { label: 'Bones of any Rare creature', category: 'bones' }
    ]
  },
  {
    id: 'mod-frozen-armor',
    name: 'Frozen Armor',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.4ETD2uWHPA4T4IRh',
    img: 'modules/drakkenheim-monsters/assets/icons/frozen-armor.webp',
    itemType: 'Armor (Any)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'MAvKIS4GXumRQFA5',
      baseType: 'equipment',
      categories: ['light', 'medium', 'heavy'],
      defaultBaseItem: 'halfplate',
      sublabel: 'Any Light, Medium, or Heavy Armor'
    },
    slots: [
      { label: 'Animus from a Frost Giant', category: 'animus', creatureTypes: ['giant'], monsters: ['frost giant'], allowLowerRarity: true },
      { label: 'Elemental Dust', category: 'dust', subtypes: ['elementalDust'] },
      { label: 'Contaminated Ichor', category: 'fluid', subtypes: ['contaminatedIchor'] },
      { label: 'Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] }
    ]
  },
  {
    id: 'mod-ghost-sight-bow',
    name: 'Ghost Sight Bow',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.YaAecXNMMo9hj2o0',
    img: 'modules/drakkenheim-monsters/assets/icons/ghost-sight-bow.webp',
    itemType: 'Weapon',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: true,
    slots: [
      { label: 'Undead Animus from a Wraith', category: 'animus', creatureTypes: ['undead'], monsters: ['wraith'], allowLowerRarity: true },
      { label: 'Skull (or Stem) from a Dryad', category: 'bones', subtypes: ['skull', 'bones', 'stem'], monsters: ['dryad'], allowLowerRarity: true },
      { label: 'Undead Dust', category: 'dust', subtypes: ['undeadDust'] },
      { label: 'Ectoplasm', category: 'fluid', subtypes: ['ectoplasm'] },
      { label: 'Monster Blood from an Undead', category: 'fluid', subtypes: ['monsterBlood'], creatureTypes: ['undead'] },
      { label: 'Hair from a Banshee', category: 'hair', subtypes: ['hair'], monsters: ['banshee'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-giant-femur-club',
    name: 'Giant Femur Club',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.MGIkck4yNNJpOSYF',
    img: 'modules/drakkenheim-monsters/assets/icons/giant-femur-club.webp',
    itemType: 'Weapon (Greatclub)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    note: 'Elemental Dust determines extra damage type (e.g. Storm Troll = Lightning, Eldritch Troll = Necrotic).',
    templateConfig: {
      kind: 'giantFemur',
      baseType: 'weapon',
      baseItems: ['greatclub', 'club', 'maul', 'warhammer'],
      defaultBaseItem: 'greatclub',
      sublabel: 'Club / Greatclub + Elemental Damage Type',
      variants: [
        { id: 'lightning', label: 'Lightning — Shocking (+2d6 Lightning, e.g. Storm Troll)', profileId: 'gCVi74gJCwytSPRT' },
        { id: 'necrotic', label: 'Necrotic — Eldritch (+2d6 Necrotic, e.g. Eldritch Troll)', profileId: 'W8MzoPZuwcK6FjOo' },
        { id: 'fire', label: 'Fire — Fiery (+2d6 Fire, e.g. Magma Troll)', profileId: '5uw7gUYzTV7c73uE' },
        { id: 'cold', label: 'Cold — Freezing (+2d6 Cold, e.g. Winter Troll)', profileId: 'jifbuwyHausFtlsN' },
        { id: 'acid', label: 'Acid — Acidic (+2d6 Acid)', profileId: 'VjtO4DzNS5ja6MY4' },
        { id: 'poison', label: 'Poison — Poisonous (+2d6 Poison, e.g. Fungus Troll)', profileId: 'xhJLj8orlYRTDwE4' }
      ]
    },
    slots: [
      { label: 'Giant Animus from a Troll', category: 'animus', creatureTypes: ['giant'], monsters: ['troll'], allowLowerRarity: true },
      { label: 'Skull from a Troll', category: 'bones', subtypes: ['skull'], monsters: ['troll'], allowLowerRarity: true },
      { label: 'Bones from a Giant', category: 'bones', creatureTypes: ['giant'] },
      { label: 'Elemental Dust from a Troll', category: 'dust', subtypes: ['elementalDust'], monsters: ['troll'], allowLowerRarity: true },
      { label: 'Skin from a Monstrosity', category: 'hide', subtypes: ['skin'], creatureTypes: ['monstrosity'] },
      { label: 'Teeth from a Giant, Beast, or Monstrosity', category: 'naturalWeapons', subtypes: ['teeth'], creatureTypes: ['giant', 'beast', 'monstrosity'] }
    ]
  },
  {
    id: 'mod-gloves-of-ratling-agility',
    name: 'Gloves of Ratling Agility',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.xZL8rBRUaEOfgxuq',
    img: 'modules/drakkenheim-monsters/assets/icons/gloves-of-ratling-agility.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Fur from any Ratling', category: 'hair', subtypes: ['fur'], monsters: ['ratling'], allowLowerRarity: true },
      { label: 'Skin from any Ratling', category: 'hide', subtypes: ['skin'], monsters: ['ratling'], allowLowerRarity: true },
      { label: 'Guts from any Monstrosity', category: 'organs', subtypes: ['guts'], creatureTypes: ['monstrosity'] }
    ]
  },
  {
    id: 'mod-greater-rejuvenation-potion',
    name: 'Greater Rejuvenation Potion',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.Mmfu6t3MtXZvWLfD',
    img: 'icons/consumables/potions/potion-vial-corked-purple.webp',
    itemType: 'Potion',
    rarity: 'legendary',
    workshopRarity: 'legendary',
    componentRarity: 'legendary',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Bones from any Giant', category: 'bones', creatureTypes: ['giant'] },
      { label: 'Fey Dust', category: 'dust', subtypes: ['feyDust'] },
      { label: 'Any Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Monster Blood from any Dragon', category: 'fluid', subtypes: ['monsterBlood'], creatureTypes: ['dragon'] },
      { label: 'Hair from any Celestial', category: 'hair', creatureTypes: ['celestial'] },
      { label: 'Brain from an Aberration', category: 'organs', subtypes: ['brain'], creatureTypes: ['aberration'] },
      { label: 'Heart from a Fiend', category: 'organs', subtypes: ['heart'], creatureTypes: ['fiend'] }
    ]
  },
  {
    id: 'mod-hag-stitched-troll-leather-armor',
    name: 'Hag-Stitched Troll Leather Armor',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.wiSk7rdkYAZLph9l',
    img: 'modules/drakkenheim-monsters/assets/icons/hag-stitched-troll-leather-armor.webp',
    itemType: 'Armor (Light / Medium)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: '2ROk1rTqudXxXU6B',
      baseType: 'equipment',
      categories: ['light', 'medium'],
      defaultBaseItem: 'studded',
      sublabel: 'Light or Medium Armor'
    },
    slots: [
      { label: 'Animus from a Giant', category: 'animus', creatureTypes: ['giant'] },
      { label: 'Skull from a Troll (1 of 2)', category: 'bones', subtypes: ['skull'], monsters: ['troll'], allowLowerRarity: true },
      { label: 'Skull from a Troll (2 of 2)', category: 'bones', subtypes: ['skull'], monsters: ['troll'], allowLowerRarity: true },
      { label: 'Monster Blood from any Troll', category: 'fluid', subtypes: ['monsterBlood'], monsters: ['troll'], allowLowerRarity: true },
      { label: 'Stitches', category: 'hair', subtypes: ['stitches'] },
      { label: 'Skin of any Troll', category: 'hide', subtypes: ['skin'], monsters: ['troll'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-hammer-of-chaos',
    name: 'Hammer of Chaos',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.UWbbDR4bQzI8pA1q',
    img: 'modules/drakkenheim-monsters/assets/icons/hammer-of-chaos.webp',
    itemType: 'Weapon (Martial Melee)',
    rarity: 'legendary',
    workshopRarity: 'legendary',
    componentRarity: 'legendary',
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'R1l2qg0H2iDEAucX',
      baseType: 'weapon',
      categories: ['martialM'],
      defaultBaseItem: 'warhammer',
      sublabel: 'Any Martial Melee Weapon'
    },
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Spine from a Dragon', category: 'bones', subtypes: ['spine'], creatureTypes: ['dragon'] },
      { label: 'Elemental Dust', category: 'dust', subtypes: ['elementalDust'] },
      { label: 'Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Plates from a Construct', category: 'hide', subtypes: ['plates'], creatureTypes: ['construct'] },
      { label: 'Skin from a Fiend', category: 'hide', subtypes: ['skin'], creatureTypes: ['fiend'] },
      { label: 'Brain from an Aberration', category: 'organs', subtypes: ['brain'], creatureTypes: ['aberration'] }
    ]
  },
  {
    id: 'mod-hazewind-cape',
    name: 'Hazewind Cape',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.ikGxSGQyvnUKlDKR',
    img: 'modules/drakkenheim-monsters/assets/icons/hazewind-cape.webp',
    itemType: 'Wondrous Item',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Animus from a Harpy', category: 'animus', monsters: ['harpy'], allowLowerRarity: true },
      { label: 'Fey Dust', category: 'dust', subtypes: ['feyDust'] },
      { label: 'Monster Blood from a Harpy', category: 'fluid', subtypes: ['monsterBlood'], monsters: ['harpy'], allowLowerRarity: true },
      { label: 'Feathers from a Harpy', category: 'hair', subtypes: ['feathers'], monsters: ['harpy'], allowLowerRarity: true },
      { label: 'Skin', category: 'hide', subtypes: ['skin'] }
    ]
  },
  {
    id: 'mod-heart-string-harp',
    name: 'Heart String Harp',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.x8lzD0SevX3P3mPX',
    img: 'modules/drakkenheim-monsters/assets/icons/heart-string-harp.webp',
    itemType: 'Instrument (Any)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    note: 'At the GM’s option, Fey hair may need to be willingly gifted rather than harvested.',
    templateConfig: {
      kind: 'enchant',
      profileId: 'cI6PhMR4OGi6VoCJ',
      baseType: 'tool',
      categories: ['music'],
      defaultBaseItem: 'lyre',
      sublabel: 'Any Musical Instrument'
    },
    slots: [
      { label: 'Fey Animus', category: 'animus', creatureTypes: ['fey'] },
      { label: 'Hair from a Fey', category: 'hair', subtypes: ['hair'], creatureTypes: ['fey'] },
      { label: 'Horns or Teeth of any Fey, Monstrosity, or Dragon', category: 'naturalWeapons', subtypes: ['horns', 'teeth'], creatureTypes: ['fey', 'monstrosity', 'dragon'] },
      { label: 'Heart from a Dragon', category: 'organs', subtypes: ['heart'], creatureTypes: ['dragon'] }
    ]
  },
  {
    id: 'mod-helm-of-burning-rage',
    name: 'Helm of Burning Rage',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.ZxSxnTeCiWF3TnxU',
    img: 'icons/equipment/head/helm-barbute-horned-copper.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Animus from a Fire Giant', category: 'animus', creatureTypes: ['giant'], monsters: ['fire giant'], allowLowerRarity: true },
      { label: 'Elemental Dust', category: 'dust', subtypes: ['elementalDust'] },
      { label: 'Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Plates', category: 'hide', subtypes: ['plates'] },
      { label: 'Heart from a Red Dragon', category: 'organs', subtypes: ['heart'], creatureTypes: ['dragon'], monsters: ['red dragon'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-inexhaustible-armor',
    name: 'Inexhaustible Armor',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.h3IjCxkmRNyAnYCg',
    img: 'modules/drakkenheim-monsters/assets/icons/inexhaustible-armor.webp',
    itemType: 'Armor (Any)',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'oCO29u0ZLydO2NTE',
      baseType: 'equipment',
      categories: ['light', 'medium', 'heavy'],
      defaultBaseItem: 'plate',
      sublabel: 'Any Light, Medium, or Heavy Armor'
    },
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Chemical Solution from a Construct', category: 'fluid', subtypes: ['chemicalSolution'], creatureTypes: ['construct'] },
      { label: 'Skin from a Fey', category: 'hide', subtypes: ['skin'], creatureTypes: ['fey'] },
      { label: 'Plates', category: 'hide', subtypes: ['plates'] },
      { label: 'Heart from a Gorgon', category: 'organs', subtypes: ['heart'], monsters: ['gorgon'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-injectors-crossbow',
    name: "Injector's Crossbow",
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.GDBSNXV8Ho1oCKCl',
    img: 'icons/weapons/crossbows/crossbow-ornamental-winged.webp',
    itemType: 'Weapon (Crossbow)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'RYtNn2iPhPQlGCRb',
      baseType: 'weapon',
      baseItems: ['lightcrossbow', 'handcrossbow', 'heavycrossbow'],
      defaultBaseItem: 'heavycrossbow',
      sublabel: 'Any Crossbow (Hand, Light, or Heavy)'
    },
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Chemical Solution', category: 'fluid', subtypes: ['chemicalSolution'] },
      { label: 'Hair', category: 'hair', subtypes: ['hair'] },
      { label: 'Plates', category: 'hide', subtypes: ['plates'] },
      { label: 'Skin', category: 'hide', subtypes: ['skin'] },
      { label: 'Needles from an Injector', category: 'naturalWeapons', subtypes: ['needles'], monsters: ['injector'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-mantle-of-otherworldly-charisma',
    name: 'Mantle of Otherworldly Charisma',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.QLyZDsxKFON0uAgB',
    img: 'modules/drakkenheim-monsters/assets/icons/mantle-of-otherworldly-charisma.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Fur from a Monstrosity', category: 'hair', subtypes: ['fur'], creatureTypes: ['monstrosity'] },
      { label: 'Skin from a Monstrosity', category: 'hide', subtypes: ['skin'], creatureTypes: ['monstrosity'] },
      { label: 'Horns from a Fiend', category: 'naturalWeapons', subtypes: ['horns'], creatureTypes: ['fiend'] },
      { label: 'Fey Dust', category: 'dust', subtypes: ['feyDust'] }
    ]
  },
  // Manual of Occult Anatomy (Rarity Varies: +1 Uncommon, +2 Rare, +3 Very Rare)
  ...(['uncommon', 'rare', 'veryRare']).map((rar, idx) => ({
    id: `mod-manual-of-occult-anatomy-${idx + 1}`,
    name: `Manual of Occult Anatomy (+${idx + 1})`,
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.HdtlkWJ161ZJRDT3',
    img: 'modules/drakkenheim-monsters/assets/icons/manual-of-occult-anatomy.webp',
    itemType: 'Wondrous Item (Tome)',
    rarity: rar,
    workshopRarity: rar,
    componentRarity: rar,
    attunement: true,
    templateConfig: {
      kind: 'manualOccult',
      bonus: idx + 1,
      profileId: ['rcwE5BnZipl6GMp2', 'wTSNc2sRYanpPrew', 'NO5cEWQUwfbzFy4r'][idx],
      sublabel: `Select Studied Creature Type (+${idx + 1} Tome)`
    },
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Draconic Dust', category: 'dust', subtypes: ['draconicDust'] },
      { label: 'Monster Blood from a Monstrosity', category: 'fluid', subtypes: ['monsterBlood'], creatureTypes: ['monstrosity'] },
      { label: 'Scales', category: 'hide', subtypes: ['scales'] },
      { label: 'Skin from an Aberration', category: 'hide', subtypes: ['skin'], creatureTypes: ['aberration'] }
    ]
  })),
  {
    id: 'mod-mask-of-monstrous-forms',
    name: 'Mask of Monstrous Forms',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.z18A2S8817LONaAu',
    img: 'modules/drakkenheim-monsters/assets/icons/mask-of-monstrous-forms.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    note: 'The Monstrosity skull determines the shapechange form.',
    templateConfig: {
      kind: 'monstrousMask',
      skullSlotIndex: 1,
      sublabel: 'Record Monstrosity Shapechange Form'
    },
    slots: [
      {
        label: 'Animus from a Shapechanger creature',
        category: 'animus',
        traits: ['shapechanger'],
        note: 'Requires Shapechanger trait (auto-tagged on harvest or toggleable on item sheet)'
      },
      { label: 'Skull of a Monstrosity', category: 'bones', subtypes: ['skull'], creatureTypes: ['monstrosity'] },
      { label: 'Aberrant Dust', category: 'dust', subtypes: ['aberrantDust'] },
      { label: 'Acidic Bile', category: 'fluid', subtypes: ['acidicBile'] },
      { label: 'Mucus from a Mimic', category: 'fluid', subtypes: ['mucus'], monsters: ['mimic'], allowLowerRarity: true },
      { label: 'Flesh from a Doppelganger', category: 'organs', subtypes: ['flesh'], monsters: ['doppelganger'], allowLowerRarity: true }
    ]
  },
  // Monster Hunter's Weapon (Rarity Varies: +1 Uncommon, +2 Rare, +3 Very Rare)
  ...(['uncommon', 'rare', 'veryRare']).map((rar, idx) => ({
    id: `mod-monster-hunters-weapon-${idx + 1}`,
    name: `Monster Hunter's Weapon (+${idx + 1})`,
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.U1x7AFxZTHUVcE5b',
    img: 'modules/drakkenheim-monsters/assets/icons/monster-hunters-weapon.webp',
    itemType: 'Weapon (Any)',
    rarity: rar,
    workshopRarity: rar,
    componentRarity: rar,
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: ['g9BPG8hY4qQQTHxP', 'AucUwz05HgBQkhuB', 'bEYanqpWsvzTE4NF'][idx],
      baseType: 'weapon',
      categories: ['simpleM', 'martialM', 'simpleR', 'martialR'],
      defaultBaseItem: 'longbow',
      sublabel: 'Any Simple or Martial Weapon'
    },
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Sap', category: 'fluid', subtypes: ['sap'] },
      { label: 'Hair from a Fey', category: 'hair', subtypes: ['hair'], creatureTypes: ['fey'] },
      { label: 'Leaves', category: 'hair', subtypes: ['leaves'] },
      { label: 'Bark', category: 'hide', subtypes: ['bark'] }
    ]
  })),
  {
    id: 'mod-necromancers-armor',
    name: "Necromancer's Armor",
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.Ducwx0AyK76XbkjL',
    img: 'modules/drakkenheim-monsters/assets/icons/necromancers-armor.webp',
    itemType: 'Armor (Light)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'O9NefS4RcJoQPZqq',
      baseType: 'equipment',
      categories: ['light'],
      defaultBaseItem: 'studded',
      sublabel: 'Any Light Armor'
    },
    slots: [
      { label: 'Undead Animus', category: 'animus', creatureTypes: ['undead'] },
      { label: 'Ribs', category: 'bones', subtypes: ['ribs'] },
      { label: 'Skull', category: 'bones', subtypes: ['skull'] },
      { label: 'Spine', category: 'bones', subtypes: ['spine'] },
      { label: 'Contaminated Ichor', category: 'fluid', subtypes: ['contaminatedIchor'] },
      { label: 'Teeth', category: 'naturalWeapons', subtypes: ['teeth'] }
    ]
  },
  {
    id: 'mod-pelt-of-the-pack-lord',
    name: 'Pelt of the Pack Lord',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.4bvXRRCUD1jLdBRb',
    img: 'modules/drakkenheim-monsters/assets/icons/pelt-of-the-packed-lord.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Monstrosity Animus', category: 'animus', creatureTypes: ['monstrosity'] },
      { label: 'Contaminated Ichor', category: 'fluid', subtypes: ['contaminatedIchor'] },
      { label: 'Fur from a Garmyr', category: 'hair', subtypes: ['fur'], monsters: ['garmyr'], allowLowerRarity: true },
      { label: 'Skin from a Ratling', category: 'hide', subtypes: ['skin'], monsters: ['ratling'], allowLowerRarity: true },
      { label: 'Claws from a Harpy', category: 'naturalWeapons', subtypes: ['claws'], monsters: ['harpy'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-pendant-of-prismatic-protection',
    name: 'Pendant of Prismatic Protection',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.O3lUuBWWmtd7xkBd',
    img: 'modules/drakkenheim-monsters/assets/icons/pendant-of-prismatic-protection.webp',
    itemType: 'Wondrous Item',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Any Animus from an Elemental', category: 'animus', creatureTypes: ['elemental'] },
      { label: 'Elemental Dust', category: 'dust', subtypes: ['elementalDust'] },
      { label: 'Elemental Fluid (1 of 2, different Elemental)', category: 'fluid', subtypes: ['elementalFluid'], creatureTypes: ['elemental'], distinctGroup: 'elementalFluid' },
      { label: 'Elemental Fluid (2 of 2, different Elemental)', category: 'fluid', subtypes: ['elementalFluid'], creatureTypes: ['elemental'], distinctGroup: 'elementalFluid' }
    ]
  },
  {
    id: 'mod-potion-of-controlled-mutation',
    name: 'Potion of Controlled Mutation',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.ir4lxRHipFbMvSzi',
    img: 'modules/drakkenheim-monsters/assets/icons/potion-of-controlled-mutation.webp',
    itemType: 'Potion',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Animus from an Aberration', category: 'animus', creatureTypes: ['aberration'] },
      { label: 'Contaminated Ichor', category: 'fluid', subtypes: ['contaminatedIchor'] },
      { label: 'Organ from an Aberration (1 of 2)', category: 'organs', creatureTypes: ['aberration'] },
      { label: 'Organ from an Aberration (2 of 2)', category: 'organs', creatureTypes: ['aberration'] }
    ]
  },
  {
    id: 'mod-rat-tooth-dagger',
    name: 'Rat Tooth Dagger',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.5zeTg10knAIordKw',
    img: 'modules/drakkenheim-monsters/assets/icons/rat-tooth-dagger.webp',
    itemType: 'Weapon',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Venom', category: 'fluid', subtypes: ['venom'] },
      { label: 'Bark', category: 'hide', subtypes: ['bark'] },
      { label: 'Claws from a Ratling', category: 'naturalWeapons', subtypes: ['claws'], monsters: ['ratling'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-reflector-shield',
    name: 'Reflector Shield',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.gu1XQLOOZOdTxqGC',
    img: 'modules/drakkenheim-monsters/assets/icons/reflector-shield.webp',
    itemType: 'Shield',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Contaminated Ichor', category: 'fluid', subtypes: ['contaminatedIchor'] },
      { label: 'Shell from an Anomollusk', category: 'hide', subtypes: ['shell'], monsters: ['anomollusk'], allowLowerRarity: true },
      { label: 'Skin from an Aberration', category: 'hide', subtypes: ['skin'], creatureTypes: ['aberration'] }
    ]
  },
  {
    id: 'mod-rejuvenation-potion',
    name: 'Rejuvenation Potion',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.TtNANGFgpL98kBKP',
    img: 'modules/drakkenheim-monsters/assets/icons/rejuvenation-potion.webp',
    itemType: 'Potion',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Fey Dust', category: 'dust', subtypes: ['feyDust'] },
      { label: 'Any Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Monster Blood from a Dragon', category: 'fluid', subtypes: ['monsterBlood'], creatureTypes: ['dragon'] },
      { label: 'Heart from a Fiend', category: 'organs', subtypes: ['heart'], creatureTypes: ['fiend'] }
    ]
  },
  {
    id: 'mod-retracer-boots',
    name: 'Retracer Boots',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.WQS5ceN5e72NLdih',
    img: 'modules/drakkenheim-monsters/assets/icons/retracer-boots.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Goopy Ooze', category: 'fluid', subtypes: ['goopyOoze'] },
      { label: 'Scales from a Dragon', category: 'hide', subtypes: ['scales'], creatureTypes: ['dragon'] },
      { label: 'Webbed Membrane', category: 'hide', subtypes: ['webbedMembrane'] },
      { label: 'Feathers from a Harpy', category: 'hair', subtypes: ['feathers'], monsters: ['harpy'], allowLowerRarity: true },
      { label: 'Flesh from a Dragon', category: 'organs', subtypes: ['flesh'], creatureTypes: ['dragon'] }
    ]
  },
  {
    id: 'mod-scroll-of-spell-power',
    name: 'Scroll of Spell Power',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.CKi6KynW2L9mw4cz',
    img: 'modules/drakkenheim-monsters/assets/icons/scroll-of-spell-power.webp',
    itemType: 'Scroll',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Monster Blood from a Fey, Dragon, or Giant', category: 'fluid', subtypes: ['monsterBlood'], creatureTypes: ['fey', 'dragon', 'giant'] },
      { label: 'Skin from a Monstrosity', category: 'hide', subtypes: ['skin'], creatureTypes: ['monstrosity'] }
    ]
  },
  {
    id: 'mod-scythed-arm-blades',
    name: 'Scythed Arm Blades',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.KVccDdDgfszfUnIC',
    img: 'modules/drakkenheim-monsters/assets/icons/scythed-arm-blades.webp',
    itemType: 'Weapon',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Spine', category: 'bones', subtypes: ['spine'] },
      { label: 'Plates', category: 'hide', subtypes: ['plates'] },
      { label: 'Skin from any Beast or Monstrosity', category: 'hide', subtypes: ['skin'], creatureTypes: ['beast', 'monstrosity'] },
      { label: 'Blade from a Reautomata (1 of 2)', category: 'naturalWeapons', subtypes: ['blades'], monsters: ['reautomata'], allowLowerRarity: true },
      { label: 'Blade from a Reautomata (2 of 2)', category: 'naturalWeapons', subtypes: ['blades'], monsters: ['reautomata'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-swashbucklers-boots',
    name: "Swashbuckler's Boots",
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.QRVTvHWoZE8KWcpM',
    img: 'modules/drakkenheim-monsters/assets/icons/swashbucklers-boots.webp',
    itemType: 'Wondrous Item',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Fey Dust', category: 'dust', subtypes: ['feyDust'] },
      { label: 'Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Any Hide', category: 'hide' }
    ]
  },
  {
    id: 'mod-sword-between-worlds',
    name: 'Sword Between Worlds',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.V43MzYGux5zAQZPo',
    img: 'modules/drakkenheim-monsters/assets/icons/sword-between-worlds.webp',
    itemType: 'Weapon (Melee)',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: false,
    templateConfig: {
      kind: 'enchant',
      profileId: 'O4l16zw7C7sk43JW',
      baseType: 'weapon',
      categories: ['simpleM', 'martialM'],
      defaultBaseItem: 'longsword',
      sublabel: 'Any Melee Weapon'
    },
    slots: [
      { label: 'Aberration Animus', category: 'animus', creatureTypes: ['aberration'] },
      { label: 'Skull, Spine, or Ribs from an Aberration', category: 'bones', subtypes: ['skull', 'spine', 'ribs'], creatureTypes: ['aberration'] },
      { label: 'Contaminated Ichor from a Far Dweller', category: 'fluid', subtypes: ['contaminatedIchor'], monsters: ['far dweller'], allowLowerRarity: true },
      { label: 'Skin from an Aberration', category: 'hide', subtypes: ['skin'], creatureTypes: ['aberration'] },
      { label: 'Tentacles from a Warp Marauder', category: 'naturalWeapons', subtypes: ['tentacles'], monsters: ['warp marauder'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-talon-gloves',
    name: 'Talon Gloves',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.N7H0AC6dTPnsMG7V',
    img: 'modules/drakkenheim-monsters/assets/icons/talon-gloves.webp',
    itemType: 'Wondrous Item',
    rarity: 'rare',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: true,
    note: 'Per official book text, Talon Gloves uses an Uncommon Workshop and Uncommon Components.',
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Stitches', category: 'hair', subtypes: ['stitches'] },
      { label: 'Skin', category: 'hide', subtypes: ['skin'] },
      { label: 'Claws', category: 'naturalWeapons', subtypes: ['claws'] }
    ]
  },
  {
    id: 'mod-tentacle-whip',
    name: 'Tentacle Whip',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.5cwUY0IstcyC0oP5',
    img: 'icons/commodities/biological/tentacle-thorned-green.webp',
    itemType: 'Weapon',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Stitches', category: 'hair', subtypes: ['stitches'] },
      { label: 'Bark', category: 'hide', subtypes: ['bark'] },
      { label: 'Webbed Membrane', category: 'hide', subtypes: ['webbedMembrane'] },
      { label: 'Tentacles from an Aberration', category: 'naturalWeapons', subtypes: ['tentacles'], creatureTypes: ['aberration'] }
    ]
  },
  {
    id: 'mod-time-dilation-medallion',
    name: 'Time Dilation Medallion',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.i87EZSRwv1sKGrBP',
    img: 'modules/drakkenheim-monsters/assets/icons/time-dilation-medallion.webp',
    itemType: 'Wondrous Item',
    rarity: 'legendary',
    workshopRarity: 'legendary',
    componentRarity: 'legendary',
    attunement: false,
    note: 'At the GM’s discretion, any Legendary Construct Animus may substitute for The Algorithm (configurable in Module Settings).',
    slots: [
      {
        label: 'Animus from The Algorithm (or Legendary Construct)',
        category: 'animus',
        creatureTypes: ['construct'],
        monsters: ['algorithm'],
        allowConstructFallbackSetting: true
      },
      { label: 'Plates from a Construct', category: 'hide', subtypes: ['plates'], creatureTypes: ['construct'] },
      { label: 'Any Needles', category: 'naturalWeapons', subtypes: ['needles'] },
      { label: 'Eye from a Construct', category: 'organs', subtypes: ['eyes'], creatureTypes: ['construct'] }
    ]
  },
  {
    id: 'mod-trollblood-potion',
    name: 'Trollblood Potion',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.zcBDw6JVGyCxiiOh',
    img: 'modules/drakkenheim-monsters/assets/icons/trollblood-potion.webp',
    itemType: 'Potion',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Fey Animus', category: 'animus', creatureTypes: ['fey'] },
      { label: 'Monster Blood from a Troll', category: 'fluid', subtypes: ['monsterBlood'], monsters: ['troll'], allowLowerRarity: true },
      { label: 'Eyes from a Troll', category: 'organs', subtypes: ['eyes'], monsters: ['troll'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-vampire-blood-potion',
    name: 'Vampire Blood Potion',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.JEnCpW9U1o2rWVEf',
    img: 'modules/drakkenheim-monsters/assets/icons/vampire-blood-potion.webp',
    itemType: 'Potion',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: false,
    slots: [
      { label: 'Undead Animus', category: 'animus', creatureTypes: ['undead'] },
      { label: 'Undead Dust from any Vampire', category: 'dust', subtypes: ['undeadDust'], monsters: ['vampire'], allowLowerRarity: true },
      { label: 'Ectoplasm', category: 'fluid', subtypes: ['ectoplasm'] },
      { label: 'Monster Blood from a Vampire', category: 'fluid', subtypes: ['monsterBlood'], monsters: ['vampire'], allowLowerRarity: true }
    ]
  },
  {
    id: 'mod-wand-of-jinxes',
    name: 'Wand of Jinxes',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.dnRyGJUYYXj6FGXC',
    img: 'modules/drakkenheim-monsters/assets/icons/wand-of-jinxes.webp',
    itemType: 'Wand',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: true,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Goopy Ooze', category: 'fluid', subtypes: ['goopyOoze'] },
      { label: 'Hair from an Undead', category: 'hair', subtypes: ['hair'], creatureTypes: ['undead'] },
      { label: 'Bark', category: 'hide', subtypes: ['bark'] }
    ]
  },
  {
    id: 'mod-wand-of-the-precocious-apprentice',
    name: 'Wand of the Precocious Apprentice',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.soCuRZvDjTXmW50N',
    img: 'modules/drakkenheim-monsters/assets/icons/wand-of-the-precocious-apprentice.webp',
    itemType: 'Wand',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Bones from an Undead', category: 'bones', creatureTypes: ['undead'] },
      { label: 'Fey Dust', category: 'dust', subtypes: ['feyDust'] },
      { label: 'Ectoplasm', category: 'fluid', subtypes: ['ectoplasm'] }
    ]
  },
  {
    id: 'mod-whirling-bonesaw',
    name: 'Whirling Bonesaw',
    sourcePack: 'mod',
    uuid: 'Compendium.drakkenheim-monsters.items.Item.WU1tAK4CrHrvHFu2',
    img: 'modules/drakkenheim-monsters/assets/icons/whirling-bonesaw.webp',
    itemType: 'Weapon',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: true,
    slots: [
      { label: 'Any Animus', category: 'animus' },
      { label: 'Ribs', category: 'bones', subtypes: ['ribs'] },
      { label: 'Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Plates', category: 'hide', subtypes: ['plates'] },
      { label: 'Skin from any Monstrosity', category: 'hide', subtypes: ['skin'], creatureTypes: ['monstrosity'] },
      { label: 'Blade from a Ripper', category: 'naturalWeapons', subtypes: ['blades'], monsters: ['ripper'], allowLowerRarity: true }
    ]
  },

  // =========================================================================
  // APPENDIX E — OFFICIAL SRD RECIPES (20 Entries)
  // =========================================================================
  {
    id: 'srd-armor-1',
    name: 'Armor, +1',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgArmor12or3000',
    img: 'icons/equipment/chest/breastplate-gorget-steel-white.webp',
    itemType: 'Armor (SRD)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    distinctMonsters: true,
    templateConfig: {
      kind: 'enchant',
      profileId: '6JbAzK6YBkyx73iy',
      baseType: 'equipment',
      categories: ['light', 'medium', 'heavy'],
      defaultBaseItem: 'breastplate',
      sublabel: 'Any Light, Medium, or Heavy Armor'
    },
    slots: [
      { label: 'Any Rare Animus', category: 'animus' },
      { label: 'Any Rare Bones', category: 'bones' },
      { label: 'Any Rare Skull', category: 'bones', subtypes: ['skull'] },
      { label: 'Any Rare Hide', category: 'hide' },
      { label: 'Any Rare Hair', category: 'hair' }
    ]
  },
  {
    id: 'srd-armor-2',
    name: 'Armor, +2',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgArmor12or3000',
    img: 'icons/equipment/chest/breastplate-gorget-steel-white.webp',
    itemType: 'Armor (SRD)',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: false,
    distinctMonsters: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 's6yzQ9QFFOgfttAH',
      baseType: 'equipment',
      categories: ['light', 'medium', 'heavy'],
      defaultBaseItem: 'halfplate',
      sublabel: 'Any Light, Medium, or Heavy Armor'
    },
    slots: [
      { label: 'Any Very Rare Animus', category: 'animus' },
      { label: 'Any Very Rare Bones', category: 'bones' },
      { label: 'Any Very Rare Natural Weapon', category: 'naturalWeapons' },
      { label: 'Any Very Rare Hide', category: 'hide' },
      { label: 'Any Very Rare Hair', category: 'hair' }
    ]
  },
  {
    id: 'srd-armor-3',
    name: 'Armor, +3',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgArmor12or3000',
    img: 'icons/equipment/chest/breastplate-gorget-steel-white.webp',
    itemType: 'Armor (SRD)',
    rarity: 'legendary',
    workshopRarity: 'legendary',
    componentRarity: 'legendary',
    attunement: false,
    distinctMonsters: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'eyS8vFIbKlo0Sbci',
      baseType: 'equipment',
      categories: ['light', 'medium', 'heavy'],
      defaultBaseItem: 'plate',
      sublabel: 'Any Light, Medium, or Heavy Armor'
    },
    slots: [
      { label: 'Any Legendary Animus', category: 'animus' },
      { label: 'Any Legendary Bones', category: 'bones' },
      { label: 'Any Legendary Natural Weapon', category: 'naturalWeapons' },
      { label: 'Any Legendary Hide', category: 'hide' },
      { label: 'Any Legendary Hair', category: 'hair' }
    ]
  },
  {
    id: 'srd-potion-of-healing',
    name: 'Potion of Healing',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgPotionOfHeali',
    img: 'icons/consumables/potions/potion-tube-corked-red.webp',
    itemType: 'Potion (SRD)',
    rarity: 'common',
    workshopRarity: 'common',
    componentRarity: 'common',
    attunement: false,
    slots: [
      { label: 'Any Common Animus', category: 'animus' },
      { label: 'Any Common Fluid', category: 'fluid' },
      { label: 'Any Common Organ', category: 'organs' }
    ]
  },
  {
    id: 'srd-potion-of-greater-healing',
    name: 'Potion of Greater Healing',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgGreaterPotion',
    img: 'icons/consumables/potions/bottle-bulb-corked-glowing-red.webp',
    itemType: 'Potion (SRD)',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    slots: [
      { label: 'Any Uncommon Animus', category: 'animus' },
      { label: 'Any Uncommon Fluid', category: 'fluid' },
      { label: 'Any Uncommon Organ', category: 'organs' }
    ]
  },
  {
    id: 'srd-potion-of-superior-healing',
    name: 'Potion of Superior Healing',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgSuperiorPotio',
    img: 'icons/consumables/potions/bottle-round-corked-red.webp',
    itemType: 'Potion (SRD)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    slots: [
      { label: 'Any Rare Animus', category: 'animus' },
      { label: 'Any Rare Fluid', category: 'fluid' },
      { label: 'Any Rare Organ', category: 'organs' }
    ]
  },
  {
    id: 'srd-potion-of-supreme-healing',
    name: 'Potion of Supreme Healing',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgSupremePotion',
    img: 'icons/consumables/potions/potion-flask-stopped-red.webp',
    itemType: 'Potion (SRD)',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: false,
    slots: [
      { label: 'Any Very Rare Animus', category: 'animus' },
      { label: 'Any Very Rare Fluid', category: 'fluid' },
      { label: 'Any Very Rare Organ', category: 'organs' }
    ]
  },
  {
    id: 'srd-potion-of-resistance',
    name: 'Potion of Resistance',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgPotionOfResis',
    img: 'icons/consumables/potions/potion-bottle-labeled-medicine-capped-red-black.webp',
    itemType: 'Potion (SRD)',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    templateConfig: {
      kind: 'resistancePotion',
      sublabel: 'Select Damage Resistance Type'
    },
    slots: [
      { label: 'Any Uncommon Animus', category: 'animus' },
      { label: 'Any Uncommon Elemental Fluid', category: 'fluid', subtypes: ['elementalFluid'] },
      { label: 'Any Uncommon Dust', category: 'dust' },
      { label: 'Any Uncommon Organ', category: 'organs' }
    ]
  },
  {
    id: 'srd-shield-1',
    name: 'Shield, +1',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgShield12or300',
    img: 'icons/equipment/shield/buckler-wooden-boss-glowing-blue.webp',
    itemType: 'Shield (SRD)',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    distinctMonsters: true,
    templateConfig: {
      kind: 'enchant',
      profileId: '9X6TAHEQJAzN96cl',
      baseType: 'equipment',
      categories: ['shield'],
      defaultBaseItem: 'shield',
      sublabel: 'Any Shield'
    },
    slots: [
      { label: 'Any Uncommon Animus', category: 'animus' },
      { label: 'Any Uncommon Bones', category: 'bones' },
      { label: 'Any Uncommon Natural Weapon', category: 'naturalWeapons' },
      { label: 'Any Uncommon Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-shield-2',
    name: 'Shield, +2',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgShield12or300',
    img: 'icons/equipment/shield/buckler-wooden-boss-glowing-blue.webp',
    itemType: 'Shield (SRD)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    distinctMonsters: true,
    templateConfig: {
      kind: 'enchant',
      profileId: '86wCNLX808Ta78E8',
      baseType: 'equipment',
      categories: ['shield'],
      defaultBaseItem: 'shield',
      sublabel: 'Any Shield'
    },
    slots: [
      { label: 'Any Rare Animus', category: 'animus' },
      { label: 'Any Rare Bones', category: 'bones' },
      { label: 'Any Rare Natural Weapon', category: 'naturalWeapons' },
      { label: 'Any Rare Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-shield-3',
    name: 'Shield, +3',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgShield12or300',
    img: 'icons/equipment/shield/buckler-wooden-boss-glowing-blue.webp',
    itemType: 'Shield (SRD)',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: false,
    distinctMonsters: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'wLuGENzFYPzafiq7',
      baseType: 'equipment',
      categories: ['shield'],
      defaultBaseItem: 'shield',
      sublabel: 'Any Shield'
    },
    slots: [
      { label: 'Any Very Rare Animus', category: 'animus' },
      { label: 'Any Very Rare Bones', category: 'bones' },
      { label: 'Any Very Rare Natural Weapon', category: 'naturalWeapons' },
      { label: 'Any Very Rare Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-spell-scroll-common',
    name: 'Spell Scroll (Cantrip or 1st Level)',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgSpellScroll1s',
    img: 'icons/sundries/scrolls/scroll-bound-black-tan.webp',
    itemType: 'Scroll (SRD)',
    rarity: 'common',
    workshopRarity: 'common',
    componentRarity: 'common',
    attunement: false,
    templateConfig: {
      kind: 'spellScroll',
      levels: [0, 1],
      sublabel: 'Select Cantrip or 1st-Level Spell'
    },
    slots: [
      { label: 'Any Common Animus', category: 'animus' },
      { label: 'Any Common Fluid', category: 'fluid' },
      { label: 'Any Common Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-spell-scroll-uncommon',
    name: 'Spell Scroll (2nd or 3rd Level)',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgSpellScroll2n',
    img: 'icons/sundries/scrolls/scroll-bound-blue-tan.webp',
    itemType: 'Scroll (SRD)',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    templateConfig: {
      kind: 'spellScroll',
      levels: [2, 3],
      sublabel: 'Select 2nd- or 3rd-Level Spell'
    },
    slots: [
      { label: 'Any Uncommon Animus', category: 'animus' },
      { label: 'Any Uncommon Fluid', category: 'fluid' },
      { label: 'Any Uncommon Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-spell-scroll-rare',
    name: 'Spell Scroll (4th or 5th Level)',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgSpellScroll4t',
    img: 'icons/sundries/scrolls/scroll-bound-sealed-brown-grey.webp',
    itemType: 'Scroll (SRD)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    templateConfig: {
      kind: 'spellScroll',
      levels: [4, 5],
      sublabel: 'Select 4th- or 5th-Level Spell'
    },
    slots: [
      { label: 'Any Rare Animus', category: 'animus' },
      { label: 'Any Rare Fluid', category: 'fluid' },
      { label: 'Any Rare Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-spell-scroll-very-rare',
    name: 'Spell Scroll (6th, 7th, or 8th Level)',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgSpellScroll6t',
    img: 'icons/sundries/scrolls/scroll-bound-sealed-orange.webp',
    itemType: 'Scroll (SRD)',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: false,
    templateConfig: {
      kind: 'spellScroll',
      levels: [6, 7, 8],
      sublabel: 'Select 6th-, 7th-, or 8th-Level Spell'
    },
    slots: [
      { label: 'Any Very Rare Animus', category: 'animus' },
      { label: 'Any Very Rare Fluid', category: 'fluid' },
      { label: 'Any Very Rare Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-spell-scroll-legendary',
    name: 'Spell Scroll (9th Level)',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgSpellScroll9t',
    img: 'icons/sundries/scrolls/scroll-bound-ruby-red.webp',
    itemType: 'Scroll (SRD)',
    rarity: 'legendary',
    workshopRarity: 'legendary',
    componentRarity: 'legendary',
    attunement: false,
    templateConfig: {
      kind: 'spellScroll',
      levels: [9],
      sublabel: 'Select 9th-Level Spell'
    },
    slots: [
      { label: 'Any Legendary Animus', category: 'animus' },
      { label: 'Any Legendary Fluid', category: 'fluid' },
      { label: 'Any Legendary Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-weapon-1',
    name: 'Weapon, +1',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgWeapon12or300',
    img: 'icons/weapons/swords/greatsword-crossguard-engraved-green.webp',
    itemType: 'Weapon (SRD)',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    distinctMonsters: true,
    templateConfig: {
      kind: 'enchant',
      profileId: '8Fd1n2gyqFB5lLKd',
      baseType: 'weapon',
      categories: ['simpleM', 'martialM', 'simpleR', 'martialR'],
      defaultBaseItem: 'longsword',
      sublabel: 'Any Simple or Martial Weapon'
    },
    slots: [
      { label: 'Any Uncommon Animus', category: 'animus' },
      { label: 'Any Uncommon Bones', category: 'bones' },
      { label: 'Any Uncommon Natural Weapon', category: 'naturalWeapons' },
      { label: 'Any Uncommon Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-weapon-2',
    name: 'Weapon, +2',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgWeapon12or300',
    img: 'icons/weapons/swords/greatsword-crossguard-engraved-green.webp',
    itemType: 'Weapon (SRD)',
    rarity: 'rare',
    workshopRarity: 'rare',
    componentRarity: 'rare',
    attunement: false,
    distinctMonsters: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'mYkdLd1Ym0LZHNtF',
      baseType: 'weapon',
      categories: ['simpleM', 'martialM', 'simpleR', 'martialR'],
      defaultBaseItem: 'longsword',
      sublabel: 'Any Simple or Martial Weapon'
    },
    slots: [
      { label: 'Any Rare Animus', category: 'animus' },
      { label: 'Any Rare Bones', category: 'bones' },
      { label: 'Any Rare Natural Weapon', category: 'naturalWeapons' },
      { label: 'Any Rare Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-weapon-3',
    name: 'Weapon, +3',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgWeapon12or300',
    img: 'icons/weapons/swords/greatsword-crossguard-engraved-green.webp',
    itemType: 'Weapon (SRD)',
    rarity: 'veryRare',
    workshopRarity: 'veryRare',
    componentRarity: 'veryRare',
    attunement: false,
    distinctMonsters: true,
    templateConfig: {
      kind: 'enchant',
      profileId: 'rg5pxhmtyQXBw86a',
      baseType: 'weapon',
      categories: ['simpleM', 'martialM', 'simpleR', 'martialR'],
      defaultBaseItem: 'greatsword',
      sublabel: 'Any Simple or Martial Weapon'
    },
    slots: [
      { label: 'Any Very Rare Animus', category: 'animus' },
      { label: 'Any Very Rare Bones', category: 'bones' },
      { label: 'Any Very Rare Natural Weapon', category: 'naturalWeapons' },
      { label: 'Any Very Rare Hide', category: 'hide' }
    ]
  },
  {
    id: 'srd-ammunition-1',
    name: 'Ammunition, +1',
    sourcePack: 'srd',
    uuid: 'Compendium.dnd5e.equipment24.Item.dmgAmmunition12o',
    img: 'icons/weapons/ammunition/arrow-head-war-flight.webp',
    itemType: 'Consumable (SRD)',
    rarity: 'uncommon',
    workshopRarity: 'uncommon',
    componentRarity: 'uncommon',
    attunement: false,
    note: 'Basic Recipe unlocked by Tinker’s Tools (Appendix D, p. 378).',
    templateConfig: {
      kind: 'enchant',
      profileId: '08fHYdssxOSTW2nC',
      baseType: 'consumable',
      categories: ['ammo'],
      defaultBaseItem: 'arrow',
      sublabel: 'Any Ammunition (Arrows, Bolts, Bullets, Needles)'
    },
    slots: [
      { label: 'Any Uncommon Animus', category: 'animus' },
      { label: 'Any Uncommon Bones', category: 'bones' },
      { label: 'Any Uncommon Natural Weapon', category: 'naturalWeapons' }
    ]
  }
];

export const RECIPE_BY_ID = new Map(RECIPES.map(r => [r.id, r]));

export function getRecipeById(id) {
  return RECIPE_BY_ID.get(id) ?? null;
}
