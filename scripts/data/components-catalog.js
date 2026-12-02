// scripts/data/components-catalog.js
// Single source of truth for all Monster Component compendium items (Variant A: 1 clean base rarity per subtype,
// easily adjustable on the item sheet or auto-populated with exact CR rarity & source monster by the Harvest Helper).

import {
  MODULE_ID,
  COMPONENT_BASE_PRICE_DESC,
  COMPONENT_TRAIT_LABELS,
  estimateComponentValueGp,
  getCategoryLabel,
  getRarityLabel,
  getSubtypeLabel
} from '../constants.js';

export const COMPENDIUM_FOLDERS = [
  { id: 'ppdcFldAnimus001', key: 'animus', name: '1. Animus', color: '#5c3c78', sort: 100 },
  { id: 'ppdcFldBones0002', key: 'bones', name: '2. Bones', color: '#6b655c', sort: 200 },
  { id: 'ppdcFldDust00003', key: 'dust', name: '3. Dust', color: '#54687a', sort: 300 },
  { id: 'ppdcFldFluid0004', key: 'fluid', name: '4. Fluid', color: '#6e2b3b', sort: 400 },
  { id: 'ppdcFldHair00005', key: 'hair', name: '5. Hair', color: '#735739', sort: 500 },
  { id: 'ppdcFldHide00006', key: 'hide', name: '6. Hide', color: '#4c5e42', sort: 600 },
  { id: 'ppdcFldNatWep007', key: 'naturalWeapons', name: '7. Natural Weapons', color: '#783b2c', sort: 700 },
  { id: 'ppdcFldOrgans008', key: 'organs', name: '8. Organs', color: '#752536', sort: 800 },
  { id: 'ppdcFldKits00009', key: 'kits', name: '9. Vessels & Harvesting Kits', color: '#73633f', sort: 900 }
];

/**
 * Every official Monsters of Drakkenheim Monster Component subtype (Appendix D).
 * All icons verified against Foundry VTT v14 core icon library.
 */
