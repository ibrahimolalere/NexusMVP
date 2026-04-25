import * as THREE from 'three';

const HIGHLIGHT_HEX = 0x9dc6ff;

export class InteractionSystem {
  constructor({ camera, domElement, interactiveObjects, onSelect }) {
    this.camera = camera;
    this.domElement = domElement;
    this.interactiveObjects = interactiveObjects;
    this.onSelect = onSelect;

    this.raycaster = new THREE.Raycaster();
    this.hovered = null;

    this.pointer = new THREE.Vector2(0, 0);

    this.onClick = () => this.selectCurrent();
    this.domElement.addEventListener('click', this.onClick);
  }

  update() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactiveObjects, false);
    const target = hits.length > 0 ? hits[0].object : null;

    if (target === this.hovered) return;

    this.#clearHover();

    if (target) {
      this.hovered = target;
      this.#setEmissive(target, HIGHLIGHT_HEX);
    }
  }

  selectCurrent() {
    if (!this.hovered) return;
    const payload = this.hovered.userData?.interaction;
    if (!payload?.openOnSelect) return;
    this.onSelect(payload);
  }

  selectFromController(controller) {
    const rotationMatrix = new THREE.Matrix4().extractRotation(controller.matrixWorld);
    this.raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
    this.raycaster.ray.direction.set(0, 0, -1).applyMatrix4(rotationMatrix);

    const hits = this.raycaster.intersectObjects(this.interactiveObjects, false);
    if (!hits.length) return;

    const payload = hits[0].object.userData?.interaction;
    if (payload?.openOnSelect) this.onSelect(payload);
  }

  #setEmissive(mesh, colorHex) {
    if (!mesh.material || !('emissive' in mesh.material)) return;
    mesh.userData.originalEmissive = mesh.material.emissive.getHex();
    mesh.material.emissive.setHex(colorHex);
    mesh.material.emissiveIntensity = 0.3;
  }

  #clearHover() {
    if (!this.hovered?.material || !('emissive' in this.hovered.material)) {
      this.hovered = null;
      return;
    }

    const original = this.hovered.userData.originalEmissive || 0x000000;
    this.hovered.material.emissive.setHex(original);
    this.hovered.material.emissiveIntensity = 0;
    this.hovered = null;
  }

  dispose() {
    this.#clearHover();
    this.domElement.removeEventListener('click', this.onClick);
  }
}
