import * as THREE from 'three';

function createStarfieldTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(512, 512, 40, 512, 512, 720);
  gradient.addColorStop(0, '#1a4f9a');
  gradient.addColorStop(0.4, '#0d2850');
  gradient.addColorStop(1, '#050913');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 420; i += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const r = Math.random() * 1.8 + 0.2;
    const a = 0.24 + Math.random() * 0.72;
    ctx.fillStyle = `rgba(210,230,255,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createReflectionTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, 'rgba(170,225,255,0.48)');
  gradient.addColorStop(0.35, 'rgba(120,205,255,0.22)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLabelSprite(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(5, 10, 24, 0.78)';
  ctx.strokeStyle = `#${color.toString(16).padStart(6, '0')}`;
  ctx.lineWidth = 4;
  roundedRect(ctx, 18, 18, 476, 92, 20);
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 40px Arial';
  ctx.fillStyle = '#e7f8ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 65);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  sprite.scale.set(2.4, 0.6, 1);
  return { sprite, texture: tex };
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncateLine(text, len = 76) {
  const clean = String(text || '').trim();
  if (clean.length <= len) return clean;
  return `${clean.slice(0, len - 1).trimEnd()}...`;
}

function createAudienceFigure(color, index) {
  const group = new THREE.Group();
  const material = new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.08,
    transparent: true,
    opacity: 0.48,
    transmission: 0.18
  });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.52, 4, 12), material);
  body.position.y = 1.12;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 18), material);
  head.position.y = 1.56;
  group.add(head);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.02, 14, 42),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, transparent: true, opacity: 0.8 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.82;
  group.add(halo);

  group.userData.index = index;
  group.userData.body = body;
  group.userData.halo = halo;
  return group;
}

export class DebateRoom {
  group = new THREE.Group();
  radius = 10;
  localBounds = { minX: -8.9, maxX: 8.9, minZ: -8.9, maxZ: 8.9 };
  localSpawn = { x: 0, y: 0, z: 5.5 };

