// Камера от третьего лица: орбита вокруг игрока, свайп вращает, стены не заслоняют обзор.
import * as THREE from 'three';

// ==========================================
// НАСТРОЙКИ УПРАВЛЕНИЯ (МЕНЯЙТЕ ЗДЕСЬ)
// ==========================================
const INVERT_X = false; // true = инвертировать горизонталь (влево/вправо)
const INVERT_Y = false; // true = инвертировать вертикаль (вверх/вниз)
const BASE_SENSITIVITY = 0.0025; // Было 0.0045. Уменьшили, чтобы на телефоне не крутилось слишком быстро.
// ==========================================

export class ThirdPersonCamera {
  constructor(aspect, far, cfg) {
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.2, far);
    this.yaw = Math.PI;      // камера сзади игрока, смотрящего в +Z
    this.pitch = 0.35;
    this.maxDist = cfg.cameraDistance;
    this.dist = cfg.cameraDistance;
    this.lookH = cfg.cameraHeight;
  }

  // dx, dy: пиксели свайпа; sens: 10..100 из настроек
  rotate(dx, dy, sens) {
    // Применяем инверсию, если она включена в настройках
    const moveX = INVERT_X ? -dx : dx;
    const moveY = INVERT_Y ? -dy : dy;

    const f = (sens / 50) * BASE_SENSITIVITY;
    
    this.yaw += moveX * f;
    
    // Ограничиваем наклон камеры (чтобы не смотреть сквозь пол или не переворачиваться)
    this.pitch = Math.min(1.2, Math.max(-0.12, this.pitch + moveY * f));
  }

  follow(dt, p, colliders) {
    const hx = p.x, hy = p.y + this.lookH, hz = p.z;
    const cp = Math.cos(this.pitch);
    const dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp;

    // ищем ближайшую точку луча внутри здания и подтягиваем камеру к игроку
    let allowed = this.maxDist;
    const M = 0.3;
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
    this.dist = allowed < this.dist ? allowed : this.dist + (allowed - this.dist) * Math.min(1, dt * 3);

    this.camera.position.set(hx + dx * this.dist, Math.max(0.35, hy + dy * this.dist), hz + dz * this.dist);
    this.camera.lookAt(hx, hy, hz);
  }
}
