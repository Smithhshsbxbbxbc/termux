// Камера от третьего лица
import * as THREE from 'three';

// НАСТРОЙКИ
const INVERT_X = false; 
const INVERT_Y = false; 
const BASE_SENSITIVITY = 0.005; // Вернул близкое к оригиналу значение

export class ThirdPersonCamera {
  constructor(aspect, far, cfg) {
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.2, far);
    this.yaw = Math.PI;
    this.pitch = 0.35;
    this.maxDist = cfg.cameraDistance || 5; // Защита, если cfg пустой
    this.dist = this.maxDist;
    this.lookH = cfg.cameraHeight || 1.5;
  }

  rotate(dx, dy, sens) {
    // Защита от гигантских скачков (если dx или dy приходят как координаты экрана)
    // Ограничиваем максимальный сдвиг за один кадр
    const safeDx = Math.max(-30, Math.min(30, dx));
    const safeDy = Math.max(-30, Math.min(30, dy));

    const moveX = INVERT_X ? -safeDx : safeDx;
    const moveY = INVERT_Y ? -safeDy : safeDy;

    const f = (sens / 50) * BASE_SENSITIVITY;
    
    this.yaw += moveX * f;
    
    // Жесткое ограничение наклона по вертикали (чтобы не смотреть сквозь пол или в небо)
    this.pitch = Math.min(1.2, Math.max(-0.2, this.pitch + moveY * f));
  }

  follow(dt, p, colliders) {
    // Защита от того, что игрок (p) может быть undefined
    if (!p) return;

    const hx = p.x, hy = p.y + this.lookH, hz = p.z;
    const cp = Math.cos(this.pitch);
    const dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp;

    let allowed = this.maxDist;
    const M = 0.3;
    
    // Проверяем столкновения со стенами
    search: for (let t = 0.6; t <= this.maxDist; t += 0.4) {
      const x = hx + dx * t, y = hy + dy * t, z = hz + dz * t;
      if (y < 0.3) { allowed = Math.max(0.8, t - 0.4); break; }
      
      if (colliders && colliders.length > 0) {
        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          if (y < c.maxY && x > c.minX - M && x < c.maxX + M && z > c.minZ - M && z < c.maxZ + M) {
            allowed = Math.max(0.8, t - 0.8);
            break search;
          }
        }
      }
    }
    
    // Плавное приближение
    this.dist = allowed < this.dist ? allowed : this.dist + (allowed - this.dist) * Math.min(1, dt * 3);

    // Устанавливаем позицию камеры (с защитой по Y, чтобы не улететь под пол)
    const camY = Math.max(0.35, hy + dy * this.dist);
    this.camera.position.set(hx + dx * this.dist, camY, hz + dz * this.dist);
    
    // Смотрим на игрока
    this.camera.lookAt(hx, hy, hz);
  }
}
