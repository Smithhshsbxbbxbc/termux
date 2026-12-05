// Тема из config.theme: CSS-переменные на <html> и базовые стили страницы.
import { h } from './dom.js';

export function applyTheme(cfg) {
  const t = cfg.theme;
  const vars = {
    '--font': t.font, '--accent': t.accent, '--accent2': t.accentHover, '--accentb': t.accentBorder,
    '--glass': t.glass, '--gb': t.glassBorder, '--card': t.cardBg, '--text': t.text, '--muted': t.muted,
    '--page': t.pageBg, '--bg1': t.menuBgTop, '--bg2': t.menuBgMid, '--bg3': t.menuBgBottom, '--r': t.radius + 'px',
  };
  const root = document.documentElement;
  for (const k in vars) root.style.setProperty(k, vars[k]);

  let st = document.getElementById('ml-base');
  if (!st) {
    st = h('style', { id: 'ml-base' });
    st.textContent =
      'html,body{margin:0;height:100%;overflow:hidden;background:var(--page);color:var(--text);font-family:var(--font)}' +
      '*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}' +
      'button{font-family:var(--font);color:var(--text);cursor:pointer;transition:transform .12s,background-color .15s}' +
      'button:active{transform:scale(.96)}';
    document.head.appendChild(st);
  }
  document.title = cfg.app.titleMain + ' ' + cfg.app.titleSub;
}
