import * as THREE from 'three';
import { createContributionBubbleSprite } from './ContributionBubbleSprite.js';

function createHoloMat(color = 0x5cd8ff, opacity = 0.24) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity }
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
        float fresnel = pow(1.0 - max(dot(normalize(vNormalW), viewDir), 0.0), 2.2);
        float scan = sin((vWorldPos.y + uTime * 1.7) * 75.0) * 0.5 + 0.5;
        vec3 color = uColor * (0.7 + fresnel * 1.15 + scan * 0.12);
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

function createNameTag(text) {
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
  // Positioned relative to jellyfish body (not root) so it stays above the bell.
  sprite.position.set(0, 1.0, 0);
  return { sprite, texture };
}

function createRemoteJellyfish(material) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.08;

  const bellOuter = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    material
  );
  bellOuter.position.y = 0.56;
  bellOuter.scale.y = 0.72;
  body.add(bellOuter);

  const bellInner = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    material
  );
  bellInner.position.y = 0.5;
  bellInner.scale.y = 0.66;
  body.add(bellInner);

  const tentacles = [];
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const len = 0.7 * (0.85 + Math.random() * 0.35);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.004, len, 8), material);
    const x = Math.cos(angle) * 0.22;
    const z = Math.sin(angle) * 0.22;
    t.position.set(x, 0.2 - len * 0.5, z);
    t.userData.baseX = x;
    t.userData.baseZ = z;
    t.userData.baseLength = len;
    t.userData.phase = angle;
    body.add(t);
    tentacles.push(t);
  }

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), material);
  core.position.y = 0.34;
  body.add(core);

  root.add(body);

  return { root, body, bellOuter, bellInner, tentacles };
}

export class RemoteAvatarManager {
  constructor(scene) {
    this.scene = scene;
    this.avatars = new Map();
    this.time = 0;
  }

  upsertPeer(id, username = 'Guest') {
    if (this.avatars.has(id)) {
      const peer = this.avatars.get(id);
      if (peer.username !== username) this.#setName(peer, username);
      return;
    }

    const material = createHoloMat();
    const rig = createRemoteJellyfish(material);
    const tag = createNameTag(username);
    tag.sprite.userData.clickAction = 'peer-name';
    tag.sprite.userData.peerId = id;
    rig.body.add(tag.sprite);

    const peer = {
      id,
      username,
      material,
      rig,
      tag,
      targetPos: new THREE.Vector3(),
      targetYaw: 0,
      sentiment: 'neutral',
      room: 'main',
      hasVoted: false,
      networkVisible: true,
      contribution: null,
      contributionBubble: null
    };

    this.scene.add(rig.root);
    this.avatars.set(id, peer);
  }

  removePeer(id) {
    const peer = this.avatars.get(id);
    if (!peer) return;

    peer.rig.root.traverse((obj) => {
      if (obj.isMesh) obj.geometry.dispose();
    });
    peer.material.dispose();
    peer.tag.texture.dispose();
    peer.tag.sprite.material.dispose();
    if (peer.contributionBubble) {
      peer.contributionBubble.texture.dispose();
      peer.contributionBubble.sprite.material.dispose();
    }
    this.scene.remove(peer.rig.root);
    this.avatars.delete(id);
  }

  setPeerContribution(id, contribution, username = 'Guest') {
    if (!id) return;
    this.upsertPeer(id, username);
    const peer = this.avatars.get(id);
    peer.contribution = contribution || null;

    if (peer.contributionBubble) {
      peer.rig.body.remove(peer.contributionBubble.sprite);
      peer.contributionBubble.texture.dispose();
      peer.contributionBubble.sprite.material.dispose();
      peer.contributionBubble = null;
    }

    if (!peer.contribution) return;
    peer.contributionBubble = createContributionBubbleSprite(peer.contribution, {
      seed: `${id}-${peer.contribution?.createdAt || peer.contribution?.text || ''}`,
      y: 1.24
    });
    peer.contributionBubble.sprite.userData.clickAction = 'peer-contribution';
    peer.contributionBubble.sprite.userData.peerId = id;
    peer.rig.body.add(peer.contributionBubble.sprite);
  }

