import { Game } from './Game.js';
import { InputManager } from './InputManager.js';
import { TouchControls } from './TouchControls.js';

const LOGICAL_W = 800, LOGICAL_H = 480;

const canvas = document.getElementById('gameCanvas');
canvas.width = LOGICAL_W;
canvas.height = LOGICAL_H;

// 逻辑分辨率固定 800x480，用 CSS 等比缩放铺满屏幕（letterbox），手机填充率友好
function resize() {
  const winR = window.innerWidth / window.innerHeight;
  const gameR = LOGICAL_W / LOGICAL_H;
  let w, h;
  if (winR > gameR) { h = window.innerHeight; w = h * gameR; }
  else { w = window.innerWidth; h = w / gameR; }
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();

const input = new InputManager();
const game = new Game(canvas, input);

// 触屏设备：挂接虚拟摇杆 + 按钮
const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) {
  game.touch = new TouchControls(canvas, input, LOGICAL_W, LOGICAL_H);
  game.viewOffsetY = 100; // 把画面整体上移，给底部摇杆/按钮腾出不挡视线的操作带
}

// 首次交互时尝试全屏 + 锁定横屏（iOS Safari 不支持锁定，靠 CSS 提示兜底）
function goFullscreenLandscape() {
  const el = document.documentElement;
  if (el.requestFullscreen) {
    el.requestFullscreen().then(() => {
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    }).catch(() => {});
  }
  window.removeEventListener('pointerdown', goFullscreenLandscape);
}
if (isTouch) window.addEventListener('pointerdown', goFullscreenLandscape);

// 固定步长循环：模拟恒定 60 次/秒，与显示器刷新率（60/90/120/144Hz）解耦，
// 保证手机高刷屏不会变速。绘制每帧一次。
const STEP = 1000 / 60;
let last = performance.now();
let acc = 0;
function loop(now) {
  let frame = now - last;
  last = now;
  if (frame > 250) frame = 250; // 切后台回来防止追帧雪崩
  acc += frame;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    game.update();
    acc -= STEP;
    steps++;
  }
  game.draw();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
