// Персонаж: low-poly человечек из примитивов, ходьба/бег/прыжок, коллизии. Параметры из config.player.
import * as THREE from 'three';

const lerpAngle = (a, b, t) => {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
};

// Цвет куртки зависит от ника, чтобы разные ники выглядели по-разному
function shirtColor(nick, cfg) {
  if (!cfg.shirtFromNick) return new THREE.Color(cfg.colors.shirt);
  let h = 0;
  for (let i = 0; i < nick.length; i++) h = (h * 31 + nick.charCodeAt(i)) >>> 0;
  return new THREE.Color().setHSL((h % 360) / 360, cfg.shirtSaturation, cfg.shirtLightness);
}

export class Player {
  constructor(nick, cfg, shadows) {
    this.cfg = cfg;
    this.walkSpeed = cfg.walkSpeed;
    this.runSpeed = cfg.runSpeed;
    this.turnRate = cfg.turnRate;
    this.radius = cfg.radius;
    this.pos = new THREE.Vector3();
    this.vel = { x: 0, z: 0 };
    this.vy = 0;
    this.grounded = true;
    this.yaw = 0;
    this.phase = 0;
    this.amp = 0;
    this._mats = [];
    this.group = new THREE.Group();
    this._build(nick, shadows);
  }

  _mat(color) {
    const m = new THREE.MeshLambertMaterial({ color });
    this._mats.push(m);
    return m;
  }

  _build(nick, shadows) {
    const c = this.cfg.colors;
    const skin = this._mat(c.skin), shirt = this._mat(shirtColor(nick, this.cfg)),
      pants = this._mat(c.pants), shoe = this._mat(c.shoe), hair = this._mat(c.hair);
    const mesh = (geo, mat, x, y, z, parent) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = shadows;
      (parent || this.group).add(m);
      return m;
    };
    mesh(new THREE.BoxGeometry(0.52, 0.7, 0.3), shirt, 0, 1.13, 0);
    mesh(new THREE.SphereGeometry(0.18, 10, 8), skin, 0, 1.64, 0);
    mesh(new THREE.BoxGeometry(0.34, 0.12, 0.34), hair, 0, 1.78, -0.01);
    // конечности вращаются вокруг плеча/бедра: геометрию сдвигаем вниз от точки вращения
    const limb = (w, h, d, mat, x, y) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(0, -h / 2, 0);
      return mesh(g, mat, x, y, 0);
    };
    this.armL = limb(0.14, 0.62, 0.14, shirt, -0.35, 1.43);
    this.armR = limb(0.14, 0.62, 0.14, shirt, 0.35, 1.43);
    this.legL = limb(0.19, 0.78, 0.2, pants, -0.13, 0.78);
    this.legR = limb(0.19, 0.78, 0.2, pants, 0.13, 0.78);
    mesh(new THREE.BoxGeometry(0.2, 0.08, 0.26), shoe, -0.13, 0.04, 0.03);
    mesh(new THREE.BoxGeometry(0.2, 0.08, 0.26), shoe, 0.13, 0.04, 0.03);
  }

  setPosition(x, z, world) {
    this.pos.set(x, world.heightAt(x, z), z);
    this.group.position.copy(this.pos);
  }

  // mv: {x,y,mag}, camYaw: поворот камеры, world: {resolve, heightAt}
  update(dt, mv, running, wantJump, camYaw, world) {
    const mag = Math.min(1, mv.mag);
    let tx = 0, tz = 0;
    if (mag > 0.05) {
      // направление относительно камеры: вперёд = от камеры к игроку
      const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
      const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
      let dx = fx * mv.y + rx * mv.x, dz = fz * mv.y + rz * mv.x;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      const sp = running ? this.runSpeed : this.walkSpeed * Math.max(0.5, mag);
      tx = dx * sp; tz = dz * sp;
      this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-this.turnRate * dt));
    }
    // плавный разгон и торможение
    const k = 1 - Math.exp(-this.cfg.acceleration * dt);
    this.vel.x += (tx - this.vel.x) * k;
    this.vel.z += (tz - this.vel.z) * k;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    world.resolve(this.pos, this.radius);

    // вертикаль: прыжок, гравитация, ступенька тротуара
    const gh = world.heightAt(this.pos.x, this.pos.z);
    if (this.grounded && wantJump) { this.vy = this.cfg.jumpSpeed; this.grounded = false; }
    if (this.grounded) {
      this.pos.y += (gh - this.pos.y) * Math.min(1, dt * 20);
      if (this.pos.y > gh + 0.05) this.grounded = false;
    }
    if (!this.grounded) {
      this.vy -= this.cfg.gravity * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= gh) { this.pos.y = gh; this.vy = 0; this.grounded = true; }
    }

    // анимация шага
    const speed = Math.hypot(this.vel.x, this.vel.z);
    this.phase += speed * dt * 1.7;
    const target = this.grounded ? Math.min(1, speed / this.runSpeed) * 0.95 + (speed > 0.2 ? 0.1 : 0) : 0.3;
    this.amp += (target - this.amp) * Math.min(1, dt * 10);
    const s = Math.sin(this.phase) * this.amp;
    this.legL.rotation.x = s;
    this.legR.rotation.x = -s;
    this.armL.rotation.x = -s * 0.8;
    this.armR.rotation.x = s * 0.8;

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
  }

  dispose() {
    this.group.traverse((o) => o.geometry && o.geometry.dispose());
    this._mats.forEach((m) => m.dispose());
  }
}
