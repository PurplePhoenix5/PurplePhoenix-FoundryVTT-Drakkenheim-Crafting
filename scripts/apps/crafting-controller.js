// scripts/apps/crafting-controller.js
// Shared context builder, memoized cache, per-actor UI state store, and DOM event binder
// used seamlessly by BOTH the Tidy 5e Character Sheet Tab AND the Pop-Out Crafting Window.

import {
  MODULE_ID,
  COMPONENTS_PACK,
  RARITY_ORDER,
  RARITY_INDEX,
  getCategoryLabel,
  getRarityLabel
} from '../constants.js';
import { getRecipeById } from '../data/recipes.js';
import {
  getAvailableComponents,
  getDeleriumAndVessels,
  getPartyGroupActor
} from '../engine/inventory.js';
import {
  componentMatchesAnySlotOfRecipe,
  evaluateRecipe,
  applyManualSlotOverride
} from '../engine/matcher.js';
import {
  getKnownRecipesMap,
  getUnknownRecipes,
  getResearchSlotState,
  getUsePartyPool,
  setUsePartyPool,
  resetResearchSlots,
  forgetRecipe,
  isRecipeKnown
} from '../engine/knowledge.js';
import {
  craftRecipeItem,
  getWorkshopWarning,
  getCurrentPartyWorkshop,
  shareRecipeWithParty,
  rollComponentMarketPrice
} from '../engine/crafting.js';
import { getComponentRecipients } from '../engine/transfer.js';
import {
  initiateComponentResearch,
  getPendingResearchCount,
  isComponentResearchPending
} from '../engine/research.js';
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

/** Memoized context cache keyed by actorId so unrelated sheet renders (HP/spells/conditions) cost ~0ms. */
const CONTEXT_CACHE = new Map();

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
 * Compute lightweight signature of crafting-relevant data on an Actor + UI state.
 */
function computeContextSignature(actor, partyGroup, usePartyPool, state, isPopOut) {
  const sigItems = a => {
    if (!a?.items) return '';
    const parts = [];
    for (const i of a.items) {
      const f = i.flags?.[MODULE_ID];
      const nameLow = i.name || '';
      if (f?.isComponent || f?.isAnimusVessel || /del[ei]rium|eldritch lily/i.test(nameLow)) {
        parts.push(
          `${i.id}:${i.system?.quantity ?? 1}:${f?.rarity || i.system?.rarity || ''}:${f?.category || ''}:${f?.subtype || ''}:${f?.creatureType || ''}:${f?.sourceMonster || ''}:${(f?.traits || []).join(',')}`
        );
      }
    }
    return parts.join('|');
  };

  const toolsSig = JSON.stringify(actor.system?.tools || {});
  const knownSig = JSON.stringify(actor.flags?.[MODULE_ID]?.knownRecipes || {});
  const intMod = actor.system?.abilities?.int?.mod ?? 0;
  const resUsed = actor.flags?.[MODULE_ID]?.researchUsed ?? 0;
  const pendingRes = getPendingResearchCount(actor.id);
  const workshop = getCurrentPartyWorkshop();
  const stateSig = [
    isPopOut ? '1' : '0',
    game.user.isGM ? 'gm' : 'pl',
    actor.isOwner ? 'own' : 'obs',
    state.subTab,
    state.search,
    state.compSearch,
    state.rarity,
    state.craftableOnly ? '1' : '0',
    state.sort,
    state.selectedRecipeId || '',
    JSON.stringify(state.slotSelections),
    [...state.selectedCompIds].join(','),
    Math.round((state.readySplitPct || DEFAULT_READY_SPLIT_PCT) * 10)
  ].join('::');

  return [
    sigItems(actor),
    usePartyPool && partyGroup ? sigItems(partyGroup) : 'noparty',
    toolsSig,
    knownSig,
    `${intMod}:${resUsed}:${pendingRes}:${workshop}`,
    stateSig
  ].join('###');
}

/**
 * Prepare full Handlebars template context for `templates/crafting-tab.hbs`
 * with lazy sub-tab computation and memoization.
 */
