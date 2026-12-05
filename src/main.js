// Точка входа. HTML-разметки в проекте нет: меню, HUD и экраны сообщений собираются из JS по config.
import { App } from '@capacitor/app';
import { Game } from './game.js';
import { getConfig, refreshConfig, onConfigChange, APP_VERSION, versionLess } from './core/config.js';
import { loadSettings, saveSettings } from './core/settings.js';
import { applyTheme } from './ui/theme.js';
import { createMenu } from './ui/menu.js';
import { h } from './ui/dom.js';

let game = null;
let menu = null;
let settings = null;
let starting = false;

// Тёмный экран с сообщением (техработы, обновление, ошибка). Возвращает функцию закрытия.
function notice(text, { button = true, storeUrl = '' } = {}) {
  const T = getConfig().texts;
  const el = h('div', {
    style: {
      position: 'fixed', inset: '0', zIndex: '50', background: 'var(--page)', color: 'var(--text)', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: '18px', padding: '24px', textAlign: 'center', font: '600 18px var(--font)',
    },
  }, h('div', { text }));
  const btnStyle = { height: '48px', padding: '0 28px', borderRadius: 'var(--r)', border: '1px solid var(--accentb)', background: 'var(--accent)', color: 'var(--text)', font: '700 16px var(--font)', display: 'inline-flex', alignItems: 'center', textDecoration: 'none' };
  if (storeUrl) el.append(h('a', { href: storeUrl, target: '_blank', rel: 'noopener', text: T.updateButton, style: btnStyle }));
  if (button) el.append(h('button', { text: T.toMenu, style: btnStyle, onclick: () => el.remove() }));
  document.body.appendChild(el);
  return () => el.remove();
}

// Запуск игры. Возвращает true, если игра стартовала (меню тогда скрывается).
async function startGame({ nick }) {
  if (game || starting) return false;
  starting = true;
  try {
    const cfg = await refreshConfig(); // свежий конфиг; при ошибке сети остаётся кэш или встроенный
    if (cfg.maintenance) { notice(cfg.message || cfg.texts.maintenance); return false; }
    if (versionLess(APP_VERSION, cfg.min_app_version)) { notice(cfg.texts.update, { storeUrl: cfg.store_url }); return false; }
    try { await screen.orientation.lock('landscape'); } catch (e) { /* ориентацию держит манифест */ }
    game = new Game({
      nick,
      settings,
      config: cfg,
      onExit: () => { game = null; mountMenu(); }, // меню пересобирается: учтёт свежий конфиг и сохранение
    });
    game.start();
    return true;
  } catch (e) {
    console.error(e);
    game = null;
    notice(getConfig().texts.startFailed);
    return false;
  } finally {
    starting = false;
  }
}

function mountMenu() {
  const cfg = getConfig();
  applyTheme(cfg);
  settings = settings ? { ...cfg.settings.defaults, ...settings } : loadSettings(cfg);
  menu?.destroy();
  menu = createMenu({ cfg, settings, onSettings: saveSettings, onPlay: startGame });
}

mountMenu();

// Пришёл свежий config.json: пересобираем меню, если игра не идёт
onConfigChange(() => { if (!game && !starting) mountMenu(); });
refreshConfig();

// Кнопка «Назад» на Android: в игре пауза, в меню закрывает окна, иначе выход
App.addListener('backButton', () => {
  if (game) return game.togglePause();
  if (menu.closeModals()) return;
  App.exitApp();
});