  #topicTexture = null;
  #topicCanvas = null;
  #topicCtx = null;
  #reflectionTexture = null;
  #centerObject = null;
  #centerObjectPivot = null;
  #time = 0;
  #stance = 'neutral';
  #topic = 'NEXUS: The Future of Spatial Information';
  #prompt = 'Walk through a stance ring to cast your position.';
  #contribution = null;
  #stations = new Map();
  #audience = [];
  #anchors = {
    agree: new THREE.Vector3(-4.6, 0.08, 5.8),
    neutral: new THREE.Vector3(0, 0.08, 6.4),
    disagree: new THREE.Vector3(4.6, 0.08, 5.8),
    compose: new THREE.Vector3(0, 0.08, 2.45),
    review: new THREE.Vector3(-6.25, 0.08, 0.4)
  };
  #avatarAnchors = {
    agree: new THREE.Vector3(-2.5, 0.84, 1.9),
    neutral: new THREE.Vector3(0, 0.84, 2.25),
    disagree: new THREE.Vector3(2.5, 0.84, 1.9)
  };
  #focusPoint = new THREE.Vector3(0, 1.15, -4.4);

  constructor() {
    this.group.visible = false;
  }

  build(scene) {
    const starTexture = createStarfieldTexture();
    const cx = 0;
    const cz = 0;

    const outerFloor = new THREE.Mesh(
      new THREE.CircleGeometry(this.radius + 0.35, 72),
      new THREE.MeshPhysicalMaterial({ color: 0x0c1422, roughness: 0.34, metalness: 0.18, clearcoat: 0.65, clearcoatRoughness: 0.14 })
    );
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.receiveShadow = true;
    this.group.add(outerFloor);

    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(7.4, 7.9, 0.5, 72),
      new THREE.MeshPhysicalMaterial({ color: 0x102035, roughness: 0.26, metalness: 0.2, clearcoat: 0.72, clearcoatRoughness: 0.12 })
    );
    stage.position.set(cx, 0.25, cz);
    stage.castShadow = true;
    stage.receiveShadow = true;
    this.group.add(stage);

    const stageWood = new THREE.Mesh(
      new THREE.CircleGeometry(6.95, 72),
      new THREE.MeshPhysicalMaterial({ color: 0x6f4b33, roughness: 0.28, metalness: 0.04, clearcoat: 0.84, clearcoatRoughness: 0.14 })
    );
    stageWood.rotation.x = -Math.PI / 2;
    stageWood.position.set(cx, 0.51, cz);
    stageWood.receiveShadow = true;
    this.group.add(stageWood);

    const neonStageEdge = new THREE.Mesh(
      new THREE.TorusGeometry(7.72, 0.1, 20, 140),
      new THREE.MeshStandardMaterial({ color: 0x79ecff, emissive: 0x66dcff, emissiveIntensity: 1.15, roughness: 0.2 })
    );
    neonStageEdge.rotation.x = Math.PI / 2;
    neonStageEdge.position.set(cx, 0.24, cz);
    this.group.add(neonStageEdge);

    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 1.06, 0.64, 36),
      new THREE.MeshPhysicalMaterial({ color: 0x8d949f, roughness: 0.2, metalness: 0.72, clearcoat: 0.5 })
    );
    podium.position.set(cx, 0.82, cz + 0.2);
    this.group.add(podium);

    const coffeeTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 0.08, 40),
      new THREE.MeshPhysicalMaterial({ color: 0xbec5cf, roughness: 0.12, metalness: 0.78, clearcoat: 0.62 })
    );
    coffeeTop.position.set(cx, 0.58, cz + 0.2);
    this.group.add(coffeeTop);

    const moderatorBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.65, 0.22, 28),
      new THREE.MeshPhysicalMaterial({ color: 0x1d2a3c, roughness: 0.28, metalness: 0.24, clearcoat: 0.6 })
    );
    moderatorBase.position.set(cx, 0.66, cz);
    this.group.add(moderatorBase);

    const moderatorSeat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.5, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: 0xdce5ef, roughness: 0.76 })
    );
    moderatorSeat.position.set(cx, 0.84, cz);
    this.group.add(moderatorSeat);

    const moderatorBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.58, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xc8d2df, roughness: 0.72 })
    );
    moderatorBack.position.set(cx, 1.16, cz - 0.26);
    this.group.add(moderatorBack);

    const moderatorGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.04, 18, 64),
      new THREE.MeshStandardMaterial({ color: 0x84e8ff, emissive: 0x67dcff, emissiveIntensity: 0.86 })
    );
    moderatorGlow.rotation.x = Math.PI / 2;
    moderatorGlow.position.set(cx, 0.67, cz);
    this.group.add(moderatorGlow);

    const seatMat = new THREE.MeshStandardMaterial({ color: 0xbec7d2, roughness: 0.82 });
    const seatBackMat = new THREE.MeshStandardMaterial({ color: 0xadb8c7, roughness: 0.78 });
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2;
      const x = cx + Math.cos(angle) * 4.95;
      const z = cz + Math.sin(angle) * 4.95;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.78), seatMat);
      seat.position.set(x, 0.74, z);
      seat.lookAt(cx, 0.74, cz);
      this.group.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.1), seatBackMat);
      back.position.set(x, 1.04, z);
      back.lookAt(cx, 1.04, cz);
      back.translateZ(-0.36);
      this.group.add(back);

      if (i !== 2 && i !== 3 && i !== 7 && i !== 8) {
        const color = i < 5 ? 0x53ff9f : 0xff6980;
        const figure = createAudienceFigure(i === 0 || i === 5 ? 0x5bd8ff : color, i);
        figure.position.set(x, 0.06, z);
        figure.lookAt(cx, 1.2, cz);
        this.#audience.push(figure);
        this.group.add(figure);
      }
    }

    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(this.radius, this.radius, 6.4, 80, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0x091320, roughness: 0.56, metalness: 0.16, side: THREE.DoubleSide })
    );
    wall.position.set(cx, 3.2, cz);
    this.group.add(wall);

    const panelMat = new THREE.MeshStandardMaterial({ map: starTexture, emissive: 0x123f79, emissiveIntensity: 0.32 });
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 3.1), panelMat);
      panel.position.set(cx + Math.cos(angle) * (this.radius - 0.2), 2.85, cz + Math.sin(angle) * (this.radius - 0.2));
      panel.lookAt(cx, 2.85, cz);
      this.group.add(panel);
    }

    const trimMat = new THREE.MeshStandardMaterial({ color: 0x7ae7ff, emissive: 0x62ddff, emissiveIntensity: 0.9 });
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.35, 0.08), trimMat);
      trim.position.set(cx + Math.cos(angle) * (this.radius - 0.07), 2.75, cz + Math.sin(angle) * (this.radius - 0.07));
      this.group.add(trim);
    }

    this.#topicTexture = this.#createTopicTexture();
    const topicScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 3.15),
      new THREE.MeshBasicMaterial({ map: this.#topicTexture })
    );
    topicScreen.position.set(cx, 3.05, cz - this.radius + 0.28);
    topicScreen.lookAt(cx, 3.05, cz);
    this.group.add(topicScreen);

    this.#reflectionTexture = createReflectionTexture();
    const screenReflection = new THREE.Mesh(
      new THREE.PlaneGeometry(5.7, 6.8),
      new THREE.MeshBasicMaterial({ map: this.#reflectionTexture, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    screenReflection.rotation.x = -Math.PI / 2;
    screenReflection.position.set(cx, 0.53, cz - 6.6);
    this.group.add(screenReflection);

    const screenLight = new THREE.SpotLight(0xb9e8ff, 1.35, 18, Math.PI / 6, 0.44, 1.2);
    screenLight.position.set(cx, 3.15, cz - 9.25);
    screenLight.target.position.set(cx, 0.85, cz - 2.8);
    this.group.add(screenLight);
    this.group.add(screenLight.target);

    const topRingOuter = new THREE.Mesh(
      new THREE.TorusGeometry(3.1, 0.34, 24, 100),
      new THREE.MeshStandardMaterial({ color: 0xeef5ff, emissive: 0x72dcff, emissiveIntensity: 0.6 })
    );
    topRingOuter.rotation.x = Math.PI / 2;
    topRingOuter.position.set(cx, 5.65, cz);
    this.group.add(topRingOuter);

    const topRingInner = new THREE.Mesh(
      new THREE.TorusGeometry(1.95, 0.2, 20, 90),
      new THREE.MeshStandardMaterial({ color: 0xf4f8ff, emissive: 0x67d7ff, emissiveIntensity: 0.85 })
    );
    topRingInner.rotation.x = Math.PI / 2;
    topRingInner.position.set(cx, 5.45, cz);
    this.group.add(topRingInner);

    const trussRing = new THREE.Mesh(
      new THREE.TorusGeometry(8.85, 0.09, 12, 110),
      new THREE.MeshStandardMaterial({ color: 0x1b2432, roughness: 0.7, metalness: 0.5 })
    );
    trussRing.rotation.x = Math.PI / 2;
    trussRing.position.set(cx, 4.55, cz);
    this.group.add(trussRing);

    for (let i = 0; i < 26; i += 1) {
      const angle = (i / 26) * Math.PI * 2;
      const pod = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbbeaff, emissiveIntensity: 1.1 })
      );
      pod.position.set(cx + Math.cos(angle) * 8.85, 4.5, cz + Math.sin(angle) * 8.85);
      this.group.add(pod);
    }

    this.#buildStation('agree', 'AGREE', 0x53ff9f);
    this.#buildStation('neutral', 'NEUTRAL', 0x5bd8ff);
    this.#buildStation('disagree', 'DISAGREE', 0xff5a6b);
    this.#buildStation('compose', 'ARGUMENT', 0x7ae7ff);
    this.#buildStation('review', 'REVIEW', 0xa98cff);

    this.group.add(new THREE.AmbientLight(0x8eb7ff, 0.28));
    const key = new THREE.SpotLight(0xc9ebff, 1.05, 28, Math.PI / 8, 0.34, 1.1);
    key.position.set(cx, 6.4, cz + 3.4);
    key.target.position.set(cx, 0.7, cz + 0.2);
    this.group.add(key);
    this.group.add(key.target);
    const fill = new THREE.DirectionalLight(0x6ecfff, 0.55);
    fill.position.set(cx + 6, 5.2, cz - 5);
    this.group.add(fill);
    const back = new THREE.DirectionalLight(0x4dbdff, 0.4);
    back.position.set(cx - 7, 4.5, cz + 5);
    this.group.add(back);

    this.#redrawDisplay();
    scene.add(this.group);
    return { group: this.group };
  }

  #buildStation(id, label, color) {
    const local = this.#anchors[id];
    const group = new THREE.Group();
    group.position.copy(local);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.78, 0.22, 36),
      new THREE.MeshPhysicalMaterial({ color: 0x111a2c, roughness: 0.24, metalness: 0.4, clearcoat: 0.88, clearcoatRoughness: 0.15 })
    );
    base.position.y = 0.1;
    group.add(base);

    const ringMaterial = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.68,
      transparent: true,
      opacity: 0.92
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 18, 64), ringMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.28;
    group.add(ring);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.03, 12, 42),
      new THREE.MeshStandardMaterial({ color: 0xe8f7ff, emissive: color, emissiveIntensity: 1.15, transparent: true, opacity: 0.65 })
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.3;
    group.add(innerRing);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.05, 1.12, 18, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    beam.position.y = 0.74;
    group.add(beam);

    const { sprite, texture } = makeLabelSprite(label, color);
    sprite.position.set(0, 1.42, 0);
    group.add(sprite);

    const light = new THREE.PointLight(color, 0.9, 5.5, 2);
    light.position.set(0, 0.9, 0);
    group.add(light);

    group.userData.labelTexture = texture;
    this.#stations.set(id, { group, ring, innerRing, beam, light, color });
    this.group.add(group);
  }

  update(delta) {
    if (!this.group.visible) return;
    this.#time += delta;

    if (this.#centerObject) {
      const bob = Math.sin(this.#time * 1.65) * 0.08;
      this.#centerObject.position.y = 1.78 + bob;
      if (this.#centerObjectPivot) this.#centerObjectPivot.rotation.y += delta * 0.6;
    }

    for (const [id, station] of this.#stations) {
      const active = id === this.#stance;
      const pulse = 0.72 + Math.sin(this.#time * (active ? 4.2 : 2.2) + station.group.position.x) * 0.18;
      station.ring.scale.setScalar(active ? 1.08 + pulse * 0.04 : 1);
      station.ring.material.emissiveIntensity = active ? 1.3 + pulse * 0.25 : 0.58 + pulse * 0.12;
      station.innerRing.rotation.z += delta * (active ? 0.55 : 0.22);
      station.beam.material.opacity = active ? 0.42 : 0.24;
      station.light.intensity = active ? 1.35 : 0.82;
    }

    this.#audience.forEach((figure, index) => {
      const bob = Math.sin(this.#time * 1.8 + index) * 0.045;
      figure.position.y = 0.06 + bob;
      figure.rotation.y += delta * 0.08 * (index % 2 === 0 ? 1 : -1);
      figure.userData.body.scale.y = 1 + Math.sin(this.#time * 2.6 + index) * 0.02;
      figure.userData.halo.rotation.z += delta * 0.4;
    });
  }

  setVisible(v) {
    this.group.visible = v;
  }

  setTopic(text) {
    if (typeof text === 'string' && text.trim()) this.#topic = text.trim();
    this.#redrawDisplay();
  }

  setStance(stance) {
    this.#stance = ['agree', 'neutral', 'disagree'].includes(stance) ? stance : 'neutral';
    this.#redrawDisplay();
  }

  setPrompt(prompt) {
    this.#prompt = String(prompt || '').trim();
    this.#redrawDisplay();
  }

  setContribution(contribution) {
    this.#contribution = contribution || null;
    this.#redrawDisplay();
  }

  getWorldAnchor(id) {
    const anchor = this.#anchors[id];
    return this.group.localToWorld(anchor.clone());
  }

  getAvatarAnchor(stance) {
    const local = this.#avatarAnchors[stance] || this.#avatarAnchors.neutral;
    return this.group.localToWorld(local.clone());
  }

  getFocusWorldPoint() {
    return this.group.localToWorld(this.#focusPoint.clone());
  }

  #createTopicTexture() {
    this.#topicCanvas = document.createElement('canvas');
    this.#topicCanvas.width = 2048;
    this.#topicCanvas.height = 768;
    this.#topicCtx = this.#topicCanvas.getContext('2d');

    const tex = new THREE.CanvasTexture(this.#topicCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  #redrawDisplay() {
    if (!this.#topicCtx) return;

    const ctx = this.#topicCtx;
    const { width, height } = ctx.canvas;
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#05101d');
    bg.addColorStop(0.55, '#060d18');
    bg.addColorStop(1, '#03070f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#00ccff';
    ctx.lineWidth = 10;
    ctx.strokeRect(28, 28, width - 56, height - 56);

    ctx.fillStyle = '#00ccff';
    ctx.font = '800 44px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('NEXUS LIVE DEBATE', width / 2, 110);

    ctx.fillStyle = '#d8f3ff';
    ctx.font = '900 72px Arial Black, Arial, sans-serif';
    const lines = this.#wrapText(this.#topic.toUpperCase(), 1560);
    lines.forEach((line, index) => {
      ctx.fillText(line, width / 2, 225 + index * 86);
    });

    const cardY = 445;
    this.#drawStatusCard(ctx, 180, cardY, 360, 176, 'STANCE', this.#stance.toUpperCase(), this.#stanceColorHex(this.#stance));
    this.#drawStatusCard(
      ctx,
      620,
      cardY,
      360,
      176,
      'ARGUMENT',
      this.#contribution ? (this.#contribution.type === 'audio' ? 'VOICE NOTE READY' : 'TEXT ARGUMENT READY') : 'NO ARGUMENT YET',
      this.#contribution ? 0x7ae7ff : 0x566987
    );
    this.#drawStatusCard(ctx, 1060, cardY, 808, 176, 'PROMPT', truncateLine(this.#prompt, 96), 0xa98cff, true);

    ctx.fillStyle = '#8cb7d6';
    ctx.font = '700 28px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('Latest contribution', 172, 680);

    ctx.fillStyle = '#eff7ff';
    ctx.font = '600 30px Arial';
    ctx.fillText(this.#contributionSummary(), 172, 722);

    this.#topicTexture.needsUpdate = true;
  }

  #drawStatusCard(ctx, x, y, w, h, label, value, accent, compact = false) {
    ctx.fillStyle = 'rgba(12, 21, 38, 0.92)';
    ctx.strokeStyle = `#${accent.toString(16).padStart(6, '0')}`;
    ctx.lineWidth = 4;
    roundedRect(ctx, x, y, w, h, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9ccff3';
    ctx.font = '700 28px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 32, y + 46);

    ctx.fillStyle = '#f4fbff';
    ctx.font = compact ? '600 28px Arial' : '800 40px Arial';
    const lines = compact ? this.#wrapText(value, w - 72, 28) : this.#wrapText(value, w - 72, 40);
    lines.slice(0, compact ? 3 : 2).forEach((line, index) => {
      ctx.fillText(line, x + 32, y + 96 + index * (compact ? 34 : 42));
    });
  }

  #wrapText(text, maxWidth) {
    const ctx = this.#topicCtx;
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    words.forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  #contributionSummary() {
    if (!this.#contribution) {
      return 'No argument has been captured yet. Step onto ARGUMENT or press C to add one.';
    }

    if (this.#contribution.type === 'audio') {
      const transcript = truncateLine(this.#contribution.transcript || 'Voice note captured and queued for playback.');
      return `Voice note: ${transcript}`;
    }

    return truncateLine(this.#contribution.text || '');
  }

  #stanceColorHex(stance) {
    if (stance === 'agree') return 0x53ff9f;
    if (stance === 'disagree') return 0xff5a6b;
    return 0x5bd8ff;
  }

  dispose() {
    this.#topicTexture?.dispose();
    this.#reflectionTexture?.dispose();
    this.#stations.forEach((station) => {
      station.group.userData.labelTexture?.dispose();
    });
    this.group.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => m.dispose());
    });
  }
}
