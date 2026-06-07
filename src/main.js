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

let lastTime = 0;
function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  // 限制最大帧间隔（防止切换标签后大跳）
  if (dt < 100) {
    game.update();
    game.draw();
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