export function prepareCraftingContext(actor, { isPopOut = false } = {}) {
  const state = getActorUIState(actor.id);
  const isGroupActor = actor.type === 'group';
  if (isGroupActor && state.subTab !== 'components') {
    state.subTab = 'components';
  }

  const partyGroup = getPartyGroupActor();
  const hasPartyGroup = Boolean(!isGroupActor && partyGroup && partyGroup.id !== actor.id);
  const usePartyPool = hasPartyGroup && getUsePartyPool(actor);

  const signature = computeContextSignature(actor, partyGroup, usePartyPool, state, isPopOut);
  const cached = CONTEXT_CACHE.get(actor.id);
  if (cached && cached.signature === signature) {
    return cached.context;
  }

  const components = getAvailableComponents(actor, usePartyPool);
  const knownMap = isGroupActor ? new Map() : getKnownRecipesMap(actor);
  const researchSlots = getResearchSlotState(actor);
  const pendingResearchCount = getPendingResearchCount(actor.id);
  const effectiveSlotsRemaining = Math.max(0, researchSlots.remaining - pendingResearchCount);

  const isRecipesTab = state.subTab === 'recipes';
  const isComponentsTab = state.subTab === 'components';
  const isResearchTab = state.subTab === 'research';

  // =========================================================================
  // SUB-TAB 1: RECIPES (evaluated when on Recipes tab, or lightweight count otherwise)
  // =========================================================================
  const allKnownEntries = [];
  let craftableCount = 0;
  let readyRecipes = [];
  let missingRecipes = [];
  let selectedEntry = null;

  if (!isGroupActor) {
    for (const [recipeId, knowledge] of knownMap.entries()) {
      const recipe = getRecipeById(recipeId);
      if (!recipe) continue;
      if (isRecipesTab) {
        const manual = state.slotSelections[recipeId] || {};
        const evaluation = evaluateRecipe(recipe, components, manual);
        if (evaluation.craftable) craftableCount++;
        allKnownEntries.push({
          recipe,
          knowledge,
          evaluation,
          hasTemplateConfig: Boolean(recipe.templateConfig),
          rarityLabel: getRarityLabel(recipe.rarity),
          rarityRank: RARITY_INDEX[recipe.rarity] ?? 0
        });
      } else {
        allKnownEntries.push({ recipe, knowledge });
      }
    }
  }

  if (isRecipesTab && allKnownEntries.length > 0) {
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
      const ratioA = a.evaluation.totalSlots ? a.evaluation.matchedCount / a.evaluation.totalSlots : 0;
      const ratioB = b.evaluation.totalSlots ? b.evaluation.matchedCount / b.evaluation.totalSlots : 0;
      if (ratioB !== ratioA) return ratioB - ratioA;
      if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
      return a.recipe.name.localeCompare(b.recipe.name);
    };

    readyRecipes = filteredEntries.filter(e => e.evaluation.craftable).sort(comparator);
    missingRecipes = filteredEntries.filter(e => !e.evaluation.craftable).sort(comparator);

    const visibleIds = new Set(filteredEntries.map(e => e.recipe.id));
    if (!state.selectedRecipeId || !visibleIds.has(state.selectedRecipeId)) {
      state.selectedRecipeId = readyRecipes[0]?.recipe.id ?? missingRecipes[0]?.recipe.id ?? null;
    }

    for (const e of filteredEntries) {
      e.selected = e.recipe.id === state.selectedRecipeId;
    }

    selectedEntry = filteredEntries.find(e => e.recipe.id === state.selectedRecipeId) ?? null;
    if (selectedEntry) {
      const r = selectedEntry.recipe;
      const ev = selectedEntry.evaluation;
      const workshopWarning = getWorkshopWarning(r.workshopRarity);
      const workshopLabel = game.i18n.localize(`PPDC.Workshop.${r.workshopRarity}`);
      const currentWorkshopLabel = game.i18n.localize(`PPDC.Workshop.${workshopWarning.current}`);
      const craftActionPrefix = r.templateConfig ? 'Configure & Craft' : 'Craft';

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
        templateHint: r.templateConfig?.sublabel || '',
        craftButtonLabel: ev.craftable
          ? `${craftActionPrefix} ${r.name} (${ev.totalSlots} Components)`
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
  }

  // =========================================================================
  // SUB-TAB 2: COMPONENTS (evaluated lazily ONLY when on Components tab)
  // =========================================================================
  let filteredComponents = [];
  let deleriumSummaryText = '';
  const ownIds = new Set(components.filter(c => !c.isPartyPool).map(c => c.itemId));
  for (const id of [...state.selectedCompIds]) {
    if (!ownIds.has(id)) state.selectedCompIds.delete(id);
  }

  if (isComponentsTab) {
    const cq = state.compSearch.trim().toLowerCase();
    filteredComponents = components.map(c => {
      const searchHay = `${c.name} ${c.categoryLabel} ${c.subtypeLabel} ${c.rarityLabel} ${c.creatureTypeLabel} ${c.sourceMonster} ${(c.traitLabels || []).join(' ')}`.toLowerCase();
      const hiddenBySearch = Boolean(cq && !searchHay.includes(cq));
      return {
        ...c,
        searchHay,
        hiddenBySearch,
        canSendFromRow: Boolean(c.isActorOwner),
        checked: !c.isPartyPool && state.selectedCompIds.has(c.itemId)
      };
    });

    const { delerium, vessels } = getDeleriumAndVessels(actor, usePartyPool);
    const delParts = [];
    const labelMap = { common: 'Chip', uncommon: 'Fragment', rare: 'Shard', veryRare: 'Crystal', legendary: 'Geode' };
    for (const r of RARITY_ORDER) {
      if (delerium[r] > 0) delParts.push(`${delerium[r]}× ${labelMap[r]}`);
      if (vessels[r] > 0) delParts.push(`${vessels[r]}× ${getRarityLabel(r)} Vessel`);
    }
    deleriumSummaryText = game.i18n.format('PPDC.UI.DeleriumSummary', {
      summary: delParts.length ? delParts.join(', ') : game.i18n.localize('PPDC.UI.NoDelerium')
    });
  }

  // =========================================================================
  // SUB-TAB 3: RESEARCH (evaluated lazily ONLY when on Research tab!)
  // =========================================================================
  let researchComponents = [];
  if (isResearchTab && !isGroupActor) {
    const unknownRecipes = getUnknownRecipes(actor);
    researchComponents = components
      .map(c => {
        let unknownCount = 0;
        for (const r of unknownRecipes) {
          if (componentMatchesAnySlotOfRecipe(c, r)) unknownCount++;
        }
        const isPending = isComponentResearchPending(actor.id, c.key);
        return {
          ...c,
          unknownCount,
          isPending,
          unknownLabel: game.i18n.format('PPDC.UI.MatchesUnknownCount', { count: unknownCount }),
          canResearch: unknownCount > 0 && effectiveSlotsRemaining > 0 && !isPending
        };
      })
      .sort((a, b) => {
        if ((b.unknownCount > 0) !== (a.unknownCount > 0)) return b.unknownCount > 0 ? 1 : -1;
        if (b.rarityRank !== a.rarityRank) return b.rarityRank - a.rarityRank;
        return b.unknownCount - a.unknownCount;
      });
  }

  const researchPips = Array.from({ length: researchSlots.max }, (_, idx) => ({
    used: idx < researchSlots.used + pendingResearchCount
  }));

  let allowPlayerHarvest = true;
  try {
    allowPlayerHarvest = Boolean(game.settings.get(MODULE_ID, 'allowPlayerHarvest'));
  } catch (_err) {
    allowPlayerHarvest = true;
  }

  const pendingSuffix = pendingResearchCount > 0 ? ` (${pendingResearchCount} awaiting GM)` : '';

  const context = {
    actor,
    isGroupActor,
    isOwner: actor.isOwner,
    isGM: game.user.isGM,
    isPopOut,
    canHarvest: game.user.isGM || allowPlayerHarvest,
    hasPartyGroup,
    partyGroupName: partyGroup?.name || '',
    usePartyPool,
    isRecipesTab,
    isComponentsTab,
    isResearchTab,
    knownCount: allKnownEntries.length,
    craftableCount,
    totalComponentStacks: components.length,
    visibleComponentCount: filteredComponents.filter(c => !c.hiddenBySearch).length,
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
    researchSlots: {
      ...researchSlots,
      remaining: effectiveSlotsRemaining
    },
    researchPips,
    researchSlotsText:
      game.i18n.format('PPDC.UI.SlotsRemaining', {
        remaining: effectiveSlotsRemaining,
        max: researchSlots.max,
        mod: researchSlots.intModDisplay
      }) + pendingSuffix,
    researchComponents
  };

  CONTEXT_CACHE.set(actor.id, { signature, context });
  return context;
}

