// scripts/theme.js
// Dynamically reads Tidy 5e Sheets preference colors (worldThemeSettings + per-actor sheet-theme-settings)
// and mirrors them onto standalone ApplicationV2 windows & chat cards so every UI surface matches the user's
// customized Tidy5e accent & rarity colors live.

const TIDY_MODULE_ID = 'tidy5e-sheet';

/**
 * Determine relative luminance of a CSS hex/rgb color to pick legible foreground text (#ffffff vs #111216).
 * @param {string} colorStr
 * @returns {'light'|'dark'}
 */
function pickContrastForeground(colorStr) {
  if (!colorStr || typeof colorStr !== 'string') return '#ffffff';
  let r = 116, g = 27, b = 43;
  const hex = colorStr.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    r = parseInt(h.slice(0, 2), 16);
    g = parseInt(h.slice(2, 4), 16);
    b = parseInt(h.slice(4, 6), 16);
  } else {
    const rgb = colorStr.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
    if (rgb) {
      r = Number(rgb[1]);
      g = Number(rgb[2]);
      b = Number(rgb[3]);
    }
  }
  // Perceived luminance (WCAG)
  const toLin = v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  return lum > 0.42 ? '#111216' : '#ffffff';
}

/**
 * Read active Tidy 5e Sheets preference colors for world + optional actor override.
 * @param {Actor|null} [actor=null]
 * @returns {{ accentColor: string|null, rarityColors: Record<string, string>, colorScheme: 'dark'|'light' }}
 */
export function getActiveTidyTheme(actor = null) {
  let worldTheme = {};
  try {
    if (game.modules.get(TIDY_MODULE_ID)?.active) {
      worldTheme = game.settings.get(TIDY_MODULE_ID, 'worldThemeSettings') ?? {};
    }
  } catch (_err) {
    worldTheme = {};
  }

  let actorTheme = {};
  try {
    if (actor && game.modules.get(TIDY_MODULE_ID)?.active) {
      actorTheme = actor.getFlag(TIDY_MODULE_ID, 'sheet-theme-settings') ?? {};
    }
  } catch (_err) {
    actorTheme = {};
  }

  const merged = foundry.utils.mergeObject(
    foundry.utils.deepClone(worldTheme || {}),
    foundry.utils.deepClone(actorTheme || {}),
    { inplace: false }
  );

  const accentColor = typeof merged.accentColor === 'string' && merged.accentColor.trim()
    ? merged.accentColor.trim()
    : null;

  const rarityColors = {};
  if (merged.rarityColors && typeof merged.rarityColors === 'object') {
    for (const [k, v] of Object.entries(merged.rarityColors)) {
      if (typeof v === 'string' && v.trim()) {
        rarityColors[k.toLowerCase()] = v.trim();
      }
    }
  }

  // Detect active Foundry UI color scheme (dark vs light)
  let colorScheme = 'dark';
  try {
    if (document.body.classList.contains('theme-light')) colorScheme = 'light';
    else if (document.body.classList.contains('theme-dark')) colorScheme = 'dark';
    else {
      const uiCfg = game.settings.get('core', 'uiConfig');
      const appScheme = uiCfg?.colorScheme?.applications;
      if (appScheme === 'light') colorScheme = 'light';
    }
  } catch (_err) {
    colorScheme = 'dark';
  }

  return { accentColor, rarityColors, colorScheme };
}

/**
 * Apply Tidy 5e Sheets preference colors (accentColor + rarityColors + dark/light class)
 * to any standalone ApplicationV2 root element or Chat Card element.
 * Inside a Tidy5e sheet tab, Tidy5e already injects --t5e-* onto the ancestor sheet,
 * so this mainly ensures standalone popups and chat cards mirror the exact same preference colors!
 *
 * @param {HTMLElement|null} element
 * @param {Actor|null} [actor=null]
 */
export function applyTidyThemeToElement(element, actor = null) {
  if (!element) return;

  const { accentColor, rarityColors, colorScheme } = getActiveTidyTheme(actor);

  // Respect Foundry's theme-dark / theme-light unless an ancestor already dictates it
  if (!element.closest('.tidy5e-sheet')) {
    element.classList.toggle('theme-dark', colorScheme === 'dark');
    element.classList.toggle('theme-light', colorScheme === 'light');
  }

  if (accentColor) {
    element.style.setProperty('--t5e-theme-color-default', accentColor);
    element.style.setProperty('--t5e-theme-color-darker', `color-mix(in oklab, ${accentColor} 78%, black)`);
    element.style.setProperty('--t5e-theme-color-lighter', `color-mix(in oklab, ${accentColor} 82%, white)`);
    element.style.setProperty('--t5e-theme-color-foreground', pickContrastForeground(accentColor));
  } else {
    element.style.removeProperty('--t5e-theme-color-default');
    element.style.removeProperty('--t5e-theme-color-darker');
    element.style.removeProperty('--t5e-theme-color-lighter');
    element.style.removeProperty('--t5e-theme-color-foreground');
  }

  for (const key of ['common', 'uncommon', 'rare', 'veryrare', 'legendary', 'artifact']) {
    const val = rarityColors[key];
    if (val) {
      element.style.setProperty(`--t5e-color-rarity-${key}`, val);
    } else {
      element.style.removeProperty(`--t5e-color-rarity-${key}`);
    }
  }
}

/**
 * Keep all open standalone Crafting ApplicationV2 windows synchronized whenever
 * Tidy 5e Sheets theme preference colors change live.
 */
export function registerTidyThemeSync() {
  const refreshOpenApps = () => {
    for (const app of foundry.applications.instances.values()) {
      if (app?.element?.classList?.contains('ppdc-app')) {
        applyTidyThemeToElement(app.element, app.actor ?? null);
      }
    }
  };
  Hooks.on('tidy5e-sheet.themeSettingsChanged', refreshOpenApps);
  Hooks.on('updateSetting', setting => {
    if (setting?.key === `${TIDY_MODULE_ID}.worldThemeSettings` || setting?.key === 'core.uiConfig') {
      refreshOpenApps();
    }
  });
}
