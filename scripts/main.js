// scripts/main.js
// Entry point for PurplePhoenix Drakkenheim Crafting (Foundry VTT v14 + dnd5e v6.x + Tidy 5e Sheets v15)

import { MODULE_ID, SOCKET_NAME, WORKSHOP_ORDER } from './constants.js';
import { RECIPES } from './data/recipes.js';
import { COMPONENT_CATALOG } from './data/components-catalog.js';
import { applyTidyThemeToElement, registerTidyThemeSync } from './theme.js';
import { resetResearchSlots } from './engine/knowledge.js';
import { executeLocalConsumption } from './engine/crafting.js';
import {
  DEFAULT_POUCH_NAME,
  getComponentMetadata,
  findComponentPouch,
  ensureComponentPouch
} from './engine/inventory.js';
import { addComponentStackToActor, postHarvestChatCard } from './engine/harvester.js';
import {
  executeBulkTransferAuthorized,
  addTransferredEntriesToTarget,
  postTransferChatCard
} from './engine/transfer.js';
import { shouldPostChat } from './engine/crafting.js';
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
import { injectComponentEditorOnItemSheet } from './apps/item-sheet-component.js';

const CRAFTING_TAB_ID = `${MODULE_ID}-crafting-tab`;

// ============================================================================
// 1. INIT — Settings, Handlebars helpers, & Public Module API
// ============================================================================

Hooks.once('init', () => {
  registerModuleSettings();

  // Register lightweight Handlebars helper if not already present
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

  api.registerCharacterTab(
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

        // Re-render only this tab cleanly without disturbing the outer Tidy5e sheet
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
    }),
    { includeAsDefaultTab: true }
  );
});

// ============================================================================
// 3. READY — Socket Listeners, Theme Sync, Public API
// ============================================================================

Hooks.once('ready', () => {
  registerTidyThemeSync();
  registerSocketListeners();

  // Expose convenient API for macros & console testing
  const mod = game.modules.get(MODULE_ID);
  if (mod) {
    mod.api = {
      openCrafting: (actor, opts) => openActorCrafting(actor || resolveDefaultActor(), opts),
      openPopOut: (actor, opts) => openCraftingWindow(actor || resolveDefaultActor(), opts),
      openSchematicPicker: actor => openSchematicPicker(actor || resolveDefaultActor()),
      openHarvestHelper: opts => startHarvestTokenPicker(opts),
      openHarvestDialog: opts => openHarvestDialog(opts),
      openSendComponents: (actor, itemIds) => openSendComponentsDialog(actor || resolveDefaultActor(), itemIds),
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

    // 2. Active GM -> Player: Research resolved notification
    if (message.action === 'researchResolved') {
      if (message.targetUserId !== game.user.id) return;
      const { recipeName, componentName, actorId } = message.payload || {};
      ui.notifications.info(
        `Research complete! Studying ${componentName} unlocked: ${recipeName}.`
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

    // 4. Player -> Active GM: Grant harvested component to recipient's Monster Components Pouch
    //    (and strictly verify & consume the selected Animus Vessel / Delerium crystal if harvesting an Animus)
    if (message.action === 'grantHarvestedComponent') {
      if (message.processorUserId && message.processorUserId !== game.user.id) return;
      if (!game.user.isGM) return;
      const { targetActorId, itemData, part, vessel } = message.payload || {};
      const target = game.actors.get(targetActorId);
      if (!target || !itemData) return;

      if (part?.category === 'animus') {
        if (!vessel?.actorId || !vessel?.itemId) return;
        const vesselActor = game.actors.get(vessel.actorId);
        const vesselItem = vesselActor?.items?.get(vessel.itemId);
        if (!vesselItem) return;
        await executeLocalConsumption([{ actorId: vessel.actorId, itemId: vessel.itemId, qty: 1 }]);
      }

      await addComponentStackToActor(target, itemData);
      if (shouldPostChat()) {
        await postHarvestChatCard({
          actor: target,
          itemData,
          part,
          consumedVesselName: vessel?.name || ''
        });
      }
      return;
    }

    // 5. Player -> Active GM: Atomic bulk component transfer
    if (message.action === 'bulkTransferComponents') {
      if (message.processorUserId && message.processorUserId !== game.user.id) return;
      if (!game.user.isGM) return;
      await executeBulkTransferAuthorized(message.payload);
      return;
    }

    // 6. Player -> Online Target Owner (fallback when no GM online)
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
// 4. LEFT TOOLBAR SCENE CONTROL BUTTON (Fallback & Quick Access)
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

  // Foundry V13/V14 uses an object map `controls.tokens.tools`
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

// ============================================================================
// 5. AUTOMATIC LONG REST RESET, LIVE SYNC, ITEM SHEET EDITOR & CHAT CARDS
// ============================================================================

Hooks.on('dnd5e.restCompleted', async (actor, result) => {
  if (!actor || actor.type !== 'character') return;
  const isLongRest = Boolean(result?.longRest || result?.type === 'long');
  if (!isLongRest) return;
  if (!actor.isOwner) return;
  // Only one owner should reset (prefer GM or active player)
  if (game.user.isGM || !game.users.activeGM) {
    await resetResearchSlots(actor);
    refreshOpenCraftingUIs(actor.id);
  }
});

// Automatically route ANY newly added monster component (e.g. Compendium drag-and-drop)
// directly into the actor's Monster Components Pouch, creating the pouch if missing.
Hooks.on('preCreateItem', (item, data) => {
  const actor = item?.actor;
  if (!actor || !['character', 'group'].includes(actor.type)) return;
  const isComp = Boolean(getComponentMetadata(item)) || Boolean(item.flags?.[MODULE_ID]?.isAnimusVessel);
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

// Keep open Crafting windows & Party Pool views live when items or actors update
for (const hookName of ['updateItem', 'deleteItem']) {
  Hooks.on(hookName, item => {
    if (item?.actor?.id) refreshOpenCraftingUIs(item.actor.id);
  });
}

Hooks.on('updateActor', actor => {
  if (actor?.id) refreshOpenCraftingUIs(actor.id);
});

// Inject Monster Component property editor on Loot Item Sheets (both Tidy5e & default dnd5e)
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
