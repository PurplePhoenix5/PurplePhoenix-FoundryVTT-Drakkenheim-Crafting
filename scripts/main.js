// scripts/main.js
// Entry point for PurplePhoenix Drakkenheim Crafting (Foundry VTT v14 + dnd5e v6.x + Tidy 5e Sheets v15)

import { MODULE_ID, SOCKET_NAME, WORKSHOP_ORDER } from './constants.js';
import { RECIPES } from './data/recipes.js';
import { COMPONENT_CATALOG } from './data/components-catalog.js';
import { applyTidyThemeToElement, registerTidyThemeSync } from './theme.js';
import {
  resetResearchSlots,
  learnRecipes,
  getUsePartyPool
} from './engine/knowledge.js';
import {
  executeLocalConsumption,
  shouldPostChat,
  rollComponentMarketPrice
} from './engine/crafting.js';
import {
  DEFAULT_POUCH_NAME,
  getComponentMetadata,
  getAvailableComponents,
  getPartyGroupActor,
  findComponentPouch,
  ensureComponentPouch
} from './engine/inventory.js';
import {
  executeGrantHarvestedComponentAuthorized,
  resetCorpseHarvest
} from './engine/harvester.js';
import {
  executeBulkTransferAuthorized,
  addTransferredEntriesToTarget,
  postTransferChatCard
} from './engine/transfer.js';
import {
  initiateComponentResearch,
  clearPendingResearch
} from './engine/research.js';
import {
  prepareCraftingContext,
  bindCraftingEvents
} from './apps/crafting-controller.js';
import {
  openCraftingWindow,
  openActorCrafting,
  refreshOpenCraftingUIs
} from './apps/crafting-window.js';
import { openGMResearchDialog } from './apps/gm-research-dialog.js';
import { openHarvestDialog } from './apps/harvest-dialog.js';
import { startHarvestTokenPicker } from './apps/harvest-picker.js';
import { openSchematicPicker } from './apps/schematic-picker.js';
import { openSendComponentsDialog } from './apps/send-components-dialog.js';
import { openVesselDialog } from './apps/vessel-dialog.js';
import { injectComponentEditorOnItemSheet } from './apps/item-sheet-component.js';

const CRAFTING_TAB_ID = `${MODULE_ID}-crafting-tab`;

// ============================================================================
// 1. INIT — Settings, Handlebars helpers
// ============================================================================

Hooks.once('init', () => {
  registerModuleSettings();

  if (!Handlebars.helpers.and) {
    Handlebars.registerHelper('and', (a, b) => Boolean(a && b));
  }
  if (!Handlebars.helpers.not) {
    Handlebars.registerHelper('not', a => !a);
  }
  if (!Handlebars.helpers.gt) {
    Handlebars.registerHelper('gt', (a, b) => Number(a) > Number(b));
  }
});

function registerModuleSettings() {
  const workshopChoices = Object.fromEntries(
    WORKSHOP_ORDER.map(w => [w, `PPDC.Workshop.${w}`])
  );

  game.settings.register(MODULE_ID, 'partyGroupActor', {
    name: 'PPDC.Settings.PartyGroupActor.Name',
    hint: 'PPDC.Settings.PartyGroupActor.Hint',
    scope: 'world',
    config: true,
    type: String,
    default: 'auto',
    choices: () => {
      const opts = {
        auto: 'Auto-detect Primary Party Group Actor',
        none: 'Disabled (Character Inventory Only)'
      };
      if (game.actors) {
        for (const a of game.actors) {
          if (a.type === 'group') opts[a.id] = `${a.name} (Group)`;
        }
      }
      return opts;
    },
    onChange: () => refreshOpenCraftingUIs()
  });

  game.settings.register(MODULE_ID, 'partyWorkshop', {
    name: 'PPDC.Settings.PartyWorkshop.Name',
    hint: 'PPDC.Settings.PartyWorkshop.Hint',
    scope: 'world',
    config: true,
    type: String,
    default: 'uncommon',
    choices: workshopChoices,
    onChange: () => refreshOpenCraftingUIs()
  });

  game.settings.register(MODULE_ID, 'showSceneControl', {
    name: 'PPDC.Settings.ShowSceneControl.Name',
    hint: 'PPDC.Settings.ShowSceneControl.Hint',
    scope: 'client',
    config: true,
    type: Boolean,
    default: true,
    requiresReload: true
  });

  game.settings.register(MODULE_ID, 'postChatMessages', {
    name: 'PPDC.Settings.PostChatMessages.Name',
    hint: 'PPDC.Settings.PostChatMessages.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, 'allowPlayerHarvest', {
    name: 'PPDC.Settings.AllowPlayerHarvest.Name',
    hint: 'PPDC.Settings.AllowPlayerHarvest.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, 'allowAlgorithmSubstitute', {
    name: 'PPDC.Settings.AllowAlgorithmSubstitute.Name',
    hint: 'PPDC.Settings.AllowAlgorithmSubstitute.Hint',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true,
    onChange: () => refreshOpenCraftingUIs()
  });

  game.settings.register(MODULE_ID, 'componentPouchName', {
    name: 'PPDC.Settings.ComponentPouchName.Name',
    hint: 'PPDC.Settings.ComponentPouchName.Hint',
    scope: 'world',
    config: true,
    type: String,
    default: DEFAULT_POUCH_NAME
  });
}

