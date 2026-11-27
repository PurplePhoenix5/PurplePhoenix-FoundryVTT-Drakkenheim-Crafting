// scripts/apps/crafting-controller.js
// Shared context builder, per-actor UI state store, and DOM event binder
// used seamlessly by BOTH the Tidy 5e Character Sheet Tab AND the Pop-Out Crafting Window.

import {
  MODULE_ID,
  COMPONENTS_PACK,
  RARITY_ORDER,
  RARITY_INDEX,
  getCategoryLabel,
  getRarityLabel
} from '../constants.js';
import { RECIPES, getRecipeById } from '../data/recipes.js';
import {
  getAvailableComponents,
  getDeleriumAndVessels,
  getPartyGroupActor
} from '../engine/inventory.js';
import { componentMatchesAnySlotOfRecipe, evaluateRecipe } from '../engine/matcher.js';
import {
  getKnownRecipesMap,
  getUnknownRecipes,
  getResearchSlotState,
  getUsePartyPool,
  setUsePartyPool,
  resetResearchSlots,
  forgetRecipe
} from '../engine/knowledge.js';
import { craftRecipeItem, getWorkshopWarning } from '../engine/crafting.js';
import { initiateComponentResearch } from '../engine/research.js';
import { openSchematicPicker } from './schematic-picker.js';
import { startHarvestTokenPicker } from './harvest-picker.js';
import { openSendComponentsDialog } from './send-components-dialog.js';
import { openVesselDialog } from './vessel-dialog.js';

const READY_SPLIT_STORAGE_KEY = 'ppdc.readySplitPct';
const DEFAULT_READY_SPLIT_PCT = 42;

