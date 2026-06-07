import { Weapon, WEAPON_TYPES } from './Weapon.js';

const GRAVITY = 0.5;
const JUMP_FORCE = -11;
const MOVE_SPEED = 4;
const MAX_FALL = 12;

export class Player {
  constructor(x, y, id = 1) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.w = 20;
    this.h = 28;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.prone = false;       // 趴下
    this.facing = 1;          // 1=右 -1=左
    this.aimY = 0;            // -1=上 0=平 1=下(仅空中)
    this.lives = 3;
    this.dead = false;
    this.invincible = 0;      // 无敌帧数
    this.dropTimer = 0;       // 穿下平台的忽略碰撞帧数
    this.weapon = new Weapon(WEAPON_TYPES.DEFAULT);
    this.color = id === 1 ? '#4af' : '#f84';
    this.animFrame = 0;
    this.animTimer = 0;
  }

  get bounds() {
    const h = this.prone ? 12 : this.h;  // 趴下贴地，可从水平子弹下方钻过
    return { x: this.x - this.w / 2, y: this.y - h, w: this.w, h };
  }

  handleInput(input, bullets, keys) {
    const { left, right, up, down, jump, fire } = keys;

    // 水平移动
    if (!this.prone) {
      if (input.isDown(left))       { this.vx = -MOVE_SPEED; this.facing = -1; }
      else if (input.isDown(right)) { this.vx = MOVE_SPEED;  this.facing = 1; }
      else                          { this.vx = 0; }
    } else {
      this.vx = 0;
    }

    // 瞄准方向
    if (input.isDown(up))        this.aimY = -1;
    else if (input.isDown(down)) this.aimY = this.onGround ? 0 : 1;
    else                         this.aimY = 0;

    // 趴下（仅地面）
    this.prone = this.onGround && input.isDown(down);

    // 跳跃 / 下穿平台
    if (input.wasPressed(jump) && this.onGround) {
      if (input.isDown(down)) {
        // 下+跳：从单向薄平台穿下去（落到地面则无效）
        this.dropTimer = 8;
        this.vy = 2;
        this.onGround = false;
      } else {
        this.vy = JUMP_FORCE;
        this.onGround = false;
      }
    }

    // 射击
    this.weapon.update();
    if (input.isDown(fire)) {
      let dx = this.facing, dy = this.aimY;
      if (dy !== 0 && dx !== 0) { /* 斜射 */ }
      else if (dy !== 0) dx = 0;
      const len = Math.hypot(dx, dy) || 1;
      const fired = this.weapon.fire(this.x, this.y - (this.prone ? 7 : 14), dx / len, dy / len);
      bullets.push(...fired);
    }
  }

  applyGravity() {
    this.vy = Math.min(this.vy + GRAVITY, MAX_FALL);
  }

  applyVelocity() {
    this.x += this.vx;
    this.y += this.vy;
  }

  resolveGround(platforms) {
    const b = this.bounds;
    this.onGround = false;
    for (const p of platforms) {
      // 穿下平台期间忽略薄平台（h<=16），但永远不忽略实心地面
      if (this.dropTimer > 0 && p.h <= 16) continue;
      if (this.vy >= 0 &&
          b.x < p.x + p.w && b.x + b.w > p.x &&
          b.y + b.h >= p.y && b.y + b.h <= p.y + p.h + this.vy + 2) {
        this.y = p.y;
        this.vy = 0;
        this.onGround = true;
      }
    }
  }

  hit() {
    if (this.invincible > 0) return;
    this.lives--;
    this.invincible = 120;
    this.justHit = true; // 供 Game 触发震屏/爆炸，读取后清除
    this.weapon.upgrade(WEAPON_TYPES.DEFAULT); // 死亡掉武器，退回默认手枪
    if (this.lives <= 0) this.dead = true;
  }

  pickupWeapon(type) {
    this.weapon.upgrade(type);
  }

  update(input, bullets, keys, platforms, worldWidth) {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible--;
    if (this.dropTimer > 0) this.dropTimer--;

    this.handleInput(input, bullets, keys);
    this.applyGravity();
    this.applyVelocity();
    this.resolveGround(platforms);

    // 世界边界
    this.x = Math.max(this.w / 2, Math.min(this.x, worldWidth - this.w / 2));

    // 掉出屏幕
    if (this.y > 800) this.hit();

    // 动画
    this.animTimer++;
    if (this.animTimer >= 8) { this.animTimer = 0; this.animFrame = (this.animFrame + 1) % 4; }
  }

  draw(ctx, camera) {
    if (this.dead) return;
    if (this.invincible > 0 && Math.floor(this.invincible / 6) % 2 === 0) return;

    const sx = this.x - camera.x;
    const sy = this.y - camera.y;

    ctx.save();
    ctx.translate(sx, sy);

    const h = this.prone ? 12 : this.h;
    const bodyY = -h;

    // 身体
    ctx.fillStyle = this.color;
    ctx.fillRect(-this.w / 2, bodyY, this.w, h);

    // 头
    if (!this.prone) {
      ctx.fillStyle = '#fdb';
      ctx.fillRect(-7, bodyY - 10, 14, 12);
    }

    // 枪
    ctx.fillStyle = '#888';
    if (this.prone) {
      ctx.fillRect(this.facing * 5, bodyY + 4, this.facing * 14, 4);
    } else {
      if (this.aimY === -1) {
        ctx.fillRect(-2, bodyY - 20, 4, 14);
      } else {
        ctx.fillRect(this.facing * 5, bodyY + 8, this.facing * 14, 4);
      }
    }

    // 武器类型标记
    ctx.fillStyle = '#fff';
    ctx.font = '8px monospace';
    ctx.fillText(this.weapon.type, -4, bodyY - 12);

    ctx.restore();
  }
}
