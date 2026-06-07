import { Bullet } from './Bullet.js';

export const WEAPON_TYPES = { DEFAULT: 'D', SPREAD: 'S', LASER: 'L', RAPID: 'R' };

const FIRE_RATE = { D: 15, S: 20, R: 6, L: 12 };

export class Weapon {
  constructor(type = WEAPON_TYPES.DEFAULT) {
    this.type = type;
    this.cooldown = 0;
  }

  upgrade(type) { this.type = type; this.cooldown = 0; }

  fire(x, y, dirX, dirY) {
    if (this.cooldown > 0) return [];
    this.cooldown = FIRE_RATE[this.type];
    const bullets = [];

    switch (this.type) {
      case WEAPON_TYPES.SPREAD: {
        const angles = [-0.35, -0.17, 0, 0.17, 0.35];
        for (const a of angles) {
          const cos = Math.cos(a), sin = Math.sin(a);
          const nx = dirX * cos - dirY * sin;
          const ny = dirX * sin + dirY * cos;
          bullets.push(new Bullet(x, y, nx, ny));
        }
        break;
      }
      case WEAPON_TYPES.LASER: {
        const b = new Bullet(x, y, dirX, dirY, 'player', 3);
        b.w = 20; b.h = 3;
        bullets.push(b);
        break;
      }
      case WEAPON_TYPES.RAPID:
      case WEAPON_TYPES.DEFAULT:
      default:
        bullets.push(new Bullet(x, y, dirX, dirY));
        break;
    }
    return bullets;
  }

  update() {
    if (this.cooldown > 0) this.cooldown--;
  }
}
