// Конфиг: встроенная копия (всегда работает офлайн) -> кэш -> сервер.
// Всё, что приходит с сервера, проходит проверку: неверный тип или значение заменяется встроенным,
// числа зажимаются в границы, цвета и ссылки проверяются регулярками.
import DEFAULT from '../content/config.default.json';
import { version as pkgVersion } from '../../package.json';

export const APP_VERSION = pkgVersion;
export const CONFIG_URL = 'https://kristiman.online/config.json';
const CACHE_KEY = 'mylife_config';
const TIMEOUT_MS = 4000;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => JSON.parse(JSON.stringify(v));
const BAD = new Set(['__proto__', 'constructor', 'prototype']);

// Глубокое слияние: объекты сливаются, массивы и значения заменяются, несовпадение типа игнорируется
export function deepMerge(a, b) {
  const out = { ...a };
  for (const k in b) {
    if (BAD.has(k)) continue;
    if (isObj(a?.[k])) out[k] = isObj(b[k]) ? deepMerge(a[k], b[k]) : a[k];
    else if (Array.isArray(a?.[k])) out[k] = Array.isArray(b[k]) ? b[k] : a[k];
    else out[k] = b[k];
  }
  return out;
}

// Сравнение версий вида 0.1.0: true, если a старее b
export function versionLess(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x < y;
  }
  return false;
}

// Подстановка {name} в тексте
export const fmt = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

