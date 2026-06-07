import { Bullet } from './Bullet.js';

const GRAVITY = 0.5;
const ENEMY_BULLET_SPEED = 5;  // 敌人子弹比玩家(12)慢不少，留出反应时间

export class Enemy {
  constructor(x, y, type = 'grunt') {
    this.x = x;
    this.y = y;
    this.type = type;
    this.dead = false;
    this.hp = type === 'boss' ? 30 : type === 'turret' ? 5 : 2;
    this.vx = type === 'grunt' ? -1.5 : 0;
    this.vy = 0;
    this.w = type === 'boss' ? 48 : 20;
    this.h = type === 'boss' ? 48 : 24;
    this.onGround = false;
    this.fireTimer = Math.floor(Math.random() * 90);
    this.fireRate = type === 'boss' ? 40 : type === 'turret' ? 60 : 90;
    this.score = type === 'boss' ? 5000 : type === 'turret' ? 500 : 100;
    this.animFrame = 0;
    this.animTimer = 0;
    this.hitFlash = 0;
  }

  get bounds() {
    return { x: this.x - this.w / 2, y: this.y - this.h, w: this.w, h: this.h };
  }

  hit(damage = 1) {
    this.hp -= damage;
    this.hitFlash = 4;
    if (this.hp <= 0) this.dead = true;
  }

  update(platforms, players, bullets, worldWidth) {
    if (this.dead) return;

    if (this.type === 'grunt') {
      this.vy = Math.min(this.vy + GRAVITY, 12);
      this.x += this.vx;
      this.y += this.vy;
      this.resolveGround(platforms);

      // 碰壁反向
      if (this.x <= this.w / 2 || this.x >= worldWidth - this.w / 2) this.vx *= -1;
    }

    // 开火
    this.fireTimer++;
    if (this.fireTimer >= this.fireRate) {
      this.fireTimer = 0;
      this.shootAt(players, bullets);
    }

    // 动画
    this.animTimer++;
    if (this.animTimer >= 10) { this.animTimer = 0; this.animFrame = (this.animFrame + 1) % 2; }
    if (this.hitFlash > 0) this.hitFlash--;
  }

  resolveGround(platforms) {
    const b = this.bounds;
    this.onGround = false;
    for (const p of platforms) {
      if (this.vy >= 0 &&
          b.x < p.x + p.w && b.x + b.w > p.x &&
          b.y + b.h >= p.y && b.y + b.h <= p.y + p.h + this.vy + 2) {
        this.y = p.y;
        this.vy = 0;
        this.onGround = true;
      }
    }
  }

  shootAt(players, bullets) {
    // 选最近的活着的玩家，只用来决定"朝哪一侧 / 哪个 45°"，不做连续追踪
    let target = null;
    let minDist = Infinity;
    for (const p of players) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      if (d < minDist) { minDist = d; target = p; }
    }
    if (!target) return;

    // 子弹从"站立胸口"高度射出 —— 比趴下判定框高，所以趴下能从水平弹下方钻过
    const chestY = this.y - this.h * 0.8;
    const dir = target.x >= this.x ? 1 : -1;

    switch (this.type) {
      case 'grunt':
        // 步兵：永远只打水平方向（朝玩家所在的一侧），可被趴下躲掉
        bullets.push(new Bullet(this.x, chestY, dir, 0, 'enemy', 1, ENEMY_BULLET_SPEED));
        break;

      case 'turret': {
        // 炮台：朝玩家方向，但吸附到 8 个固定方向（水平 / 45° / 垂直），不平滑追踪
        const aimX = target.x - this.x;
        const aimY = (target.y - 14) - chestY; // 瞄准站立躯干
        const snapped = Math.round(Math.atan2(aimY, aimX) / (Math.PI / 4)) * (Math.PI / 4);
        bullets.push(new Bullet(this.x, chestY, Math.cos(snapped), Math.sin(snapped), 'enemy', 1, ENEMY_BULLET_SPEED));
        break;
      }

      case 'boss':
        // Boss：固定的三方向扇形（水平 + 上下 45°），只挑朝向的一侧，不追踪角度
        for (const a of [-Math.PI / 4, 0, Math.PI / 4]) {
          bullets.push(new Bullet(this.x, chestY, dir * Math.cos(a), Math.sin(a), 'enemy', 1, ENEMY_BULLET_SPEED));
        }
        break;
    }
  }

  draw(ctx, camera) {
    if (this.dead) return;
    const sx = this.x - camera.x;
    const sy = this.y - camera.y;

    ctx.save();
    ctx.translate(sx, sy);

    const colors = { grunt: '#e44', turret: '#a62', boss: '#800' };
    ctx.fillStyle = this.hitFlash > 0 ? '#fff' : (colors[this.type] || '#e44');
    ctx.fillRect(-this.w / 2, -this.h, this.w, this.h);

    // 头（grunt/boss）
    if (this.type !== 'turret') {
      ctx.fillStyle = '#ca9';
      ctx.fillRect(-6, -this.h - 8, 12, 10);
    }

    // 炮管（turret）
    if (this.type === 'turret') {
      ctx.fillStyle = '#555';
      ctx.fillRect(-16, -this.h / 2 - 2, 16, 4);
    }

    // HP 条（boss）
    if (this.type === 'boss') {
      ctx.fillStyle = '#400';
      ctx.fillRect(-24, -this.h - 14, 48, 6);
      ctx.fillStyle = '#f00';
      ctx.fillRect(-24, -this.h - 14, 48 * (this.hp / 30), 6);
    }

    ctx.restore();
  }
}