// ============================================================================
// 2. TIDY 5E SHEETS NATIVE CHARACTER TAB REGISTRATION (v15 Quadrone)
// ============================================================================

Hooks.once('tidy5e-sheet.ready', api => {
  if (!api?.registerCharacterTab || !api?.models?.HandlebarsTab) return;

  const makeTabDefinition = () =>
    new api.models.HandlebarsTab({
      tabId: CRAFTING_TAB_ID,
      title: 'PPDC.TabTitle',
      iconClass: 'fa-solid fa-hammer',
      path: `modules/${MODULE_ID}/templates/crafting-tab.hbs`,
      renderScheme: 'handlebars',
      tabContentsClasses: ['ppdc-tidy-tab-contents'],
      getData: async context => {
        const actor = context?.actor ?? context?.document;
        if (!actor) return context;
        return {
          ...context,
          ...prepareCraftingContext(actor, { isPopOut: false })
        };
      },
      onRender: ({ app, element, tabContentsElement, data }) => {
        const actor = data?.actor ?? app?.actor ?? app?.document;
        const container = tabContentsElement ?? element;
        if (!actor || !container) return;

        const rerenderTab = async () => {
          const ctx = prepareCraftingContext(actor, { isPopOut: false });
          const html = await foundry.applications.handlebars.renderTemplate(
            `modules/${MODULE_ID}/templates/crafting-tab.hbs`,
            ctx
          );
          const oldWs = container.querySelector('.ppdc-workspace');
          if (oldWs) {
            const tmp = document.createElement('div');
            tmp.innerHTML = html.trim();
            const nextWs = tmp.firstElementChild;
            if (nextWs) {
              oldWs.replaceWith(nextWs);
              bindCraftingEvents(nextWs, actor, rerenderTab);
            }
          } else {
            app?.render?.({ force: false });
          }
        };

        bindCraftingEvents(container, actor, rerenderTab);
      }
    });

  api.registerCharacterTab(makeTabDefinition(), { includeAsDefaultTab: true });

  // Also register on Tidy5e Group Sheet if available for seamless Party Pool management!
  if (typeof api.registerGroupTab === 'function') {
    try {
      api.registerGroupTab(makeTabDefinition(), { includeAsDefaultTab: true });
    } catch (_err) {
      // ignore if group sheet API signature differs
    }
  }
});

// ============================================================================
// 3. READY — Socket Listeners, Theme Sync, Public API
// ============================================================================

Hooks.once('ready', () => {
  registerTidyThemeSync();
  registerSocketListeners();

  const mod = game.modules.get(MODULE_ID);
  if (mod) {
    mod.api = {
      openCrafting: (actor, opts) => openActorCrafting(actor || resolveDefaultActor(), opts),
      openPopOut: (actor, opts) => openCraftingWindow(actor || resolveDefaultActor(), opts),
      openSchematicPicker: actor => openSchematicPicker(actor || resolveDefaultActor()),
      openVesselDialog: actor => openVesselDialog(actor || resolveDefaultActor()),
      openHarvestHelper: opts => startHarvestTokenPicker(opts),
      openHarvestDialog: opts => openHarvestDialog(opts),
      openSendComponents: (actor, itemIds) => openSendComponentsDialog(actor || resolveDefaultActor(), itemIds),
      rollComponentMarketPrice: item => rollComponentMarketPrice(item),
      recipes: RECIPES,
      components: COMPONENT_CATALOG
    };
  }

  console.log(`${MODULE_ID} | Ready (${RECIPES.length} recipes, ${COMPONENT_CATALOG.length} base components)`);
});