// ---- проверка значений ----
const HEX6 = /^#[0-9a-f]{6}$/i;
const CSSC = /^(#[0-9a-f]{3,8}|transparent|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*)?\))$/i;
const FONT = /^[\w\s,'"-]{1,150}$/;
const ASSET = /^(https:\/\/[^\s"'()<>\\]{1,300}|(?!.*\.\.)[\w\-./]{1,80})?$/;
const HTTPS = /^(https:\/\/[^\s"'<>\\]{1,300})?$/;
const VER = /^\d+(\.\d+){0,2}$/;

function check(type, v, a, b) {
  switch (type) {
    case 'bool': return typeof v === 'boolean' ? v : undefined;
    case 'num': return typeof v === 'number' && Number.isFinite(v) ? Math.min(+b, Math.max(+a, v)) : undefined;
    case 'int': return typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(+b, Math.max(+a, v))) : undefined;
    case 'numn': return v === null ? null : check('num', v, a, b);
    case 'str': return typeof v === 'string' ? v.slice(0, +a) : undefined;
    case 'hex': return typeof v === 'string' && HEX6.test(v) ? v : undefined;
    case 'css': return typeof v === 'string' && CSSC.test(v.trim()) ? v.trim() : undefined;
    case 'font': return typeof v === 'string' && FONT.test(v) ? v : undefined;
    case 'asset': return typeof v === 'string' && ASSET.test(v) ? v : undefined;
    case 'https': return typeof v === 'string' && HTTPS.test(v) ? v : undefined;
    case 'ver': return typeof v === 'string' && VER.test(v) ? v : undefined;
    case 'enum': return a.split('|').includes(v) ? v : undefined;
    case 'strlist': return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, +a).map((x) => x.slice(0, +b)) : undefined;
    case 'hexlist': {
      if (!Array.isArray(v)) return undefined;
      const ok = v.filter((x) => typeof x === 'string' && HEX6.test(x)).slice(0, 12);
      return ok.length ? ok : undefined;
    }
    default: return undefined;
  }
}

// путь:тип:мин:макс (для enum и strlist смысл параметров свой)
const RULES = `
version:int:1:999
maintenance:bool
message:str:300
min_app_version:ver
store_url:https
ads.enabled:bool
ads.provider:str:30
app.titleMain:str:30
app.titleSub:str:30
app.subtitle:str:60
app.nickMin:int:1:20
app.nickMax:int:3:30
theme.font:font
theme.accent:css
theme.accentHover:css
theme.accentBorder:css
theme.glass:css
theme.glassBorder:css
theme.cardBg:css
theme.text:css
theme.muted:css
theme.pageBg:css
theme.menuBgTop:css
theme.menuBgMid:css
theme.menuBgBottom:css
theme.radius:num:0:24
menu.background:asset
menu.showNick:bool
menu.showInfo:bool
menu.showSettings:bool
menu.showSocial:bool
menu.banner:str:200
about.title:str:60
about.paragraphs:strlist:10:1000
tips:strlist:30:200
settings.defaults.music:int:0:100
settings.defaults.sfx:int:0:100
settings.defaults.gfx:enum:low|mid|high
settings.defaults.sens:int:10:100
settings.defaults.shadows:bool
settings.defaults.vibe:bool
settings.defaults.fps:bool
settings.show.music:bool
settings.show.sfx:bool
settings.show.gfx:bool
settings.show.sens:bool
settings.show.shadows:bool
settings.show.vibe:bool
settings.show.fps:bool
features.run:bool
features.jump:bool
features.shadows:bool
features.fpsCounter:bool
graphics.presets.low.pixelRatio:num:0.5:3
graphics.presets.low.antialias:bool
graphics.presets.low.fogFar:num:60:500
graphics.presets.low.shadows:bool
graphics.presets.low.shadowMapSize:int:256:4096
graphics.presets.mid.pixelRatio:num:0.5:3
graphics.presets.mid.antialias:bool
graphics.presets.mid.fogFar:num:60:500
graphics.presets.mid.shadows:bool
graphics.presets.mid.shadowMapSize:int:256:4096
graphics.presets.high.pixelRatio:num:0.5:3
graphics.presets.high.antialias:bool
graphics.presets.high.fogFar:num:60:500
graphics.presets.high.shadows:bool
graphics.presets.high.shadowMapSize:int:256:4096
lighting.skyColor:hex
lighting.hemiSky:hex
lighting.hemiGround:hex
lighting.hemiIntensity:num:0:3
lighting.sunColor:hex
lighting.sunIntensity:num:0:3
lighting.sunOffset.x:num:-200:200
lighting.sunOffset.y:num:20:300
lighting.sunOffset.z:num:-200:200
lighting.fogNearRatio:num:0:0.9
time.enabled:bool
time.dayLengthMinutes:num:1:240
time.startHour:num:0:23.99
world.seed:int:0:1000000000
world.blocks:int:2:6
world.blockSize:num:30:60
world.streetWidth:num:8:20
world.curbHeight:num:0:0.5
world.floorHeight:num:2.4:5
world.layout.centerRadius:num:0:6
world.layout.industry:bool
world.layout.park:bool
world.layout.emptyLotChance:num:0:1
world.buildings.center.minFloors:int:1:30
world.buildings.center.maxFloors:int:1:30
world.buildings.home.minFloors:int:1:12
world.buildings.home.maxFloors:int:1:12
world.buildings.industry.bigHeight:num:3:20
world.buildings.industry.smallHeight:num:3:20
world.nature.trees:bool
world.nature.lamps:bool
world.nature.parkTrees:int:0:60
world.nature.crownColors:hexlist
world.colors.ground:hex
world.colors.asphalt:hex
world.colors.markings:hex
world.colors.slabCity:hex
world.colors.slabPark:hex
world.colors.slabIndustry:hex
world.colors.roofUnit:hex
world.colors.trunk:hex
world.colors.lampPole:hex
world.colors.lampHead:hex
world.palettes.center:hexlist
world.palettes.home:hexlist
world.palettes.industry:hexlist
world.facade.wall:hex
world.facade.glass:hex
world.facade.glassTop:hex
world.facade.mullion:hex
player.walkSpeed:num:1:8
player.runSpeed:num:2:14
player.turnRate:num:2:30
player.acceleration:num:2:40
player.radius:num:0.2:0.8
player.jumpSpeed:num:3:14
player.gravity:num:8:50
player.shirtFromNick:bool
player.shirtSaturation:num:0:1
player.shirtLightness:num:0.1:0.9
player.colors.shirt:hex
player.colors.skin:hex
player.colors.pants:hex
player.colors.shoe:hex
player.colors.hair:hex
player.spawn.x:numn:-500:500
player.spawn.z:numn:-500:500
camera.fov:num:40:100
camera.near:num:0.05:2
camera.distance:num:3:12
camera.height:num:1:2.5
camera.startPitch:num:-0.1:1.2
camera.minPitch:num:-0.5:0.5
camera.maxPitch:num:0.3:1.5
camera.rotateSpeed:num:0.001:0.02
camera.zoomSmooth:num:0.5:12
camera.collisionMargin:num:0.1:1
controls.keyboard:bool
controls.joystickSize:num:80:200
controls.joystickRadius:num:30:120
controls.joystickIdleX:num:40:400
controls.joystickIdleFromBottom:num:40:400
controls.joystickZone:num:0.2:0.7
controls.deadzone:num:0:0.4
controls.runThreshold:num:0.5:1
controls.jumpSize:num:50:140
controls.runSize:num:40:120
controls.vibrateMs:int:0:100
hud.showNick:bool
hud.showMoney:bool
hud.showClock:bool
hud.showPause:bool
economy.startMoney:int:0:1000000000
save.autosaveSeconds:num:2:120
`.trim().split('\n').map((l) => {
  const [path, type, a, b] = l.split(':');
  return { path, type, a, b };
});

// тексты: любая строка из texts до 300 символов
const TEXT_MAX = 300;

const getAt = (o, path) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
function setAt(o, path, v) {
  const ks = path.split('.'), last = ks.pop();
  let x = o;
  for (const k of ks) { if (!isObj(x[k])) x[k] = {}; x = x[k]; }
  x[last] = v;
}

const ICONS = ['telegram', 'discord', 'text'];

function sanitize(c) {
  for (const r of RULES) {
    const v = check(r.type, getAt(c, r.path), r.a, r.b);
    setAt(c, r.path, v !== undefined ? v : getAt(DEFAULT, r.path));
  }
  // тексты
  for (const k of Object.keys(DEFAULT.texts)) {
    const v = c.texts[k];
    c.texts[k] = typeof v === 'string' ? v.slice(0, TEXT_MAX) : DEFAULT.texts[k];
  }
  c.texts = Object.fromEntries(Object.keys(DEFAULT.texts).map((k) => [k, c.texts[k]]));
  // порядок границ
  const swap = (o, lo, hi) => { if (o[lo] > o[hi]) o[hi] = o[lo]; };
  swap(c.app, 'nickMin', 'nickMax');
  swap(c.world.buildings.center, 'minFloors', 'maxFloors');
  swap(c.world.buildings.home, 'minFloors', 'maxFloors');
  swap(c.camera, 'minPitch', 'maxPitch');
  if (c.player.runSpeed < c.player.walkSpeed) c.player.runSpeed = c.player.walkSpeed;
  // соцсети: только https-ссылки, не больше 8
  c.social = (Array.isArray(c.social) ? c.social : []).filter((s) => isObj(s) && typeof s.url === 'string' && /^https:\/\/[^\s"'<>\\]{1,300}$/.test(s.url)).slice(0, 8).map((s) => ({
    icon: ICONS.includes(s.icon) ? s.icon : 'text',
    label: String(s.label || '').slice(0, 40),
    url: s.url,
    text: String(s.text || s.label || '?').slice(0, 4),
  }));
  // ключевые кадры времени суток
  const kf = (Array.isArray(c.time.keyframes) ? c.time.keyframes : [])
    .filter((k) => isObj(k) && Number.isFinite(k.h) && k.h >= 0 && k.h < 24 && HEX6.test(k.sky) && Number.isFinite(k.sun) && Number.isFinite(k.hemi))
    .map((k) => ({ h: k.h, sky: k.sky, sun: Math.min(3, Math.max(0, k.sun)), hemi: Math.min(3, Math.max(0, k.hemi)) }))
    .sort((p, q) => p.h - q.h)
    .filter((k, i, arr) => i === 0 || k.h > arr[i - 1].h)
    .slice(0, 24);
  c.time.keyframes = kf.length >= 2 ? kf : clone(DEFAULT.time.keyframes);
  if (!c.tips.length) c.tips = clone(DEFAULT.tips);
  if (!Array.isArray(c.jobs)) c.jobs = [];
  if (!Array.isArray(c.events)) c.events = [];
  return c;
}

function build(remote) {
  const base = clone(DEFAULT);
  return sanitize(isObj(remote) ? deepMerge(base, remote) : base);
}

function readCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return isObj(c) ? c : null;
  } catch (e) { return null; }
}

// ---- хранилище конфига ----
let current = build(readCache());
const listeners = new Set();
let inflight = null;

export const getConfig = () => current;
export const onConfigChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function fetchRemote(ms) {
  const req = fetch(CONFIG_URL + '?t=' + Date.now(), { cache: 'no-store' }).then((r) => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  });
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
  return Promise.race([req, timeout]);
}

// Запрос к серверу. Не падает: при ошибке остаётся кэш или встроенный конфиг.
export function refreshConfig() {
  if (inflight) return inflight;
  inflight = fetchRemote(TIMEOUT_MS)
    .then((remote) => {
      if (!isObj(remote)) throw new Error('не объект');
      try { const s = JSON.stringify(remote); if (s.length < 400000) localStorage.setItem(CACHE_KEY, s); } catch (e) {}
      const next = build(remote);
      const changed = JSON.stringify(next) !== JSON.stringify(current);
      current = next;
      if (changed) listeners.forEach((f) => f(current));
      return current;
    })
    .catch((e) => {
      console.warn('config.json: сервер недоступен, использую кэш/встроенный', e);
      return current;
    })
    .finally(() => { inflight = null; });
  return inflight;
}
