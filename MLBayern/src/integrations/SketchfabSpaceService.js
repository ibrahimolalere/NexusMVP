import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class SketchfabSpaceService {
  constructor({ scene, defaultHallGroup }) {
    this.scene = scene;
    this.defaultHallGroup = defaultHallGroup;
    this.loader = new GLTFLoader();
    this.loadedSpace = null;
    this.loadedObjectUrl = null;
    this.pending = false;
  }

  async loadSpaceFromModelUid(modelUidOrUrl, apiToken) {
    const modelUid = this.extractModelUid(modelUidOrUrl);
    if (!modelUid) throw new Error('Invalid Sketchfab URL/UID. Paste a model UID or model URL.');
    if (!apiToken) throw new Error('Missing Sketchfab API token. Set VITE_SKETCHFAB_API_TOKEN.');

    const url = `https://api.sketchfab.com/v3/models/${modelUid}/download`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Token ${apiToken}`
      }
    });

    if (!response.ok) {
      throw new Error(`Sketchfab API error (${response.status}). Ensure model is downloadable and token is valid.`);
    }

    const payload = await response.json();
    const modelUrl = this.#resolveModelUrl(payload);

    if (!modelUrl) {
      throw new Error('No directly loadable GLTF/GLB URL was returned by Sketchfab.');
    }

    if (modelUrl.endsWith('.zip')) {
      throw new Error('Sketchfab returned a ZIP package. Use a direct .glb/.gltf URL or a proxy to unpack ZIP.');
    }

    return this.loadSpaceFromUrl(modelUrl);
  }

  extractModelUid(value) {
    if (!value) return null;
    const input = String(value).trim();

    const uidOnly = input.match(/^[a-f0-9]{32}$/i);
    if (uidOnly) return uidOnly[0];

    const modelsPath = input.match(/\/models\/([a-f0-9]{32})/i);
    if (modelsPath) return modelsPath[1];

    const slugTail = input.match(/-([a-f0-9]{32})(?:\?|#|$)/i);
    if (slugTail) return slugTail[1];

    return null;
  }

  async loadSpaceFromUrl(modelUrl) {
    if (!modelUrl) throw new Error('Missing model URL.');
    if (this.pending) return;

    this.pending = true;
    try {
      const gltf = await this.loader.loadAsync(modelUrl);
      this.#setSpace(gltf.scene);
    } finally {
      this.pending = false;
    }
  }

  async loadSpaceFromFile(file) {
    if (!file) throw new Error('No file selected.');
    const name = file.name?.toLowerCase() || '';
    if (!name.endsWith('.glb') && !name.endsWith('.gltf')) {
      throw new Error('Unsupported file type. Upload a .glb or .gltf file.');
    }

    if (this.pending) return;

    const objectUrl = URL.createObjectURL(file);
    this.pending = true;
    try {
      const gltf = await this.loader.loadAsync(objectUrl);
      this.#setSpace(gltf.scene);
      if (this.loadedObjectUrl) URL.revokeObjectURL(this.loadedObjectUrl);
      this.loadedObjectUrl = objectUrl;
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    } finally {
      this.pending = false;
    }
  }

  #resolveModelUrl(payload) {
    const candidates = [
      payload?.glb?.url,
      payload?.gltf?.url,
      payload?.source?.url
    ].filter(Boolean);

    if (!candidates.length) return null;

    const direct = candidates.find((entry) => {
      const lowered = entry.toLowerCase();
      return lowered.endsWith('.glb') || lowered.endsWith('.gltf') || lowered.endsWith('.zip');
    });

    return direct || candidates[0];
  }

  #setSpace(spaceRoot) {
    this.clearLoadedSpace();

    const root = new THREE.Group();
    root.name = 'external-space-root';
    root.add(spaceRoot);

    const box = new THREE.Box3().setFromObject(spaceRoot);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const maxSize = Math.max(size.x, size.y, size.z);
    const targetSize = 28;
    const scale = maxSize > 0 ? targetSize / maxSize : 1;

    spaceRoot.scale.setScalar(scale);
    spaceRoot.position.sub(center.multiplyScalar(scale));

    const floorY = new THREE.Box3().setFromObject(spaceRoot).min.y;
    spaceRoot.position.y -= floorY;

    spaceRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
    });

    this.scene.add(root);
    this.loadedSpace = root;

    if (this.defaultHallGroup) this.defaultHallGroup.visible = false;
  }

  clearLoadedSpace() {
    if (!this.loadedSpace) return;

    this.loadedSpace.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.geometry) obj.geometry.dispose();
      if (!obj.material) return;

      if (Array.isArray(obj.material)) {
        obj.material.forEach((mat) => {
          if (mat.map) mat.map.dispose();
          mat.dispose();
        });
      } else {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    });

    this.scene.remove(this.loadedSpace);
    this.loadedSpace = null;
    if (this.loadedObjectUrl) {
      URL.revokeObjectURL(this.loadedObjectUrl);
      this.loadedObjectUrl = null;
    }

    if (this.defaultHallGroup) this.defaultHallGroup.visible = true;
  }

  dispose() {
    this.clearLoadedSpace();
  }
}
