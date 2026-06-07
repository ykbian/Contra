export const BULLET_SPEED = 12;

export class Bullet {
  constructor(x, y, dx, dy, owner = 'player', damage = 1, speed = BULLET_SPEED) {
    this.x = x;
    this.y = y;
    this.dx = dx * speed;
    this.dy = dy * speed;
    this.owner = owner; // 'player' | 'enemy'
    this.damage = damage;
    this.dead = false;
    this.w = 6;
    this.h = 4;
  }

  update() {
    this.x += this.dx;
    this.y += this.dy;
  }

  draw(ctx, camera) {
    const sx = this.x - camera.x;
    const sy = this.y - camera.y;
    ctx.fillStyle = this.owner === 'player' ? '#ff0' : '#f80';
    ctx.fillRect(sx - this.w / 2, sy - this.h / 2, this.w, this.h);
  }

  getBounds() {
    return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
  }
}
