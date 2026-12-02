// scripts/apps/crafting-window.js
// Standalone ApplicationV2 Pop-Out / Fallback Crafting Window (for non-Tidy5e sheets,
// Party Group Actor management, left toolbar quick access, or wider side-by-side crafting)
// with coalesced 40ms debounced UI refreshes so multi-item batch writes only render once.

import { MODULE_ID } from '../constants.js';
import { getPartyGroupActor } from '../engine/inventory.js';
import {
  getActorUIState,
  prepareCraftingContext,
  bindCraftingEvents
} from './crafting-controller.js';
import { applyTidyThemeToElement } from '../theme.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const OPEN_WINDOWS = new Map();

export class DrakkenheimCraftingWindow extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ['ppdc-app', 'dnd5e2'],
    window: {
      icon: 'fa-solid fa-hammer',
      title: 'Drakkenheim Crafting',
      resizable: true
    },
    position: { width: 960, height: 640 }
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE_ID}/templates/crafting-tab.hbs`
    }
  };

  constructor(actor, options = {}) {
    super({ id: `ppdc-crafting-window-${actor.id}`, ...options });
    this.actor = actor;
  }

  get title() {
    return `${game.i18n.localize('PPDC.WindowTitle')} — ${this.actor?.name || ''}`;
  }

  async _prepareContext() {
    return prepareCraftingContext(this.actor, { isPopOut: true });
  }

  _onRender(context, options) {
    super._onRender(context, options);
    applyTidyThemeToElement(this.element, this.actor);
    bindCraftingEvents(this.element, this.actor, () => this.render({ force: true }));
  }

  _onClose(options) {
    OPEN_WINDOWS.delete(this.actor?.id);
    return super._onClose(options);
  }
}

/**
 * Open or focus the standalone Pop-Out Crafting Window for `actor`.
 */
export function openCraftingWindow(actor, { subTab = null, recipeId = null } = {}) {
  if (!actor) return null;
  const state = getActorUIState(actor.id);
  if (subTab) state.subTab = subTab;
  if (recipeId) state.selectedRecipeId = recipeId;
  if (actor.type === 'group' && !subTab) state.subTab = 'components';

  let win = OPEN_WINDOWS.get(actor.id);
  if (!win) {
    win = new DrakkenheimCraftingWindow(actor);
    OPEN_WINDOWS.set(actor.id, win);
  }
  win.render(true, { focus: true });
  return win;
}

/**
 * Open Crafting for `actor` (prefers the actor's open Tidy5e sheet Crafting tab if available,
 * otherwise opens the standalone Crafting Window).
 */
export function openActorCrafting(actor, { subTab = null, recipeId = null } = {}) {
  if (!actor) return null;
  const state = getActorUIState(actor.id);
  if (subTab) state.subTab = subTab;
  if (recipeId) state.selectedRecipeId = recipeId;

  const sheet = actor.sheet;
  if (sheet?.rendered && sheet.element?.querySelector(`[data-tab-id="${MODULE_ID}-crafting-tab"]`)) {
    const tabBtn = sheet.element.querySelector(`[data-tab-id="${MODULE_ID}-crafting-tab"]`);
    tabBtn?.click();
    sheet.bringToFront?.();
    if (subTab || recipeId) sheet.render({ force: false });
    return sheet;
  }

  return openCraftingWindow(actor, { subTab, recipeId });
}

// Coalesced 40ms debounced refresh queue
let pendingRefreshTimer = null;
let pendingRefreshAll = false;
const pendingActorIds = new Set();

function flushRefreshQueue() {
  pendingRefreshTimer = null;
  const refreshAll = pendingRefreshAll;
  const ids = new Set(pendingActorIds);
  pendingRefreshAll = false;
  pendingActorIds.clear();

  const partyId = getPartyGroupActor()?.id ?? null;
  const partyTouched = refreshAll || (partyId && ids.has(partyId));

  for (const [actorId, win] of OPEN_WINDOWS.entries()) {
    if (refreshAll || partyTouched || ids.has(actorId)) {
      if (win.rendered) win.render({ force: true });
    }
  }

  // Refresh open Tidy5e Character Sheets ONLY when their Crafting tab is actively mounted
  for (const app of foundry.applications.instances.values()) {
    const doc = app?.document ?? app?.actor;
    if (doc?.documentName === 'Actor' && doc.type === 'character' && app.rendered) {
      if (partyTouched || ids.has(doc.id)) {
        const ws = app.element?.querySelector('.ppdc-workspace');
        // Check offsetParent so hidden background tabs never force pointless character sheet re-renders!
        if (ws && ws.offsetParent !== null) {
          app.render({ force: false });
        }
      }
    }
  }
}

/**
 * Coalesce UI refreshes across rapid multi-item changes (40ms micro-batch).
 */
export function refreshOpenCraftingUIs(changedActorId = null) {
  if (!changedActorId) pendingRefreshAll = true;
  else pendingActorIds.add(changedActorId);

  if (pendingRefreshTimer) clearTimeout(pendingRefreshTimer);
  pendingRefreshTimer = setTimeout(flushRefreshQueue, 40);
}
