import * as THREE from 'three';

export class AssetManager {
  constructor() {
    this.textureLoader = new THREE.TextureLoader();
    this.cache = new Map();
    this.videoElements = [];
  }

  async loadTexture(url) {
    const key = `texture:${url}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const texture = await this.textureLoader.loadAsync(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    this.cache.set(key, texture);
    return texture;
  }

  loadVideoTexture(url) {
    const key = `video:${url}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const video = document.createElement('video');
    video.src = url;
    video.crossOrigin = 'anonymous';
    video.loop = true;
    video.muted = true;
    video.playsInline = true;

    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;

    this.videoElements.push(video);
    this.cache.set(key, texture);
    return texture;
  }

  async loadGLTF(url) {
    const key = `gltf:${url}`;
    if (this.cache.has(key)) return this.cache.get(key).clone();

    const [{ GLTFLoader }] = await Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js')
    ]);

    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    this.cache.set(key, gltf.scene);
    return gltf.scene.clone();
  }

  resumeVideos() {
    this.videoElements.forEach((video) => {
      if (video.paused) video.play().catch(() => {});
    });
  }

  dispose() {
    for (const asset of this.cache.values()) {
      if (asset?.isTexture) asset.dispose();
    }

    this.videoElements.forEach((video) => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    });

    this.cache.clear();
    this.videoElements.length = 0;
  }
}
