import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import * as THREE from 'three';

/**
 * First-person movement: PointerLockControls on desktop, touch D-pad + drag on mobile.
 * Call update(delta) each frame. Lock/unlock is managed internally.
 */
export class MovementSystem {
  #controls;
  #keys = { forward: false, back: false, left: false, right: false };
  #touch = { forward: false, back: false, left: false, right: false };
  #isMobile = window.matchMedia('(pointer: coarse)').matches;
  #touchStartX = 0;
  #touchStartY = 0;
  #yaw = 0;   // mobile camera rotation around Y
  #pitch = 0;
  #camera;
  #enabled = true;

  constructor(camera, canvas) {
    this.#camera = camera;

    if (!this.#isMobile) {
      this.#controls = new PointerLockControls(camera, canvas);
      canvas.addEventListener('click', () => {
        if (this.#enabled) this.#controls.lock();
      });
      this.#controls.addEventListener('unlock', () => {
        // brief grace period before re-locking
      });
    } else {
      // Mobile: extract initial yaw from camera
      this.#yaw = camera.rotation.y;
      this.#pitch = camera.rotation.x;
      this.#bindTouchLook(canvas);
    }

    this.#bindKeys();
  }

  #bindKeys() {
    const MAP = { w: 'forward', arrowup: 'forward', s: 'back', arrowdown: 'back',
                  a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };

    const skip = (e) => {
      const t = e.target?.tagName;
      return t === 'INPUT' || t === 'TEXTAREA' || e.target?.isContentEditable;
    };

    document.addEventListener('keydown', (e) => {
      if (skip(e)) return;
      const dir = MAP[e.key.toLowerCase()];
      if (dir) { e.preventDefault(); this.#keys[dir] = true; }
    });

    document.addEventListener('keyup', (e) => {
      if (skip(e)) return;
      const dir = MAP[e.key.toLowerCase()];
      if (dir) { e.preventDefault(); this.#keys[dir] = false; }
    });
  }

  #bindTouchLook(canvas) {
    canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        this.#touchStartX = e.touches[0].clientX;
        this.#touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - this.#touchStartX;
      const dy = e.touches[0].clientY - this.#touchStartY;
      this.#touchStartX = e.touches[0].clientX;
      this.#touchStartY = e.touches[0].clientY;
      this.#yaw   -= dx * 0.003;
      this.#pitch -= dy * 0.003;
      this.#pitch  = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, this.#pitch));
    }, { passive: true });
  }

  /** Bind the on-screen D-pad buttons (called from App.js after DOM is ready). */
  bindTouchButtons(buttonMap) {
    Object.entries(buttonMap).forEach(([dir, btn]) => {
      const down = (e) => { e.preventDefault(); this.#touch[dir] = true; };
      const up   = (e) => { e.preventDefault(); this.#touch[dir] = false; };
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend',   up,   { passive: false });
      btn.addEventListener('touchcancel',up,   { passive: false });
    });
  }

  /**
   * Move camera. Must be called each frame.
   * @param {number} delta - seconds since last frame
   * @param {number} [speed=5]
   */
  update(delta, speed = 5) {
    if (!this.#enabled) return;

    const fwd = (this.#keys.forward || this.#touch.forward ? 1 : 0)
              - (this.#keys.back    || this.#touch.back    ? 1 : 0);
    const right = (this.#keys.right || this.#touch.right ? 1 : 0)
                - (this.#keys.left  || this.#touch.left  ? 1 : 0);

    if (this.#isMobile) {
      // Apply yaw/pitch manually on mobile
      this.#camera.rotation.order = 'YXZ';
      this.#camera.rotation.y = this.#yaw;
      this.#camera.rotation.x = this.#pitch;
      // Move in camera-local directions
      const dir = new THREE.Vector3();
      if (fwd !== 0 || right !== 0) {
        const fwdVec = new THREE.Vector3(-Math.sin(this.#yaw), 0, -Math.cos(this.#yaw));
        const rightVec = new THREE.Vector3(Math.cos(this.#yaw), 0, -Math.sin(this.#yaw));
        dir.addScaledVector(fwdVec, fwd).addScaledVector(rightVec, right);
        if (dir.lengthSq() > 0) dir.normalize();
        this.#camera.position.addScaledVector(dir, speed * delta);
      }
    } else if (this.#controls?.isLocked) {
      if (fwd   !== 0) this.#controls.moveForward(fwd   * speed * delta);
      if (right !== 0) this.#controls.moveRight(right   * speed * delta);
    }
  }

  isLocked() {
    return this.#isMobile ? true : (this.#controls?.isLocked ?? false);
  }

  /** Disable movement (while overlay is open). */
  disable() { this.#enabled = false; }

  /** Re-enable movement. */
  enable()  {
    this.#enabled = true;
    // Clear any buffered key state
    Object.keys(this.#keys).forEach(k => { this.#keys[k] = false; });
    Object.keys(this.#touch).forEach(k => { this.#touch[k] = false; });
  }

  unlock() { this.#controls?.unlock(); }

  dispose() {
    this.#controls?.disconnect();
  }
}
