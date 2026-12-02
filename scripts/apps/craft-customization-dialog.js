// scripts/apps/craft-customization-dialog.js
// Dedicated Native Foundry V14 / dnd5e v6 / Tidy5e Crafting Configuration Window (ApplicationV2):
// Opens automatically when crafting any of the 32 Magic Item Template or Variant recipes:
// - Weapon / Armor / Shield / Crossbow / Instrument / Ammunition: pick Workshop SRD Base Item (free, Appendix D p. 381)
//   OR an owned mundane item in inventory, then applies official dnd5e v6 Enchantment!
// - Spell Scroll (Cantrip–9th): searchable level-filtered spell picker (creates castable dnd5e scroll!)
// - Giant Femur Club: base club + elemental damage variant (auto-preselected from Troll Dust!)
// - Potion of Resistance: select 1 of 10 D&D 5e damage types
// - Manual of Occult Anatomy (+1/+2/+3): select studied creature type
// - Mask of Monstrous Forms: confirm/customize bound Monstrosity form from skull

import { MODULE_ID, getRarityLabel } from '../constants.js';
import { craftRecipeItem } from '../engine/crafting.js';
import { applyTidyThemeToElement } from '../theme.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** Cached mundane base items from dnd5e.equipment24 / dnd5e.items */
let CACHED_MUNDANE_BASE_ITEMS = null;
/** Cached spell index across dnd5e + Drakkenheim packs + world spells */
let CACHED_SPELLS_LIST = null;

const RESISTANCE_DAMAGE_TYPES = [
  { id: 'acid', label: 'Acid', icon: 'fa-solid fa-droplet' },
  { id: 'cold', label: 'Cold', icon: 'fa-solid fa-snowflake' },
  { id: 'fire', label: 'Fire', icon: 'fa-solid fa-fire' },
  { id: 'force', label: 'Force', icon: 'fa-solid fa-burst' },
  { id: 'lightning', label: 'Lightning', icon: 'fa-solid fa-bolt' },
  { id: 'necrotic', label: 'Necrotic', icon: 'fa-solid fa-skull' },
  { id: 'poison', label: 'Poison', icon: 'fa-solid fa-skull-crossbones' },
  { id: 'psychic', label: 'Psychic', icon: 'fa-solid fa-brain' },
  { id: 'radiant', label: 'Radiant', icon: 'fa-solid fa-sun' },
  { id: 'thunder', label: 'Thunder', icon: 'fa-solid fa-cloud-bolt' }
];

const OCCULT_CREATURE_TYPES = [
  { id: 'aberration', label: 'Aberrations' },
  { id: 'celestial', label: 'Celestials' },
  { id: 'construct', label: 'Constructs' },
  { id: 'dragon', label: 'Dragons' },
  { id: 'elemental', label: 'Elementals' },
  { id: 'fey', label: 'Fey' },
  { id: 'fiend', label: 'Fiends' },
  { id: 'giant', label: 'Giants' },
  { id: 'monstrosity', label: 'Monstrosities' },
  { id: 'ooze', label: 'Oozes' },
  { id: 'plant', label: 'Plants' },
  { id: 'undead', label: 'Undead' }
];

const CATEGORY_HUMAN_LABELS = {
  simpleM: 'Simple Melee',
  martialM: 'Martial Melee',
  simpleR: 'Simple Ranged',
  martialR: 'Martial Ranged',
  light: 'Light Armor',
  medium: 'Medium Armor',
  heavy: 'Heavy Armor',
  shield: 'Shield',
  music: 'Musical Instrument',
  ammo: 'Ammunition'
};