export const COMPONENT_CATALOG = [
  // ---- 1. ANIMUS (13) ----
  {
    id: 'ppdcCmpAnimAny01',
    name: 'Magical Animus',
    category: 'animus',
    subtype: 'any',
    creatureType: '',
    img: 'icons/magic/unholy/orb-glowing-purple.webp',
    description: 'Extracted metaphysical animus from a slain magical creature, sealed inside a Delerium vessel or handcrafted Animus Vessel. Adjust rarity and creature type on this sheet to match the harvested monster.'
  },
  {
    id: 'ppdcCmpAnimAbe02',
    name: 'Aberration Animus',
    category: 'animus',
    subtype: 'aberration',
    creatureType: 'aberration',
    img: 'icons/magic/unholy/orb-glowing-purple.webp',
    description: 'Warped, alien animus extracted from a slain Aberration and preserved inside an Animus Vessel.'
  },
  {
    id: 'ppdcCmpAnimCel03',
    name: 'Celestial Animus',
    category: 'animus',
    subtype: 'celestial',
    creatureType: 'celestial',
    img: 'icons/magic/holy/chalice-glowing-gold.webp',
    description: 'Radiant metaphysical essence harvested from a fallen Celestial and contained within an Animus Vessel.'
  },
  {
    id: 'ppdcCmpAnimCon04',
    name: 'Construct Animus',
    category: 'animus',
    subtype: 'construct',
    creatureType: 'construct',
    img: 'icons/magic/lightning/barrier-shield-orb-pink.webp',
    description: 'Arcane animating spark drawn from a defeated Construct and stored inside an Animus Vessel.'
  },
  {
    id: 'ppdcCmpAnimDra05',
    name: 'Dragon Animus',
    category: 'animus',
    subtype: 'dragon',
    creatureType: 'dragon',
    img: 'icons/magic/fire/barrier-wall-flame-ring-yellow.webp',
    description: 'Potent draconic vitality captured from a slain Dragon and bound within an Animus Vessel.'
  },
  {
    id: 'ppdcCmpAnimEle06',
    name: 'Elemental Animus',
    category: 'animus',
    subtype: 'elemental',
    creatureType: 'elemental',
    img: 'icons/magic/fire/barrier-wall-flame-ring-blue.webp',
    description: 'Primal elemental energy bound within an Animus Vessel immediately after an Elemental is dispersed.'
  },
  {
    id: 'ppdcCmpAnimFey07',
    name: 'Fey Animus',
    category: 'animus',
    subtype: 'fey',
    creatureType: 'fey',
    img: 'icons/magic/life/cross-embers-glow-yellow-purple.webp',
    description: 'Shimmering fey glamour and vital essence sealed inside an Animus Vessel.'
  },
  {
    id: 'ppdcCmpAnimFie08',
    name: 'Fiend Animus',
    category: 'animus',
    subtype: 'fiend',
    creatureType: 'fiend',
    img: 'icons/magic/unholy/barrier-fire-pink.webp',
    description: 'Brimstone-scented infernal or abyssal animus captured from a slain Fiend.'
  },
  {
    id: 'ppdcCmpAnimGia09',
    name: 'Giant Animus',
    category: 'animus',
    subtype: 'giant',
    creatureType: 'giant',
    img: 'icons/magic/fire/beam-jet-stream-embers.webp',
    description: 'Thunderous runic vitality extracted from a fallen Giant or Troll.'
  },
  {
    id: 'ppdcCmpAnimMon10',
    name: 'Monstrosity Animus',
    category: 'animus',
    subtype: 'monstrosity',
    creatureType: 'monstrosity',
    img: 'icons/magic/unholy/orb-glowing-yellow-purple.webp',
    description: 'Feral, unnatural animus harvested from a mutated Monstrosity.'
  },
  {
    id: 'ppdcCmpAnimOoz11',
    name: 'Ooze Animus',
    category: 'animus',
    subtype: 'ooze',
    creatureType: 'ooze',
    img: 'icons/magic/acid/dissolve-pool-bubbles.webp',
    description: 'Caustic latent life force drawn from a defeated Ooze.'
  },
  {
    id: 'ppdcCmpAnimPla12',
    name: 'Plant Animus',
    category: 'animus',
    subtype: 'plant',
    creatureType: 'plant',
    img: 'icons/magic/nature/dreamcatcher-green.webp',
    description: 'Verdant, magical animus harvested from an awakened or mutated Plant monster.'
  },
  {
    id: 'ppdcCmpAnimUnd13',
    name: 'Undead Animus',
    category: 'animus',
    subtype: 'undead',
    creatureType: 'undead',
    img: 'icons/magic/death/grave-tombstone-glow-teal.webp',
    description: 'Necrotic animating resonance trapped inside a vessel as an Undead creature collapses.'
  },

  // ---- 2. BONES (5) ----
  {
    id: 'ppdcCmpBonGen001',
    name: 'Monster Bones',
    category: 'bones',
    subtype: 'bones',
    creatureType: '',
    img: 'icons/commodities/bones/bone-broken-grey.webp',
    description: 'Preserved skeletal remains harvested from a magical creature, suitable for magic item crafting.'
  },
  {
    id: 'ppdcCmpBonSku002',
    name: 'Skull',
    category: 'bones',
    subtype: 'skull',
    creatureType: '',
    img: 'icons/commodities/bones/skull-bat-grey.webp',
    description: 'An intact monster skull carefully extracted and preserved for crafting arcane items.'
  },
  {
    id: 'ppdcCmpBonSpi003',
    name: 'Spine',
    category: 'bones',
    subtype: 'spine',
    creatureType: '',
    img: 'icons/commodities/bones/bone-spine-grey.webp',
    description: 'The intact vertebral column of a slain monster, valued for rods, weapons, and armor.'
  },
  {
    id: 'ppdcCmpBonRib004',
    name: 'Ribs',
    category: 'bones',
    subtype: 'ribs',
    creatureType: '',
    img: 'icons/commodities/bones/bone-broken-brown.webp',
    description: 'Curved monster ribs harvested cleanly for structural frameworks in magical gear.'
  },
  {
    id: 'ppdcCmpBonSte005',
    name: 'Plant Stem',
    category: 'bones',
    subtype: 'stem',
    creatureType: 'plant',
    img: 'icons/magic/nature/barrier-shield-wood-vines.webp',
    description: 'Dense fibrous core or stalk of a magical plant monster, serving as the botanical equivalent of bones.'
  },

  // ---- 3. DUST (9) ----
  {
    id: 'ppdcCmpDstGen001',
    name: 'Magical Dust',
    category: 'dust',
    subtype: 'dust',
    creatureType: '',
    img: 'icons/commodities/gems/powder-raw-white.webp',
    description: 'Shimmering detritus left behind by a slain magical creature, sealed in a watertight vial.'
  },
  {
    id: 'ppdcCmpDstAbe002',
    name: 'Aberrant Dust',
    category: 'dust',
    subtype: 'aberrantDust',
    creatureType: 'aberration',
    img: 'icons/commodities/materials/bowl-powder-pink.webp',
    description: 'Octarine-flecked crystalline residue harvested from an Aberration or contaminated horror.'
  },
  {
    id: 'ppdcCmpDstCel003',
    name: 'Celestial Dust',
    category: 'dust',
    subtype: 'celestialDust',
    creatureType: 'celestial',
    img: 'icons/commodities/materials/bowl-powder-gold.webp',
    description: 'Luminous golden motes gathered from the remains of a Celestial.'
  },
  {
    id: 'ppdcCmpDstDra004',
    name: 'Draconic Dust',
    category: 'dust',
    subtype: 'draconicDust',
    creatureType: 'dragon',
    img: 'icons/commodities/materials/bowl-powder-gold.webp',
    description: 'Finely ground draconic ash and glittering scale-powder imbued with ancient magic.'
  },
  {
    id: 'ppdcCmpDstEle005',
    name: 'Elemental Dust',
    category: 'dust',
    subtype: 'elementalDust',
    creatureType: 'elemental',
    img: 'icons/commodities/materials/bowl-powder-blue.webp',
    description: 'Charged elemental ash, frost crystals, or crackling mineral grit left by elemental foes.'
  },
  {
    id: 'ppdcCmpDstFey006',
    name: 'Fey Dust',
    category: 'dust',
    subtype: 'feyDust',
    creatureType: 'fey',
    img: 'icons/commodities/materials/bowl-powder-pink.webp',
    description: 'Iridescent pollen and glimmering glamour collected from a Fey creature.'
  },
  {
    id: 'ppdcCmpDstFie007',
    name: 'Fiend Dust',
    category: 'dust',
    subtype: 'fiendDust',
    creatureType: 'fiend',
    img: 'icons/commodities/materials/bowl-powder-grey.webp',
    description: 'Sulfurous cinders and infernal ash scraped from a vanquished Fiend.'
  },
  {
    id: 'ppdcCmpDstPla008',
    name: 'Plant Dust',
    category: 'dust',
    subtype: 'plantDust',
    creatureType: 'plant',
    img: 'icons/commodities/materials/bowl-powder-gold.webp',
    description: 'Aromatic magical pollen and dried herbal detritus from a Plant monster.'
  },
  {
    id: 'ppdcCmpDstUnd009',
    name: 'Undead Dust',
    category: 'dust',
    subtype: 'undeadDust',
    creatureType: 'undead',
    img: 'icons/commodities/materials/bowl-powder-grey.webp',
    description: 'Grave-cold necrotic ash left behind when an Undead horror is destroyed.'
  },

  // ---- 4. FLUID (10) ----
  {
    id: 'ppdcCmpFluBld001',
    name: 'Monster Blood',
    category: 'fluid',
    subtype: 'monsterBlood',
    creatureType: '',
    img: 'icons/commodities/materials/bowl-liquid-red.webp',
    description: 'Freshly drawn and preserved magical blood from a slain monster, sealed in airtight vials.'
  },
  {
    id: 'ppdcCmpFluIch002',
    name: 'Contaminated Ichor',
    category: 'fluid',
    subtype: 'contaminatedIchor',
    creatureType: '',
    img: 'icons/consumables/potions/potion-vial-corked-labeled-purple.webp',
    description: 'Luminous purple-black delerium-tainted ichor drained from Drakkenheim horrors.'
  },
  {
    id: 'ppdcCmpFluEle003',
    name: 'Elemental Fluid',
    category: 'fluid',
    subtype: 'elementalFluid',
    creatureType: 'elemental',
    img: 'icons/commodities/materials/liquid-blue.webp',
    description: 'Condensed liquid fire, living frost, storm-water, or quicksilver drawn from an elemental creature.'
  },
  {
    id: 'ppdcCmpFluEct004',
    name: 'Ectoplasm',
    category: 'fluid',
    subtype: 'ectoplasm',
    creatureType: 'undead',
    img: 'icons/commodities/materials/bowl-liquid-white.webp',
    description: 'Ghostly translucent condensate harvested from incorporeal Undead or spectral entities.'
  },
  {
    id: 'ppdcCmpFluBil005',
    name: 'Acidic Bile',
    category: 'fluid',
    subtype: 'acidicBile',
    creatureType: '',
    img: 'icons/consumables/potions/bottle-bulb-corked-green.webp',
    description: 'Corrosive digestive fluid safely bottled inside reinforced glass phials.'
  },
  {
    id: 'ppdcCmpFluChm006',
    name: 'Chemical Solution',
    category: 'fluid',
    subtype: 'chemicalSolution',
    creatureType: '',
    img: 'icons/tools/laboratory/vials-blue-pink.webp',
    description: 'Alchemical reagent or synthetic fluid extracted from apothecary abominations and constructs.'
  },
  {
    id: 'ppdcCmpFluOoz007',
    name: 'Goopy Ooze',
    category: 'fluid',
    subtype: 'goopyOoze',
    creatureType: 'ooze',
    img: 'icons/commodities/materials/slime-green.webp',
    description: 'Viscous gelatinous mass scooped from an Ooze or mutated horror.'
  },
  {
    id: 'ppdcCmpFluMuc008',
    name: 'Mucus',
    category: 'fluid',
    subtype: 'mucus',
    creatureType: '',
    img: 'icons/commodities/materials/slime-blue.webp',
    description: 'Sticky adhesive secretion harvested from mimics, amphibians, or subterranean beasts.'
  },
  {
    id: 'ppdcCmpFluSap009',
    name: 'Magical Sap',
    category: 'fluid',
    subtype: 'sap',
    creatureType: 'plant',
    img: 'icons/tools/laboratory/vial-orange.webp',
    description: 'Resinous, enchanted sap tapped from a magical Plant monster.'
  },
  {
    id: 'ppdcCmpFluVen010',
    name: 'Venom',
    category: 'fluid',
    subtype: 'venom',
    creatureType: '',
    img: 'icons/consumables/potions/bottle-circular-corked-labeled-green.webp',
    description: 'Lethal toxin milked from a monster’s venom sacs and preserved for enchanting weapons.'
  },

  // ---- 5. HAIR (5) ----
  {
    id: 'ppdcCmpHirGen001',
    name: 'Monster Hair',
    category: 'hair',
    subtype: 'hair',
    creatureType: '',
    img: 'icons/commodities/materials/hair-tuft-brown-gold.webp',
    description: 'Enchanted strands of hair, mane, or tendrils prized for binding threads and focus wrappings.'
  },
  {
    id: 'ppdcCmpHirFur002',
    name: 'Fur',
    category: 'hair',
    subtype: 'fur',
    creatureType: '',
    img: 'icons/commodities/leather/fur-brown-gold.webp',
    description: 'Thick magical pelt fur sheared from beasts, Garmyr, Ratlings, or monstrosities.'
  },
  {
    id: 'ppdcCmpHirFea003',
    name: 'Feathers',
    category: 'hair',
    subtype: 'feathers',
    creatureType: '',
    img: 'icons/commodities/materials/feather-blue-glowing.webp',
    description: 'Magical plumage harvested from harpies, griffons, or celestial creatures.'
  },
  {
    id: 'ppdcCmpHirLea004',
    name: 'Leaves',
    category: 'hair',
    subtype: 'leaves',
    creatureType: 'plant',
    img: 'icons/commodities/cloth/cloth-worn-leaf-green.webp',
    description: 'Enchanted foliage plucked from living plant creatures.'
  },
  {
    id: 'ppdcCmpHirSti005',
    name: 'Stitches',
    category: 'hair',
    subtype: 'stitches',
    creatureType: '',
    img: 'icons/commodities/cloth/thread-and-needle.webp',
    description: 'Arcane surgical sutures and sinew thread recovered from flesh golems and stitched horrors.'
  },

  // ---- 6. HIDE (7) ----
  {
    id: 'ppdcCmpHidSkn001',
    name: 'Skin',
    category: 'hide',
    subtype: 'skin',
    creatureType: '',
    img: 'icons/commodities/leather/fur-beige.webp',
    description: 'Treated monster hide or leather flayed cleanly for crafting armor, cloaks, and parchment.'
  },
  {
    id: 'ppdcCmpHidSca002',
    name: 'Scales',
    category: 'hide',
    subtype: 'scales',
    creatureType: '',
    img: 'icons/commodities/leather/scale-chitin-grey.webp',
    description: 'Overlapping armored scales harvested from dragons, reptiles, or aquatic monstrosities.'
  },
  {
    id: 'ppdcCmpHidCar003',
    name: 'Carapace',
    category: 'hide',
    subtype: 'carapace',
    creatureType: '',
    img: 'icons/commodities/biological/shell-ribbed-grey.webp',
    description: 'Hardened chitinous exoskeleton from insectoid or aberrant creatures.'
  },
  {
    id: 'ppdcCmpHidBrk004',
    name: 'Bark',
    category: 'hide',
    subtype: 'bark',
    creatureType: 'plant',
    img: 'icons/commodities/wood/bark-brown.webp',
    description: 'Iron-hard enchanted bark stripped from treants, blights, or bramble hulks.'
  },
  {
    id: 'ppdcCmpHidPlt005',
    name: 'Plates',
    category: 'hide',
    subtype: 'plates',
    creatureType: '',
    img: 'icons/commodities/metal/armor-plate-reticulated.webp',
    description: 'Metallic or armored dermal plates pried from constructs, gorgons, or heavy horrors.'
  },
  {
    id: 'ppdcCmpHidShl006',
    name: 'Shell',
    category: 'hide',
    subtype: 'shell',
    creatureType: '',
    img: 'icons/commodities/biological/shell-conch-gray.webp',
    description: 'Iridescent or reinforced shell harvested from anomollusks and shelled beasts.'
  },
  {
    id: 'ppdcCmpHidWeb007',
    name: 'Webbed Membrane',
    category: 'hide',
    subtype: 'webbedMembrane',
    creatureType: '',
    img: 'icons/commodities/biological/wing-bat-pink.webp',
    description: 'Supple wing leather or aquatic webbing preserved for flexible magical gear.'
  },

  // ---- 7. NATURAL WEAPONS (9) ----
  {
    id: 'ppdcCmpNatGen001',
    name: 'Natural Weapon',
    category: 'naturalWeapons',
    subtype: 'naturalWeapon',
    creatureType: '',
    img: 'icons/commodities/claws/claw-bear-brown-grey.webp',
    description: 'A deadly anatomical weapon harvested from a monster’s body.'
  },
  {
    id: 'ppdcCmpNatBld002',
    name: 'Blades',
    category: 'naturalWeapons',
    subtype: 'blades',
    creatureType: '',
    img: 'icons/commodities/tech/blade-mechanical-cutter.webp',
    description: 'Razor-edged bony scythes or mechanical arm-blades salvaged from reautomata or rippers.'
  },
  {
    id: 'ppdcCmpNatClw003',
    name: 'Claws',
    category: 'naturalWeapons',
    subtype: 'claws',
    creatureType: '',
    img: 'icons/commodities/claws/claw-brown-black.webp',
    description: 'Sharp talons or claws severed intact from a slain monster.'
  },
  {
    id: 'ppdcCmpNatHrn004',
    name: 'Horns',
    category: 'naturalWeapons',
    subtype: 'horns',
    creatureType: '',
    img: 'icons/commodities/bones/horn-antler-brown.webp',
    description: 'Curved horns or antlers cut cleanly from fiends, minotaurs, or dragons.'
  },
  {
    id: 'ppdcCmpNatMnd005',
    name: 'Mandibles',
    category: 'naturalWeapons',
    subtype: 'mandibles',
    creatureType: '',
    img: 'icons/commodities/bones/beak-hooked-red.webp',
    description: 'Serrated pincers or insectoid jaws preserved for enchanting.'
  },
  {
    id: 'ppdcCmpNatNdl006',
    name: 'Needles',
    category: 'naturalWeapons',
    subtype: 'needles',
    creatureType: '',
    img: 'icons/magic/acid/projectile-needles-salvo-green.webp',
    description: 'Hollow quills, syringes, or bone needles extracted from injectors and spine-shooters.'
  },
  {
    id: 'ppdcCmpNatSpr007',
    name: 'Spores',
    category: 'naturalWeapons',
    subtype: 'spores',
    creatureType: 'plant',
    img: 'icons/commodities/flowers/buds-black-red.webp',
    description: 'Potent fungal spore pods carefully sealed before discharge.'
  },
  {
    id: 'ppdcCmpNatTth008',
    name: 'Teeth',
    category: 'naturalWeapons',
    subtype: 'teeth',
    creatureType: '',
    img: 'icons/commodities/bones/tooth-canine-tan.webp',
    description: 'Fangs or serrated teeth extracted intact from vampires, beasts, or giants.'
  },
  {
    id: 'ppdcCmpNatTnt009',
    name: 'Tentacles',
    category: 'naturalWeapons',
    subtype: 'tentacles',
    creatureType: 'aberration',
    img: 'icons/commodities/biological/tentacle-thorned-green.webp',
    description: 'Rubbery, grasping appendages preserved from aberrations and warp horrors.'
  },

  // ---- 8. ORGANS (8) ----
  {
    id: 'ppdcCmpOrgGen001',
    name: 'Monster Organ',
    category: 'organs',
    subtype: 'organ',
    creatureType: '',
    img: 'icons/commodities/biological/organ-bladder-red.webp',
    description: 'Preserved internal or sensory organ harvested from a magical creature.'
  },
  {
    id: 'ppdcCmpOrgBrn002',
    name: 'Brain',
    category: 'organs',
    subtype: 'brain',
    creatureType: '',
    img: 'icons/commodities/biological/organ-brain-pink-purple.webp',
    description: 'An intact monster brain stored in preservative fluid, brimming with psychic or arcane residue.'
  },
  {
    id: 'ppdcCmpOrgEye003',
    name: 'Eyes',
    category: 'organs',
    subtype: 'eyes',
    creatureType: '',
    img: 'icons/commodities/biological/eye-blue-gold.webp',
    description: 'Uncanny sensory eyes or arcane lenses preserved for crafting magical optics.'
  },
  {
    id: 'ppdcCmpOrgFls004',
    name: 'Flesh',
    category: 'organs',
    subtype: 'flesh',
    creatureType: '',
    img: 'icons/magic/acid/dissolve-arm-flesh.webp',
    description: 'Preserved muscular tissue from shapeshifters, trolls, or dragons.'
  },
  {
    id: 'ppdcCmpOrgFlw005',
    name: 'Flower',
    category: 'organs',
    subtype: 'flower',
    creatureType: 'plant',
    img: 'icons/commodities/flowers/blooms-purple.webp',
    description: 'Rare arcane blossom (such as an Eldritch Lily) harvested from a magical plant.'
  },
  {
    id: 'ppdcCmpOrgGld006',
    name: 'Glands',
    category: 'organs',
    subtype: 'glands',
    creatureType: '',
    img: 'icons/commodities/biological/organ-bladder-red.webp',
    description: 'Secretory glands that produce breath weapons, venom, or arcane discharge.'
  },
  {
    id: 'ppdcCmpOrgGut007',
    name: 'Guts',
    category: 'organs',
    subtype: 'guts',
    creatureType: '',
    img: 'icons/commodities/biological/organ-heart-pink.webp',
    description: 'Preserved viscera and sinew harvested from a monster.'
  },
  {
    id: 'ppdcCmpOrgHrt008',
    name: 'Heart',
    category: 'organs',
    subtype: 'heart',
    creatureType: '',
    img: 'icons/commodities/biological/organ-heart-red.webp',
    description: 'Still-warm magical heart excised cleanly from a powerful creature.'
  }
];

