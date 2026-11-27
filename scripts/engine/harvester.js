// scripts/engine/harvester.js
// Parses official `Harvestable Components` blocks from Monsters of Drakkenheim actor biographies
// (including embedded JournalEntryPage @Embed[...] links into drakkenheim-monsters.guide),
// normalizes official text typos, derives CR -> Rarity, and generates ready-to-use Monster Component items.

import {
  MODULE_ID,
  SOCKET_NAME,
  ANIMUS_CAPABLE_TYPES,
  ANIMUS_VESSEL_SIZES,
  crToRarity,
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

const SUBTYPE_SYNONYMS = {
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
  'mucus': { category: 'fluid', subtype: 'mucus' },
  'sap': { category: 'fluid', subtype: 'sap' },
  'venom': { category: 'fluid', subtype: 'venom' },

  // Bones
  'bones': { category: 'bones', subtype: 'bones' },
  'bone': { category: 'bones', subtype: 'bones' },
  'skull': { category: 'bones', subtype: 'skull' },
  'skulls': { category: 'bones', subtype: 'skull' },
  'spine': { category: 'bones', subtype: 'spine' },
  'ribs': { category: 'bones', subtype: 'ribs' },
  'rib': { category: 'bones', subtype: 'ribs' },
  'stem': { category: 'bones', subtype: 'stem' },
  'stems': { category: 'bones', subtype: 'stem' },

  // Dust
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
  'feathers': { category: 'hair', subtype: 'feathers' },
  'feather': { category: 'hair', subtype: 'feathers' },
  'leaves': { category: 'hair', subtype: 'leaves' },
  'leaf': { category: 'hair', subtype: 'leaves' },
  'stitches': { category: 'hair', subtype: 'stitches' },

  // Hide
  'skin': { category: 'hide', subtype: 'skin' },
  'scales': { category: 'hide', subtype: 'scales' },
  'scale': { category: 'hide', subtype: 'scales' },
  'carapace': { category: 'hide', subtype: 'carapace' },
  'bark': { category: 'hide', subtype: 'bark' },
  'plates': { category: 'hide', subtype: 'plates' },
  'plate': { category: 'hide', subtype: 'plates' },
  'shell': { category: 'hide', subtype: 'shell' },
  'webbed membrane': { category: 'hide', subtype: 'webbedMembrane' },
  'wing membranes': { category: 'hide', subtype: 'webbedMembrane' },
  'wing membrane': { category: 'hide', subtype: 'webbedMembrane' },

  // Natural Weapons
  'blades': { category: 'naturalWeapons', subtype: 'blades' },
  'blade': { category: 'naturalWeapons', subtype: 'blades' },
  'claws': { category: 'naturalWeapons', subtype: 'claws' },
  'claw': { category: 'naturalWeapons', subtype: 'claws' },
  'horns': { category: 'naturalWeapons', subtype: 'horns' },
  'horn': { category: 'naturalWeapons', subtype: 'horns' },
  'mandibles': { category: 'naturalWeapons', subtype: 'mandibles' },
  'needles': { category: 'naturalWeapons', subtype: 'needles' },
  'needle': { category: 'naturalWeapons', subtype: 'needles' },
  'spores': { category: 'naturalWeapons', subtype: 'spores' },
  'teeth': { category: 'naturalWeapons', subtype: 'teeth' },
  'tooth': { category: 'naturalWeapons', subtype: 'teeth' },
  'fangs': { category: 'naturalWeapons', subtype: 'teeth' },
  'tentacles': { category: 'naturalWeapons', subtype: 'tentacles' },
  'tentacle': { category: 'naturalWeapons', subtype: 'tentacles' },

  // Organs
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

const CREATURE_TYPE_NORMALIZE = {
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
 * Resolve any @Embed[Compendium....] journal page references inside a monster's biography HTML.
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
    try {
      const page = await fromUuid(uuid);
      const html = page?.text?.content || '';
      if (html) combined += '\n' + html;
    } catch (_err) {
      // Ignore unresolvable embeds
    }
  }
  return combined;
}

/**
 * Parse a `Harvestable Components` HTML section into structured harvestable option objects.
 */
function parseHarvestHtml(html, { monsterName, rarity, creatureType }) {
  const idx = html.search(/Harvestable Components/i);
  if (idx === -1) return [];

  // Optional rarity override inside heading e.g. "Harvestable Components (Very Rare)"
  let parsedRarity = rarity;
  const headMatch = html.slice(idx, idx + 120).match(/Harvestable Components\s*\((Common|Uncommon|Rare|Very Rare|Legendary)\)/i);
  if (headMatch) {
    const raw = headMatch[1].toLowerCase().replace(/\s+/g, '');
    const map = { common: 'common', uncommon: 'uncommon', rare: 'rare', veryrare: 'veryRare', legendary: 'legendary' };
    if (map[raw]) parsedRarity = map[raw];
  }

  // Strip tags while preserving block boundaries, and split inline "Category:" labels
  // (Official MoD bios occasionally put "Bones: Skull, Spine. Hide: Skin." in a single <p>)
  let text = html
    .slice(idx)
    .replace(/<\/(p|li|div|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/[ \t]+/g, ' ');

  // Insert newline before any category label followed by colon
  text = text.replace(/\b(Animus|Bones?|Dust|Fluids?|Hair|Hide|Natural Weapons?|Organs?)\s*:/gi, '\n$1:');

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
          img: catEntry.img,
          vesselNote: ANIMUS_VESSEL_SIZES[parsedRarity] || ''
        });
      } else {
        const mapped = SUBTYPE_SYNONYMS[lower];
        const finalCat = mapped?.category ?? category;
        const finalSub = mapped?.subtype ?? (finalCat === 'bones' ? 'bones' : finalCat === 'dust' ? 'dust' : finalCat === 'naturalWeapons' ? 'naturalWeapon' : finalCat === 'organs' ? 'organ' : lower);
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
          img: catEntry.img,
          vesselNote: ''
        });
      }
    }
  }

  return parts;
}

