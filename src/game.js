// Игровой цикл: сцена, свет и время суток, район, игрок, камера, управление, автосохранение.
// Все параметры берутся из config (качество, свет, мир, игрок, камера, время).
import * as THREE from 'three';
import { buildDistrict } from './world/district.js';
import { Player } from './entities/player.js';
import { ThirdPersonCamera } from './entities/camera.js';
import { Controls } from './ui/controls.js';
import { readSave, writeSave } from './core/save.js';

// Интерполяция ключевых кадров суток (с переходом через полночь)
function sampleDay(kf, hour, out) {
  const n = kf.length;
  let a = kf[n - 1], ha = a.h - 24, b = kf[0], hb = b.h;
  for (let i = 0; i < n; i++) {
    if (kf[i].h <= hour) {
      a = kf[i]; ha = a.h;
      b = kf[(i + 1) % n]; hb = i + 1 < n ? b.h : b.h + 24;
    }
  }
  const t = (hour - ha) / (hb - ha || 1);
  out.sky.lerpColors(a.c, b.c, t);
  out.sun = a.sun + (b.sun - a.sun) * t;
  out.hemi = a.hemi + (b.hemi - a.hemi) * t;
}

export class Game {
  // opts: { nick, settings, config, onExit }
  constructor(opts) {
    this.nick = opts.nick;
    this.s = opts.settings;
    this.cfg = opts.config;
    this.onExit = opts.onExit;
    this.paused = false;
    this.stopped = false;
    this.raf = 0;
    this.last = 0;
    this.saveT = 0;
    this.fpsT = 0;
    this.fpsN = 0;
    this.lightT = 0;
    this._day = { sky: new THREE.Color(), sun: 1, hemi: 1 };
  }

