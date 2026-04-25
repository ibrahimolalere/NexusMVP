import * as THREE from 'three';

/**
 * Builds 3D objects for each content node type.
 * Article  → glass sphere
 * Audio    → icosahedron orb with wireframe shell
 * Video    → tall monolith (box) with animated canvas screen
 *
 * Each node group includes a point light to cast colored glow on the floor.
 */
export class NodeFactory {
  #nodes = new Map();   // id → { config, group, mesh, phaseOffset, visited }
  #scene;

  build(configs, scene) {
    this.#scene = scene;
    configs.forEach(cfg => {
      let entry;
      switch (cfg.type) {
        case 'article': entry = this.#buildArticle(cfg); break;
        case 'audio':   entry = this.#buildAudio(cfg);   break;
        case 'video':   entry = this.#buildVideo(cfg);   break;
        default: return;
      }
      entry.phaseOffset = Math.random() * Math.PI * 2;
      entry.visited = false;
      entry.config  = cfg;
      this.#nodes.set(cfg.id, entry);
      scene.add(entry.group);
    });
    return this.#nodes;
  }

  #buildArticle(cfg) {
    const group = new THREE.Group();
    group.position.set(cfg.position.x, cfg.position.y, cfg.position.z);

    const geo = new THREE.SphereGeometry(0.7, 40, 30);
    const mat = new THREE.MeshPhysicalMaterial({
      color: cfg.color,
      emissive: cfg.emissiveColor,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transmission: 0.35,
      thickness: 0.6,
      transparent: true,
      opacity: 0.92
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    group.add(mesh);

    // Soft outer ring accent
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.9, 0.025, 12, 80),
      new THREE.MeshStandardMaterial({ color: cfg.color, emissive: cfg.color, emissiveIntensity: 0.8, transparent: true, opacity: 0.6 })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    group.add(this.#makeGlow(cfg.color));
    group.add(this.#makeLabel(cfg.label, cfg.color));
    return { group, mesh, ring };
  }

  #buildAudio(cfg) {
    const group = new THREE.Group();
    group.position.set(cfg.position.x, cfg.position.y, cfg.position.z);

    const geo = new THREE.IcosahedronGeometry(0.72, 2);
    const mat = new THREE.MeshPhysicalMaterial({
      color: cfg.color,
      emissive: cfg.emissiveColor,
      emissiveIntensity: 0.6,
      roughness: 0.12,
      metalness: 0.35,
      clearcoat: 0.9,
      clearcoatRoughness: 0.05
    });
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);

    // Wireframe shell
    const wireMat = new THREE.MeshBasicMaterial({
      color: cfg.color,
      wireframe: true,
      transparent: true,
      opacity: 0.22
    });
    const wireShell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.78, 2), wireMat);
    group.add(wireShell);

    group.add(this.#makeGlow(cfg.color));
    group.add(this.#makeLabel(cfg.label, cfg.color));
    return { group, mesh, wireShell };
  }

  #buildVideo(cfg) {
    const group = new THREE.Group();
    group.position.set(cfg.position.x, cfg.position.y, cfg.position.z);

    // Monolith body
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.8, 0.12),
      new THREE.MeshPhysicalMaterial({
        color: 0x060a18,
        roughness: 0.16,
        metalness: 0.55,
        clearcoat: 0.95,
        clearcoatRoughness: 0.06
      })
    );
    body.castShadow = true;
    group.add(body);

    // Animated screen on front face
    const { canvas, ctx } = this.#makeScreenCanvas(cfg);
    const screenTex = new THREE.CanvasTexture(canvas);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 1.6),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.z = 0.07;
    group.add(screen);

    // Neon edge glow strips
    const edgeMat = new THREE.MeshStandardMaterial({ color: cfg.color, emissive: cfg.color, emissiveIntensity: 0.9 });
    [[-0.46, 0, 0], [0.46, 0, 0]].forEach(([x, y, z]) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.82, 0.025), edgeMat);
      strip.position.set(x, y, z);
      group.add(strip);
    });

    group.add(this.#makeGlow(cfg.color));
    group.add(this.#makeLabel(cfg.label, cfg.color));

    return { group, mesh: body, screenCanvas: canvas, screenCtx: ctx, screenTex };
  }

  #makeScreenCanvas(cfg) {
    const canvas = document.createElement('canvas');
    canvas.width  = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    this.#drawScreen(ctx, cfg, 0);
    return { canvas, ctx };
  }

  #drawScreen(ctx, cfg, time) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    ctx.fillStyle = '#010308';
    ctx.fillRect(0, 0, w, h);

    // Scan lines
    const scanY = ((time * 60) % h);
    const grad = ctx.createLinearGradient(0, scanY - 20, 0, scanY + 20);
    grad.addColorStop(0, 'rgba(0,200,255,0)');
    grad.addColorStop(0.5, 'rgba(0,200,255,0.08)');
    grad.addColorStop(1, 'rgba(0,200,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Play icon hint
    ctx.fillStyle = `rgba(0,200,255,0.55)`;
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▶', w / 2, h / 2 + 14);

    ctx.font = '13px sans-serif';
    ctx.fillStyle = 'rgba(180,220,255,0.7)';
    ctx.fillText(cfg.label, w / 2, h / 2 + 50);
  }

  #makeGlow(color) {
    const light = new THREE.PointLight(color, 1.4, 8, 2);
    light.position.set(0, 0, 0);
    return light;
  }

  #makeLabel(text, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 96);
    ctx.font = 'bold 36px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    ctx.fillText(text, 256, 54);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85, depthTest: false })
    );
    sprite.position.y = 1.4;
    sprite.scale.set(2.2, 0.42, 1);
    return sprite;
  }

  /** Animate all nodes. Call every frame. */
  update(delta, time) {
    for (const [, node] of this.#nodes) {
      const { group, mesh, ring, wireShell, screenCtx, screenTex, config } = node;
      const base = config.position.y;

      // Bob
      group.position.y = base + Math.sin(time * 1.1 + node.phaseOffset) * 0.14;
      // Rotate
      if (mesh) mesh.rotation.y += delta * 0.38;
      if (ring) ring.rotation.z += delta * 0.22;
      if (wireShell) wireShell.rotation.y -= delta * 0.55;

      // Update video screen canvas
      if (screenCtx && screenTex) {
        this.#drawScreen(screenCtx, config, time);
        screenTex.needsUpdate = true;
      }

      // Pulse emissive
      if (mesh?.material?.emissiveIntensity !== undefined) {
        mesh.material.emissiveIntensity = 0.45 + 0.2 * Math.sin(time * 2.2 + node.phaseOffset);
      }
    }
  }

  /** Mark a node visited — dims glow, label fades */
  markVisited(id) {
    const node = this.#nodes.get(id);
    if (!node || node.visited) return;
    node.visited = true;
    if (node.mesh?.material) {
      node.mesh.material.emissiveIntensity = 0.15;
      node.mesh.material.opacity = 0.55;
    }
  }

  getNodes() { return this.#nodes; }
}
