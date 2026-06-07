export class InputManager {
  constructor() {
    this.keys = {};
    this.justPressed = {};
    this._prevKeys = {};

    window.addEventListener('keydown', e => {
      if (!this.keys[e.code]) this.justPressed[e.code] = true;
      this.keys[e.code] = true;
      e.preventDefault();
    });
    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
    });
  }

  isDown(code) { return !!this.keys[code]; }
  wasPressed(code) { return !!this.justPressed[code]; }

  // 供触屏控制写入虚拟按键，与键盘共用同一套 keys/justPressed 语义
  setVirtual(code, down) {
    if (down) {
      if (!this.keys[code]) this.justPressed[code] = true;
      this.keys[code] = true;
    } else {
      this.keys[code] = false;
    }
  }

  update() {
    this.justPressed = {};
  }
}