function registerSocketListeners() {
  game.socket.on(SOCKET_NAME, async message => {
    if (!message?.action) return;

    // 1. Player -> Active GM: Open GM Research Decision Popup
    if (message.action === 'researchRequest') {
      if (message.processorUserId && message.processorUserId !== game.user.id) return;
      if (!game.user.isGM) return;
      openGMResearchDialog(message.payload);
      return;
    }

    // 2a. Active GM -> Player: Research resolved notification
    if (message.action === 'researchResolved') {
      if (message.targetUserId !== game.user.id) return;
      const { requestId, recipeName, componentName, actorId } = message.payload || {};
      clearPendingResearch(actorId, requestId);
      ui.notifications.info(
        `Research complete! Studying ${componentName} unlocked: ${recipeName}.`
      );
      refreshOpenCraftingUIs(actorId);
      return;
    }

    // 2b. Active GM -> Player: Research cancelled (GM closed dialog without granting)
    if (message.action === 'researchCancelled') {
      if (message.targetUserId !== game.user.id) return;
      const { requestId, componentName, actorId } = message.payload || {};
      clearPendingResearch(actorId, requestId);
      ui.notifications.info(
        `GM closed the research prompt for ${componentName || 'component'} without granting a recipe.`
      );
      refreshOpenCraftingUIs(actorId);
      return;
    }

    // 3. Player -> Active GM: Deduct components from Party Group Actor during crafting
    if (message.action === 'consumePartyComponents') {
      if (message.processorUserId && message.processorUserId !== game.user.id) return;
      if (!game.user.isGM) return;
      await executeLocalConsumption(message.payload?.operations || []);
      return;
    }

    // 4a. Player -> Active GM: Validated atomic component harvest + vessel deduction + corpse lock
    if (message.action === 'grantHarvestedComponent') {
      if (message.processorUserId && message.processorUserId !== game.user.id) return;
      if (!game.user.isGM) return;
      await executeGrantHarvestedComponentAuthorized(message.payload);
      return;
    }

    // 4b. Active GM -> Player: Harvest succeeded/failed feedback
    if (message.action === 'harvestResolved') {
      if (message.targetUserId !== game.user.id) return;
      if (message.payload?.message) ui.notifications.info(message.payload.message);
      return;
    }
    if (message.action === 'harvestFailed') {
      if (message.targetUserId !== game.user.id) return;
      if (message.payload?.message) ui.notifications.warn(message.payload.message);
      return;
    }

    // 4c. Reset corpse harvest flags on GM
    if (message.action === 'resetCorpseHarvest') {
      if (message.processorUserId && message.processorUserId !== game.user.id) return;
      if (!game.user.isGM) return;
      await resetCorpseHarvest(message.payload);
      return;
    }

    // 5. Player -> Active GM: Share known schematic with party members
    if (message.action === 'shareRecipeWithActors') {
      if (message.processorUserId && message.processorUserId !== game.user.id) return;
      if (!game.user.isGM) return;
      const { recipeId, targetActorIds, sharedBy } = message.payload || {};
      if (!recipeId || !Array.isArray(targetActorIds)) return;
      for (const id of targetActorIds) {
        const target = game.actors.get(id);
        if (target) await learnRecipes(target, recipeId, 'schematic', { sharedBy });
      }
      return;
    }

    // 6. Player -> Active GM: Atomic bulk component transfer
    if (message.action === 'bulkTransferComponents') {
      if (message.processorUserId && message.processorUserId !== game.user.id) return;
      if (!game.user.isGM) return;
      await executeBulkTransferAuthorized(message.payload);
      return;
    }

    // 7. Player -> Online Target Owner (fallback when no GM online)
    if (message.action === 'receiveBulkComponentsOnTarget') {
      if (message.processorUserId && message.processorUserId !== game.user.id) return;
      const { sourceActorId, targetActorId, transferredItems } = message.payload || {};
      const sourceActor = game.actors.get(sourceActorId);
      const targetActor = game.actors.get(targetActorId);
      if (!targetActor || !transferredItems?.length) return;
      await addTransferredEntriesToTarget(targetActor, transferredItems);
      if (shouldPostChat() && sourceActor) {
        await postTransferChatCard({ sourceActor, targetActor, transferredItems });
      }
    }
  });
}

// ============================================================================
// 4. LEFT TOOLBAR SCENE CONTROLS & ACTOR HEADER CONTROLS
// ============================================================================

function resolveDefaultActor() {
  const controlled = canvas?.tokens?.controlled?.[0]?.actor;
  if (controlled?.type === 'character') return controlled;
  if (game.user?.character) return game.user.character;
  return game.actors?.find(a => a.type === 'character' && a.isOwner) ?? null;
}

