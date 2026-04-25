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

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createReflectionTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, 'rgba(170, 225, 255, 0.48)');
  gradient.addColorStop(0.35, 'rgba(120, 205, 255, 0.22)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class JubileeDebateRoom {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;

    this.center = new THREE.Vector3(0, 0, -52);
    this.radius = 10;
    this.bounds = {
      minX: this.center.x - 8.9,
      maxX: this.center.x + 8.9,
      minZ: this.center.z - 8.9,
      maxZ: this.center.z + 8.9
    };
    this.spawnPoint = { x: this.center.x, y: 0, z: this.center.z + 5.5 };
    this.obstacles = [];
    this.floor = null;
    this.topicText = 'Jubilee Debate: The Future of Civic Dialogue';
    this.topicTexture = null;
    this.reflectionTexture = null;
    this.centerObject = null;
    this.centerObjectPivot = null;
    this.centerObjectLight = null;
    this.centerObjectFillLight = null;
    this.centerObjectBaseY = 1.78;
    this.time = 0;
  }

  build() {
    const starTexture = createStarfieldTexture();

    const outerFloor = new THREE.Mesh(
      new THREE.CircleGeometry(this.radius + 0.35, 72),
      new THREE.MeshPhysicalMaterial({
        color: 0x0c1422,
        roughness: 0.34,
        metalness: 0.18,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14
      })
    );
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.copy(this.center);
    outerFloor.receiveShadow = true;
    this.group.add(outerFloor);

    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(7.4, 7.9, 0.5, 72),
      new THREE.MeshPhysicalMaterial({
        color: 0x102035,
        roughness: 0.26,
        metalness: 0.2,
        clearcoat: 0.72,
        clearcoatRoughness: 0.12
      })
    );
    stage.position.set(this.center.x, 0.25, this.center.z);
    stage.castShadow = true;
    stage.receiveShadow = true;
    this.group.add(stage);

    const stageWood = new THREE.Mesh(
      new THREE.CircleGeometry(6.95, 72),
      new THREE.MeshPhysicalMaterial({
        color: 0x6f4b33,
        roughness: 0.28,
        metalness: 0.04,
        clearcoat: 0.84,
        clearcoatRoughness: 0.14
      })
    );
    stageWood.rotation.x = -Math.PI / 2;
    stageWood.position.set(this.center.x, 0.51, this.center.z);
    stageWood.receiveShadow = true;
    this.group.add(stageWood);

    const neonStageEdge = new THREE.Mesh(
      new THREE.TorusGeometry(7.72, 0.1, 20, 140),
      new THREE.MeshStandardMaterial({
        color: 0x79ecff,
        emissive: 0x66dcff,
        emissiveIntensity: 1.15,
        roughness: 0.2
      })
    );
    neonStageEdge.rotation.x = Math.PI / 2;
    neonStageEdge.position.set(this.center.x, 0.24, this.center.z);
    this.group.add(neonStageEdge);

    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 1.06, 0.64, 36),
      new THREE.MeshPhysicalMaterial({
        color: 0x8d949f,
        roughness: 0.2,
        metalness: 0.72,
        clearcoat: 0.5,
        clearcoatRoughness: 0.2
      })
    );
    podium.position.set(this.center.x, 0.82, this.center.z + 0.2);
    podium.castShadow = true;
    podium.receiveShadow = true;
    this.group.add(podium);

    const coffeeTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 0.08, 40),
      new THREE.MeshPhysicalMaterial({
        color: 0xbec5cf,
        roughness: 0.12,
        metalness: 0.78,
        clearcoat: 0.62,
        clearcoatRoughness: 0.12
      })
    );
    coffeeTop.position.set(this.center.x, 0.58, this.center.z + 0.2);
    this.group.add(coffeeTop);

    // Central moderator seat.
    const moderatorBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.65, 0.22, 28),
      new THREE.MeshPhysicalMaterial({
        color: 0x1d2a3c,
        roughness: 0.28,
        metalness: 0.24,
        clearcoat: 0.6,
        clearcoatRoughness: 0.16
      })
    );
    moderatorBase.position.set(this.center.x, 0.66, this.center.z);
    moderatorBase.castShadow = true;
    moderatorBase.receiveShadow = true;
    this.group.add(moderatorBase);

    const moderatorSeat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.5, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: 0xdce5ef, roughness: 0.76 })
    );
    moderatorSeat.position.set(this.center.x, 0.84, this.center.z);
    this.group.add(moderatorSeat);

    const moderatorBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.58, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xc8d2df, roughness: 0.72 })
    );
    moderatorBack.position.set(this.center.x, 1.16, this.center.z - 0.26);
    this.group.add(moderatorBack);

    const moderatorGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.04, 18, 64),
      new THREE.MeshStandardMaterial({ color: 0x84e8ff, emissive: 0x67dcff, emissiveIntensity: 0.86 })
    );
    moderatorGlow.rotation.x = Math.PI / 2;
    moderatorGlow.position.set(this.center.x, 0.67, this.center.z);
    this.group.add(moderatorGlow);

    // Participant seating around center.
    const participantCount = 10;
    const seatRadius = 4.95;
    const seatMat = new THREE.MeshStandardMaterial({ color: 0xbec7d2, roughness: 0.82 });
    const seatBackMat = new THREE.MeshStandardMaterial({ color: 0xadb8c7, roughness: 0.78 });

    for (let i = 0; i < participantCount; i += 1) {
      const angle = (i / participantCount) * Math.PI * 2;
      const x = this.center.x + Math.cos(angle) * seatRadius;
      const z = this.center.z + Math.sin(angle) * seatRadius;

      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.78), seatMat);
      seat.position.set(x, 0.74, z);
      seat.castShadow = true;
      seat.receiveShadow = true;
      seat.lookAt(this.center.x, 0.74, this.center.z);
      this.group.add(seat);

      const back = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.1), seatBackMat);
      back.position.set(x, 1.04, z);
      back.lookAt(this.center.x, 1.04, this.center.z);
      back.translateZ(-0.36);
      this.group.add(back);
    }

    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(this.radius, this.radius, 6.4, 80, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0x091320,
        roughness: 0.56,
        metalness: 0.16,
        side: THREE.DoubleSide
      })
    );
    wall.position.set(this.center.x, 3.2, this.center.z);
    this.group.add(wall);

    const panelMat = new THREE.MeshStandardMaterial({ map: starTexture, emissive: 0x123f79, emissiveIntensity: 0.32 });
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 3.1), panelMat);
      panel.position.set(
        this.center.x + Math.cos(angle) * (this.radius - 0.2),
        2.85,
        this.center.z + Math.sin(angle) * (this.radius - 0.2)
      );
      panel.lookAt(this.center.x, 2.85, this.center.z);
      this.group.add(panel);
    }

    const trimMat = new THREE.MeshStandardMaterial({ color: 0x7ae7ff, emissive: 0x62ddff, emissiveIntensity: 0.9 });
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.35, 0.08), trimMat);
      trim.position.set(
        this.center.x + Math.cos(angle) * (this.radius - 0.07),
        2.75,
        this.center.z + Math.sin(angle) * (this.radius - 0.07)
      );
      this.group.add(trim);
    }

    this.topicTexture = this.#createTopicTexture(this.topicText);
    const topicScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 3.15),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.topicTexture
      })
    );
    topicScreen.position.set(this.center.x, 3.05, this.center.z - this.radius + 0.28);
    topicScreen.lookAt(this.center.x, 3.05, this.center.z);
    this.group.add(topicScreen);

    this.reflectionTexture = createReflectionTexture();
    const screenReflection = new THREE.Mesh(
      new THREE.PlaneGeometry(5.7, 6.8),
      new THREE.MeshBasicMaterial({
        map: this.reflectionTexture,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    screenReflection.rotation.x = -Math.PI / 2;
    screenReflection.position.set(this.center.x, 0.53, this.center.z - 6.6);
    this.group.add(screenReflection);

    const screenLight = new THREE.SpotLight(0xb9e8ff, 1.35, 18, Math.PI / 6, 0.44, 1.2);
    screenLight.position.set(this.center.x, 3.15, this.center.z - 9.25);
    screenLight.target.position.set(this.center.x, 0.85, this.center.z - 2.8);
    this.group.add(screenLight);
    this.group.add(screenLight.target);

    const topRingOuter = new THREE.Mesh(
      new THREE.TorusGeometry(3.1, 0.34, 24, 100),
      new THREE.MeshStandardMaterial({ color: 0xeef5ff, emissive: 0x72dcff, emissiveIntensity: 0.6 })
    );
    topRingOuter.rotation.x = Math.PI / 2;
    topRingOuter.position.set(this.center.x, 5.65, this.center.z);
    this.group.add(topRingOuter);

    const topRingInner = new THREE.Mesh(
      new THREE.TorusGeometry(1.95, 0.2, 20, 90),
      new THREE.MeshStandardMaterial({ color: 0xf4f8ff, emissive: 0x67d7ff, emissiveIntensity: 0.85 })
    );
    topRingInner.rotation.x = Math.PI / 2;
    topRingInner.position.set(this.center.x, 5.45, this.center.z);
    this.group.add(topRingInner);

    const trussRing = new THREE.Mesh(
      new THREE.TorusGeometry(8.85, 0.09, 12, 110),
      new THREE.MeshStandardMaterial({ color: 0x1b2432, roughness: 0.7, metalness: 0.5 })
    );
    trussRing.rotation.x = Math.PI / 2;
    trussRing.position.set(this.center.x, 4.55, this.center.z);
    this.group.add(trussRing);

    for (let i = 0; i < 26; i += 1) {
      const angle = (i / 26) * Math.PI * 2;
      const lightPod = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbbeaff, emissiveIntensity: 1.1 })
      );
      lightPod.position.set(
        this.center.x + Math.cos(angle) * 8.85,
        4.5,
        this.center.z + Math.sin(angle) * 8.85
      );
      this.group.add(lightPod);
    }

    const ambient = new THREE.AmbientLight(0x8eb7ff, 0.28);
    this.group.add(ambient);

    const key = new THREE.SpotLight(0xc9ebff, 1.05, 28, Math.PI / 8, 0.34, 1.1);
    key.position.set(this.center.x, 6.4, this.center.z + 3.4);
    key.target.position.set(this.center.x, 0.7, this.center.z + 0.2);
    this.group.add(key);
    this.group.add(key.target);

    const fill = new THREE.DirectionalLight(0x6ecfff, 0.55);
    fill.position.set(this.center.x + 6, 5.2, this.center.z - 5);
    this.group.add(fill);

    const back = new THREE.DirectionalLight(0x4dbdff, 0.4);
    back.position.set(this.center.x - 7, 4.5, this.center.z + 5);
    this.group.add(back);

    this.obstacles.push({
      minX: this.center.x - 1.1,
      maxX: this.center.x + 1.1,
      minZ: this.center.z - 1.1,
      maxZ: this.center.z + 1.1
    });

    this.scene.add(this.group);

    return {
      bounds: this.bounds,
      obstacles: this.obstacles,
      spawnPoint: this.spawnPoint,
      floorMeshes: [outerFloor]
    };
  }

  update(delta) {
    if (!this.group.visible) return;
    this.time += delta;
    if (!this.centerObject) return;

    const bob = Math.sin(this.time * 1.65) * 0.08;
    this.centerObject.position.y = this.centerObjectBaseY + bob;
    if (this.centerObjectPivot) this.centerObjectPivot.rotation.y += delta * 0.6;
  }

  setCenterObject(model) {
    this.clearCenterObject();
    if (!model) return;

    const wrapper = new THREE.Group();
    wrapper.position.set(this.center.x, this.centerObjectBaseY, this.center.z);
    const pivot = new THREE.Group();
    wrapper.add(pivot);

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    const targetSize = 1.9;
    const scale = targetSize / maxDim;
    model.scale.multiplyScalar(scale);

    const centeredBox = new THREE.Box3().setFromObject(model);
    const centered = centeredBox.getCenter(new THREE.Vector3());
    const minY = centeredBox.min.y;
    // True center alignment: keep X/Z centered and place model to stand on the local floor.
    model.position.set(-centered.x, -minY + 0.15, -centered.z);

    model.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
    });

    pivot.add(model);
    this.group.add(wrapper);
    this.centerObject = wrapper;
    this.centerObjectPivot = pivot;

    const keyLight = new THREE.SpotLight(0xbef3ff, 1.9, 10, Math.PI / 5, 0.45, 1.25);
    keyLight.position.set(this.center.x, this.centerObjectBaseY + 2.8, this.center.z + 0.6);
    keyLight.target = wrapper;
    this.group.add(keyLight);
    this.group.add(keyLight.target);
    this.centerObjectLight = keyLight;

    const fillLight = new THREE.PointLight(0x6edbff, 0.75, 5.8, 1.9);
    fillLight.position.set(this.center.x, this.centerObjectBaseY + 0.9, this.center.z);
    this.group.add(fillLight);
    this.centerObjectFillLight = fillLight;
  }

  clearCenterObject() {
    if (!this.centerObject) return;
    this.centerObject.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    });
    this.group.remove(this.centerObject);
    this.centerObject = null;
    this.centerObjectPivot = null;

    if (this.centerObjectLight) {
      this.group.remove(this.centerObjectLight);
      if (this.centerObjectLight.target) this.group.remove(this.centerObjectLight.target);
      this.centerObjectLight = null;
    }
    if (this.centerObjectFillLight) {
      this.group.remove(this.centerObjectFillLight);
      this.centerObjectFillLight = null;
    }
  }

  dispose() {
    this.clearCenterObject();

    if (this.topicTexture) {
      this.topicTexture.dispose();
      this.topicTexture = null;
    }
    if (this.reflectionTexture) {
      this.reflectionTexture.dispose();
      this.reflectionTexture = null;
    }

    this.group.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((mat) => mat.dispose());
      } else {
        obj.material.dispose();
      }
    });
    this.scene.remove(this.group);
  }

  setTopic(topic) {
    const cleaned = String(topic || '').trim();
    if (!cleaned) return;
    this.topicText = cleaned;
    this.#drawTopicTexture(this.topicText);
  }

  #createTopicTexture(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 768;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.#drawTopicTexture(text, canvas, texture);
    return texture;
  }

  #drawTopicTexture(text, canvas = null, texture = null) {
    const targetTexture = texture || this.topicTexture;
    if (!targetTexture) return;
    const targetCanvas = canvas || targetTexture.image;
    const ctx = targetCanvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);

    ctx.fillStyle = '#06080c';
    ctx.font = '800 44px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('JUBILEE LIVE DEBATE', targetCanvas.width / 2, 110);

    ctx.fillStyle = '#050608';
    const fit = this.#fitTopicLayout(ctx, text.toUpperCase(), 1620, 4, 98, 44);
    ctx.font = `900 ${fit.fontSize}px Arial Black, Arial, sans-serif`;
    fit.lines.forEach((line, idx) => {
      ctx.fillText(line, targetCanvas.width / 2, 286 + idx * (fit.fontSize + 14));
    });

    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 16;
    ctx.strokeRect(34, 34, targetCanvas.width - 68, targetCanvas.height - 68);

    targetTexture.needsUpdate = true;
  }

  #wrapText(ctx, text, maxWidth) {
    const words = text.split(/\s+/).filter(Boolean);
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

  #fitTopicLayout(ctx, text, maxWidth, maxLines, startSize, minSize) {
    let size = startSize;
    let lines = [];

    while (size >= minSize) {
      ctx.font = `900 ${size}px Arial Black, Arial, sans-serif`;
      lines = this.#wrapText(ctx, text, maxWidth);
      if (lines.length <= maxLines) break;
      size -= 6;
    }

    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      const last = lines[maxLines - 1];
      lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, -3)}...` : last;
    }

    return { fontSize: size, lines };
  }
}
