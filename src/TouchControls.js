// 触屏控制：左侧动态摇杆（8 向）+ 右侧 跳跃/开火 两键，支持多点触控。
// 通过 InputManager.setVirtual 写入与键盘相同的按键码，Player 逻辑无需改动。

const JOY_RADIUS = 60;     // 摇杆最大半径（逻辑像素）
const DEADZONE = 16;       // 死区
const JOY_DEFAULT = { x: 120, y: 360 };  // 未触摸时摇杆默认显示位置

export class TouchControls {
  constructor(canvas, input, logicalW, logicalH) {
    this.canvas = canvas;
    this.input = input;
    this.LW = logicalW;
    this.LH = logicalH;

    this.joy = { id: null, active: false, baseX: JOY_DEFAULT.x, baseY: JOY_DEFAULT.y, x: JOY_DEFAULT.x, y: JOY_DEFAULT.y };

    // 右下角按钮（逻辑坐标）
    this.fireBtn = { id: null, x: logicalW - 80, y: logicalH - 90, r: 46, label: '射' };
    this.jumpBtn = { id: null, x: logicalW - 170, y: logicalH - 60, r: 40, label: '跳' };

    const opts = { passive: false };
    canvas.addEventListener('touchstart', e => this.onStart(e), opts);
    canvas.addEventListener('touchmove', e => this.onMove(e), opts);
    canvas.addEventListener('touchend', e => this.onEnd(e), opts);
    canvas.addEventListener('touchcancel', e => this.onEnd(e), opts);
  }

  // 屏幕坐标 -> 逻辑坐标（自动处理 letterbox 缩放）
  toLogical(touch) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (touch.clientX - r.left) / r.width * this.LW,
      y: (touch.clientY - r.top) / r.height * this.LH,
    };
  }

  inCircle(p, btn) {
    return Math.hypot(p.x - btn.x, p.y - btn.y) <= btn.r * 1.2;
  }

  onStart(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const p = this.toLogical(t);
      // 任意点击都推进菜单（标题 / 结算画面）
      this.input.setVirtual('Enter', true);

      if (this.fireBtn.id === null && this.inCircle(p, this.fireBtn)) {
        this.fireBtn.id = t.identifier;
        this.input.setVirtual('KeyZ', true);
        continue;
      }
      if (this.jumpBtn.id === null && this.inCircle(p, this.jumpBtn)) {
        this.jumpBtn.id = t.identifier;
        this.input.setVirtual('Space', true);
        continue;
      }
      // 左半屏 -> 摇杆（动态原点落在按下处）
      if (p.x < this.LW * 0.5 && !this.joy.active) {
        this.joy.active = true;
        this.joy.id = t.identifier;
        this.joy.baseX = this.joy.x = p.x;
        this.joy.baseY = this.joy.y = p.y;
      }
    }
  }

  onMove(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === this.joy.id) {
        const p = this.toLogical(t);
        this.joy.x = p.x;
        this.joy.y = p.y;
      }
    }
  }

  onEnd(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const id = t.identifier;
      this.input.setVirtual('Enter', false);
      if (id === this.joy.id) {
        this.joy.active = false;
        this.joy.id = null;
        this.joy.baseX = this.joy.x = JOY_DEFAULT.x;
        this.joy.baseY = this.joy.y = JOY_DEFAULT.y;
        this.clearDirections();
      }
      if (id === this.fireBtn.id) { this.fireBtn.id = null; this.input.setVirtual('KeyZ', false); }
      if (id === this.jumpBtn.id) { this.jumpBtn.id = null; this.input.setVirtual('Space', false); }
    }
  }

  clearDirections() {
    this.input.setVirtual('ArrowLeft', false);
    this.input.setVirtual('ArrowRight', false);
    this.input.setVirtual('ArrowUp', false);
    this.input.setVirtual('ArrowDown', false);
  }

  // 每帧把摇杆向量转成 8 向按键（在 Player 读取输入前调用）
  update() {
    let l = false, r = false, u = false, d = false;
    if (this.joy.active) {
      const dx = this.joy.x - this.joy.baseX;
      const dy = this.joy.y - this.joy.baseY;
      if (Math.hypot(dx, dy) > DEADZONE) {
        const m = Math.hypot(dx, dy);
        const nx = dx / m, ny = dy / m;
        if (nx < -0.4) l = true;
        if (nx > 0.4) r = true;
        if (ny < -0.4) u = true;
        if (ny > 0.4) d = true;
      }
    }
    this.input.setVirtual('ArrowLeft', l);
    this.input.setVirtual('ArrowRight', r);
    this.input.setVirtual('ArrowUp', u);
    this.input.setVirtual('ArrowDown', d);
  }

  drawButton(ctx, btn, pressed) {
    ctx.beginPath();
    ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2);
    ctx.fillStyle = pressed ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(btn.label, btn.x, btn.y);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  draw(ctx) {
    ctx.save();
    // 摇杆底盘
    ctx.beginPath();
    ctx.arc(this.joy.baseX, this.joy.baseY, JOY_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.stroke();

    // 摇杆帽（限制在半径内）
    let kx = this.joy.x - this.joy.baseX;
    let ky = this.joy.y - this.joy.baseY;
    const m = Math.hypot(kx, ky);
    if (m > JOY_RADIUS) { kx = kx / m * JOY_RADIUS; ky = ky / m * JOY_RADIUS; }
    ctx.beginPath();
    ctx.arc(this.joy.baseX + kx, this.joy.baseY + ky, 26, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fill();

    this.drawButton(ctx, this.fireBtn, this.fireBtn.id !== null);
    this.drawButton(ctx, this.jumpBtn, this.jumpBtn.id !== null);
    ctx.restore();
  }
}
