// scripts/apps/harvest-picker.js
// Interactive On-Canvas Monster Token Picker for Harvesting:
// Players & GMs click "Harvest Token", then click ANY visible monster token right on the battlemap
// (works even when players have zero ownership of enemy NPC tokens!), immediately opening the
// Harvest Selection Dialog for that exact monster.

import { applyTidyThemeToElement } from '../theme.js';

let activePickerCleanup = null;

/**
 * Cancel any currently active canvas token pick mode.
 */
export function cancelHarvestTokenPicker() {
  if (typeof activePickerCleanup === 'function') {
    activePickerCleanup();
    activePickerCleanup = null;
  }
}

/**
 * Find the topmost visible Token placeable under viewport coordinates `(clientX, clientY)`.
 * Works regardless of token ownership so players can click enemy corpses directly.
 */
function findTokenAtClientPoint(clientX, clientY) {
  if (!canvas?.ready || !canvas.tokens?.placeables?.length) return null;
  const pt = canvas.canvasCoordinatesFromClient({ x: clientX, y: clientY });
  if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return null;

  const hits = canvas.tokens.placeables.filter(t => {
    if (!t?.visible || !t.actor) return false;
    // Use token bounds (covers full token grid footprint cleanly)
    const b = t.bounds;
    if (b && typeof b.contains === 'function') {
      return b.contains(pt.x, pt.y);
    }
    return pt.x >= t.x && pt.x <= t.x + t.w && pt.y >= t.y && pt.y <= t.y + t.h;
  });

  if (!hits.length) return null;

  // Prefer NPCs over overlapping PC tokens, then higher elevation / z-order
  hits.sort((a, b) => {
    const aNpc = a.actor?.type === 'npc' ? 1 : 0;
    const bNpc = b.actor?.type === 'npc' ? 1 : 0;
    if (bNpc !== aNpc) return bNpc - aNpc;
    const elev = (b.document?.elevation ?? 0) - (a.document?.elevation ?? 0);
    if (elev !== 0) return elev;
    return (b.document?.sort ?? 0) - (a.document?.sort ?? 0);
  });

  return hits[0];
}

/**
 * Activate interactive canvas token selection mode for harvesting.
 * @param {{ defaultRecipientId?: string|null, sourceSheet?: Application|null }} [options]
 */
export function startHarvestTokenPicker({ defaultRecipientId = null, sourceSheet = null } = {}) {
  cancelHarvestTokenPicker();

  if (!canvas?.ready) {
    ui.notifications.warn(game.i18n.localize('PPDC.Notifications.NoActiveCanvas'));
    return;
  }

  const board = document.getElementById('board') || canvas.app?.view;
  if (!board) return;

  // Temporarily minimize an obstructing open character sheet so the battlemap is clickable
  let minimizedSheet = null;
  if (sourceSheet && !sourceSheet.minimized && typeof sourceSheet.minimize === 'function') {
    sourceSheet.minimize();
    minimizedSheet = sourceSheet;
  }

  // Create clean native top overlay banner
  const banner = document.createElement('div');
  banner.id = 'ppdc-harvest-picker-banner';
  banner.className = 'ppdc-root ppdc-harvest-banner';
  banner.innerHTML = `
    <i class="fa-solid fa-skull"></i>
    <span class="ppdc-harvest-banner-text">${game.i18n.localize('PPDC.Dialogs.HarvestPickBanner')}</span>
    <button type="button" class="ppdc-btn sm" data-ppdc-cancel-pick="1">
      <i class="fa-solid fa-xmark"></i> ${game.i18n.localize('PPDC.UI.Cancel')}
    </button>
  `;
  document.body.appendChild(banner);
  const recipientActor = defaultRecipientId ? game.actors.get(defaultRecipientId) : null;
  applyTidyThemeToElement(banner, recipientActor);

  board.classList.add('ppdc-harvest-pick-cursor');

  const cleanup = ({ restoreSheet = false } = {}) => {
    board.classList.remove('ppdc-harvest-pick-cursor');
    board.removeEventListener('pointerdown', onPointerDown, true);
    board.removeEventListener('contextmenu', onContextMenu, true);
    window.removeEventListener('keydown', onKeyDown, true);
    banner.remove();
    activePickerCleanup = null;
    if (restoreSheet && minimizedSheet?.minimized && typeof minimizedSheet.maximize === 'function') {
      minimizedSheet.maximize();
    }
  };

  const onContextMenu = ev => {
    ev.preventDefault();
    ev.stopPropagation();
    cleanup({ restoreSheet: true });
  };

  const onKeyDown = ev => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      cleanup({ restoreSheet: true });
    }
  };

  const onPointerDown = async ev => {
    // Right-click cancels immediately
    if (ev.button === 2) {
      ev.preventDefault();
      ev.stopPropagation();
      cleanup({ restoreSheet: true });
      return;
    }
    if (ev.button !== 0) return;

    ev.preventDefault();
    ev.stopPropagation();

    const token = findTokenAtClientPoint(ev.clientX, ev.clientY);
    if (!token) {
      ui.notifications.info(game.i18n.localize('PPDC.Notifications.HarvestNoTokenClicked'));
      return;
    }

    if (token.actor?.type === 'character') {
      ui.notifications.warn(game.i18n.localize('PPDC.Notifications.HarvestClickMonsterOnly'));
      return;
    }

    cleanup({ restoreSheet: false });

    const { openHarvestDialog } = await import('./harvest-dialog.js');
    openHarvestDialog({
      token,
      defaultRecipientId
    });
  };

  banner.querySelector('[data-ppdc-cancel-pick]')?.addEventListener('click', ev => {
    ev.preventDefault();
    cleanup({ restoreSheet: true });
  });

  board.addEventListener('pointerdown', onPointerDown, true);
  board.addEventListener('contextmenu', onContextMenu, true);
  window.addEventListener('keydown', onKeyDown, true);

  activePickerCleanup = () => cleanup({ restoreSheet: false });
}
