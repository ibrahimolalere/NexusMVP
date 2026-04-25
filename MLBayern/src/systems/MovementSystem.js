export class MovementSystem {
  constructor({ domElement }) {
    this.domElement = domElement;
    this.enabled = true;

    this.keys = { forward: false, back: false, left: false, right: false };
    this.touchMove = { forward: false, back: false, left: false, right: false };

    this.#bindEvents();
  }

  #bindEvents() {
    const isTypingTarget = (event) => {
      const el = event.target;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
    };

    const keyToDirection = {
      arrowup: 'forward',
      arrowdown: 'back',
      arrowleft: 'left',
      arrowright: 'right',
      w: 'forward',
      s: 'back',
      a: 'left',
      d: 'right'
    };

    this.onKeyDown = (event) => {
      if (isTypingTarget(event)) return;
      const key = event.key.toLowerCase();
      const direction = keyToDirection[key];
      if (direction) {
        event.preventDefault();
        this.keys[direction] = true;
      }
    };

    this.onKeyUp = (event) => {
      if (isTypingTarget(event)) return;
      const key = event.key.toLowerCase();
      const direction = keyToDirection[key];
      if (direction) {
        event.preventDefault();
        this.keys[direction] = false;
      }
    };

    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
  }

  bindTouchButtons(buttonMap) {
    this.touchHandlers = [];

    Object.entries(buttonMap).forEach(([direction, button]) => {
      const down = (event) => {
        event.preventDefault();
        this.touchMove[direction] = true;
      };
      const up = (event) => {
        event.preventDefault();
        this.touchMove[direction] = false;
      };

      button.addEventListener('touchstart', down, { passive: false });
      button.addEventListener('touchend', up, { passive: false });
      button.addEventListener('touchcancel', up, { passive: false });

      this.touchHandlers.push({ button, down, up });
    });
  }

  getInputVector() {
    if (!this.enabled) return { x: 0, z: 0 };
    const z = (this.keys.forward || this.touchMove.forward ? 1 : 0) - (this.keys.back || this.touchMove.back ? 1 : 0);
    const x = (this.keys.right || this.touchMove.right ? 1 : 0) - (this.keys.left || this.touchMove.left ? 1 : 0);
    return { x, z };
  }

  disable() {
    this.enabled = false;
    Object.keys(this.keys).forEach((key) => { this.keys[key] = false; });
    Object.keys(this.touchMove).forEach((key) => { this.touchMove[key] = false; });
  }

  enable() {
    this.enabled = true;
  }

  dispose() {
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);

    if (!this.touchHandlers) return;

    this.touchHandlers.forEach(({ button, down, up }) => {
      button.removeEventListener('touchstart', down);
      button.removeEventListener('touchend', up);
      button.removeEventListener('touchcancel', up);
    });
  }
}
