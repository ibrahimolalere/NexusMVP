import * as THREE from 'three';

function makeGridTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#06091a');
  grad.addColorStop(1, '#030509');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(50, 100, 200, 0.18)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let x = 0; x <= size; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke();
  }
  for (let y = 0; y <= size; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function makeStarPoints() {
  const count = 1200;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi   = Math.acos(2 * Math.random() - 1);
    const r     = 60 + Math.random() * 20;
    positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xaaccff,
    size: 0.18,
    transparent: true,
    opacity: 0.55,
    sizeAttenuation: true
  });
  return new THREE.Points(geo, mat);
}

export class NexusScene {
  #group = new THREE.Group();

  build(scene) {
    const gridTex = makeGridTexture();

    // Ground plane
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshPhysicalMaterial({
        map: gridTex,
        roughness: 0.22,
        metalness: 0.28,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        color: 0x0a0f22
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.#group.add(floor);

    // Starfield
    this.#group.add(makeStarPoints());

    // Decorative floating torus rings — give verticality and depth cues
    const ringConfigs = [
      { pos: [-12, 5, -15], r: 1.8, tube: 0.04, color: 0x4488ff },
      { pos: [10,  7, -20], r: 2.4, tube: 0.05, color: 0x9933ff },
      { pos: [0,   9, -10], r: 1.2, tube: 0.03, color: 0x00ccff },
      { pos: [-5,  6, -25], r: 1.5, tube: 0.04, color: 0x6622ff },
    ];
    this.rings = ringConfigs.map(({ pos, r, tube, color }) => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(r, tube, 14, 80),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.7,
          transparent: true,
          opacity: 0.55
        })
      );
      mesh.position.set(...pos);
      mesh.rotation.x = Math.PI / 3 + Math.random() * 0.5;
      this.#group.add(mesh);
      return mesh;
    });

    // Ambient base light — cool dark blue
    const ambient = new THREE.AmbientLight(0x0d1530, 0.8);
    this.#group.add(ambient);

    // Neon point lights scattered through the space
    const lights = [
      { color: 0x4488ff, intensity: 2.0, distance: 28, pos: [-8, 4, -8] },
      { color: 0x9933ff, intensity: 1.8, distance: 28, pos: [7,  4, -15] },
      { color: 0x00ccff, intensity: 1.6, distance: 24, pos: [-2, 4, -22] },
      { color: 0x4433ff, intensity: 1.2, distance: 20, pos: [0,  6, -5] },
    ];
    lights.forEach(({ color, intensity, distance, pos }) => {
      const l = new THREE.PointLight(color, intensity, distance, 2);
      l.position.set(...pos);
      this.#group.add(l);
    });

    scene.add(this.#group);
    return { group: this.#group };
  }

  /** Animate decorative rings each frame. */
  update(time) {
    if (!this.rings) return;
    this.rings.forEach((ring, i) => {
      ring.rotation.y = time * 0.15 * (i % 2 === 0 ? 1 : -1);
      ring.rotation.z = time * 0.08 * (i % 2 === 0 ? -1 : 1);
    });
  }

  setVisible(v) { this.#group.visible = v; }
}