  getPeerContribution(id) {
    return this.avatars.get(id)?.contribution || null;
  }

  getPeerUsername(id) {
    return this.avatars.get(id)?.username || 'Guest';
  }

  getInteractiveSprites() {
    const sprites = [];
    this.avatars.forEach((peer) => {
      if (!peer.rig.root.visible) return;
      if (peer.tag?.sprite) sprites.push(peer.tag.sprite);
      if (peer.contributionBubble?.sprite) sprites.push(peer.contributionBubble.sprite);
    });
    return sprites;
  }

  updatePeerState(id, username, state) {
    if (!state) return;
    this.upsertPeer(id, username);
    const peer = this.avatars.get(id);

    peer.targetPos.set(state.position?.x || 0, 0, state.position?.z || 0);
    peer.targetYaw = state.yaw || 0;
    peer.room = state.room || 'main';
    peer.hasVoted = Boolean(state.hasVoted);
    peer.networkVisible = state.visible !== false;

    if (state.sentiment && state.sentiment !== peer.sentiment) {
      peer.sentiment = state.sentiment;
      let colorHex = 0x5cd8ff;
      if (state.sentiment === 'agree') colorHex = 0x53ff9f;
      if (state.sentiment === 'disagree') colorHex = 0xff5a6b;
      peer.material.uniforms.uColor.value.setHex(colorHex);
    }
  }

  update(delta, viewerContext = {}) {
    this.time += delta;
    const localRoom = viewerContext.localRoom || 'main';
    const localHasVoted = Boolean(viewerContext.localHasVoted);

    this.avatars.forEach((peer) => {
      let shouldRender = peer.networkVisible;
      if (localRoom === 'debate') {
        shouldRender = shouldRender && peer.room === 'debate' && localHasVoted && peer.hasVoted;
      }
      peer.rig.root.visible = shouldRender;
      if (peer.contributionBubble?.sprite) {
        peer.contributionBubble.sprite.visible = shouldRender && localRoom === 'debate' && peer.room === 'debate';
      }

      peer.material.uniforms.uTime.value = this.time;
      peer.rig.root.position.lerp(peer.targetPos, Math.min(1, delta * 6.5));

      const targetQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), peer.targetYaw);
      peer.rig.root.quaternion.slerp(targetQ, Math.min(1, delta * 6));

      const movePhase = Math.sin(this.time * 2.2 + peer.targetPos.x * 0.2);
      const contraction = (Math.sin(this.time * 2.8) * 0.5 + 0.5);

      peer.rig.body.position.y = 1.08 + movePhase * 0.035;
      const radial = 1 - contraction * 0.14;
      const vertical = 0.72 + contraction * 0.18;
      peer.rig.bellOuter.scale.set(radial, vertical, radial);
      peer.rig.bellInner.scale.set(radial * 0.94, vertical * 0.93, radial * 0.94);

      peer.rig.tentacles.forEach((t, idx) => {
        const phase = t.userData.phase || idx * 0.3;
        const swayX = Math.sin(this.time * 3.2 + phase) * 0.04;
        const swayZ = Math.cos(this.time * 2.6 + phase) * 0.04;
        const stretch = 1 + (1 - contraction) * 0.24;

        t.position.x = t.userData.baseX + swayX;
        t.position.z = t.userData.baseZ + swayZ;
        t.position.y = 0.2 - (t.userData.baseLength * stretch) * 0.5;
        t.scale.y = stretch;
      });
    });
  }

  #setName(peer, name) {
    peer.username = name;
    peer.tag.texture.dispose();
    peer.tag.sprite.material.dispose();
    peer.rig.body.remove(peer.tag.sprite);
    peer.tag = createNameTag(name);
    peer.tag.sprite.userData.clickAction = 'peer-name';
    peer.tag.sprite.userData.peerId = peer.id;
    peer.rig.body.add(peer.tag.sprite);
  }

  dispose() {
    Array.from(this.avatars.keys()).forEach((id) => this.removePeer(id));
  }
}
