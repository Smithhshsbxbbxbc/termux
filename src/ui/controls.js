// Управление и HUD, собранные из JS по config: левый динамический джойстик, правый свайп камеры,
// кнопки «Прыжок» и «Бег», пауза. Клавиатура (WASD/Shift/Space) для проверки на ПК.
import { h } from './dom.js';
import { fmt } from '../core/config.js';

const CSS = `
#ml-ui{position:fixed;inset:0;z-index:20;touch-action:none;-webkit-user-select:none;user-select:none;font-family:var(--font);color:var(--text)}
#ml-ui .ml-hud{position:absolute;left:calc(14px + env(safe-area-inset-left));top:calc(10px + env(safe-area-inset-top));display:flex;gap:8px;pointer-events:none}
#ml-ui .ml-chip{padding:7px 12px;border-radius:var(--r);background:var(--glass);border:1px solid var(--gb);font-size:13px;font-weight:600}
#ml-ui .ml-btn{position:absolute;border-radius:50%;background:rgba(20,22,34,.55);border:2px solid rgba(255,255,255,.4);color:var(--text);font-family:inherit;font-weight:700;font-size:13px;padding:0;touch-action:none}
#ml-ui .ml-btn.on{background:var(--accent);border-color:var(--accentb)}
#ml-ui .ml-pause{right:calc(14px + env(safe-area-inset-right));top:calc(10px + env(safe-area-inset-top));width:44px;height:44px;border-radius:10px;font-size:16px}
#ml-ui .ml-joy{position:absolute;margin:0;border-radius:50%;background:rgba(255,255,255,.1);border:2px solid rgba(255,255,255,.3);pointer-events:none;opacity:.45}
#ml-ui .ml-joy.act{opacity:1}
#ml-ui .ml-knob{position:absolute;left:50%;top:50%;border-radius:50%;background:rgba(255,255,255,.5)}
#ml-ui .ml-modal{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(8,8,16,.65)}
#ml-ui .ml-modal.open{display:flex}
#ml-ui .ml-card{width:min(340px,86vw);background:var(--card);border:1px solid var(--gb);border-radius:14px;padding:18px;display:flex;flex-direction:column;gap:10px}
#ml-ui .ml-card h2{margin:0 0 4px;font-size:20px;text-align:center}
#ml-ui .ml-card button{height:48px;border-radius:var(--r);border:1px solid var(--gb);background:rgba(255,255,255,.08);color:var(--text);font-family:inherit;font-size:15px;font-weight:600}
#ml-ui .ml-card button.main{background:var(--accent);border-color:var(--accentb)}
`;

export class Controls {
  // o: { cfg, nick, showFps, vibrate, onPause, onResume, onToMenu }
  constructor(o) {
    this.o = o;
    this.cfg = o.cfg.controls;
    this.feat = o.cfg.features;
    this.joy = { x: 0, y: 0, mag: 0 };
    this.lookX = 0;
    this.lookY = 0;
    this.runBtn = false;
    this.jumpQueued = false;
    this.keys = {};
    this.enabled = true;
    this.ids = { joy: null, look: null };
    this.origin = { x: 0, y: 0 };
    this.last = { x: 0, y: 0 };
    this._build();
    this._bind();
  }

