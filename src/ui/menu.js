// Главное меню целиком строится из JS по config. HTML-файла с разметкой нет.
import { h, svg, ICON } from './dom.js';
import { fmt } from '../core/config.js';
import { readSave } from '../core/save.js';
import { loadNick, saveNick } from '../core/settings.js';

const CSS = `
#ml-menu{position:fixed;inset:0;background:linear-gradient(180deg,var(--bg1) 0%,var(--bg2) 55%,var(--bg3) 100%);user-select:none;-webkit-user-select:none}
#ml-menu .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#ml-menu .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.35) 0%,transparent 28%,transparent 60%,rgba(0,0,0,.55) 100%)}
#ml-menu button:focus-visible,#ml-menu input:focus-visible{outline:2px solid #fff;outline-offset:3px}
#ml-menu .top{position:absolute;left:calc(18px + env(safe-area-inset-left));top:calc(14px + env(safe-area-inset-top));display:flex;gap:8px}
#ml-menu .nick{width:min(36vw,230px);height:48px;padding:0 14px;font:600 15px var(--font);color:var(--text);text-align:center;background:var(--glass);border:1px solid var(--gb);border-radius:var(--r);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);user-select:text;-webkit-user-select:text}
#ml-menu .nick::placeholder{color:rgba(255,255,255,.55);font-style:italic}
#ml-menu .info{width:48px;height:48px;border-radius:var(--r);border:1px solid var(--accentb);background:var(--accent);font:italic 800 22px serif;padding:0}
#ml-menu .banner{position:absolute;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);max-width:34vw;padding:8px 14px;text-align:center;font-size:13px;font-weight:600;background:var(--glass);border:1px solid var(--gb);border-radius:var(--r)}
#ml-menu .soc{position:absolute;right:calc(18px + env(safe-area-inset-right));top:50%;transform:translateY(-62%);display:flex;flex-direction:column;gap:8px}
#ml-menu .soc a{width:52px;height:52px;display:grid;place-items:center;background:var(--glass);border:1px solid var(--gb);border-radius:var(--r);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:var(--text);text-decoration:none;font-weight:800;font-size:17px}
#ml-menu svg{width:26px;height:26px;fill:currentColor}
#ml-menu .set{position:absolute;left:calc(18px + env(safe-area-inset-left));bottom:calc(14px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:22px;height:56px;padding:0 34px 0 14px;font-size:16px;font-weight:500;letter-spacing:.5px;text-transform:uppercase;background:var(--glass);border:1px solid var(--gb);border-radius:var(--r);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#ml-menu .set svg{width:34px;height:34px}
#ml-menu .logo{position:absolute;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);text-align:center;font-weight:900;font-size:clamp(16px,3.4vw,24px);letter-spacing:1px;text-shadow:0 2px 8px rgba(0,0,0,.7);white-space:nowrap}
#ml-menu .logo b{color:var(--accentb)}
#ml-menu .logo small{display:block;font-size:11px;font-weight:600;opacity:.75;letter-spacing:2px}
#ml-menu .play{position:absolute;right:calc(18px + env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));min-width:min(30vw,230px);height:56px;display:flex;align-items:center;justify-content:center;gap:16px;font-size:18px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;background:var(--accent);border:1px solid var(--accentb);border-radius:var(--r);box-shadow:0 0 18px rgba(255,70,30,.5),inset 0 1px 0 rgba(255,255,255,.25)}
#ml-menu .play:hover{background:var(--accent2)}
#ml-menu .play svg{width:22px;height:22px}
#ml-menu .play span{display:block;font-size:11px;font-weight:600;opacity:.85;letter-spacing:.3px;text-transform:none}
#ml-menu .play div{text-align:left;line-height:1.1}
#ml-menu .modal{position:absolute;inset:0;z-index:5;display:none;align-items:center;justify-content:center;background:rgba(8,8,16,.65);padding:16px}
#ml-menu .modal.open{display:flex}
#ml-menu .card{width:min(520px,100%);max-height:100%;overflow:auto;background:var(--card);border:1px solid var(--gb);border-radius:14px;padding:20px 22px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
#ml-menu .card h2{margin:0 0 12px;font-size:22px}
#ml-menu .card p{color:var(--muted);line-height:1.5;margin:0 0 10px;font-size:15px}
#ml-menu .s{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:11px 0;border-top:1px solid var(--gb)}
#ml-menu .s:first-of-type{border-top:0}
#ml-menu .s label{font-weight:600;font-size:15px}
#ml-menu .s em{display:block;font-style:normal;font-weight:400;font-size:12px;color:#a9aac0}
#ml-menu input[type=range]{width:46%;accent-color:var(--accent)}
#ml-menu .seg{display:flex;border:1px solid var(--gb);border-radius:var(--r);overflow:hidden}
#ml-menu .seg button{font-size:14px;padding:8px 12px;background:transparent;border:0}
#ml-menu .seg button.on{background:var(--accent);font-weight:700}
#ml-menu .sw{position:relative;width:50px;height:30px;flex:none}
#ml-menu .sw input{opacity:0;position:absolute;inset:0;margin:0;z-index:1;cursor:pointer}
#ml-menu .sw i{position:absolute;inset:0;border-radius:15px;background:#3b3e58;transition:background .15s}
#ml-menu .sw i::after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .15s}
#ml-menu .sw input:checked+i{background:var(--accent)}
#ml-menu .sw input:checked+i::after{transform:translateX(20px)}
#ml-menu .close{width:100%;margin-top:14px;height:48px;font-size:16px;font-weight:600;background:var(--glass);border:1px solid var(--gb);border-radius:var(--r)}
#ml-menu .loading{position:absolute;inset:0;z-index:9;display:none;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:var(--page)}
#ml-menu .loading.open{display:flex}
#ml-menu .loading .t{font-size:22px;font-weight:800}
#ml-menu .bar{width:min(320px,70vw);height:8px;border-radius:4px;background:#272a45;overflow:hidden}
#ml-menu .bar b{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffd27a,var(--accent));transition:width .2s}
#ml-menu .tip{color:#b9bad0;font-size:14px;text-align:center;padding:0 24px}
`;