export const SPECIAL_KIT_ITEMS = [
  {
    id: 'ppdcKitHarvest01',
    name: 'Monster Harvesting Tools',
    type: 'tool',
    img: 'icons/tools/hand/cleaver.webp',
    price: 50,
    weight: 5,
    rarity: 'common',
    folderKey: 'kits',
    description: `<p><strong>Monster Harvesting Tools (50 GP).</strong> This toolkit provides everything characters need to extract animus and preserve any creature parts within 10 minutes of a monster's death.</p><p>Contains skinning knives, a cleaver, syringes, a hammer, scissors, scalpels, a bone saw, hooks, as well as vials, watertight containers, binding reagents, and wrappings.</p>`,
    flags: { isHarvestKit: true }
  },
  {
    id: 'ppdcKitVessel002',
    name: 'Empty Animus Vessel',
    type: 'loot',
    img: 'icons/commodities/gems/gem-cluster-purple.webp',
    price: 0,
    weight: 1,
    rarity: 'uncommon',
    folderKey: 'kits',
    description: `<p><strong>Animus Vessel (Appendix D, p. 379).</strong> A specially prepared magical vessel capable of containing an extracted creature's Animus of up to this vessel's rarity. Can be crafted in 1 hour by combining any three other components of the same rarity.</p>`,
    flags: { isAnimusVessel: true, vesselRarity: 'uncommon' }
  }
];

