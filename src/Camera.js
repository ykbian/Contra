export class Camera {
  constructor(width, height) {
    this.x = 0;
    this.y = 0;
    this.width = width;
    this.height = height;
  }

  follow(target, worldWidth) {
    let nx = target.x - this.width / 2;
    nx = Math.max(0, Math.min(nx, worldWidth - this.width));
    // 只前进不后退：屏幕左边缘会把角色往前推，不能往回逃
    this.x = Math.max(this.x, nx);
  }

  toScreen(worldX, worldY) {
    return { x: worldX - this.x, y: worldY - this.y };
  }

  isVisible(x, y, w = 0, h = 0) {
    return x + w > this.x && x < this.x + this.width &&
           y + h > this.y && y < this.y + this.height;
  }
}