/**
 * Fallback harvestable parts generator for standard SRD / homebrew monsters
 * that do not have an explicit Monsters of Drakkenheim `Harvestable Components` block.
 */
function buildFallbackHarvestParts({ monsterName, rarity, creatureType }) {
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

  const bioHtml = monsterActor.system?.details?.biography?.value || '';
  const expanded = await expandEmbeddedBioHtml(bioHtml);
  let parts = parseHarvestHtml(expanded, { monsterName, rarity, creatureType });
  let parsedFromMod = parts.length > 0;

  if (!parsedFromMod) {
    parts = buildFallbackHarvestParts({ monsterName, rarity, creatureType });
  }

  return {
    name: monsterName,
    img: monsterActor.img || 'icons/svg/mystery-man.svg',
    cr,
    rarity: parts[0]?.rarity || rarity,
    rarityLabel: getRarityLabel(parts[0]?.rarity || rarity),
    creatureType,
    creatureTypeLabel: creatureType.charAt(0).toUpperCase() + creatureType.slice(1),
    parsedFromMod,
    parts
  };
}

/**
 * Grant a harvested component item to a recipient actor (locally if owned, or via active GM socket).
 * When harvesting an Animus, strictly requires & consumes 1 selected Animus Vessel / Delerium crystal.
 * Automatically places the component into the actor's Monster Components Pouch and posts a chat card.
 *
 * @param {string} targetActorId
 * @param {object} part
 * @param {{ vessel?: { actorId: string, itemId: string, name: string }|null }} [options]
 */
