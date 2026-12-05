// Процедурный район: сетка улиц, блоки с тротуарами, здания трёх типов
// (центр, спальный, промзона), парк, фонари и деревья.
// Здания и дорожная разметка склеены в по одному мешу, деревья и фонари через instancing.
// Все параметры берутся из config.world.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function rng(seed) { // mulberry32: одинаковый seed даёт одинаковый город
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Текстура фасада: стена + окно. Повторяется по стенам через UV
function facadeTexture(f) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = f.wall; x.fillRect(0, 0, 64, 64);
  x.fillStyle = f.glass; x.fillRect(10, 14, 44, 30);
  x.fillStyle = f.glassTop; x.fillRect(10, 14, 44, 10);
  x.fillStyle = f.mullion; x.fillRect(31, 14, 2, 30);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}

// Бокс с вершинными цветами. tile=true: UV стен кратны размеру (окна по этажам),
// верх и низ берут «глухой» участок текстуры
function box(w, h, d, x, y, z, hex, tile) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (tile) {
    const uv = g.attributes.uv;
    const ru = Math.max(1, Math.round(d / 4)), rw = Math.max(1, Math.round(w / 4)), rv = Math.max(1, Math.round(h / 3.2));
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4); // px, nx, py, ny, pz, nz
      if (face < 2) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
      else if (face < 4) uv.setXY(i, 0.03, 0.03);
      else uv.setXY(i, uv.getX(i) * rw, uv.getY(i) * rv);
    }
  }
  g.translate(x, y, z);
  const c = new THREE.Color(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export function buildDistrict(w) {
  const N = w.blocks, B = w.blockSize, S = w.streetWidth;
  const CURB = w.curbHeight, FH = w.floorHeight;
  const col = w.colors, PALETTE = w.palettes, L0 = w.layout, BL = w.buildings, NAT = w.nature;
  const P = B + S, total = N * P + S, half = total / 2;
  const R = rng(w.seed);
  const group = new THREE.Group();
  const colliders = [];
  const bx = (i) => -half + S + B / 2 + i * P; // центр блока i
  const sx = (k) => -half + S / 2 + k * P;     // ось улицы k

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(total + 600, total + 600), new THREE.MeshLambertMaterial({ color: col.ground }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03;
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(total, total), new THREE.MeshLambertMaterial({ color: col.asphalt }));
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.y = 0;
  group.add(ground, asphalt);

  const bGeo = [], slabGeo = [], markGeo = [];
  const trees = [], lamps = [];
  const c0 = (N - 1) / 2;

  const addBuilding = (cx, cz, w, d, h, color) => {
    bGeo.push(box(w, h, d, cx, CURB + h / 2, cz, color, true));
    bGeo.push(box(2, 1, 2, cx + (R() - 0.5) * (w - 4), CURB + h + 0.5, cz + (R() - 0.5) * (d - 4), col.roofUnit, false)); // кондиционер на крыше
    colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, maxY: CURB + h });
  };
  const pick = (arr) => arr[Math.floor(R() * arr.length)];

  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const cx = bx(i), cz = bx(j);
      let type = 'home';
      if (Math.hypot(i - c0, j - c0) <= L0.centerRadius) type = 'center';
      else if (L0.industry && i === N - 1 && j <= 1) type = 'industry';
      else if (L0.park && i === 0 && j === N - 1) type = 'park';

      slabGeo.push(box(B, CURB, B, cx, CURB / 2, cz, type === 'park' ? col.slabPark : type === 'industry' ? col.slabIndustry : col.slabCity, false));

      if (type === 'industry') {
        addBuilding(cx, cz - 11, 32, 14, BL.industry.bigHeight, pick(PALETTE.industry));
        addBuilding(cx, cz + 11, 20, 12, BL.industry.smallHeight, pick(PALETTE.industry));
      } else if (type !== 'park') {
        const L = B / 2 - 10.5; // центры участков 2x2
        for (const sx2 of [-1, 1]) for (const sz2 of [-1, 1]) {
          if (type === 'home' && R() < L0.emptyLotChance) { // пустой участок: дворик
            trees.push({ x: cx + sx2 * L, z: cz + sz2 * L, s: 0.9 + R() * 0.4 });
            continue;
          }
          const w = 10 + R() * 4, d = 10 + R() * 4;
          const fl = type === 'center' ? BL.center : BL.home;
          const h = FH * (fl.minFloors + Math.floor(R() * (fl.maxFloors - fl.minFloors + 1)));
          addBuilding(cx + sx2 * L, cz + sz2 * L, w, d, h, pick(PALETTE[type]));
        }
      } else {
        for (let n = 0; n < NAT.parkTrees; n++) trees.push({ x: cx + (R() - 0.5) * (B - 6), z: cz + (R() - 0.5) * (B - 6), s: 0.9 + R() * 0.5 });
      }

      // деревья и фонари по периметру блока
      const edge = B / 2, tv = [-(B / 2 - 6), 0, B / 2 - 6], lv = [-(B / 4), B / 4];
      for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (const t of tv) {
          if (type === 'industry') break;
          trees.push({ x: cx + (ox ? ox * (edge - 2) : t), z: cz + (oz ? oz * (edge - 2) : t), s: 0.8 + R() * 0.5 });
        }
        for (const t of lv) lamps.push({ x: cx + (ox ? ox * (edge - 0.9) : t), z: cz + (oz ? oz * (edge - 0.9) : t), ox, oz });
      }
    }
  }

  // разметка: пунктир по осям улиц и зебры у перекрёстков
  const dash = (x, z, alongX) => markGeo.push(box(alongX ? 3 : 0.25, 0.02, alongX ? 0.25 : 3, x, 0.02, z, col.markings, false));
  for (let k = 0; k <= N; k++) {
    for (let l = 0; l < N; l++) {
      const a = sx(l) + S / 2 + 3, b = sx(l + 1) - S / 2 - 3; // отрезок между зебрами
      for (let p = a + 1.5; p < b - 1.5; p += 6) { dash(p, sx(k), true); dash(sx(k), p, false); }
    }
  }
  for (let k = 0; k <= N; k++) for (let l = 0; l <= N; l++) {
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nk = k + ox, nl = l + oz;
      if (nk < 0 || nk > N || nl < 0 || nl > N) continue; // за краем района улицы нет
      for (let t = -S / 2 + 1.6; t < S / 2 - 1; t += 1.6) {
        const px = sx(k) + (ox ? ox * (S / 2 + 1.5) : t), pz = sx(l) + (oz ? oz * (S / 2 + 1.5) : t);
        markGeo.push(box(ox ? 3 : 0.5, 0.02, ox ? 0.5 : 3, px, 0.02, pz, col.markings, false));
      }
    }
  }

  if (!NAT.trees) trees.length = 0;
  if (!NAT.lamps) lamps.length = 0;

  const facade = facadeTexture(w.facade);
  const bMesh = new THREE.Mesh(mergeGeometries(bGeo), new THREE.MeshLambertMaterial({ map: facade, vertexColors: true }));
  const slabMesh = new THREE.Mesh(mergeGeometries(slabGeo), new THREE.MeshLambertMaterial({ vertexColors: true }));
  const markMesh = new THREE.Mesh(mergeGeometries(markGeo), new THREE.MeshLambertMaterial({ vertexColors: true }));
  group.add(bMesh, slabMesh, markMesh);
  bGeo.length = slabGeo.length = markGeo.length = 0;

  // instancing: деревья (ствол + крона) и фонари (столб + плафон)
  const dummy = new THREE.Object3D();
  const inst = (geo, mat, list, fn, colorFn) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, idx) => {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      fn(dummy, it);
      dummy.updateMatrix();
      m.setMatrixAt(idx, dummy.matrix);
      if (colorFn) m.setColorAt(idx, colorFn());
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    return m;
  };
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.2, 2, 5); trunkGeo.translate(0, 1, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1.5, 0); crownGeo.translate(0, 3.1, 0);
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 5.2, 6); poleGeo.translate(0, 2.6, 0);
  const headGeo = new THREE.BoxGeometry(0.55, 0.15, 0.55);
  const crowns = NAT.crownColors;
  if (trees.length) {
    group.add(
      inst(trunkGeo, new THREE.MeshLambertMaterial({ color: col.trunk }), trees, (d, t) => { d.position.set(t.x, CURB, t.z); d.scale.setScalar(t.s); }),
      inst(crownGeo, new THREE.MeshLambertMaterial({ flatShading: true }), trees, (d, t) => { d.position.set(t.x, CURB, t.z); d.scale.setScalar(t.s); },
        () => new THREE.Color(crowns[Math.floor(R() * crowns.length)])),
    );
  }
  if (lamps.length) {
    group.add(
      inst(poleGeo, new THREE.MeshLambertMaterial({ color: col.lampPole }), lamps, (d, l) => d.position.set(l.x, CURB, l.z)),
      inst(headGeo, new THREE.MeshBasicMaterial({ color: col.lampHead }), lamps, (d, l) => d.position.set(l.x + l.ox * 0.35, CURB + 5.25, l.z + l.oz * 0.35)),
    );
  }
  for (const t of trees) colliders.push({ minX: t.x - 0.25, maxX: t.x + 0.25, minZ: t.z - 0.25, maxZ: t.z + 0.25, maxY: 4 });
  for (const l of lamps) colliders.push({ minX: l.x - 0.15, maxX: l.x + 0.15, minZ: l.z - 0.15, maxZ: l.z + 0.15, maxY: 5.4 });

  // высота земли: тротуар чуть выше дороги
  const onBlock = (v) => {
    const u = v + half - S, i = Math.floor(u / P), r = u - i * P;
    return i >= 0 && i < N && r >= 0 && r < B;
  };
  const heightAt = (x, z) => (onBlock(x) && onBlock(z) ? CURB : 0);

  // выталкивание круга игрока из прямоугольных коллайдеров и границы района
  const lim = half - 1;
  const resolve = (pos, r) => {
    for (let n = 0; n < colliders.length; n++) {
      const c = colliders[n];
      if (pos.y >= c.maxY || pos.x < c.minX - r || pos.x > c.maxX + r || pos.z < c.minZ - r || pos.z > c.maxZ + r) continue;
      const cx = Math.min(c.maxX, Math.max(c.minX, pos.x)), cz = Math.min(c.maxZ, Math.max(c.minZ, pos.z));
      const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2), k = (r - d) / d;
        pos.x += dx * k; pos.z += dz * k;
      } else { // центр внутри коробки: выходим по ближайшей грани
        const l = pos.x - c.minX, rr = c.maxX - pos.x, t = pos.z - c.minZ, b = c.maxZ - pos.z, m = Math.min(l, rr, t, b);
        if (m === l) pos.x = c.minX - r; else if (m === rr) pos.x = c.maxX + r;
        else if (m === t) pos.z = c.minZ - r; else pos.z = c.maxZ + r;
      }
    }
    pos.x = Math.min(lim, Math.max(-lim, pos.x));
    pos.z = Math.min(lim, Math.max(-lim, pos.z));
  };

  const dispose = () => {
    group.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
    facade.dispose();
  };

  const mid = Math.floor(N / 2);
  return { group, colliders, half, heightAt, resolve, dispose, spawn: { x: sx(mid), z: sx(mid) } };
}
