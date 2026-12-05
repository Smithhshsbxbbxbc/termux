// Настройки игрока (localStorage). Значения по умолчанию берутся из config.settings.defaults.
const KEY = 'mylife_settings';
const NICK = 'mylife_nick';

export function loadSettings(cfg) {
  const s = { ...cfg.settings.defaults };
  try {
    const u = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const k of Object.keys(s)) {
      if (typeof u[k] !== typeof s[k]) continue;
      if (k === 'gfx' && !(u[k] in cfg.graphics.presets)) continue;
      if (typeof u[k] === 'number') s[k] = Math.min(100, Math.max(0, u[k]));
      else s[k] = u[k];
    }
  } catch (e) { /* битые настройки игнорируем */ }
  return s;
}

export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
}

export function loadNick() {
  try { return localStorage.getItem(NICK) || ''; } catch (e) { return ''; }
}

export function saveNick(v) {
  try { localStorage.setItem(NICK, v); } catch (e) {}
}