/**
 * Build standardized HTML description for a monster component item.
 */
export function buildComponentDescription({
  description,
  category,
  subtype,
  rarity,
  creatureType,
  sourceMonster,
  traits = []
}) {
  const catLabel = getCategoryLabel(category);
  const subLabel = getSubtypeLabel(category, subtype);
  const rarLabel = getRarityLabel(rarity);
  const valueHint = COMPONENT_BASE_PRICE_DESC[rarity] ?? '';
  const sourceLine = sourceMonster ? `<p><strong>Source Monster:</strong> ${sourceMonster}</p>` : '';
  const typeLine = creatureType ? `<p><strong>Creature Type:</strong> ${creatureType.charAt(0).toUpperCase() + creatureType.slice(1)}</p>` : '';
  const traitLabels = (Array.isArray(traits) ? traits : [])
    .map(t => COMPONENT_TRAIT_LABELS[t] || t)
    .filter(Boolean);
  const traitLine = traitLabels.length ? `<p><strong>Monster Traits:</strong> ${traitLabels.join(', ')}</p>` : '';
  return `<p>${description || 'A preserved monster component used for crafting magic items under the Monsters of Drakkenheim rules (Appendix D).'}</p><hr /><p><strong>Category:</strong> ${catLabel} (${subLabel})</p><p><strong>Component Rarity:</strong> ${rarLabel}</p>${typeLine}${sourceLine}${traitLine}<p><strong>Suggested Base Value:</strong> ${valueHint}</p>`;
}

