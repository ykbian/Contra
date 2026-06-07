import { Enemy } from './Enemy.js';
import { WEAPON_TYPES } from './Weapon.js';

export const WORLD_WIDTH = 4800;
export const WORLD_HEIGHT = 480;

export class PowerUp {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.type = type; // weapon type letter or 'life'
    this.w = 20;
    this.h = 20;
    this.dead = false;
    this.bob = 0;
  }

  get bounds() {
    return { x: this.x - this.w / 2, y: this.y - this.w / 2, w: this.w, h: this.h };
  }

  update() { this.bob = (this.bob + 0.08) % (Math.PI * 2); }

  draw(ctx, camera) {
    if (this.dead) return;
    const sx = this.x - camera.x;
    const sy = this.y - camera.y + Math.sin(this.bob) * 4;
    ctx.fillStyle = '#ff0';
    ctx.fillRect(sx - 10, sy - 10, 20, 20);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.type, sx, sy + 5);
    ctx.textAlign = 'left';
  }
}

export class Level {
  constructor() {
    this.platforms = [];
    this.enemies = [];
    this.powerUps = [];
    this.spawnQueue = [];   // {x, type, triggered: false}
    this.build();
  }

  build() {
    const W = WORLD_WIDTH;
    const groundY = WORLD_HEIGHT - 40;

    // 地面
    this.platforms.push({ x: 0, y: groundY, w: W, h: 40 });

    // 平台群
    const platformDefs = [
      [300, groundY - 80,  120], [500, groundY - 140, 100],
      [700, groundY - 80,  120], [900, groundY - 160, 140],
      [1100, groundY - 80, 100], [1300, groundY - 120, 120],
      [1600, groundY - 100,140], [1900, groundY - 160, 100],
      [2200, groundY - 80, 120], [2400, groundY - 140, 100],
      [2700, groundY - 80, 160], [3000, groundY - 120, 120],
      [3300, groundY - 160,100], [3600, groundY - 80,  140],
      [3900, groundY - 120,120], [4200, groundY - 80,  100],
    ];
    for (const [x, y, w] of platformDefs) {
      this.platforms.push({ x, y, w, h: 16 });
    }

    // 敌人出生点（延迟触发）
    const gY = groundY;
    const enemyDefs = [
      [600, gY, 'grunt'],   [800, gY, 'grunt'],   [1000, gY, 'turret'],
      [1200, gY, 'grunt'],  [1400, gY, 'grunt'],  [1500, gY - 80, 'grunt'],
      [1800, gY, 'turret'], [2000, gY, 'grunt'],  [2200, gY, 'grunt'],
      [2500, gY, 'grunt'],  [2700, gY, 'turret'], [2900, gY, 'grunt'],
      [3200, gY, 'grunt'],  [3400, gY, 'turret'], [3600, gY, 'grunt'],
      [3800, gY, 'grunt'],  [4000, gY, 'turret'], [4200, gY, 'grunt'],
      [4500, gY - 20, 'boss'],
    ];
    for (const [x, y, type] of enemyDefs) {
      this.spawnQueue.push({ x, y, type, triggered: false });
    }

    // 道具
    const powerUpDefs = [
      [400,  groundY - 30, WEAPON_TYPES.SPREAD],
      [1050, groundY - 30, WEAPON_TYPES.RAPID],
      [2100, groundY - 30, WEAPON_TYPES.LASER],
      [3100, groundY - 30, WEAPON_TYPES.SPREAD],
      [4000, groundY - 30, 'life'],
    ];
    for (const [x, y, type] of powerUpDefs) {
      this.powerUps.push(new PowerUp(x, y, type));
    }
  }

  update(cameraX, viewWidth) {
    // 在摄像机前方触发敌人
    const triggerX = cameraX + viewWidth + 100;
    for (const s of this.spawnQueue) {
      if (!s.triggered && s.x < triggerX) {
        s.triggered = true;
        this.enemies.push(new Enemy(s.x, s.y, s.type));
      }
    }

    for (const pu of this.powerUps) pu.update();
  }

  // 天空：铺满整个画布，不受上移偏移影响（在 translate 之外绘制）
  drawSky(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
    grad.addColorStop(0, '#0a0a2a');
    grad.addColorStop(1, '#1a1a3a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  // 远景山脉（视差），在 translate 之内绘制，跟随地面一起上移
  drawMidground(ctx, camera) {
    ctx.fillStyle = '#1a2a1a';
    const px = -camera.x * 0.3;
    for (let i = 0; i < 20; i++) {
      const mx = ((px + i * 280) % (ctx.canvas.width + 300)) - 50;
      const mh = 100 + (i % 3) * 60;
      ctx.beginPath();
      ctx.moveTo(mx, WORLD_HEIGHT - 40);
      ctx.lineTo(mx + 140, WORLD_HEIGHT - 40 - mh);
      ctx.lineTo(mx + 280, WORLD_HEIGHT - 40);
      ctx.fill();
    }
  }

  // 地面向下延伸填充：画面上移后，地面下方会露出空隙，用纯色补满
  drawGroundFill(ctx) {
    const groundTop = WORLD_HEIGHT - 40;
    ctx.fillStyle = '#2e4a2e';
    // 多填一截，确保画面上移后底部不露天空
    ctx.fillRect(0, groundTop, ctx.canvas.width, ctx.canvas.height + 300);
  }

  drawPlatforms(ctx, camera) {
    ctx.fillStyle = '#3a5a3a';
    for (const p of this.platforms) {
      if (!camera.isVisible(p.x, p.y, p.w, p.h)) continue;
      const sx = p.x - camera.x;
      const sy = p.y - camera.y;
      ctx.fillRect(sx, sy, p.w, p.h);
      ctx.fillStyle = '#4a7a4a';
      ctx.fillRect(sx, sy, p.w, 4);
      ctx.fillStyle = '#3a5a3a';
    }
  }
}