  _build() {
    const { cfg } = this.o, T = cfg.texts, C = this.cfg, H = cfg.hud;
    this.style = h('style');
    this.style.textContent = CSS;
    document.head.appendChild(this.style);

    this.elMoney = h('div', { class: 'ml-chip' });
    this.elClock = h('div', { class: 'ml-chip' });
    this.elFps = h('div', { class: 'ml-chip', style: { display: this.o.showFps ? '' : 'none' } });
    const hud = h('div', { class: 'ml-hud' },
      H.showNick && h('div', { class: 'ml-chip', text: this.o.nick }), // ник пользователя только как текст
      H.showMoney && this.elMoney, H.showClock && cfg.time.enabled && this.elClock, this.elFps);

    this.elKnob = h('div', { class: 'ml-knob', style: { width: C.joystickSize * 0.43 + 'px', height: C.joystickSize * 0.43 + 'px', margin: `${-C.joystickSize * 0.215}px 0 0 ${-C.joystickSize * 0.215}px` } });
    this.elJoy = h('div', { class: 'ml-joy', style: { width: C.joystickSize + 'px', height: C.joystickSize + 'px', marginLeft: -C.joystickSize / 2 + 'px', marginTop: -C.joystickSize / 2 + 'px' } }, this.elKnob);

    const sz = (n) => ({ width: n + 'px', height: n + 'px' });
    const jump = this.feat.jump && h('button', { class: 'ml-btn', text: T.jump, style: { ...sz(C.jumpSize), right: 'calc(30px + env(safe-area-inset-right))', bottom: 'calc(30px + env(safe-area-inset-bottom))' } });
    const run = this.feat.run && h('button', { class: 'ml-btn', text: T.run, style: { ...sz(C.runSize), right: `calc(${30 + C.jumpSize + 14}px + env(safe-area-inset-right))`, bottom: 'calc(24px + env(safe-area-inset-bottom))' } });
    const pause = H.showPause && h('button', { class: 'ml-btn ml-pause', text: 'II', 'aria-label': T.pause });

    this.btnResume = h('button', { class: 'main', text: T.resume });
    this.btnMenu = h('button', { text: T.toMenu });
    this.elModal = h('div', { class: 'ml-modal' }, h('div', { class: 'ml-card' }, h('h2', { text: T.pause }), this.btnResume, this.btnMenu));

    this.root = h('div', { id: 'ml-ui' }, hud, pause, this.elJoy, run, jump, this.elModal);
    document.body.appendChild(this.root);
    this.btnRun = run || null;
    this.btnJump = jump || null;
    this.btnPause = pause || null;
    this._idleJoy();
  }

  _idleJoy() {
    this._placeJoy(this.cfg.joystickIdleX, innerHeight - this.cfg.joystickIdleFromBottom, false);
    this.elKnob.style.transform = 'translate(0,0)';
  }

  _placeJoy(x, y, active) {
    this.elJoy.style.left = x + 'px';
    this.elJoy.style.top = y + 'px';
    this.elJoy.classList.toggle('act', active);
  }

  _vib(ms) {
    if (this.o.vibrate && this.cfg.vibrateMs && navigator.vibrate) navigator.vibrate(ms);
  }