/**
 * Prompt user to share `recipe` with one or more party member characters.
 */
async function promptShareRecipeDialog(sourceActor, recipe) {
  const candidates = getComponentRecipients(sourceActor)
    .filter(r => !r.isPartyGroup && r.actor.type === 'character')
    .map(r => ({
      actor: r.actor,
      subtitle: r.subtitle,
      alreadyKnows: isRecipeKnown(r.actor, recipe.id)
    }));

  if (!candidates.length) {
    ui.notifications.warn('No other player characters found to share this schematic with.');
    return;
  }

  const rowsHtml = candidates
    .map(
      c => `
      <label class="ppdc-row clickable" style="padding:5px 8px;min-height:36px;${c.alreadyKnows ? 'opacity:0.55;' : ''}">
        <input type="checkbox" name="shareTargetId" value="${c.actor.id}" ${c.alreadyKnows ? 'disabled' : 'checked'} />
        <img class="ppdc-thumb sm" src="${c.actor.img || 'icons/svg/mystery-man.svg'}" alt="" />
        <div class="ppdc-row-main">
          <div class="ppdc-row-title" style="font-size:12.5px;">${foundry.utils.escapeHTML(c.actor.name)}</div>
          <div class="ppdc-row-sub">${c.alreadyKnows ? 'Already knows recipe' : foundry.utils.escapeHTML(c.subtitle)}</div>
        </div>
      </label>`
    )
    .join('');

  const content = `
    <div class="ppdc-root" style="display:flex;flex-direction:column;gap:8px;">
      <div style="font-size:12.5px;">Share the schematic for <strong>${foundry.utils.escapeHTML(recipe.name)}</strong> with party members:</div>
      <div class="ppdc-table"><div class="ppdc-table-body" style="max-height:220px;">${rowsHtml}</div></div>
    </div>
  `;

  await foundry.applications.api.DialogV2.prompt({
    window: { title: `Share Schematic — ${recipe.name}`, icon: 'fa-solid fa-share-nodes' },
    content,
    ok: {
      label: 'Share Schematic',
      icon: 'fa-solid fa-share-nodes',
      callback: async (_event, button, dialog) => {
        const rootEl = dialog?.element ?? button?.form;
        const ids = [...(rootEl?.querySelectorAll('input[name="shareTargetId"]:checked') || [])].map(i => i.value);
        if (ids.length) {
          await shareRecipeWithParty(sourceActor, recipe, ids);
        }
      }
    }
  });
}

