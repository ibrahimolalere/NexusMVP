import * as THREE from 'three';

/**
 * Runs per-frame distance checks between the camera and registered trigger zones.
 * Fires onEnter when the camera enters a radius, onExit when it leaves.
 * Each trigger fires at most once unless reset() is called.
 */
export class ProximitySystem {
  #triggers = [];
  #inside = new Set();
  #tmp = new THREE.Vector3();

  /**
   * @param {string} id - unique identifier
   * @param {THREE.Vector3|{x,y,z}} position - world position of the trigger
   * @param {number} radius - trigger distance in world units
   * @param {Function} [onEnter]
   * @param {Function} [onExit]
   * @param {boolean} [once=true] - deactivate after first entry
   */
  register(id, position, radius, onEnter, onExit, once = true) {
    const pos = position instanceof THREE.Vector3
      ? position.clone()
      : new THREE.Vector3(position.x, position.y, position.z);
    this.#triggers.push({ id, pos, radius, onEnter, onExit, once, active: true });
  }

  deregister(id) {
    this.#triggers = this.#triggers.filter(t => t.id !== id);
    this.#inside.delete(id);
  }

  /** Call every frame with current camera world position. */
  update(cameraPosition) {
    for (const t of this.#triggers) {
      if (!t.active) continue;
      this.#tmp.set(cameraPosition.x, t.pos.y, cameraPosition.z);
      const dist = this.#tmp.distanceTo(t.pos);
      const wasInside = this.#inside.has(t.id);
      const isInside = dist < t.radius;

      if (isInside && !wasInside) {
        this.#inside.add(t.id);
        t.onEnter?.(t.id);
        if (t.once) t.active = false;
      } else if (!isInside && wasInside) {
        this.#inside.delete(t.id);
        t.onExit?.(t.id);
      }
    }
  }

  reset(id) {
    const t = this.#triggers.find(t => t.id === id);
    if (t) { t.active = true; this.#inside.delete(id); }
  }

  resetAll() {
    this.#triggers.forEach(t => { t.active = true; });
    this.#inside.clear();
  }
}