  _hold(el, down, up) {
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (!this.enabled) return;
      el.setPointerCapture(e.pointerId);
      el.classList.add('on');
      this._vib(this.cfg.vibrateMs);
      down();
    });
    const end = () => { el.classList.remove('on'); up(); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  _bind() {
    const r = this.root, C = this.cfg;
    this._onDown = (e) => {
      if (!this.enabled || e.target.closest('.ml-btn,.ml-modal')) return;
      const left = e.clientX < innerWidth * C.joystickZone;
      if (left && this.ids.joy === null) {
        this.ids.joy = e.pointerId;
        this.origin = { x: e.clientX, y: e.clientY };
        this._placeJoy(e.clientX, e.clientY, true);
        r.setPointerCapture(e.pointerId);
      } else if (!left && this.ids.look === null) {
        this.ids.look = e.pointerId;
        this.last = { x: e.clientX, y: e.clientY };
        r.setPointerCapture(e.pointerId);
      }
    };
    this._onMove = (e) => {
      if (e.pointerId === this.ids.joy) {
        const R = C.joystickRadius;
        let dx = e.clientX - this.origin.x, dy = e.clientY - this.origin.y;
        const len = Math.hypot(dx, dy);
        if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
        this.elKnob.style.transform = `translate(${dx}px,${dy}px)`;
        this.joy.x = dx / R;
        this.joy.y = -dy / R;
        this.joy.mag = Math.min(1, len / R);
      } else if (e.pointerId === this.ids.look) {
        this.lookX += e.clientX - this.last.x;
        this.lookY += e.clientY - this.last.y;
        this.last = { x: e.clientX, y: e.clientY };
      }
    };
    this._onUp = (e) => {
      if (e.pointerId === this.ids.joy) {
        this.ids.joy = null;
        this.joy.x = this.joy.y = this.joy.mag = 0;
        this._idleJoy();
      } else if (e.pointerId === this.ids.look) {
        this.ids.look = null;
      }
    };
    r.addEventListener('pointerdown', this._onDown);
    r.addEventListener('pointermove', this._onMove);
    r.addEventListener('pointerup', this._onUp);
    r.addEventListener('pointercancel', this._onUp);
    r.addEventListener('contextmenu', (e) => e.preventDefault());

    if (this.btnRun) this._hold(this.btnRun, () => (this.runBtn = true), () => (this.runBtn = false));
    if (this.btnJump) this._hold(this.btnJump, () => (this.jumpQueued = true), () => {});
    if (this.btnPause) this.btnPause.addEventListener('click', () => this.o.onPause());
    this.btnResume.addEventListener('click', () => this.o.onResume());
    this.btnMenu.addEventListener('click', () => this.o.onToMenu());

    this._onKeyDown = (e) => {
      if (!C.keyboard) return;
      this.keys[e.code] = true;
      if (e.code === 'Space' && this.feat.jump) this.jumpQueued = true;
      if (e.code === 'Escape') this.o.onPause();
    };
    this._onKeyUp = (e) => { this.keys[e.code] = false; };
    this._onResize = () => { if (this.ids.joy === null) this._idleJoy(); };
    addEventListener('keydown', this._onKeyDown);
    addEventListener('keyup', this._onKeyUp);
    addEventListener('resize', this._onResize);
  }

  // Вектор движения: x вправо, y вперёд, mag 0..1 (с мёртвой зоной)
  getMove() {
    const k = this.keys;
    const kx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const ky = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    if (kx || ky) {
      const l = Math.hypot(kx, ky);
      return { x: kx / l, y: ky / l, mag: 1, key: true };
    }
    const mag = this.joy.mag < this.cfg.deadzone ? 0 : this.joy.mag;
    return { x: this.joy.x, y: this.joy.y, mag, key: false };
  }

  // Бег: кнопка, Shift или стик до порога
  isRunning(mv) {
    if (!this.feat.run) return false;
    const k = this.keys;
    return this.runBtn || !!(k.ShiftLeft || k.ShiftRight) || (!mv.key && mv.mag > this.cfg.runThreshold);
  }

  takeLook() {
    const l = { x: this.lookX, y: this.lookY };
    this.lookX = this.lookY = 0;
    return l;
  }

  takeJump() {
    const j = this.jumpQueued;
    this.jumpQueued = false;
    return j;
  }

  setMoney(v) { this.elMoney.textContent = fmt(this.o.cfg.texts.money, { money: v }); }
  setFps(v) { this.elFps.textContent = fmt(this.o.cfg.texts.fps, { n: v }); }
  setClock(day, hour) {
    const hh = String(Math.floor(hour)).padStart(2, '0'), mm = String(Math.floor((hour % 1) * 60)).padStart(2, '0');
    this.elClock.textContent = fmt(this.o.cfg.texts.clock, { day, time: hh + ':' + mm });
  }

  // Пауза: показываем окно и гасим все касания
  showPause(on) {
    this.enabled = !on;
    this.elModal.classList.toggle('open', on);
    if (on) {
      this.ids.joy = this.ids.look = null;
      this.joy.x = this.joy.y = this.joy.mag = 0;
      this.lookX = this.lookY = 0;
      this.runBtn = false;
      this.keys = {};
      this._idleJoy();
    }
  }

  dispose() {
    removeEventListener('keydown', this._onKeyDown);
    removeEventListener('keyup', this._onKeyUp);
    removeEventListener('resize', this._onResize);
    this.root.remove();
    this.style.remove();
  }
}
