import * as THREE from 'three';

/**
 * A glowing portal that spawns when all content nodes are visited.
 * Contains: outer torus ring, inner disc, particle stream, point light.
 * Approach within triggerRadius fires the scene transition.
 */
export class PortalObject {
  triggerRadius = 2.5;
  #group = new THREE.Group();
  #ring;
  #ring2;
  #disc;
  #particles;
  #particlePositions;
  #light;
  #time = 0;

  constructor(scene, position) {
    this.#group.position.set(position.x, position.y, position.z);
    this.#group.visible = false;

    // Outer torus ring
    this.#ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.07, 22, 90),
      new THREE.MeshStandardMaterial({
        color: 0x44ffcc,
        emissive: 0x22ddaa,
        emissiveIntensity: 1.5,
        roughness: 0.1,
        metalness: 0.2
      })
    );
    this.#ring.rotation.x = Math.PI / 2;
    this.#group.add(this.#ring);

    // Inner pulsing disc
    this.#disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.22, 64),
      new THREE.MeshBasicMaterial({
        color: 0x0affd0,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    this.#disc.rotation.x = Math.PI / 2;
    this.#group.add(this.#disc);

    // Secondary ring - counter-rotates
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.03, 14, 80),
      new THREE.MeshStandardMaterial({
        color: 0x9944ff,
        emissive: 0x7722dd,
        emissiveIntensity: 1.2,
        roughness: 0.15,
        transparent: true,
        opacity: 0.7
      })
    );
    ring2.rotation.x = Math.PI / 2;
    this.#group.add(ring2);
    this.#ring2 = ring2;

    // Particle stream (upward-drifting particles)
    const count = 120;
    const geo = new THREE.BufferGeometry();
    this.#particlePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r     = Math.random() * 1.2;
      this.#particlePositions[i * 3]     = Math.cos(angle) * r;
      this.#particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 4;
      this.#particlePositions[i * 3 + 2] = Math.sin(angle) * r;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.#particlePositions, 3));
    this.#particles = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0x44ffcc,
      size: 0.06,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    }));
    this.#group.add(this.#particles);

    // Point light — environmental glow
    this.#light = new THREE.PointLight(0x44ffcc, 4, 16, 1.6);
    this.#group.add(this.#light);

    // "Enter Debate" label
    const label = this.#makeLabel();
    label.position.set(0, 2.2, 0);
    label.scale.set(3, 0.5, 1);
    this.#group.add(label);

    scene.add(this.#group);
  }

  #makeLabel() {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 32px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#44ffcc';
    ctx.fillText('ENTER DEBATE', 256, 52);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  }

  show() { this.#group.visible = true; }
  hide() { this.#group.visible = false; }
  isVisible() { return this.#group.visible; }

  getWorldPosition() {
    const v = new THREE.Vector3();
    this.#group.getWorldPosition(v);
    return v;
  }

  update(delta) {
    this.#time += delta;
    const t = this.#time;

    // Ring rotation
    this.#ring.rotation.z  += delta * 0.8;
    this.#ring2.rotation.z -= delta * 0.5;

    // Disc pulse
    this.#disc.material.opacity = 0.08 + 0.1 * Math.sin(t * 3.2);

    // Light pulse
    this.#light.intensity = 3.5 + 1.5 * Math.sin(t * 2.8);

    // Drift particles upward and reset when too high
    const positions = this.#particlePositions;
    for (let i = 0; i < positions.length / 3; i++) {
      positions[i * 3 + 1] += delta * 0.9;
      if (positions[i * 3 + 1] > 2) {
        positions[i * 3 + 1] = -2;
      }
    }
    this.#particles.geometry.attributes.position.needsUpdate = true;
  }
}
