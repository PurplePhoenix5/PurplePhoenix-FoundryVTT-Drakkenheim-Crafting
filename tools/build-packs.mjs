// tools/build-packs.mjs
// Builds the LevelDB compendium pack `packs/monster-components` cleanly from scripts/data/components-catalog.js.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  COMPENDIUM_FOLDERS,
  COMPONENT_CATALOG,
  SPECIAL_KIT_ITEMS,
  buildComponentItemData
} from '../scripts/data/components-catalog.js';
import { MODULE_ID } from '../scripts/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const packDir = path.join(repoRoot, 'packs', 'monster-components');

const CLASSIC_LEVEL_CANDIDATES = [
  process.env.CLASSIC_LEVEL_PATH,
  'C:\\Users\\emanu\\GoogleDrive\\Desktop\\DnD\\FVTT\\FoundryVTT-WindowsPortable-14.370\\App\\resources\\app\\node_modules\\classic-level',
  'G:\\My Drive\\Desktop\\DnD\\FVTT\\FoundryVTT-WindowsPortable-14.370\\App\\resources\\app\\node_modules\\classic-level',
  'classic-level'
].filter(Boolean);

const require = createRequire(import.meta.url);

function loadClassicLevel() {
  for (const candidate of CLASSIC_LEVEL_CANDIDATES) {
    try {
      return require(candidate).ClassicLevel;
    } catch (_err) {
      // Try next candidate
    }
  }
  throw new Error('Could not load classic-level. Set CLASSIC_LEVEL_PATH to Foundry resources/app/node_modules/classic-level.');
}

function makeStats(now) {
  return {
    coreVersion: '14.370',
    systemId: 'dnd5e',
    systemVersion: '6.1.1',
    createdTime: now,
    modifiedTime: now,
    lastModifiedBy: null,
    compendiumSource: null,
    duplicateSource: null,
    exportSource: null
  };
}

async function buildPack() {
  const ClassicLevel = loadClassicLevel();
  fs.rmSync(packDir, { recursive: true, force: true });
  fs.mkdirSync(packDir, { recursive: true });

  const now = Date.now();
  const db = new ClassicLevel(packDir, { valueEncoding: 'json' });
  await db.open();

  const folderIdByKey = new Map();
  let itemCount = 0;

  try {
    // 1. Write Folders
    for (const f of COMPENDIUM_FOLDERS) {
      folderIdByKey.set(f.key, f.id);
      const folderDoc = {
        _id: f.id,
        name: f.name,
        type: 'Item',
        folder: null,
        sorting: 'a',
        sort: f.sort,
        color: f.color,
        description: '',
        flags: {},
        _stats: makeStats(now)
      };
      await db.put(`!folders!${f.id}`, folderDoc);
    }

    // 2. Write Monster Component Items (Variant A: single clean default rarity, editable on item sheet)
    let sortOrder = 100;
    for (const entry of COMPONENT_CATALOG) {
      const payload = buildComponentItemData({
        category: entry.category,
        subtype: entry.subtype,
        rarity: 'uncommon',
        creatureType: entry.creatureType,
        sourceMonster: '',
        name: entry.name,
        img: entry.img,
        description: entry.description
      });

      const doc = {
        _id: entry.id,
        ...payload,
        effects: [],
        folder: folderIdByKey.get(entry.category) ?? null,
        sort: sortOrder,
        ownership: { default: 0 },
        _stats: makeStats(now)
      };

      await db.put(`!items!${doc._id}`, doc);
      sortOrder += 100;
      itemCount++;
    }

    // 3. Write Special Kit / Vessel Items
    for (const kit of SPECIAL_KIT_ITEMS) {
      const doc = {
        _id: kit.id,
        name: kit.name,
        type: kit.type,
        img: kit.img,
        system: {
          description: { value: kit.description },
          quantity: 1,
          weight: { value: kit.weight, units: 'lb' },
          price: { value: kit.price, denomination: 'gp' },
          rarity: kit.rarity,
          identified: true
        },
        effects: [],
        folder: folderIdByKey.get(kit.folderKey) ?? null,
        sort: sortOrder,
        ownership: { default: 0 },
        flags: { [MODULE_ID]: kit.flags },
        _stats: makeStats(now)
      };
      await db.put(`!items!${doc._id}`, doc);
      sortOrder += 100;
      itemCount++;
    }
  } finally {
    await db.close();
  }

  console.log(`Built ${itemCount} items in ${COMPENDIUM_FOLDERS.length} folders into ${packDir}`);
}

buildPack().catch(err => {
  console.error(err);
  process.exit(1);
});