function loadStoredSplitPct() {
  try {
    const raw = Number(localStorage.getItem(READY_SPLIT_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 15 && raw <= 85) return raw;
  } catch (_err) {
    // ignore storage restrictions
  }
  return DEFAULT_READY_SPLIT_PCT;
}

function saveStoredSplitPct(pct) {
  try {
    localStorage.setItem(READY_SPLIT_STORAGE_KEY, String(Math.round(pct * 10) / 10));
  } catch (_err) {
    // ignore
  }
}

/** Per-actor UI state so filters, active sub-tab, and selections survive sheet re-renders cleanly. */
const UI_STATE_BY_ACTOR = new Map();

export function getActorUIState(actorId) {
  if (!UI_STATE_BY_ACTOR.has(actorId)) {
    UI_STATE_BY_ACTOR.set(actorId, {
      subTab: 'recipes',
      search: '',
      compSearch: '',
      rarity: 'all',
      craftableOnly: false,
      sort: 'craftable',
      selectedRecipeId: null,
      slotSelections: {}, // { [recipeId]: { [slotIndex]: componentKey } }
      selectedCompIds: new Set(),
      readySplitPct: loadStoredSplitPct()
    });
  }
  return UI_STATE_BY_ACTOR.get(actorId);
}

/**
 * Prepare full Handlebars template context for `templates/crafting-tab.hbs`.
 */
export function prepareCraftingContext(actor, { isPopOut = false } = {}) {
  const state = getActorUIState(actor.id);
  const partyGroup = getPartyGroupActor();
  const hasPartyGroup = Boolean(partyGroup && partyGroup.id !== actor.id);
  const usePartyPool = hasPartyGroup && getUsePartyPool(actor);

  const components = getAvailableComponents(actor, usePartyPool);
  const knownMap = getKnownRecipesMap(actor);
  const unknownRecipes = getUnknownRecipes(actor);
  const researchSlots = getResearchSlotState(actor);

  // Evaluate all known recipes
  const allKnownEntries = [];
  let craftableCount = 0;

  for (const [recipeId, knowledge] of knownMap.entries()) {
    const recipe = getRecipeById(recipeId);
    if (!recipe) continue;
    const manual = state.slotSelections[recipeId] || {};
    const evaluation = evaluateRecipe(recipe, components, manual);
    if (evaluation.craftable) craftableCount++;

    allKnownEntries.push({
      recipe,
      knowledge,
      evaluation,
      rarityLabel: getRarityLabel(recipe.rarity),
      rarityRank: RARITY_INDEX[recipe.rarity] ?? 0
    });
  }

  // Apply search, rarity, and craftableOnly filters
  const q = state.search.trim().toLowerCase();
  const filteredEntries = allKnownEntries.filter(entry => {
    if (state.rarity !== 'all' && entry.recipe.rarity !== state.rarity) return false;
    if (state.craftableOnly && !entry.evaluation.craftable) return false;
    if (q) {
      const hay = `${entry.recipe.name} ${entry.recipe.itemType} ${entry.knowledge.sourceLabel} ${entry.recipe.slots.map(s => s.label).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Sort recipes
  const comparator = (a, b) => {
    if (state.sort === 'rarity') {
      if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
      return a.recipe.name.localeCompare(b.recipe.name);
    }
    if (state.sort === 'name') {
      return a.recipe.name.localeCompare(b.recipe.name);
    }
    if (state.sort === 'source') {
      const s = a.knowledge.sourceLabel.localeCompare(b.knowledge.sourceLabel);
      return s !== 0 ? s : a.recipe.name.localeCompare(b.recipe.name);
    }
    // Default 'craftable': highest completion ratio, then rarity, then name
    const ratioA = a.evaluation.totalSlots ? a.evaluation.matchedCount / a.evaluation.totalSlots : 0;
    const ratioB = b.evaluation.totalSlots ? b.evaluation.matchedCount / b.evaluation.totalSlots : 0;
    if (ratioB !== ratioA) return ratioB - ratioA;
    if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
    return a.recipe.name.localeCompare(b.recipe.name);
  };

  const readyRecipes = filteredEntries.filter(e => e.evaluation.craftable).sort(comparator);
  const missingRecipes = filteredEntries.filter(e => !e.evaluation.craftable).sort(comparator);

  // Pick selected recipe (keep previous selection if still visible, else pick first ready/missing)
  const visibleIds = new Set(filteredEntries.map(e => e.recipe.id));
  if (!state.selectedRecipeId || !visibleIds.has(state.selectedRecipeId)) {
    state.selectedRecipeId = readyRecipes[0]?.recipe.id ?? missingRecipes[0]?.recipe.id ?? null;
  }

  for (const e of filteredEntries) {
    e.selected = e.recipe.id === state.selectedRecipeId;
  }

  let selectedEntry = filteredEntries.find(e => e.recipe.id === state.selectedRecipeId) ?? null;
  if (selectedEntry) {
    const r = selectedEntry.recipe;
    const ev = selectedEntry.evaluation;
    const workshopWarning = getWorkshopWarning(r.workshopRarity);
    const workshopLabel = game.i18n.localize(`PPDC.Workshop.${r.workshopRarity}`);
    const currentWorkshopLabel = game.i18n.localize(`PPDC.Workshop.${workshopWarning.current}`);

    selectedEntry = {
      ...selectedEntry,
      workshopLabel,
      workshopWarning,
      workshopWarningText: game.i18n.format('PPDC.UI.WorkshopWarning', {
        current: currentWorkshopLabel,
        required: workshopLabel
      }),
      matchedSummary: game.i18n.format('PPDC.UI.MatchedCount', {
        have: ev.matchedCount,
        total: ev.totalSlots,
        rarity: getRarityLabel(r.componentRarity || r.rarity)
      }),
      craftButtonLabel: ev.craftable
        ? game.i18n.format('PPDC.UI.CraftButton', { name: r.name, count: ev.totalSlots })
        : game.i18n.format('PPDC.UI.CraftButtonMissing', { have: ev.matchedCount, total: ev.totalSlots }),
      evaluation: {
        ...ev,
        slotResults: ev.slotResults.map(sr => ({
          ...sr,
          categoryLabel: getCategoryLabel(sr.slot.category)
        }))
      }
    };
  }

  // Components Sub-Tab data
  const cq = state.compSearch.trim().toLowerCase();
  const ownIds = new Set(components.filter(c => !c.isPartyPool).map(c => c.itemId));
  for (const id of [...state.selectedCompIds]) {
    if (!ownIds.has(id)) state.selectedCompIds.delete(id);
  }

  const filteredComponents = components
    .filter(c => {
      if (!cq) return true;
      const hay = `${c.name} ${c.categoryLabel} ${c.subtypeLabel} ${c.rarityLabel} ${c.creatureTypeLabel} ${c.sourceMonster}`.toLowerCase();
      return hay.includes(cq);
    })
    .map(c => ({
      ...c,
      checked: !c.isPartyPool && state.selectedCompIds.has(c.itemId)
    }));

  // Delerium & Vessels summary
  const { delerium, vessels } = getDeleriumAndVessels(actor, usePartyPool);
  const delParts = [];
  const labelMap = { common: 'Chip', uncommon: 'Fragment', rare: 'Shard', veryRare: 'Crystal', legendary: 'Geode' };
  for (const r of RARITY_ORDER) {
    if (delerium[r] > 0) delParts.push(`${delerium[r]}× ${labelMap[r]}`);
    if (vessels[r] > 0) delParts.push(`${vessels[r]}× ${getRarityLabel(r)} Vessel`);
  }
  const deleriumSummaryText = game.i18n.format('PPDC.UI.DeleriumSummary', {
    summary: delParts.length ? delParts.join(', ') : game.i18n.localize('PPDC.UI.NoDelerium')
  });

  // Research Sub-Tab data (count matching unknown recipes per component, without spoiling!)
  const researchComponents = components
    .map(c => {
      let unknownCount = 0;
      for (const r of unknownRecipes) {
        if (componentMatchesAnySlotOfRecipe(c, r)) unknownCount++;
      }
      return {
        ...c,
        unknownCount,
        unknownLabel: game.i18n.format('PPDC.UI.MatchesUnknownCount', { count: unknownCount }),
        canResearch: unknownCount > 0 && researchSlots.remaining > 0
      };
    })
    .sort((a, b) => {
      if ((b.unknownCount > 0) !== (a.unknownCount > 0)) return b.unknownCount > 0 ? 1 : -1;
      if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
      return b.unknownCount - a.unknownCount;
    });

  const researchPips = Array.from({ length: researchSlots.max }, (_, idx) => ({
    used: idx < researchSlots.used
  }));

  let allowPlayerHarvest = true;
  try {
    allowPlayerHarvest = Boolean(game.settings.get(MODULE_ID, 'allowPlayerHarvest'));
  } catch (_err) {
    allowPlayerHarvest = true;
  }

  return {
    actor,
    isOwner: actor.isOwner,
    isPopOut,
    canHarvest: game.user.isGM || allowPlayerHarvest,
    hasPartyGroup,
    partyGroupName: partyGroup?.name || '',
    usePartyPool,
    isRecipesTab: state.subTab === 'recipes',
    isComponentsTab: state.subTab === 'components',
    isResearchTab: state.subTab === 'research',
    knownCount: allKnownEntries.length,
    craftableCount,
    totalComponentStacks: components.length,
    filters: {
      search: state.search,
      compSearch: state.compSearch,
      rarity: state.rarity,
      craftableOnly: state.craftableOnly,
      sort: state.sort
    },
    rarityOptions: RARITY_ORDER.map(id => ({
      id,
      label: getRarityLabel(id),
      active: state.rarity === id
    })),
    hasRecipes: allKnownEntries.length > 0,
    hasBothRecipeGroups: readyRecipes.length > 0 && missingRecipes.length > 0,
    readySplitPct: state.readySplitPct ?? loadStoredSplitPct(),
    readyRecipes,
    missingRecipes,
    selectedEntry,
    filteredComponents,
    selectedComponentCount: state.selectedCompIds.size,
    bulkSendLabel: game.i18n.format('PPDC.UI.SendSelected', { count: state.selectedCompIds.size }),
    deleriumSummaryText,
    researchSlots,
    researchPips,
    researchSlotsText: game.i18n.format('PPDC.UI.SlotsRemaining', {
      remaining: researchSlots.remaining,
      max: researchSlots.max,
      mod: researchSlots.intModDisplay
    }),
    researchComponents
  };
}

/**
 * Bind all interactive listeners inside the rendered Crafting root element.
 * `rerender` is called whenever local UI state changes (re-renders either the Tidy5e tab or Pop-Out window).
 *
 * @param {HTMLElement} root
 * @param {Actor} actor
 * @param {Function} rerender
 */
export function bindCraftingEvents(root, actor, rerender) {
  if (!root || !actor) return;
  const workspace = root.classList?.contains('ppdc-workspace')
    ? root
    : root.querySelector('.ppdc-workspace');
  if (!workspace || workspace.dataset.ppdcBound === '1') return;
  workspace.dataset.ppdcBound = '1';

  const state = getActorUIState(actor.id);

  // Restore search focus after live typing re-render
  if (state._focusSelector) {
    const targetInput = workspace.querySelector(state._focusSelector);
    if (targetInput) {
      targetInput.focus();
      const len = targetInput.value.length;
      targetInput.setSelectionRange(len, len);
    }
    state._focusSelector = null;
  }

  // Click delegation for all [data-ppdc-action] elements
  workspace.addEventListener('click', async ev => {
    const el = ev.target.closest('[data-ppdc-action]');
    if (!el) return;
    ev.preventDefault();
    ev.stopPropagation();

    const action = el.dataset.ppdcAction;
    try {
    switch (action) {
      case 'switchSubTab': {
        state.subTab = el.dataset.subtab || 'recipes';
        rerender();
        break;
      }
      case 'togglePartyPool': {
        const next = !getUsePartyPool(actor);
        await setUsePartyPool(actor, next);
        rerender();
        break;
      }
      case 'filterRarity': {
        state.rarity = el.dataset.rarity || 'all';
        rerender();
        break;
      }
      case 'toggleCraftableOnly': {
        state.craftableOnly = !state.craftableOnly;
        rerender();
        break;
      }
      case 'selectRecipe': {
        state.selectedRecipeId = el.dataset.recipeId || null;
        rerender();
        break;
      }
      case 'openCompendiumItem': {
        const uuid = el.dataset.uuid;
        if (uuid) {
          const doc = await fromUuid(uuid);
          doc?.sheet?.render(true);
        }
        break;
      }
      case 'openActorItem': {
        const targetActor = game.actors.get(el.dataset.actorId);
        const item = targetActor?.items?.get(el.dataset.itemId);
        item?.sheet?.render(true);
        break;
      }
      case 'openSchematicPicker': {
        openSchematicPicker(actor);
        break;
      }
      case 'openHarvestHelper': {
        const popWin = foundry.applications.instances.get(`ppdc-crafting-window-${actor.id}`);
        const activeSheet = popWin?.rendered ? popWin : (actor.sheet?.rendered ? actor.sheet : null);
        startHarvestTokenPicker({
          defaultRecipientId: actor.id,
          sourceSheet: activeSheet
        });
        break;
      }
      case 'openPopOut': {
        const { openCraftingWindow } = await import('./crafting-window.js');
        openCraftingWindow(actor);
        break;
      }
      case 'openComponentsPack': {
        const pack = game.packs.get(COMPONENTS_PACK);
        pack?.render(true);
        break;
      }
      case 'openVesselDialog': {
        openVesselDialog(actor);
        break;
      }
      case 'craftSelectedRecipe': {
        const recipe = getRecipeById(state.selectedRecipeId);
        if (!recipe) return;
        const includePartyPool = Boolean(getPartyGroupActor() && getUsePartyPool(actor));
        const manualSelections = state.slotSelections[recipe.id] || {};
        await craftRecipeItem(actor, recipe, { includePartyPool, manualSelections });
        rerender();
        break;
      }
      case 'forgetSelectedRecipe': {
        const recipe = getRecipeById(state.selectedRecipeId);
        if (!recipe) return;
        const confirmed = await foundry.applications.api.DialogV2.confirm({
          window: { title: game.i18n.localize('PPDC.UI.RemoveRecipe') },
          content: `<p>${game.i18n.format('PPDC.UI.RemoveRecipeConfirm', { name: recipe.name, actor: actor.name })}</p>`
        });
        if (confirmed) {
          await forgetRecipe(actor, recipe.id);
          state.selectedRecipeId = null;
          rerender();
        }
        break;
      }
      case 'selectAllComponents': {
        const own = getAvailableComponents(actor, false);
        for (const c of own) state.selectedCompIds.add(c.itemId);
        rerender();
        break;
      }
      case 'clearComponentSelection': {
        state.selectedCompIds.clear();
        rerender();
        break;
      }
      case 'sendSingleComponent': {
        const itemId = el.dataset.itemId;
        if (itemId) openSendComponentsDialog(actor, [itemId]);
        break;
      }
      case 'bulkSendComponents': {
        const ids = [...state.selectedCompIds];
        if (ids.length) openSendComponentsDialog(actor, ids);
        break;
      }
      case 'resetResearchSlots': {
        await resetResearchSlots(actor);
        ui.notifications.info(game.i18n.format('PPDC.Notifications.SlotsReset', { actor: actor.name }));
        rerender();
        break;
      }
      case 'researchComponent': {
        const compKey = el.dataset.compKey;
        const includePartyPool = Boolean(getPartyGroupActor() && getUsePartyPool(actor));
        const comp = getAvailableComponents(actor, includePartyPool).find(c => c.key === compKey);
        if (!comp) return;
        await initiateComponentResearch(actor, comp, { includePartyPool });
        rerender();
        break;
      }
    }
    } catch (err) {
      console.error(`${MODULE_ID} | Action "${action}" failed:`, err);
      ui.notifications.error(`Drakkenheim Crafting error (${action}): ${err.message}`);
    }
  });

  // Search inputs (live filter with focus restoration)
  workspace.querySelectorAll('[data-ppdc-filter]').forEach(el => {
    const field = el.dataset.ppdcFilter;
    if (el.tagName === 'INPUT') {
      el.addEventListener('input', ev => {
        state[field] = ev.target.value;
        state._focusSelector = `[data-ppdc-filter="${field}"]`;
        rerender();
      });
    } else if (el.tagName === 'SELECT') {
      el.addEventListener('change', ev => {
        state[field] = ev.target.value;
        rerender();
      });
    }
  });

  // Manual component slot overrides
  workspace.querySelectorAll('select[data-ppdc-slot-select]').forEach(sel => {
    sel.addEventListener('change', ev => {
      const slotIdx = Number(ev.target.dataset.ppdcSlotSelect);
      if (!state.selectedRecipeId) return;
      if (!state.slotSelections[state.selectedRecipeId]) {
        state.slotSelections[state.selectedRecipeId] = {};
      }
      state.slotSelections[state.selectedRecipeId][slotIdx] = ev.target.value;
      rerender();
    });
  });

  // Bulk send checkboxes
  workspace.querySelectorAll('input[data-ppdc-comp-check]').forEach(chk => {
    chk.addEventListener('change', ev => {
      const id = ev.target.dataset.ppdcCompCheck;
      if (ev.target.checked) state.selectedCompIds.add(id);
      else state.selectedCompIds.delete(id);
      rerender();
    });
  });

  // Vertical splitter drag-to-resize between "Ready to Craft" and "Missing Components"
  const resizer = workspace.querySelector('[data-ppdc-v-resizer]');
  const listCol = resizer?.closest('.ppdc-list-col');
  if (resizer && listCol) {
    resizer.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();

      const colRect = listCol.getBoundingClientRect();
      if (colRect.height <= 0) return;
      const resizerHeight = resizer.getBoundingClientRect().height || 10;
      const usableHeight = Math.max(1, colRect.height - resizerHeight);

      resizer.classList.add('dragging');
      document.body.style.cursor = 'ns-resize';

      const updatePct = clientY => {
        const relY = clientY - colRect.top - resizerHeight / 2;
        const pct = Math.clamp((relY / usableHeight) * 100, 15, 85);
        state.readySplitPct = pct;
        listCol.style.setProperty('--ppdc-ready-split', `${pct}%`);
      };

      const onMove = moveEv => updatePct(moveEv.clientY);
      const onUp = () => {
        resizer.classList.remove('dragging');
        document.body.style.cursor = '';
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        saveStoredSplitPct(state.readySplitPct);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    resizer.addEventListener('dblclick', ev => {
      ev.preventDefault();
      state.readySplitPct = DEFAULT_READY_SPLIT_PCT;
      listCol.style.setProperty('--ppdc-ready-split', `${DEFAULT_READY_SPLIT_PCT}%`);
      saveStoredSplitPct(DEFAULT_READY_SPLIT_PCT);
    });
  }
}
