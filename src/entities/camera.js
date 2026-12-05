// Камера от третьего лица: орбита вокруг игрока, свайп вращает, стены не заслоняют обзор.
// Все параметры из config.camera.
import * as THREE from 'three';

export class ThirdPersonCamera {
  constructor(aspect, far, cfg) {
    this.cfg = cfg;
    this.camera = new THREE.PerspectiveCamera(cfg.fov, aspect, cfg.near, far);
    this.yaw = Math.PI;      // камера сзади игрока, смотрящего в +Z
    this.pitch = cfg.startPitch;
    this.maxDist = cfg.distance;
    this.dist = cfg.distance;
    this.lookH = cfg.height;
  }

  // dx, dy: пиксели свайпа; sens: 10..100 из настроек
  rotate(dx, dy, sens) {
    const f = (sens / 50) * this.cfg.rotateSpeed;
    this.yaw += dx * f;
    this.pitch = Math.min(this.cfg.maxPitch, Math.max(this.cfg.minPitch, this.pitch + dy * f));
  }

  follow(dt, p, colliders) {
    const hx = p.x, hy = p.y + this.lookH, hz = p.z;
    const cp = Math.cos(this.pitch);
    const dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp;

    // ищем ближайшую точку луча внутри здания и подтягиваем камеру к игроку
    let allowed = this.maxDist;
    const M = this.cfg.collisionMargin;
    search: for (let t = 0.6; t <= this.maxDist; t += 0.4) {
      const x = hx + dx * t, y = hy + dy * t, z = hz + dz * t;
      if (y < 0.3) { allowed = Math.max(0.8, t - 0.4); break; }
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (y < c.maxY && x > c.minX - M && x < c.maxX + M && z > c.minZ - M && z < c.maxZ + M) {
          allowed = Math.max(0.8, t - 0.8);
          break search;
        }
      }
    }
    // приближаемся мгновенно, отдаляемся плавно
    this.dist = allowed < this.dist ? allowed : this.dist + (allowed - this.dist) * Math.min(1, dt * this.cfg.zoomSmooth);

    this.camera.position.set(hx + dx * this.dist, Math.max(0.35, hy + dy * this.dist), hz + dz * this.dist);
    this.camera.lookAt(hx, hy, hz);
  }
}