Hooks.on('getSceneControlButtons', controls => {
  let show = true;
  try {
    show = Boolean(game.settings.get(MODULE_ID, 'showSceneControl'));
  } catch (_err) {
    show = true;
  }
  if (!show) return;

  const craftingTool = {
    name: 'ppdc-crafting',
    title: 'Drakkenheim Crafting',
    icon: 'fa-solid fa-hammer',
    order: 90,
    button: true,
    visible: true,
    onChange: () => {
      const actor = resolveDefaultActor();
      if (!actor) {
        ui.notifications.warn(game.i18n.localize('PPDC.Notifications.NoActorSelected'));
        return;
      }
      openActorCrafting(actor);
    }
  };

  const harvestTool = {
    name: 'ppdc-harvest',
    title: 'Harvest Monster Token (Drakkenheim)',
    icon: 'fa-solid fa-skull',
    order: 91,
    button: true,
    visible: game.user.isGM || Boolean(game.settings.get(MODULE_ID, 'allowPlayerHarvest')),
    onChange: () => startHarvestTokenPicker({ defaultRecipientId: resolveDefaultActor()?.id ?? null })
  };

  if (controls?.tokens?.tools && !Array.isArray(controls.tokens.tools)) {
    controls.tokens.tools['ppdc-crafting'] = craftingTool;
    controls.tokens.tools['ppdc-harvest'] = harvestTool;
  } else if (Array.isArray(controls)) {
    const tokenGroup = controls.find(c => c.name === 'token' || c.name === 'tokens');
    if (tokenGroup?.tools && Array.isArray(tokenGroup.tools)) {
      tokenGroup.tools.push(craftingTool, harvestTool);
    }
  }
});

// Add quick "Drakkenheim Crafting" window control on Character & Group Actor sheets (great for non-Tidy5e & Group sheets!)
Hooks.on('getHeaderControlsApplicationV2', (app, controls) => {
  const doc = app?.document ?? app?.actor;
  if (!doc || doc.documentName !== 'Actor' || !['character', 'group'].includes(doc.type)) return;
  if (!Array.isArray(controls)) return;
  if (controls.some(c => c.action === 'ppdcOpenCrafting')) return;

  controls.push({
    icon: 'fa-solid fa-hammer',
    label: doc.type === 'group' ? 'Drakkenheim Party Pool' : 'Drakkenheim Crafting',
    action: 'ppdcOpenCrafting',
    onClick: () => openCraftingWindow(doc)
  });
});

// ============================================================================
// 5. INVENTORY RIGHT-CLICK CONTEXT MENU (Components & Monster Components Pouch)
// ============================================================================

Hooks.on('dnd5e.getItemContextOptions', (item, options) => {
  if (!item || !item.actor || !item.isOwner || !Array.isArray(options)) return;
  if (item.pack || item.actor.pack) return;

  // A. Monster Components Pouch container -> Bulk Send all components inside!
  const isPouch =
    item.type === 'container' &&
    (Boolean(item.getFlag?.(MODULE_ID, 'isComponentPouch')) ||
      (item.name || '').trim().toLowerCase() === (game.settings.get(MODULE_ID, 'componentPouchName') || DEFAULT_POUCH_NAME).trim().toLowerCase());

  if (isPouch) {
    options.unshift({
      name: 'Send Components from Pouch...',
      icon: '<i class="fa-solid fa-paper-plane fa-fw"></i>',
      condition: () => {
        const inside = item.actor.items.filter(i => i.system?.container === item.id && Boolean(getComponentMetadata(i)));
        return inside.length > 0;
      },
      callback: () => {
        const ids = item.actor.items
          .filter(i => i.system?.container === item.id && Boolean(getComponentMetadata(i)))
          .map(i => i.id);
        if (ids.length) openSendComponentsDialog(item.actor, ids);
      },
      group: 'action'
    });
    return;
  }

  // B. Individual Monster Component item -> Send Component / Research Component / Roll Price
  const meta = getComponentMetadata(item);
  if (!meta) return;

  options.unshift(
    {
      name: 'Send Component...',
      icon: '<i class="fa-solid fa-paper-plane fa-fw"></i>',
      callback: () => openSendComponentsDialog(item.actor, [item.id]),
      group: 'action'
    },
    {
      name: 'Roll Market Price (p. 380)',
      icon: '<i class="fa-solid fa-dice fa-fw"></i>',
      callback: () => rollComponentMarketPrice(item),
      group: 'action'
    }
  );

  if (item.actor.type === 'character') {
    options.unshift({
      name: 'Research Component (Long Rest)',
      icon: '<i class="fa-solid fa-microscope fa-fw"></i>',
      callback: async () => {
        const includePartyPool = Boolean(getPartyGroupActor() && getUsePartyPool(item.actor));
        const comp = getAvailableComponents(item.actor, includePartyPool).find(
          c => c.actorId === item.actor.id && c.itemId === item.id
        );
        if (comp) await initiateComponentResearch(item.actor, comp, { includePartyPool });
      },
      group: 'action'
    });
  }
});

