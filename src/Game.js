import { Player } from './Player.js';
import { Level, WORLD_WIDTH, WORLD_HEIGHT } from './Level.js';
import { Camera } from './Camera.js';
import { WEAPON_TYPES } from './Weapon.js';

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

export const STATE = { TITLE: 'title', PLAYING: 'playing', GAMEOVER: 'gameover', WIN: 'win' };

export class Game {
  constructor(canvas, input) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = input;
    this.state = STATE.TITLE;
    this.score = 0;
    this.bullets = [];
    this.particles = [];
    this.shake = 0;
    this.level = null;
    this.players = [];
    this.camera = new Camera(canvas.width, canvas.height);
    this.frameCount = 0;
    this.touch = null;       // 触屏控制（仅移动端）
    this.viewOffsetY = 0;    // 画面整体上移量（移动端给底部操作带让位）

    // 按键映射：P1
    this.p1Keys = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', jump: 'Space', fire: 'KeyZ' };
    // 按键映射：P2
    this.p2Keys = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', jump: 'KeyG', fire: 'KeyF' };
  }

  start() {
    this.score = 0;
    this.bullets = [];
    this.particles = [];
    this.shake = 0;
    this.level = new Level();
    this.camera = new Camera(this.canvas.width, this.canvas.height);
    const groundY = WORLD_HEIGHT - 40;
    this.players = [
      new Player(80, groundY, 1),
    ];
    this.state = STATE.PLAYING;
  }

  spawnExplosion(x, y, color, count = 12, spread = 4) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * spread + 1;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 1,
        life: 20 + Math.random() * 15,
        maxLife: 35,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  update() {
    this.frameCount++;
    switch (this.state) {
      case STATE.TITLE:
        if (this.input.wasPressed('Enter') || this.input.wasPressed('Space')) this.start();
        break;
      case STATE.PLAYING:
        this.updatePlaying();
        break;
      case STATE.GAMEOVER:
      case STATE.WIN:
        if (this.input.wasPressed('Enter') || this.input.wasPressed('Space')) this.state = STATE.TITLE;
        break;
    }
    this.input.update();
  }

  updatePlaying() {
    const { level, players, bullets, camera } = this;

    // 触屏摇杆 -> 虚拟方向键（必须在玩家读取输入前）
    if (this.touch) this.touch.update();

    // 玩家
    for (const p of players) {
      p.update(this.input, bullets, this.p1Keys, level.platforms, WORLD_WIDTH);
    }

    // 摄像机跟随最前面的玩家（只前进）
    const leading = players.reduce((a, b) => a.x > b.x ? a : b);
    camera.follow(leading, WORLD_WIDTH);

    // 屏幕左边缘把角色往前推，不能往回逃
    for (const p of players) {
      p.x = Math.max(p.x, camera.x + 16);
    }

    // 关卡触发
    level.update(camera.x, camera.width);

    // 子弹
    for (const b of bullets) {
      b.update();
      const bb = b.getBounds();
      if (bb.x > WORLD_WIDTH || bb.x < -50 || bb.y < -100 || bb.y > WORLD_HEIGHT + 100) {
        b.dead = true;
      }
    }

    // 敌人
    for (const e of level.enemies) {
      e.update(level.platforms, players, bullets, WORLD_WIDTH);
    }

    // 道具
    for (const pu of level.powerUps) {
      if (pu.dead) continue;
      for (const p of players) {
        if (rectsOverlap(p.bounds, pu.bounds)) {
          pu.dead = true;
          if (pu.type === 'life') p.lives++;
          else p.pickupWeapon(pu.type);
          this.spawnExplosion(pu.x, pu.y, '#ff0', 8, 2);
        }
      }
    }

    // 碰撞检测：子弹 vs 敌人/玩家
    for (const b of bullets) {
      if (b.dead) continue;
      const bb = b.getBounds();

      if (b.owner === 'player') {
        for (const e of level.enemies) {
          if (e.dead) continue;
          if (rectsOverlap(bb, e.bounds)) {
            b.dead = true;
            e.hit(b.damage);
            this.spawnExplosion(b.x, b.y, '#fc6', 4, 2);
            if (e.dead) {
              this.score += e.score;
              const big = e.type === 'boss';
              this.spawnExplosion(e.x, e.y - e.h / 2, '#f80', big ? 40 : 16, big ? 7 : 4);
              if (big) this.shake = Math.max(this.shake, 14);
            }
          }
        }
      } else {
        for (const p of players) {
          if (rectsOverlap(bb, p.bounds)) {
            b.dead = true;
            p.hit();
          }
        }
      }
    }

    // 敌人直接碰撞玩家
    for (const e of level.enemies) {
      if (e.dead || e.type === 'turret') continue;
      for (const p of players) {
        if (rectsOverlap(e.bounds, p.bounds)) p.hit();
      }
    }

    // 玩家受击反馈（震屏 + 爆炸）
    for (const p of players) {
      if (p.justHit) {
        p.justHit = false;
        this.shake = Math.max(this.shake, 8);
        this.spawnExplosion(p.x, p.y - p.h / 2, '#6cf', 14, 4);
      }
    }

    // 粒子
    for (const pt of this.particles) {
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.2;
      pt.life--;
    }
    this.particles = this.particles.filter(pt => pt.life > 0);

    // 震屏衰减
    if (this.shake > 0.3) this.shake *= 0.85; else this.shake = 0;

    // 清理已死亡对象
    this.bullets = bullets.filter(b => !b.dead);
    level.enemies = level.enemies.filter(e => !e.dead);
    level.powerUps = level.powerUps.filter(pu => !pu.dead);

    // 胜负判断
    const allDead = players.every(p => p.dead);
    if (allDead) this.state = STATE.GAMEOVER;

    // Boss 全灭 = 通关
    const hasBoss = level.spawnQueue.some(s => s.type === 'boss');
    const bossAlive = level.enemies.some(e => e.type === 'boss');
    const bossSpawned = level.spawnQueue.find(s => s.type === 'boss')?.triggered;
    if (hasBoss && bossSpawned && !bossAlive && !allDead) this.state = STATE.WIN;
  }

  draw() {
    const { ctx, canvas, camera, state } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state === STATE.TITLE) { this.drawTitle(); return; }
    if (state === STATE.GAMEOVER) { this.drawOverlay('GAME OVER', '#f44'); return; }
    if (state === STATE.WIN) { this.drawOverlay('YOU WIN!', '#4f4'); return; }

    // 天空铺满画布，不参与上移/震屏
    this.level.drawSky(ctx);

    // 世界整体上移（viewOffsetY）+ 震屏
    ctx.save();
    const shx = this.shake > 0 ? (Math.random() * 2 - 1) * this.shake : 0;
    const shy = this.shake > 0 ? (Math.random() * 2 - 1) * this.shake : 0;
    ctx.translate(shx, shy - this.viewOffsetY);

    this.level.drawMidground(ctx, camera);
    this.level.drawGroundFill(ctx);
    this.level.drawPlatforms(ctx, camera);
    for (const pu of this.level.powerUps) pu.draw(ctx, camera);
    for (const e of this.level.enemies) e.draw(ctx, camera);
    for (const p of this.players) p.draw(ctx, camera);
    for (const b of this.bullets) b.draw(ctx, camera);
    this.drawParticles(ctx, camera);

    ctx.restore();

    // HUD 与触屏控制不抖
    this.drawHUD();
    if (this.touch) this.touch.draw(ctx);
  }

  drawParticles(ctx, camera) {
    for (const pt of this.particles) {
      const sx = pt.x - camera.x;
      const sy = pt.y - camera.y;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(sx - pt.size / 2, sy - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  drawHUD() {
    const { ctx, canvas, players, score } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, canvas.width, 28);

    ctx.fillStyle = '#fff';
    ctx.font = '14px monospace';

    for (const p of players) {
      const x = p.id === 1 ? 10 : canvas.width / 2;
      ctx.fillText(`P${p.id} ${'♥'.repeat(Math.max(0, p.lives))}  [${p.weapon.type}]`, x, 18);
    }

    ctx.textAlign = 'right';
    ctx.fillText(`SCORE: ${score}`, canvas.width - 10, 18);
    ctx.textAlign = 'left';
  }

  drawTitle() {
    const { ctx, canvas } = this;
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#000020');
    grad.addColorStop(1, '#001000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#f00';
    ctx.font = 'bold 64px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('魂斗罗', canvas.width / 2, 160);

    ctx.fillStyle = '#ff0';
    ctx.font = '20px monospace';
    ctx.fillText('CONTRA', canvas.width / 2, 200);

    ctx.fillStyle = '#fff';
    ctx.font = '16px monospace';
    const startHint = this.touch ? '点击屏幕开始' : '按 ENTER 或 SPACE 开始';
    ctx.fillText(startHint, canvas.width / 2, 280);

    ctx.fillStyle = '#aaa';
    ctx.font = '12px monospace';
    if (this.touch) {
      ctx.fillText('左摇杆 移动/瞄准/趴下   右键 跳跃 + 射击', canvas.width / 2, 340);
      ctx.fillText('摇杆下+跳 可穿下平台', canvas.width / 2, 360);
    } else {
      ctx.fillText('↑↓←→ 移动  Space 跳跃  Z 射击', canvas.width / 2, 340);
      ctx.fillText('上+射击=向上射   下=趴下   下+跳=穿下平台', canvas.width / 2, 360);
    }

    ctx.textAlign = 'left';
  }

  drawOverlay(text, color) {
    const { ctx, canvas } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
    ctx.font = 'bold 56px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 - 20);
    ctx.fillStyle = '#fff';
    ctx.font = '18px monospace';
    ctx.fillText(`得分: ${this.score}`, canvas.width / 2, canvas.height / 2 + 30);
    const backHint = this.touch ? '点击屏幕返回标题' : '按 ENTER 返回标题';
    ctx.fillText(backHint, canvas.width / 2, canvas.height / 2 + 60);
    ctx.textAlign = 'left';
  }
}
