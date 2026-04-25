import * as THREE from 'three';
import { FloatingCard } from './FloatingCard.js';
import { AudioOrb } from './AudioOrb.js';

const CYAN = 0x58d8ff;
const WHITE = 0xffffff;

export class BoothFactory {
  constructor(scene, assetManager) {
    this.scene = scene;
    this.assetManager = assetManager;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.interactive = [];
    this.obstacles = [];
    this.floatingCards = [];
    this.audioOrbs = [];
    this.portals = [];
    this.lazyQueue = [];
    this.portalPulse = 0;

    this.#initGlobalTextures();
  }

  #initGlobalTextures() {
    this.brightBlueCanopyTexture = this.#createBlueCanopyTexture();
  }

  buildBooths(configs) {
    this.interactive = [];
    this.obstacles = [];
    this.lazyQueue = [];

    configs.forEach((config) => {
      this.#createBooth(config);
      this.#registerObstacle(config);
    });

    return {
      interactive: this.interactive,
      obstacles: this.obstacles,
      portals: this.portals
    };
  }

  createStandalonePortal({
    id,
    position,
    triggerRadius = 2.5,
    teleportTarget = { x: 0, y: 0, z: -4 },
    label = 'LIVE DEBATE',
    visible = false
  }) {
    const portalGroup = new THREE.Group();
    portalGroup.position.set(position.x, position.y + 2.25, position.z);
    this.group.add(portalGroup);

    // 1. Label
    const labelPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 0.6),
      new THREE.MeshBasicMaterial({ map: this.#createLabelTexture(label), transparent: true })
    );
    labelPlane.position.set(0, 3.2, 0);
    portalGroup.add(labelPlane);

    // 2. The Door (Blue Themed)
    const doorWidth = 2.2;
    const doorHeight = 4.5;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 1024, 0, 0);
    grad.addColorStop(0, '#1e3a8a'); // Deep Blue
    grad.addColorStop(0.4, '#3b82f6'); // Royal Blue
    grad.addColorStop(1, '#ffffff'); // White
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);

    const doorTex = new THREE.CanvasTexture(canvas);
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(doorWidth, doorHeight),
      new THREE.MeshBasicMaterial({
        map: doorTex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide
      })
    );
    portalGroup.add(door);

    // 3. Edge Glow Frame
    const frameGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(doorWidth + 0.1, doorHeight + 0.1));
    const frameMat = new THREE.LineBasicMaterial({ color: 0x3b82f6, linewidth: 2 });
    const frame = new THREE.LineSegments(frameGeo, frameMat);
    portalGroup.add(frame);

    // 4. Floor Glow (Blue)
    const floorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(doorWidth * 3, 4),
      new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        map: this.#createFloorGlowTexture()
      })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(0, -2.2, 1.5);
    portalGroup.add(floorGlow);

    // 5. Particles (Blue/White Sparks)
    const pCount = 60;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    const pSpeeds = [];
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3 + 0] = (Math.random() - 0.5) * doorWidth;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * doorHeight;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
      pSpeeds.push(0.3 + Math.random() * 0.5);
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0x60a5fa, size: 0.035, transparent: true, opacity: 0.8 });
    const sparks = new THREE.Points(pGeo, pMat);
    portalGroup.add(sparks);

    const light = new THREE.PointLight(0x3b82f6, 18, 12);
    light.position.set(0, 0, 1);
    portalGroup.add(light);

    const portal = {
      portalId: id,
      sphere: portalGroup,
      door,
      frame,
      floorGlow,
      sparks,
      pSpeeds,
      light,
      labelPlane,
      triggerRadius,
      teleportTarget,
      visible: false
    };

    this.portals.push(portal);
    this.setPortalVisible(id, visible);
    return portal;
  }

  setPortalVisible(id, visible) {
    const portal = this.portals.find((p) => p.portalId === id);
    if (!portal) return;
    portal.visible = Boolean(visible);
    [portal.sphere, portal.door, portal.frame, portal.floorGlow, portal.sparks, portal.light, portal.labelPlane]
      .filter(Boolean).forEach(obj => obj.visible = Boolean(visible));
  }

  #createBooth(config) {
    if (config.content?.type === 'audio') {
      const orb = new AudioOrb(config, this.assetManager);
      if (!this.audioOrbs) this.audioOrbs = [];
      this.audioOrbs.push(orb);
      this.group.add(orb.group);

      const registerInteractive = () => {
        if (orb.mesh) this.interactive.push(orb.mesh);
        else setTimeout(registerInteractive, 50);
      };
      registerInteractive();
      return orb.group;
    }

    if (config.content?.type === 'article') {
      const card = new FloatingCard(config, this.assetManager);
      if (!this.floatingCards) this.floatingCards = [];
      this.floatingCards.push(card);
      this.group.add(card.group);

      const registerInteractive = () => {
        if (card.mesh) this.interactive.push(card.mesh);
        else setTimeout(registerInteractive, 50);
      };
      registerInteractive();
      return card.group;
    }
  }

  #createFloorGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  #createLabelTexture(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(59,130,246,0.1)';
    ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 1014, 246);
    ctx.fillStyle = 'white';
    ctx.font = 'bold 80px Arial'; ctx.textAlign = 'center';
    ctx.fillText(text.toUpperCase(), 512, 160);
    return new THREE.CanvasTexture(canvas);
  }

  #registerObstacle(config) { }
  async updateLazyLoading(cameraPosition, maxDistance = 20) { }

  updatePortalAnimations(delta) {
    this.portalPulse += delta;
    this.portals.forEach(p => {
      if (!p.visible) return;
      const glow = 0.8 + Math.sin(this.portalPulse * 4) * 0.2;
      if (p.door) p.door.material.opacity = 0.7 * glow;
      if (p.light) p.light.intensity = 15 * glow;
      if (p.sparks) {
        const pos = p.sparks.geometry.attributes.position.array;
        for (let i = 0; i < p.pSpeeds.length; i++) {
          pos[i * 3 + 1] += p.pSpeeds[i] * delta;
          if (pos[i * 3 + 1] > 2.25) pos[i * 3 + 1] = -2.25;
        }
        p.sparks.geometry.attributes.position.needsUpdate = true;
      }
    });
  }

  updateFloatingCards(delta) {
    this.floatingCards.forEach(c => c.update(delta));
    this.audioOrbs.forEach(o => o.update(delta));
  }

  updateDigitalDisplays(delta) { }
  #createBlueCanopyTexture() { return null; }

  dispose() {
    this.group.clear();
    this.scene.remove(this.group);
  }
}