// ============================================================================
// 6. AUTOMATIC LONG REST RESET, LIVE SYNC, ITEM SHEET EDITOR & CHAT CARDS
// ============================================================================

Hooks.on('dnd5e.restCompleted', async (actor, result) => {
  if (!actor || actor.type !== 'character') return;
  const isLongRest = Boolean(result?.longRest || result?.type === 'long');
  if (!isLongRest) return;
  if (!actor.isOwner) return;
  if (game.user.isGM || !game.users.activeGM) {
    await resetResearchSlots(actor);
    refreshOpenCraftingUIs(actor.id);
  }
});

// Automatically route ANY newly added monster component directly into the actor's Monster Components Pouch
Hooks.on('preCreateItem', (item, data) => {
  const actor = item?.actor;
  if (!actor || !['character', 'group'].includes(actor.type)) return;
  const isComp =
    Boolean(getComponentMetadata(item, data)) ||
    Boolean(item.flags?.[MODULE_ID]?.isAnimusVessel || data?.flags?.[MODULE_ID]?.isAnimusVessel);
  if (!isComp) return;
  if (data?.system?.container || item.system?.container) return;

  const existingPouch = findComponentPouch(actor);
  if (existingPouch) {
    item.updateSource({ 'system.container': existingPouch.id });
  }
});

Hooks.on('createItem', async (item, _options, userId) => {
  const actor = item?.actor;
  if (actor?.id) refreshOpenCraftingUIs(actor.id);

  if (userId !== game.user.id) return;
  if (!actor || !['character', 'group'].includes(actor.type)) return;
  const isComp = Boolean(getComponentMetadata(item)) || Boolean(item.flags?.[MODULE_ID]?.isAnimusVessel);
  if (!isComp) return;
  if (item.system?.container) return;

  const pouch = await ensureComponentPouch(actor);
  if (pouch && item.parent?.items?.has(item.id)) {
    await item.update({ 'system.container': pouch.id });
  }
});

for (const hookName of ['updateItem', 'deleteItem']) {
  Hooks.on(hookName, item => {
    if (item?.actor?.id) refreshOpenCraftingUIs(item.actor.id);
  });
}

// Filtered updateActor hook: ignores combat HP / tempHP / movement / condition noise!
Hooks.on('updateActor', (actor, changed) => {
  if (!actor?.id || !changed) return;
  const relevant =
    Boolean(changed.flags?.[MODULE_ID]) ||
    Boolean(changed.flags?.['tidy5e-sheet']) ||
    Boolean(changed.system?.tools) ||
    Boolean(changed.system?.abilities?.int) ||
    Boolean(changed.system?.currency) ||
    Boolean(changed.name);
  if (relevant) {
    refreshOpenCraftingUIs(actor.id);
  }
});

// Live-refresh open HarvestDialog across all connected players when a corpse token's harvest log updates!
Hooks.on('updateToken', (tokenDoc, changed) => {
  if (!changed?.flags?.[MODULE_ID]) return;
  const app = foundry.applications.instances.get('ppdc-harvest-dialog');
  if (app?.rendered && app.tokenDoc?.id === tokenDoc.id) {
    app.render({ force: true });
  }
});

// Inject Monster Component property editor on Loot Item Sheets
Hooks.on('renderApplicationV2', (app, element) => {
  injectComponentEditorOnItemSheet(app, element);
});

// Wire "Open Crafting Tab" buttons and apply Tidy5e theme colors to our Chat Cards
Hooks.on('renderChatMessageHTML', (message, html) => {
  const card = html?.querySelector?.('.ppdc-chat-card');
  if (!card) return;
  const actorId = message.getFlag(MODULE_ID, 'actorId');
  const actor = actorId ? game.actors.get(actorId) : null;
  applyTidyThemeToElement(card, actor);

  card.querySelectorAll('[data-ppdc-chat-open]').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.preventDefault();
      const targetActor = game.actors.get(btn.dataset.ppdcChatOpen) || resolveDefaultActor();
      if (targetActor) openActorCrafting(targetActor, { subTab: 'recipes' });
    });
  });
});