/**
 * Bind all interactive listeners inside the rendered Crafting root element.
 */
export function bindCraftingEvents(root, actor, rerender) {
  if (!root || !actor) return;
  const workspace = root.classList?.contains('ppdc-workspace')
    ? root
    : root.querySelector('.ppdc-workspace');
  if (!workspace || workspace.dataset.ppdcBound === '1') return;
  workspace.dataset.ppdcBound = '1';

  const state = getActorUIState(actor.id);

  // Restore search focus & exact caret position after debounced Recipes search re-render
  if (state._focusSelector) {
    const targetInput = workspace.querySelector(state._focusSelector);
    if (targetInput) {
      targetInput.focus();
      const pos = state._caretPos ?? targetInput.value.length;
      try {
        targetInput.setSelectionRange(pos, pos);
      } catch (_err) {
        // ignore
      }
    }
    state._focusSelector = null;
    state._caretPos = null;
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
        case 'shareSelectedRecipe': {
          const recipe = getRecipeById(state.selectedRecipeId);
          if (recipe) await promptShareRecipeDialog(actor, recipe);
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
          workspace.querySelectorAll('input[data-ppdc-comp-check]').forEach(chk => {
            const row = chk.closest('[data-comp-row]');
            if (row && row.style.display === 'none') return;
            chk.checked = true;
            state.selectedCompIds.add(chk.dataset.ppdcCompCheck);
          });
          updateBulkSendToolbarInPlace(workspace, state);
          break;
        }
        case 'clearComponentSelection': {
          state.selectedCompIds.clear();
          workspace.querySelectorAll('input[data-ppdc-comp-check]').forEach(chk => {
            chk.checked = false;
          });
          updateBulkSendToolbarInPlace(workspace, state);
          break;
        }
        case 'sendSingleComponent': {
          const sourceActorId = el.dataset.sourceActorId || actor.id;
          const sourceActor = game.actors.get(sourceActorId) || actor;
          const itemId = el.dataset.itemId;
          if (itemId) openSendComponentsDialog(sourceActor, [itemId]);
          break;
        }
        case 'rollComponentPrice': {
          const targetActor = game.actors.get(el.dataset.actorId) || actor;
          const item = targetActor?.items?.get(el.dataset.itemId);
          if (item) await rollComponentMarketPrice(item);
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

  // Search inputs & sort dropdowns:
  // - compSearch: instant 0ms DOM filtering in place!
  // - search (Recipes): 140ms debounced rerender so fast typing never stutters!
  let recipeSearchTimer = null;
  workspace.querySelectorAll('[data-ppdc-filter]').forEach(el => {
    const field = el.dataset.ppdcFilter;
    if (el.tagName === 'INPUT' && field === 'compSearch') {
      el.addEventListener('input', ev => {
        state.compSearch = ev.target.value;
        filterComponentRowsInPlace(workspace, state.compSearch);
      });
    } else if (el.tagName === 'INPUT') {
      el.addEventListener('input', ev => {
        state[field] = ev.target.value;
        const caret = ev.target.selectionStart ?? ev.target.value.length;
        if (recipeSearchTimer) clearTimeout(recipeSearchTimer);
        recipeSearchTimer = setTimeout(() => {
          state._focusSelector = `[data-ppdc-filter="${field}"]`;
          state._caretPos = caret;
          rerender();
        }, 140);
      });
    } else if (el.tagName === 'SELECT') {
      el.addEventListener('change', ev => {
        state[field] = ev.target.value;
        rerender();
      });
    }
  });

  // Manual component slot overrides with automatic conflict-swapping!
  workspace.querySelectorAll('select[data-ppdc-slot-select]').forEach(sel => {
    sel.addEventListener('change', ev => {
      const slotIdx = Number(ev.target.dataset.ppdcSlotSelect);
      const recipe = getRecipeById(state.selectedRecipeId);
      if (!recipe) return;
      const includePartyPool = Boolean(getPartyGroupActor() && getUsePartyPool(actor));
      const pool = getAvailableComponents(actor, includePartyPool);
      state.slotSelections[recipe.id] = applyManualSlotOverride(
        recipe,
        pool,
        state.slotSelections[recipe.id] || {},
        slotIdx,
        ev.target.value
      );
      rerender();
    });
  });

  // Bulk send checkboxes (0ms in-place toolbar update, zero full sheet re-render!)
  workspace.querySelectorAll('input[data-ppdc-comp-check]').forEach(chk => {
    chk.addEventListener('change', ev => {
      const id = ev.target.dataset.ppdcCompCheck;
      if (ev.target.checked) state.selectedCompIds.add(id);
      else state.selectedCompIds.delete(id);
      updateBulkSendToolbarInPlace(workspace, state);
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

function updateBulkSendToolbarInPlace(workspace, state) {
  const count = state.selectedCompIds.size;
  const btn = workspace.querySelector('[data-ppdc-action="bulkSendComponents"]');
  if (btn) {
    btn.disabled = count === 0;
    btn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> ${game.i18n.format('PPDC.UI.SendSelected', { count })}`;
  }
}

function filterComponentRowsInPlace(workspace, query) {
  const q = (query || '').trim().toLowerCase();
  let visible = 0;
  workspace.querySelectorAll('[data-comp-row]').forEach(row => {
    const hay = row.dataset.searchHay || '';
    const show = !q || hay.includes(q);
    row.style.display = show ? '' : 'none';
    if (show) visible++;
  });
  const hdrCount = workspace.querySelector('[data-comp-visible-count]');
  if (hdrCount) hdrCount.textContent = `Monster Components (${visible})`;
  const emptyEl = workspace.querySelector('[data-comp-empty]');
  if (emptyEl) emptyEl.style.display = visible === 0 ? '' : 'none';
}