export async function grantHarvestedComponent(targetActorId, part, { vessel = null } = {}) {
  const targetActor = game.actors.get(targetActorId);
  if (!targetActor || !part) return false;

  // Strictly enforce Animus Vessel / Delerium requirement when harvesting an Animus (Appendix D p. 379)
  const requiresVessel = part.category === 'animus';
  if (requiresVessel) {
    if (!vessel?.actorId || !vessel?.itemId) {
      ui.notifications.warn(
        game.i18n.format('PPDC.Notifications.HarvestVesselRequired', {
          vessel: ANIMUS_VESSEL_SIZES[part.rarity] || 'Animus Vessel',
          rarity: getRarityLabel(part.rarity)
        })
      );
      return false;
    }
    const vesselActor = game.actors.get(vessel.actorId);
    const vesselItem = vesselActor?.items?.get(vessel.itemId);
    const info = getAnimusVesselInfo(vesselItem);
    if (!vesselItem || !info) {
      ui.notifications.warn(game.i18n.localize('PPDC.Notifications.HarvestVesselMissing'));
      return false;
    }
  }

  const itemData = buildComponentItemData({
    category: part.category,
    subtype: part.subtype,
    rarity: part.rarity,
    creatureType: part.creatureType,
    sourceMonster: part.sourceMonster,
    img: part.img,
    quantity: 1
  });

  const vesselActor = requiresVessel ? game.actors.get(vessel.actorId) : null;
  const canExecuteLocally = targetActor.isOwner && (!requiresVessel || vesselActor?.isOwner);

  if (canExecuteLocally) {
    if (requiresVessel) {
      await executeLocalConsumption([{ actorId: vessel.actorId, itemId: vessel.itemId, qty: 1 }]);
    }
    await addComponentStackToActor(targetActor, itemData);
    ui.notifications.info(
      game.i18n.format('PPDC.Notifications.HarvestAdded', {
        component: itemData.name,
        rarity: getRarityLabel(part.rarity),
        actor: targetActor.name
      })
    );
    if (shouldPostChat()) {
      await postHarvestChatCard({ actor: targetActor, itemData, part, consumedVesselName: vessel?.name || '' });
    }
    return true;
  }

  const activeGM = game.users.activeGM;
  if (!activeGM) {
    ui.notifications.warn(game.i18n.localize('PPDC.Notifications.NoActiveGM'));
    return false;
  }

  game.socket.emit(SOCKET_NAME, {
    action: 'grantHarvestedComponent',
    processorUserId: activeGM.id,
    payload: {
      targetActorId,
      itemData,
      part,
      vessel: requiresVessel ? { actorId: vessel.actorId, itemId: vessel.itemId, name: vessel.name } : null,
      requesterUserId: game.user.id
    }
  });
  ui.notifications.info(game.i18n.localize('PPDC.Notifications.HarvestRequestSent'));
  return true;
}

/**
 * Post a clean native dnd5e2-styled chat card when a monster component is harvested.
 */
export async function postHarvestChatCard({ actor, itemData, part, consumedVesselName = '' }) {
  const rarity = part?.rarity || itemData?.system?.rarity || 'uncommon';
  const vesselSuffix = consumedVesselName ? ` (Contained in ${consumedVesselName}, consumed)` : '';
  const content = await foundry.applications.handlebars.renderTemplate(
    `modules/${MODULE_ID}/templates/chat/crafted-item-card.hbs`,
    {
      kicker: 'Component Harvested',
      title: itemData.name,
      img: itemData.img,
      rarity,
      rarityLabel: getRarityLabel(rarity),
      body: `${actor.name} harvested ${itemData.name} (${getRarityLabel(rarity)} ${getCategoryLabel(part?.category || '')}) from ${part?.sourceMonster || 'a defeated monster'}.${vesselSuffix}`,
      uuidLink: '',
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
 * stacking ONLY if all component flags match identically.
 */
export async function addComponentStackToActor(targetActor, itemData) {
  if (!targetActor || !itemData) return null;
  const qty = Math.max(1, Math.floor(Number(itemData.system?.quantity ?? 1)));

  const pouch = await ensureComponentPouch(targetActor);
  const pouchId = pouch?.id ?? null;

  // Prefer matching stack inside the pouch (or anywhere on actor)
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