// o: { cfg, settings, onSettings(s), onPlay({nick}) -> Promise<boolean> }
export function createMenu(o) {
  const { cfg, settings: s } = o;
  const T = cfg.texts, M = cfg.menu;

  const style = h('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = h('div', { id: 'ml-menu' });
  if (M.background) {
    const img = h('img', { class: 'bg', src: M.background, alt: '' });
    img.onerror = () => img.remove();
    root.append(img);
  }
  root.append(h('div', { class: 'shade' }));

  // ---- верх: ник и инфо ----
  const nick = h('input', { class: 'nick', maxlength: String(cfg.app.nickMax), placeholder: T.nickPlaceholder, autocomplete: 'off' });
  nick.value = loadNick();
  nick.addEventListener('input', () => saveNick(nick.value.trim()));
  const top = h('div', { class: 'top' });
  if (M.showNick) top.append(nick);
  const modals = [];
  const openModal = (m) => m.classList.add('open');
  const closeAll = () => modals.forEach((m) => m.classList.remove('open'));
  const makeModal = (...kids) => {
    const m = h('div', { class: 'modal' }, h('div', { class: 'card' }, kids));
    m.addEventListener('click', (e) => { if (e.target === m) closeAll(); });
    modals.push(m);
    return m;
  };

  // ---- о игре ----
  const about = makeModal(
    h('h2', { text: cfg.about.title }),
    cfg.about.paragraphs.map((t) => h('p', { text: t })),
    h('button', { class: 'close', text: T.close, onclick: closeAll }),
  );
  if (M.showInfo) top.append(h('button', { class: 'info', 'aria-label': cfg.about.title, text: 'i', onclick: () => openModal(about) }));

  // ---- настройки ----
  const save = () => o.onSettings(s);
  const range = (key, label) => {
    const inp = h('input', { type: 'range', min: key === 'sens' ? '10' : '0', max: '100' });
    inp.value = s[key];
    inp.addEventListener('input', () => { s[key] = +inp.value; save(); });
    return h('div', { class: 's' }, h('label', { text: label }), inp);
  };
  const toggle = (key, label, hint) => {
    const inp = h('input', { type: 'checkbox' });
    inp.checked = !!s[key];
    inp.addEventListener('change', () => { s[key] = inp.checked; save(); });
    return h('div', { class: 's' }, h('label', { text: label }, hint ? h('em', { text: hint }) : null), h('span', { class: 'sw' }, inp, h('i')));
  };
  const gfxButtons = Object.entries({ low: T.gfxLow, mid: T.gfxMid, high: T.gfxHigh }).map(([v, label]) => {
    const b = h('button', { text: label, onclick: () => { s.gfx = v; save(); paint(); } });
    b.dataset.v = v;
    return b;
  });
  const paint = () => gfxButtons.forEach((b) => b.classList.toggle('on', b.dataset.v === s.gfx));
  paint();

  const sh = cfg.settings.show, ft = cfg.features;
  const rows = [
    sh.music && range('music', T.settingMusic),
    sh.sfx && range('sfx', T.settingSfx),
    sh.gfx && h('div', { class: 's' }, h('label', { text: T.settingGfx }, h('em', { text: T.settingGfxHint })), h('div', { class: 'seg' }, gfxButtons)),
    sh.sens && range('sens', T.settingSens),
    sh.shadows && ft.shadows && toggle('shadows', T.settingShadows, T.settingShadowsHint),
    sh.vibe && toggle('vibe', T.settingVibe),
    sh.fps && ft.fpsCounter && toggle('fps', T.settingFps),
  ];
  const settingsModal = makeModal(h('h2', { text: T.settingsTitle }), rows, h('button', { class: 'close', text: T.done, onclick: closeAll }));

  // ---- соцсети ----
  const soc = h('nav', { class: 'soc' });
  for (const l of cfg.social) {
    const a = h('a', { href: l.url, target: '_blank', rel: 'noopener', 'aria-label': l.label });
    if (ICON[l.icon] && l.icon !== 'text') a.append(svg(ICON[l.icon]));
    else a.textContent = l.text;
    soc.append(a);
  }

  // ---- низ ----
  const playSub = h('span');
  const refreshSave = () => {
    const sv = readSave();
    playSub.textContent = sv ? (sv.day ? fmt(T.continueDay, { day: sv.day }) : T.continue) : '';
    playSub.style.display = sv ? '' : 'none';
  };
  refreshSave();
  const play = h('button', { class: 'play' }, svg(ICON.play), h('div', {}, T.play, playSub));

  const logo = h('div', { class: 'logo' }, h('b', { text: cfg.app.titleMain }), ' ' + cfg.app.titleSub, h('small', { text: cfg.app.subtitle }));

  // ---- загрузка ----
  const bar = h('b');
  const tip = h('div', { class: 'tip' });
  const loading = h('div', { class: 'loading' }, h('div', { class: 't', text: T.loadingGame }), h('div', { class: 'bar' }, bar), tip);

  const ui = h('div', { class: 'ui' }, top);
  if (M.banner) ui.append(h('div', { class: 'banner', text: M.banner }));
  if (M.showSocial && cfg.social.length) ui.append(soc);
  if (M.showSettings) ui.append(h('button', { class: 'set', onclick: () => openModal(settingsModal) }, svg(ICON.gear), T.settings));
  ui.append(logo, play);
  root.append(ui, about, settingsModal, loading);

  // ---- запуск ----
  let busy = false;
  play.addEventListener('click', async () => {
    if (busy) return;
    const name = nick.value.trim();
    if (name.length < cfg.app.nickMin) {
      nick.focus();
      nick.value = '';
      nick.placeholder = fmt(T.nickError, { min: cfg.app.nickMin });
      return;
    }
    busy = true;
    tip.textContent = cfg.tips[Math.floor(Math.random() * cfg.tips.length)];
    loading.classList.add('open');
    let p = 0;
    const timer = setInterval(() => { p = Math.min(90, p + 6 + Math.random() * 10); bar.style.width = p + '%'; }, 160);
    const minWait = new Promise((r) => setTimeout(r, 900));
    let started = false;
    try { [started] = await Promise.all([o.onPlay({ nick: name }), minWait]); } catch (e) { console.error(e); }
    clearInterval(timer);
    bar.style.width = '100%';
    if (started) root.style.display = 'none';
    loading.classList.remove('open');
    bar.style.width = '0';
    busy = false;
  });

  document.body.appendChild(root);

  return {
    // закрыть открытое окно; true, если что-то закрыли (для кнопки «Назад»)
    closeModals() { const was = modals.some((m) => m.classList.contains('open')); closeAll(); return was; },
    destroy() { root.remove(); style.remove(); },
  };
}