async function loadMundaneBaseItems() {
  if (CACHED_MUNDANE_BASE_ITEMS) return CACHED_MUNDANE_BASE_ITEMS;
  const pack = game.packs.get('dnd5e.equipment24') || game.packs.get('dnd5e.items');
  if (!pack) {
    CACHED_MUNDANE_BASE_ITEMS = [];
    return CACHED_MUNDANE_BASE_ITEMS;
  }

  const idx = await pack.getIndex({
    fields: ['type', 'img', 'system.rarity', 'system.type.value', 'system.type.baseItem', 'system.properties', 'system.armor.value']
  });

  const list = [];
  for (const e of idx) {
    if (!['weapon', 'equipment', 'tool', 'consumable'].includes(e.type)) continue;
    // Only mundane items (empty rarity, without 'mgc' property)
    const rar = e.system?.rarity || '';
    if (rar) continue;
    const props = e.system?.properties;
    const isMgc = Array.isArray(props) ? props.includes('mgc') : (props?.has?.('mgc') ?? false);
    if (isMgc) continue;

    const cat = e.system?.type?.value || '';
    const baseItem = e.system?.type?.baseItem || '';
    // Skip blank un-typed entries
    if (!cat && !baseItem) continue;

    list.push({
      uuid: `Compendium.${pack.collection}.Item.${e._id}`,
      name: e.name,
      img: e.img || 'icons/svg/item-bag.svg',
      type: e.type,
      category: cat,
      categoryLabel: CATEGORY_HUMAN_LABELS[cat] || cat || e.type,
      baseItem: baseItem.toLowerCase(),
      ac: e.system?.armor?.value || null
    });
  }

  list.sort((a, b) => a.name.localeCompare(b.name));
  CACHED_MUNDANE_BASE_ITEMS = list;
  return list;
}