  start() {
    const cfg = this.cfg, L = cfg.lighting, TM = cfg.time;
    const g = cfg.graphics.presets[this.s.gfx] || cfg.graphics.presets.mid;
    this.shadows = !!this.s.shadows && g.shadows && cfg.features.shadows;

    // читаем сохранение сами: меню могло передать устаревшее
    const save = readSave();
    this.state = {
      day: save?.day || 1,
      money: save?.money ?? cfg.economy.startMoney,
      hour: Number.isFinite(save?.hour) ? save.hour % 24 : TM.startHour,
    };

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: g.antialias, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, g.pixelRatio));
    r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = this.shadows;
    r.shadowMap.type = THREE.PCFShadowMap;
    Object.assign(r.domElement.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '10', display: 'block', touchAction: 'none' });
    document.body.appendChild(r.domElement);

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(L.skyColor);
    scene.fog = new THREE.Fog(L.skyColor, g.fogFar * L.fogNearRatio, g.fogFar);
    this.hemi = new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiIntensity);
    this.sun = new THREE.DirectionalLight(L.sunColor, L.sunIntensity);
    this.sun.position.set(L.sunOffset.x, L.sunOffset.y, L.sunOffset.z);
    if (this.shadows) {
      const sun = this.sun;
      sun.castShadow = true;
      sun.shadow.mapSize.set(g.shadowMapSize, g.shadowMapSize);
      Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 });
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.05;
    }
    scene.add(this.hemi, this.sun, this.sun.target);

    // кадры суток: цвет считаем один раз
    this.kf = TM.keyframes.map((k) => ({ ...k, c: new THREE.Color(k.sky) }));

    this.world = buildDistrict(cfg.world);
    scene.add(this.world.group);
    if (this.shadows) this.world.group.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

    this.player = new Player(this.nick, cfg.player, this.shadows);
    const cs = cfg.player.spawn;
    const custom = cs.x !== null && cs.z !== null ? { x: cs.x, z: cs.z } : null;
    const sp = save?.pos || custom || this.world.spawn;
    this.player.setPosition(sp.x, sp.z, this.world);
    this.player.yaw = save?.yaw ?? 0;
    scene.add(this.player.group);

    this.cam = new ThirdPersonCamera(innerWidth / innerHeight, g.fogFar + 60, cfg.camera);
    this.cam.yaw = save?.cam ?? Math.PI;

    this.controls = new Controls({
      cfg,
      nick: this.nick,
      showFps: !!this.s.fps && cfg.features.fpsCounter,
      vibrate: !!this.s.vibe,
      onPause: () => this.togglePause(),
      onResume: () => this.resume(),
      onToMenu: () => this.stop(),
    });
    this.controls.setMoney(this.state.money);
    this._applyLight();

    this._onResize = () => {
      r.setSize(innerWidth, innerHeight);
      this.cam.camera.aspect = innerWidth / innerHeight;
      this.cam.camera.updateProjectionMatrix();
    };
    this._onVis = () => { if (document.hidden) this.pause(); };
    addEventListener('resize', this._onResize);
    document.addEventListener('visibilitychange', this._onVis);

    this.last = performance.now();
    this.raf = requestAnimationFrame(this._frame);
  }

  _frame = (t) => {
    this.raf = requestAnimationFrame(this._frame);
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    this._update(dt);
    this.renderer.render(this.scene, this.cam.camera);
  };

  // Время суток: цвет неба и тумана, сила света, положение солнца
  _applyLight() {
    const L = this.cfg.lighting;
    if (this.cfg.time.enabled) {
      sampleDay(this.kf, this.state.hour, this._day);
      this.scene.background.copy(this._day.sky);
      this.scene.fog.color.copy(this._day.sky);
      this.sun.intensity = L.sunIntensity * this._day.sun;
      this.hemi.intensity = L.hemiIntensity * this._day.hemi;
      // солнце идёт по дуге с 6 до 18 часов; ночью держим его высоко, но тусклым
      const a = Math.min(Math.PI * 0.92, Math.max(Math.PI * 0.08, ((this.state.hour - 6) / 12) * Math.PI));
      this._sunDir = { x: Math.cos(a) * L.sunOffset.x * 1.4, y: Math.max(25, Math.sin(a) * L.sunOffset.y), z: L.sunOffset.z };
    } else {
      this._sunDir = { x: L.sunOffset.x, y: L.sunOffset.y, z: L.sunOffset.z };
    }
    const p = this.player ? this.player.pos : { x: 0, z: 0 };
    this.sun.position.set(p.x + this._sunDir.x, this._sunDir.y, p.z + this._sunDir.z);
    this.sun.target.position.set(p.x, 0, p.z);
    this.controls?.setClock(this.state.day, this.state.hour);
  }

  _update(dt) {
    const c = this.controls;
    const look = c.takeLook();
    this.cam.rotate(look.x, look.y, this.s.sens || 50);
    const mv = c.getMove();
    this.player.update(dt, mv, c.isRunning(mv), c.takeJump(), this.cam.yaw, this.world);
    this.cam.follow(dt, this.player.pos, this.world.colliders);

    const TM = this.cfg.time;
    if (TM.enabled) {
      this.state.hour += (dt * 24) / (TM.dayLengthMinutes * 60);
      if (this.state.hour >= 24) { this.state.hour -= 24; this.state.day++; }
    }
    this.lightT += dt;
    if (this.lightT > 0.2 || this.shadows) { this.lightT = 0; this._applyLight(); } // тень следует за игроком

    if (this.s.fps && this.cfg.features.fpsCounter) {
      this.fpsT += dt; this.fpsN++;
      if (this.fpsT >= 0.5) { c.setFps(Math.round(this.fpsN / this.fpsT)); this.fpsT = 0; this.fpsN = 0; }
    }
    this.saveT += dt;
    if (this.saveT > this.cfg.save.autosaveSeconds) { this.saveT = 0; this.save(); }
  }

  save() {
    const p = this.player.pos;
    writeSave({ day: this.state.day, money: this.state.money, hour: this.state.hour, pos: { x: p.x, z: p.z }, yaw: this.player.yaw, cam: this.cam.yaw, t: Date.now() });
  }

  pause() {
    if (this.paused || this.stopped) return;
    this.paused = true;
    cancelAnimationFrame(this.raf);
    this.save();
    this.controls.showPause(true);
    this.renderer.render(this.scene, this.cam.camera);
  }

  resume() {
    if (!this.paused || this.stopped) return;
    this.paused = false;
    this.controls.showPause(false);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this._frame);
  }

  togglePause() { this.paused ? this.resume() : this.pause(); }

  stop() {
    if (this.stopped) return;
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    this.save();
    removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVis);
    this.controls.dispose();
    this.player.dispose();
    this.world.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.onExit && this.onExit();
  }
}
