// scripts/apps/item-sheet-component.js
// Injects a clean, native Drakkenheim Monster Component editor block onto Loot Item Sheets
// (works on BOTH Tidy 5e Item Sheets and default dnd5e v6 Item Sheets!) so Variant A components
// can have their Rarity, Category, Subtype, Creature Type, Source Monster, and Monster Traits
// adjusted in 1 click, plus a 1-click Market Value Roller (Appendix D p. 380).

import {
  MODULE_ID,
  RARITY_ORDER,
  COMPONENT_CATEGORIES,
  CREATURE_TYPES,
  COMPONENT_TRAITS,
  estimateComponentValueGp,
  getRarityLabel
} from '../constants.js';
import { applyTidyThemeToElement } from '../theme.js';

/**
 * Attach component properties section to rendered Loot Item sheets.
 * @param {Application} app
 * @param {HTMLElement} element
 */
export function injectComponentEditorOnItemSheet(app, element) {
  const item = app?.document ?? app?.item;
  if (!item || item.documentName !== 'Item' || item.type !== 'loot') return;
  if (!element || element.querySelector('.ppdc-item-section')) return;

  const flag = item.getFlag(MODULE_ID) || {};
  const isComponent = Boolean(flag.isComponent);
  if (!isComponent && !item.isOwner) return;

  const editable = Boolean(app.isEditable ?? item.isOwner);
  const category = flag.category || 'fluid';
  const subtype = flag.subtype || (COMPONENT_CATEGORIES[category]?.subtypes?.[0]?.id ?? '');
  const rarity = flag.rarity || item.system?.rarity || 'uncommon';
  const creatureType = (flag.creatureType || '').toLowerCase();
  const sourceMonster = flag.sourceMonster || '';
  const activeTraits = new Set(Array.isArray(flag.traits) ? flag.traits : []);
  const estValue = estimateComponentValueGp(rarity, creatureType);

  const catOptions = Object.values(COMPONENT_CATEGORIES)
    .map(c => `<option value="${c.id}" ${c.id === category ? 'selected' : ''}>${c.label}</option>`)
    .join('');

  const subList = COMPONENT_CATEGORIES[category]?.subtypes || [];
  const subOptions = subList
    .map(s => `<option value="${s.id}" ${s.id === subtype ? 'selected' : ''}>${s.label}</option>`)
    .join('');

  const rarOptions = RARITY_ORDER
    .map(r => `<option value="${r}" ${r === rarity ? 'selected' : ''}>${getRarityLabel(r)}</option>`)
    .join('');

  const cTypeOptions = [
    `<option value="" ${!creatureType ? 'selected' : ''}>— Any / Unspecified —</option>`,
    ...CREATURE_TYPES.map(ct => {
      const lbl = ct.charAt(0).toUpperCase() + ct.slice(1);
      return `<option value="${ct}" ${ct === creatureType ? 'selected' : ''}>${lbl}</option>`;
    })
  ].join('');

  const traitChecksHtml = COMPONENT_TRAITS.map(t => `
    <label class="ppdc-pill" style="cursor:${editable ? 'pointer' : 'default'};gap:4px;padding:2px 7px;">
      <input type="checkbox" data-ppdc-trait="${t.id}" ${activeTraits.has(t.id) ? 'checked' : ''} ${editable ? '' : 'disabled'} style="margin:0;" />
      <span>${t.shortLabel}</span>
    </label>
  `).join('');

  const section = document.createElement('section');
  section.className = 'ppdc-root ppdc-item-section';
  section.innerHTML = `
    <div class="ppdc-item-section-head">
      <span><i class="fa-solid fa-flask"></i> ${game.i18n.localize('PPDC.ItemSheet.Header')}</span>
      <label style="display:inline-flex;align-items:center;gap:5px;font-family:var(--ppdc-font-ui);font-size:11.5px;color:var(--ppdc-text-muted);text-transform:none;">
        <input type="checkbox" data-ppdc-item-field="isComponent" ${isComponent ? 'checked' : ''} ${editable ? '' : 'disabled'} />
        <span>${game.i18n.localize('PPDC.ItemSheet.IsComponent')}</span>
      </label>
    </div>
    ${isComponent ? `
    <div class="ppdc-item-grid">
      <div class="ppdc-item-field">
        <label>${game.i18n.localize('PPDC.ItemSheet.Rarity')}</label>
        <select class="ppdc-select" data-ppdc-item-field="rarity" ${editable ? '' : 'disabled'}>${rarOptions}</select>
      </div>
      <div class="ppdc-item-field">
        <label>${game.i18n.localize('PPDC.ItemSheet.Category')}</label>
        <select class="ppdc-select" data-ppdc-item-field="category" ${editable ? '' : 'disabled'}>${catOptions}</select>
      </div>
      <div class="ppdc-item-field">
        <label>${game.i18n.localize('PPDC.ItemSheet.Subtype')}</label>
        <select class="ppdc-select" data-ppdc-item-field="subtype" ${editable ? '' : 'disabled'}>${subOptions}</select>
      </div>
      <div class="ppdc-item-field">
        <label>${game.i18n.localize('PPDC.ItemSheet.CreatureType')}</label>
        <select class="ppdc-select" data-ppdc-item-field="creatureType" ${editable ? '' : 'disabled'}>${cTypeOptions}</select>
      </div>
      <div class="ppdc-item-field" style="grid-column:1 / -1;">
        <label>${game.i18n.localize('PPDC.ItemSheet.SourceMonster')}</label>
        <input type="text" class="ppdc-search-input" style="padding-left:8px;" data-ppdc-item-field="sourceMonster" value="${foundry.utils.escapeHTML(sourceMonster)}" placeholder="${game.i18n.localize('PPDC.ItemSheet.SourceMonsterPlaceholder')}" ${editable ? '' : 'disabled'} />
      </div>
      <div class="ppdc-item-field" style="grid-column:1 / -1;">
        <label>Special Monster Traits (for trait-gated recipes)</label>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:2px;">${traitChecksHtml}</div>
      </div>
    </div>
    <div style="font-size:11px;color:var(--ppdc-text-dim);display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:2px;">
      <span>${game.i18n.localize('PPDC.ItemSheet.EstimatedValue')}: <strong>~${estValue.toLocaleString()} GP</strong></span>
      <button type="button" class="ppdc-btn sm" data-ppdc-roll-price="1" title="Roll Downtime Market Value (Appendix D, p. 380)">
        <i class="fa-solid fa-dice"></i> Roll Price
      </button>
    </div>
    ` : ''}
  `;

  const targetContainer =
    element.querySelector('[data-tab-contents-for="details"] .details-container') ||
    element.querySelector('[data-tab-contents-for="details"]') ||
    element.querySelector('.tab[data-tab="details"]') ||
    element.querySelector('.tab[data-tab="description"] .description-container') ||
    element.querySelector('.tab.active') ||
    element.querySelector('.window-content');

  if (!targetContainer) return;
  targetContainer.prepend(section);
  applyTidyThemeToElement(section, item.actor ?? null);

  section.querySelector('[data-ppdc-roll-price]')?.addEventListener('click', async ev => {
    ev.preventDefault();
    const { rollComponentMarketPrice } = await import('../engine/crafting.js');
    await rollComponentMarketPrice(item);
  });

  if (!editable) return;

  section.querySelectorAll('[data-ppdc-item-field]').forEach(ctrl => {
    ctrl.addEventListener('change', async ev => {
      const field = ev.target.dataset.ppdcItemField;
      const val = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value;
      const update = {};

      if (field === 'isComponent') {
        update[`flags.${MODULE_ID}.isComponent`] = val;
        if (val && !flag.category) {
          update[`flags.${MODULE_ID}.category`] = 'fluid';
          update[`flags.${MODULE_ID}.subtype`] = 'monsterBlood';
          update[`flags.${MODULE_ID}.rarity`] = item.system?.rarity || 'uncommon';
        }
      } else if (field === 'category') {
        update[`flags.${MODULE_ID}.category`] = val;
        const firstSub = COMPONENT_CATEGORIES[val]?.subtypes?.[0]?.id || '';
        update[`flags.${MODULE_ID}.subtype`] = firstSub;
      } else if (field === 'rarity') {
        update[`flags.${MODULE_ID}.rarity`] = val;
        update['system.rarity'] = val;
        update['system.price.value'] = estimateComponentValueGp(val, creatureType);
      } else if (field === 'creatureType') {
        update[`flags.${MODULE_ID}.creatureType`] = val;
        update['system.price.value'] = estimateComponentValueGp(rarity, val);
      } else {
        update[`flags.${MODULE_ID}.${field}`] = val;
      }

      await item.update(update);
    });
  });

  section.querySelectorAll('[data-ppdc-trait]').forEach(chk => {
    chk.addEventListener('change', async () => {
      const checkedTraits = [...section.querySelectorAll('[data-ppdc-trait]:checked')]
        .map(el => el.dataset.ppdcTrait)
        .filter(Boolean);
      await item.update({ [`flags.${MODULE_ID}.traits`]: checkedTraits });
    });
  });
}