/**
 * Look up catalog entry by category + subtype (falling back to generic entry in category).
 */
export function findCatalogEntry(category, subtype) {
  return (
    COMPONENT_CATALOG.find(c => c.category === category && c.subtype === subtype) ??
    COMPONENT_CATALOG.find(c => c.category === category) ??
    COMPONENT_CATALOG[0]
  );
}

/**
 * Build a Foundry dnd5e Item creation payload for a Monster Component.
 */
export function buildComponentItemData({
  category,
  subtype,
  rarity = 'uncommon',
  creatureType = '',
  sourceMonster = '',
  sourceCr = null,
  traits = [],
  quantity = 1,
  name = null,
  img = null,
  description = null
}) {
  const base = findCatalogEntry(category, subtype);
  const finalCategory = category || base.category;
  const finalSubtype = subtype || base.subtype;
  const finalCreatureType = (creatureType || base.creatureType || '').toLowerCase();
  const baseName = base?.name ?? getSubtypeLabel(finalCategory, finalSubtype);
  const cleanTraits = [...new Set((Array.isArray(traits) ? traits : []).filter(Boolean))];

  let finalName = name;
  if (!finalName) {
    if (sourceMonster) {
      if (finalCategory === 'animus') {
        finalName = `${sourceMonster} Animus`;
      } else {
        finalName = `${sourceMonster} — ${baseName}`;
      }
    } else {
      finalName = baseName;
    }
  }

  const estPrice = estimateComponentValueGp(rarity, finalCreatureType);

  return {
    name: finalName,
    type: 'loot',
    img: img || base.img,
    system: {
      description: {
        value: buildComponentDescription({
          description: description || base.description,
          category: finalCategory,
          subtype: finalSubtype,
          rarity,
          creatureType: finalCreatureType,
          sourceMonster,
          traits: cleanTraits
        })
      },
      quantity: Math.max(1, Number(quantity) || 1),
      weight: { value: 1, units: 'lb' },
      price: { value: estPrice, denomination: 'gp' },
      rarity,
      identified: true,
      type: { value: 'gear', subtype: '' }
    },
    flags: {
      [MODULE_ID]: {
        isComponent: true,
        category: finalCategory,
        subtype: finalSubtype,
        rarity,
        creatureType: finalCreatureType,
        sourceMonster: sourceMonster || '',
        sourceCr: sourceCr !== null && sourceCr !== undefined ? Number(sourceCr) : null,
        traits: cleanTraits
      }
    }
  };
}