async function loadAllSpells() {
  if (CACHED_SPELLS_LIST) return CACHED_SPELLS_LIST;
  const seenNames = new Map();

  // Prefer 2024 SRD + Drakkenheim spells + world spells, then legacy SRD fallback
  const packNames = [
    'drakkenheim-scgd.spells',
    'drakkenheim-core.spells',
    'dnd5e.spells24',
    'dnd5e.spells'
  ];

  // World spells first
  for (const s of game.items || []) {
    if (s.type !== 'spell') continue;
    const key = s.name.trim().toLowerCase();
    if (!seenNames.has(key)) {
      seenNames.set(key, {
        uuid: s.uuid,
        name: s.name,
        img: s.img || 'icons/svg/book.svg',
        level: Number(s.system?.level ?? 0),
        school: s.system?.school || '',
        sourceLabel: 'World'
      });
    }
  }

  for (const pName of packNames) {
    const pack = game.packs.get(pName);
    if (!pack || pack.documentName !== 'Item') continue;
    try {
      const idx = await pack.getIndex({ fields: ['type', 'img', 'system.level', 'system.school'] });
      const srcTag = pName.startsWith('drakkenheim') ? 'Drakkenheim' : (pName.endsWith('24') ? 'PHB 2024' : 'SRD');
      for (const e of idx) {
        if (e.type !== 'spell') continue;
        const key = (e.name || '').trim().toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.set(key, {
          uuid: `Compendium.${pName}.Item.${e._id}`,
          name: e.name,
          img: e.img || 'icons/svg/book.svg',
          level: Number(e.system?.level ?? 0),
          school: e.system?.school || '',
          sourceLabel: srcTag
        });
      }
    } catch (_err) {
      // ignore unavailable pack
    }
  }

  // Also scan any other active spell compendiums
  for (const pack of game.packs) {
    if (pack.documentName !== 'Item' || packNames.includes(pack.collection)) continue;
    if (!/spell/i.test(pack.collection) && !/spell/i.test(pack.metadata?.label || '')) continue;
    try {
      const idx = await pack.getIndex({ fields: ['type', 'img', 'system.level', 'system.school'] });
      for (const e of idx) {
        if (e.type !== 'spell') continue;
        const key = (e.name || '').trim().toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.set(key, {
          uuid: `Compendium.${pack.collection}.Item.${e._id}`,
          name: e.name,
          img: e.img || 'icons/svg/book.svg',
          level: Number(e.system?.level ?? 0),
          school: e.system?.school || '',
          sourceLabel: pack.metadata?.label || 'Module'
        });
      }
    } catch (_err) {
      // ignore
    }
  }

  const list = [...seenNames.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  CACHED_SPELLS_LIST = list;
  return list;
}

function matchesBaseRestrictions(entry, tpl) {
  if (tpl.baseType && entry.type !== tpl.baseType) return false;
  if (Array.isArray(tpl.baseItems) && tpl.baseItems.length > 0) {
    const nLow = entry.name.toLowerCase().replace(/\s+/g, '');
    return tpl.baseItems.some(b => entry.baseItem === b || nLow.includes(b));
  }
  if (Array.isArray(tpl.categories) && tpl.categories.length > 0) {
    return tpl.categories.includes(entry.category);
  }
  return true;
}

function inferGiantFemurVariantFromSlots(evaluation) {
  const dustComp = evaluation?.slotResults?.[3]?.selectedComponent;
  const hay = `${dustComp?.sourceMonster || ''} ${dustComp?.name || ''}`.toLowerCase();
  if (/storm|lightning|thunder/.test(hay)) return 'lightning';
  if (/eldritch|necrotic|void|warp/.test(hay)) return 'necrotic';
  if (/magma|fire|flame|ember/.test(hay)) return 'fire';
  if (/winter|frost|cold|ice/.test(hay)) return 'cold';
  if (/fungus|fungal|poison|rot/.test(hay)) return 'poison';
  if (/acid|bile/.test(hay)) return 'acid';
  return 'lightning';
}

export class CraftCustomizationDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: 'ppdc-craft-customization',
    classes: ['ppdc-app', 'dnd5e2'],
    window: {
      icon: 'fa-solid fa-wand-magic-sparkles',
      title: 'Configure Crafted Magic Item',
      resizable: true
    },
    position: { width: 580, height: 560 },
    actions: {
      switchBaseSource: CraftCustomizationDialog.#onSwitchBaseSource,
      pickOptionRow: CraftCustomizationDialog.#onPickOptionRow,
      filterSpellLevel: CraftCustomizationDialog.#onFilterSpellLevel,
      confirmCraft: CraftCustomizationDialog.#onConfirmCraft,
      closeDialog: function () { this.close(); }
    }
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/craft-customization-dialog.hbs`
    }
  };

  constructor({ actor, recipe, evaluation, includePartyPool = false, manualSelections = {} }, options = {}) {
    super(options);
    this.actor = actor;
    this.recipe = recipe;
    this.evaluation = evaluation;
    this.includePartyPool = includePartyPool;
    this.manualSelections = manualSelections;

    const tpl = recipe.templateConfig || {};
    this.kind = tpl.kind || 'enchant';
    this.baseSource = 'workshop'; // 'workshop' | 'inventory'
    this.search = '';
    this.selectedKey = null;
    this.spellLevelFilter = 'all';
    this.selectedVariantId = tpl.kind === 'giantFemur' ? inferGiantFemurVariantFromSlots(evaluation) : null;
    this.selectedDamageType = 'fire';
    this.selectedCreatureType = 'aberration';

    // Pre-fill Monstrosity Form from Slot 1 Skull sourceMonster if crafting Mask of Monstrous Forms
    const skullMonster = evaluation?.slotResults?.[tpl.skullSlotIndex ?? 1]?.selectedComponent?.sourceMonster || '';
    this.monstrosityForm = skullMonster;
    this._initializedSelection = false;
  }

  get title() {
    return `Craft ${this.recipe?.name || 'Magic Item'} — ${this.actor?.name || ''}`;
  }

  async _prepareContext() {
    const tpl = this.recipe.templateConfig || {};
    const isBasePicker = this.kind === 'enchant' || this.kind === 'giantFemur';
    const isSpellScroll = this.kind === 'spellScroll';
    const isResistancePotion = this.kind === 'resistancePotion';
    const isManualOccult = this.kind === 'manualOccult';
    const isMonstrousMask = this.kind === 'monstrousMask';

    let workshopOptions = [];
    let inventoryOptions = [];
    let activeOptions = [];
    let spellOptions = [];
    let spellLevelPills = [];

    if (isBasePicker) {
      const allWorkshop = await loadMundaneBaseItems();
      workshopOptions = allWorkshop
        .filter(e => matchesBaseRestrictions(e, tpl))
        .map(e => ({
          key: e.uuid,
          name: e.name,
          img: e.img,
          sub: `${e.categoryLabel}${e.ac ? ` • AC ${e.ac}` : ''} • Supplied by Workshop`,
          baseItem: e.baseItem,
          searchHay: `${e.name} ${e.categoryLabel}`.toLowerCase()
        }));

      // Owned mundane items on the actor matching the restrictions
      for (const item of this.actor?.items || []) {
        if (!['weapon', 'equipment', 'tool', 'consumable'].includes(item.type)) continue;
        const rar = item.system?.rarity || '';
        const props = item.system?.properties;
        const isMgc = Array.isArray(props) ? props.includes('mgc') : (props?.has?.('mgc') ?? false);
        if (rar || isMgc) continue;
        const entry = {
          type: item.type,
          name: item.name,
          category: item.system?.type?.value || '',
          baseItem: (item.system?.type?.baseItem || '').toLowerCase()
        };
        if (!matchesBaseRestrictions(entry, tpl)) continue;
        const qty = Math.max(1, Math.floor(Number(item.system?.quantity ?? 1)));
        inventoryOptions.push({
          key: item.id,
          name: item.name,
          img: item.img || 'icons/svg/item-bag.svg',
          sub: `Owned in Inventory (×${qty})`,
          baseItem: entry.baseItem,
          searchHay: `${item.name} ${entry.category}`.toLowerCase()
        });
      }

      activeOptions = this.baseSource === 'inventory' ? inventoryOptions : workshopOptions;

      if (!this._initializedSelection || !activeOptions.some(o => o.key === this.selectedKey)) {
        const defBase = (tpl.defaultBaseItem || '').toLowerCase();
        const defHit =
          activeOptions.find(o => o.baseItem === defBase) ||
          activeOptions.find(o => o.name.toLowerCase().replace(/\s+/g, '').includes(defBase)) ||
          activeOptions[0];
        this.selectedKey = defHit?.key ?? null;
        this._initializedSelection = true;
      }

      const q = this.search.trim().toLowerCase();
      activeOptions = activeOptions.map(o => ({
        ...o,
        selected: o.key === this.selectedKey,
        hiddenBySearch: Boolean(q && !o.searchHay.includes(q))
      }));
    } else if (isSpellScroll) {
      const allowedLevels = tpl.levels || [0, 1];
      const allSpells = await loadAllSpells();
      const matchingSpells = allSpells.filter(s => allowedLevels.includes(s.level));

      spellLevelPills = allowedLevels.map(lvl => ({
        level: String(lvl),
        label: lvl === 0 ? 'Cantrip' : `Level ${lvl}`,
        active: this.spellLevelFilter === String(lvl)
      }));

      const filteredByLvl = matchingSpells.filter(
        s => this.spellLevelFilter === 'all' || String(s.level) === this.spellLevelFilter
      );

      if (!this._initializedSelection || !filteredByLvl.some(s => s.uuid === this.selectedKey)) {
        this.selectedKey = filteredByLvl[0]?.uuid ?? null;
        this._initializedSelection = true;
      }

      const q = this.search.trim().toLowerCase();
      spellOptions = filteredByLvl.map(s => {
        const lvlLabel = s.level === 0 ? 'Cantrip' : `Level ${s.level}`;
        const hay = `${s.name} ${lvlLabel} ${s.sourceLabel}`.toLowerCase();
        return {
          key: s.uuid,
          name: s.name,
          img: s.img,
          sub: `${lvlLabel} • ${s.sourceLabel}`,
          searchHay: hay,
          selected: s.uuid === this.selectedKey,
          hiddenBySearch: Boolean(q && !hay.includes(q))
        };
      });
    }

    const femurVariants = (tpl.variants || []).map(v => ({
      ...v,
      selected: v.id === this.selectedVariantId
    }));

    const resistanceOptions = RESISTANCE_DAMAGE_TYPES.map(d => ({
      ...d,
      selected: d.id === this.selectedDamageType
    }));

    const creatureOptions = OCCULT_CREATURE_TYPES.map(c => ({
      ...c,
      selected: c.id === this.selectedCreatureType
    }));

    const canConfirm = isBasePicker
      ? Boolean(this.selectedKey)
      : isSpellScroll
        ? Boolean(this.selectedKey)
        : true;

    return {
      recipe: this.recipe,
      rarityLabel: getRarityLabel(this.recipe.rarity),
      sublabel: tpl.sublabel || 'Select Crafting Configuration',
      consumedCount: this.evaluation?.totalSlots || this.recipe.slots.length,
      search: this.search,
      isBasePicker,
      isGiantFemur: this.kind === 'giantFemur',
      isSpellScroll,
      isResistancePotion,
      isManualOccult,
      isMonstrousMask,
      baseSource: this.baseSource,
      workshopCount: workshopOptions.length,
      inventoryCount: inventoryOptions.length,
      activeOptions,
      femurVariants,
      spellLevelFilter: this.spellLevelFilter,
      spellLevelPills,
      spellOptions,
      resistanceOptions,
      creatureOptions,
      monstrosityForm: this.monstrosityForm,
      canConfirm
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    applyTidyThemeToElement(this.element, this.actor);

    const searchInput = this.element.querySelector('input[data-custom-search]');
    searchInput?.addEventListener('input', ev => {
      this.search = ev.target.value;
      const q = this.search.trim().toLowerCase();
      this.element.querySelectorAll('[data-option-row]').forEach(row => {
        const hay = row.dataset.searchHay || '';
        row.style.display = !q || hay.includes(q) ? '' : 'none';
      });
    });

    const femurSel = this.element.querySelector('select[data-femur-variant]');
    femurSel?.addEventListener('change', ev => {
      this.selectedVariantId = ev.target.value;
    });

    const creatureSel = this.element.querySelector('select[data-occult-creature]');
    creatureSel?.addEventListener('change', ev => {
      this.selectedCreatureType = ev.target.value;
    });

    const maskInput = this.element.querySelector('input[data-monstrous-form]');
    maskInput?.addEventListener('input', ev => {
      this.monstrosityForm = ev.target.value;
    });
  }

  static #onSwitchBaseSource(_event, target) {
    this.baseSource = target.dataset.source || 'workshop';
    this._initializedSelection = false;
    this.render({ force: true });
  }

  static #onFilterSpellLevel(_event, target) {
    this.spellLevelFilter = target.dataset.level || 'all';
    this._initializedSelection = false;
    this.render({ force: true });
  }

  static #onPickOptionRow(_event, target) {
    const key = target.dataset.key;
    if (!key) return;
    if (this.kind === 'resistancePotion') {
      this.selectedDamageType = key;
    } else {
      this.selectedKey = key;
    }
    this.element.querySelectorAll('[data-option-row]').forEach(row => {
      const isMatch = row.dataset.key === key;
      row.classList.toggle('selected', isMatch);
      const radio = row.querySelector('input[type="radio"]');
      if (radio) radio.checked = isMatch;
    });
  }

  static async #onConfirmCraft() {
    const tpl = this.recipe.templateConfig || {};
    let customization = {};

    if (this.kind === 'enchant' || this.kind === 'giantFemur') {
      if (!this.selectedKey) return;
      let profileId = tpl.profileId;
      if (this.kind === 'giantFemur') {
        const vHit = (tpl.variants || []).find(v => v.id === this.selectedVariantId) || tpl.variants?.[0];
        profileId = vHit?.profileId;
      }
      customization = {
        baseSource: this.baseSource,
        baseUuid: this.baseSource === 'workshop' ? this.selectedKey : null,
        inventoryItemId: this.baseSource === 'inventory' ? this.selectedKey : null,
        profileId
      };
    } else if (this.kind === 'spellScroll') {
      if (!this.selectedKey) return;
      customization = { spellUuid: this.selectedKey };
    } else if (this.kind === 'resistancePotion') {
      const hit = RESISTANCE_DAMAGE_TYPES.find(d => d.id === this.selectedDamageType) || RESISTANCE_DAMAGE_TYPES[2];
      customization = { damageType: hit.id, damageLabel: hit.label };
    } else if (this.kind === 'manualOccult') {
      const hit = OCCULT_CREATURE_TYPES.find(c => c.id === this.selectedCreatureType) || OCCULT_CREATURE_TYPES[0];
      customization = { creatureType: hit.id, creatureTypeLabel: hit.label };
    } else if (this.kind === 'monstrousMask') {
      customization = { monstrosityForm: this.monstrosityForm };
    }

    await this.close();
    await craftRecipeItem(this.actor, this.recipe, {
      includePartyPool: this.includePartyPool,
      manualSelections: this.manualSelections,
      customization
    });
  }
}

export function openCraftCustomizationDialog(params) {
  const app = new CraftCustomizationDialog(params);
  app.render(true);
  return app;
}
