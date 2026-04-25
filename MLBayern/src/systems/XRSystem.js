import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';

export class XRSystem {
  constructor({ renderer, scene, floorMeshes, onControllerSelect }) {
    this.renderer = renderer;
    this.scene = scene;
    this.floorMeshes = floorMeshes;
    this.onControllerSelect = onControllerSelect;

    this.controllers = [];
    this.controllerGrips = [];
    this.handlers = [];
    this.raycaster = new THREE.Raycaster();
    this.vrButton = null;

    this.renderer.xr.enabled = true;
    this.#initVRButton();

    this.#initControllers();
  }

  #initVRButton() {
    if (!navigator.xr?.isSessionSupported) return;
    navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
      if (!supported || this.vrButton) return;
      this.vrButton = VRButton.createButton(this.renderer);
      document.body.appendChild(this.vrButton);
    }).catch(() => {
      // Ignore capability probing errors and keep the UI clean.
    });
  }

  #initControllers() {
    const controllerModelFactory = new XRControllerModelFactory();

    for (let i = 0; i < 2; i += 1) {
      const controller = this.renderer.xr.getController(i);
      const handler = () => {
        this.onControllerSelect(controller);
        this.#teleportToFloor(controller);
      };
      controller.addEventListener('selectstart', handler);
      this.scene.add(controller);

      const grip = this.renderer.xr.getControllerGrip(i);
      const model = controllerModelFactory.createControllerModel(grip);
      model.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        obj.material = obj.material.clone();
        obj.material.transparent = true;
        obj.material.opacity = 0.45;
        if ('emissive' in obj.material) {
          obj.material.emissive.setHex(0x3bcfff);
          obj.material.emissiveIntensity = 0.35;
        }
      });
      grip.add(model);
      this.scene.add(grip);

      this.controllers.push(controller);
      this.controllerGrips.push(grip);
      this.handlers.push(handler);
    }
  }

  getControllerGrips() {
    return this.controllerGrips;
  }

  #teleportToFloor(controller) {
    const matrix = new THREE.Matrix4().extractRotation(controller.matrixWorld);
    this.raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
    this.raycaster.ray.direction.set(0, 0, -1).applyMatrix4(matrix);

    const hits = this.raycaster.intersectObjects(this.floorMeshes, false);
    if (!hits.length) return;

    const baseRef = this.renderer.xr.getReferenceSpace();
    const offset = baseRef.getOffsetReferenceSpace(
      new XRRigidTransform({ x: -hits[0].point.x, y: 0, z: -hits[0].point.z })
    );

    this.renderer.xr.setReferenceSpace(offset);
  }

  dispose() {
    this.controllers.forEach((controller, i) => {
      controller.removeEventListener('selectstart', this.handlers[i]);
      this.scene.remove(controller);
    });
    this.controllerGrips.forEach((grip) => this.scene.remove(grip));
    this.handlers.length = 0;
    if (this.vrButton?.parentElement) {
      this.vrButton.parentElement.removeChild(this.vrButton);
    }
    this.vrButton = null;
  }
}
