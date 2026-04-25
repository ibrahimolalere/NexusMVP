import * as THREE from 'three';
import { createContributionBubbleSprite } from './ContributionBubbleSprite.js';

const UP_AXIS = new THREE.Vector3(0, 1, 0);

function createHologramMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x5cd8ff) },
      uOpacity: { value: 0.28 }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;

      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(normalize(vNormalW), viewDir), 0.0), 2.4);
        float scan = sin((vWorldPos.y + uTime * 1.7) * 85.0) * 0.5 + 0.5;

        float glow = 0.65 + fresnel * 1.2 + scan * 0.14;
        vec3 color = uColor * glow;
        float alpha = uOpacity + fresnel * 0.34 + scan * 0.04;

        gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.78));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
}

function createNameTagSprite(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(8,14,24,0.72)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(120,215,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
  ctx.fillStyle = '#e8f7ff';
  ctx.font = '700 40px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height * 0.54);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.center.set(0.5, 0);
  sprite.scale.set(0.9, 0.22, 1);
  sprite.position.set(0, 1.55, 0);
  return { sprite, texture };
}

export class Avatar {
  constructor({ scene, bounds, obstacles }) {
    this.scene = scene;
    this.bounds = bounds;
    this.obstacles = obstacles;

    this.root = new THREE.Group();
    this.root.position.set(0, 0, -2);

    this.body = new THREE.Group();
    this.body.position.y = 1.08;

    this.holoMaterial = createHologramMaterial();
    this.handMaterial = createHologramMaterial();

    this.desktopVisual = this.#createJellyfish(1);
    this.desktopVisual.traverse((obj) => {
      if (obj.isMesh) obj.raycast = () => {};
    });

    this.vrTorso = this.#createJellyfish(0.58, true);
    this.vrTorso.visible = false;

    this.body.add(this.desktopVisual);
    this.body.add(this.vrTorso);
    this.root.add(this.body);
    this.scene.add(this.root);
    this.nameTag = null;
    this.contributionBubble = null;
    this.contribution = null;
    this.setUsername('You');

    this.vrHands = [];
    this.moveSpeed = 4.2;
    this.turnLerp = 10;
    this.idleTime = 0;
    this.isMoving = false;

    this.tmpDir = new THREE.Vector3();
    this.tmpNext = new THREE.Vector3();
    this.tmpLookQ = new THREE.Quaternion();
    this.tmpXRPos = new THREE.Vector3();
    this.tmpForward = new THREE.Vector3(0, 0, 1);

    this.desktopBellOuter = this.desktopVisual.userData.bellOuter;
    this.desktopBellInner = this.desktopVisual.userData.bellInner;
    this.desktopTentacles = this.desktopVisual.userData.tentacles;
    this.vrBellOuter = this.vrTorso.userData.bellOuter;
    this.vrBellInner = this.vrTorso.userData.bellInner;
    this.vrTentacles = this.vrTorso.userData.tentacles;
    this.sentiment = 'neutral';
  }

  setSentimentColor(sentiment) {
    this.sentiment = sentiment || 'neutral';
    let colorHex = 0x5cd8ff;
    if (sentiment === 'agree') colorHex = 0x53ff9f;
    if (sentiment === 'disagree') colorHex = 0xff5a6b;

    this.holoMaterial.uniforms.uColor.value.setHex(colorHex);
    this.handMaterial.uniforms.uColor.value.setHex(colorHex);
  }

  setNavigationContext(bounds, obstacles) {
    this.bounds = bounds;
    this.obstacles = obstacles || [];
  }

  setUsername(username) {
    if (this.nameTag) {
      this.body.remove(this.nameTag.sprite);
      this.nameTag.texture.dispose();
      this.nameTag.sprite.material.dispose();
    }
    this.nameTag = createNameTagSprite(username || 'You');
    this.nameTag.sprite.userData.clickAction = 'self-name';
    this.body.add(this.nameTag.sprite);
  }

  setContribution(contribution) {
    this.contribution = contribution || null;
    if (this.contributionBubble) {
      this.body.remove(this.contributionBubble.sprite);
      this.contributionBubble.texture.dispose();
      this.contributionBubble.sprite.material.dispose();
      this.contributionBubble = null;
    }
    if (!this.contribution) return;

    this.contributionBubble = createContributionBubbleSprite(this.contribution, {
      seed: this.contribution?.createdAt || this.contribution?.text || 'self',
      y: 1.84
    });
    this.contributionBubble.sprite.userData.clickAction = 'self-contribution';
    this.body.add(this.contributionBubble.sprite);
  }

  getContribution() {
    return this.contribution;
  }

  setContributionVisible(visible) {
    if (this.contributionBubble?.sprite) this.contributionBubble.sprite.visible = Boolean(visible);
  }

  getInteractiveSprites() {
    const sprites = [];
    if (this.nameTag?.sprite) sprites.push(this.nameTag.sprite);
    if (this.contributionBubble?.sprite) sprites.push(this.contributionBubble.sprite);
    return sprites;
  }

  #createJellyfish(scale = 1, compact = false) {
    const group = new THREE.Group();

    const bellOuter = new THREE.Mesh(
      new THREE.SphereGeometry(0.46 * scale, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.holoMaterial
    );
    bellOuter.position.y = 0.56 * scale;
    bellOuter.scale.y = 0.72;
    group.add(bellOuter);

    const bellInner = new THREE.Mesh(
      new THREE.SphereGeometry(0.34 * scale, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.holoMaterial
    );
    bellInner.position.y = 0.5 * scale;
    bellInner.scale.y = 0.66;
    group.add(bellInner);

    const tentacles = [];
    const tentacleCount = compact ? 6 : 14;
    const ringRadius = 0.24 * scale;
    for (let i = 0; i < tentacleCount; i += 1) {
      const angle = (i / tentacleCount) * Math.PI * 2;
      const length = (compact ? 0.42 : 0.82) * scale * (0.85 + Math.random() * 0.4);
      const tentacle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02 * scale, 0.005 * scale, length, 8),
        this.holoMaterial
      );
      const x = Math.cos(angle) * ringRadius;
      const z = Math.sin(angle) * ringRadius;
      tentacle.position.set(x, 0.2 * scale - length * 0.5, z);
      tentacle.userData.baseX = x;
      tentacle.userData.baseZ = z;
      tentacle.userData.phase = angle + Math.random() * 0.7;
      tentacle.userData.baseLength = length;
      group.add(tentacle);
      tentacles.push(tentacle);
    }

    const coreGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.08 * scale, 12, 10),
      this.holoMaterial
    );
    coreGlow.position.y = 0.34 * scale;
    group.add(coreGlow);

    group.userData.bellOuter = bellOuter;
    group.userData.bellInner = bellInner;
    group.userData.tentacles = tentacles;
    return group;
  }

  #createHandProxy() {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), this.handMaterial);
    hand.raycast = () => {};
    return hand;
  }

  attachVRHands(controllerGrips) {
    this.vrHands.forEach((hand) => {
      if (hand.parent) hand.parent.remove(hand);
    });
    this.vrHands.length = 0;

    controllerGrips.forEach((grip) => {
      const hand = this.#createHandProxy();
      grip.add(hand);
      this.vrHands.push(hand);
    });
  }

  updateDesktop(delta, moveInput) {
    this.desktopVisual.visible = true;
    this.vrTorso.visible = false;

    this.tmpDir.set(moveInput.x, 0, moveInput.z);

    this.isMoving = this.tmpDir.lengthSq() > 0.0001;

    if (this.isMoving) {
      this.tmpDir.normalize();
      this.tmpNext.copy(this.root.position).addScaledVector(this.tmpDir, this.moveSpeed * delta);

      if (!this.#isInsideObstacle(this.tmpNext)) {
        this.tmpNext.x = THREE.MathUtils.clamp(this.tmpNext.x, this.bounds.minX + 0.6, this.bounds.maxX - 0.6);
        this.tmpNext.z = THREE.MathUtils.clamp(this.tmpNext.z, this.bounds.minZ + 0.6, this.bounds.maxZ - 0.6);
        this.root.position.lerp(this.tmpNext, 0.85);
      }

      const facing = Math.atan2(this.tmpDir.x, this.tmpDir.z);
      this.tmpLookQ.setFromAxisAngle(UP_AXIS, facing);
      this.root.quaternion.slerp(this.tmpLookQ, Math.min(1, delta * this.turnLerp));
    }

    this.#updateAnimation(delta, this.isMoving);
  }

  updateVR(delta, xrCamera) {
    this.desktopVisual.visible = false;
    this.vrTorso.visible = true;

    xrCamera.getWorldPosition(this.tmpXRPos);

    const clampedX = THREE.MathUtils.clamp(this.tmpXRPos.x, this.bounds.minX + 0.6, this.bounds.maxX - 0.6);
    const clampedZ = THREE.MathUtils.clamp(this.tmpXRPos.z, this.bounds.minZ + 0.6, this.bounds.maxZ - 0.6);
    this.root.position.set(clampedX, 0, clampedZ);
    this.vrTorso.position.y = Math.max(0.4, this.tmpXRPos.y - 1.0);

    this.#updateAnimation(delta, false);
  }

  #updateAnimation(delta, isMoving) {
    this.idleTime += delta;
    this.holoMaterial.uniforms.uTime.value = this.idleTime;
    this.handMaterial.uniforms.uTime.value = this.idleTime;

    const pulseSpeed = isMoving ? 5.4 : 2.15;
    const contraction = (Math.sin(this.idleTime * pulseSpeed) * 0.5 + 0.5);
    const drift = Math.sin(this.idleTime * (isMoving ? 2.9 : 1.15));

    this.body.position.y = 1.08 + drift * (isMoving ? 0.032 : 0.052);
    const targetTilt = isMoving ? 0.16 : 0.04;
    this.body.rotation.x = THREE.MathUtils.lerp(this.body.rotation.x, targetTilt, Math.min(1, delta * 4.2));

    this.#animateJellyRig(this.desktopBellOuter, this.desktopBellInner, this.desktopTentacles, contraction, isMoving);
    this.#animateJellyRig(this.vrBellOuter, this.vrBellInner, this.vrTentacles, contraction, false);
  }

  #animateJellyRig(bellOuter, bellInner, tentacles, contraction, isMoving) {
    if (!bellOuter || !bellInner || !tentacles) return;

    const radial = 1 - contraction * 0.16;
    const vertical = 0.72 + contraction * 0.21;
    bellOuter.scale.set(radial, vertical, radial);
    bellInner.scale.set(radial * 0.94, vertical * 0.93, radial * 0.94);

    const swayAmp = isMoving ? 0.065 : 0.038;
    const swayFreq = isMoving ? 6.4 : 3.1;
    const stretch = 0.96 + (1 - contraction) * (isMoving ? 0.42 : 0.26);

    tentacles.forEach((tentacle, idx) => {
      const phase = tentacle.userData.phase || idx * 0.2;
      const baseX = tentacle.userData.baseX || 0;
      const baseZ = tentacle.userData.baseZ || 0;
      const baseLength = tentacle.userData.baseLength || 0.6;

      const swayX = Math.sin(this.idleTime * swayFreq + phase) * swayAmp;
      const swayZ = Math.cos(this.idleTime * (swayFreq * 0.82) + phase * 1.2) * swayAmp;
      tentacle.position.x = baseX + swayX;
      tentacle.position.z = baseZ + swayZ;
      tentacle.position.y = 0.2 - (baseLength * stretch) * 0.5;
      tentacle.scale.y = stretch;
      tentacle.rotation.z = swayX * 1.8;
      tentacle.rotation.x = swayZ * 1.2;
    });
  }

  #isInsideObstacle(position) {
    return this.obstacles.some((o) => (
      position.x > o.minX &&
      position.x < o.maxX &&
      position.z > o.minZ &&
      position.z < o.maxZ
    ));
  }

  getPosition() {
    return this.root.position;
  }

  getForward() {
    return this.tmpForward.set(0, 0, 1).applyQuaternion(this.root.quaternion).setY(0).normalize();
  }

  getYaw() {
    return this.root.rotation.y;
  }

  getSentiment() {
    return this.sentiment;
  }

  teleportTo(target) {
    if (!target) return;

    const clampedX = THREE.MathUtils.clamp(target.x ?? this.root.position.x, this.bounds.minX + 0.6, this.bounds.maxX - 0.6);
    const clampedZ = THREE.MathUtils.clamp(target.z ?? this.root.position.z, this.bounds.minZ + 0.6, this.bounds.maxZ - 0.6);
    this.root.position.set(clampedX, 0, clampedZ);
  }

  dispose() {
    this.vrHands.forEach((hand) => {
      if (hand.parent) hand.parent.remove(hand);
      hand.geometry.dispose();
    });
    this.vrHands.length = 0;

    this.root.traverse((obj) => {
      if (obj.isMesh) obj.geometry.dispose();
    });

    this.holoMaterial.dispose();
    this.handMaterial.dispose();
    if (this.contributionBubble) {
      this.contributionBubble.texture.dispose();
      this.contributionBubble.sprite.material.dispose();
      this.contributionBubble = null;
    }
    if (this.nameTag) {
      this.nameTag.texture.dispose();
      this.nameTag.sprite.material.dispose();
      this.nameTag = null;
    }
    this.scene.remove(this.root);
  }
}
