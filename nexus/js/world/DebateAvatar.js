import * as THREE from 'three';

function createHologramMaterial(color = 0x5cd8ff) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0.34 }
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
        float scan = sin((vWorldPos.y + uTime * 1.7) * 52.0) * 0.5 + 0.5;
        vec3 color = uColor * (0.72 + fresnel * 1.2 + scan * 0.18);
        float alpha = clamp(uOpacity + fresnel * 0.38 + scan * 0.05, 0.0, 0.88);
        gl_FragColor = vec4(color, alpha);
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
  canvas.width = 440;
  canvas.height = 120;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(5, 12, 24, 0.82)';
  ctx.strokeStyle = 'rgba(113, 220, 255, 0.95)';
  ctx.lineWidth = 4;
  roundedRect(ctx, 16, 16, 408, 88, 22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#eefaff';
  ctx.font = '700 48px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 220, 60);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.center.set(0.5, 0);
  sprite.position.set(0, 1.72, 0);
  sprite.scale.set(1.15, 0.3, 1);
  return { sprite, texture };
}

function createContributionSprite(content) {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 220;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(8, 14, 26, 0.84)';
  ctx.strokeStyle = 'rgba(122, 231, 255, 0.95)';
  ctx.lineWidth = 4;
  roundedRect(ctx, 20, 20, 440, 162, 30);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(212, 182);
  ctx.lineTo(240, 214);
  ctx.lineTo(276, 182);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8, 14, 26, 0.84)';
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8ccff0';
  ctx.font = '700 26px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(content?.type === 'audio' ? 'VOICE NOTE' : 'ARGUMENT', 48, 62);

  ctx.fillStyle = '#f0fbff';
  ctx.font = '600 34px Arial';
  wrapLines(ctx, getContributionText(content), 384, 46, 106, 2, 40);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.center.set(0.5, 0);
  sprite.position.set(0, 2.06, 0);
  sprite.scale.set(1.18, 0.54, 1);
  return { sprite, texture };
}

function getContributionText(content) {
  if (!content) return '';
  if (content.type === 'audio') {
    const transcript = String(content.transcript || '').trim();
    return transcript || 'Voice note recorded and ready for playback.';
  }
  return String(content.text || '').trim();
}

function wrapLines(ctx, text, maxWidth, x, y, maxLines, lineHeight) {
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

  lines.slice(0, maxLines).forEach((entry, index) => {
    ctx.fillText(entry, x, y + index * lineHeight);
  });

  if (lines.length > maxLines) {
    const last = lines[maxLines - 1];
    ctx.fillText(`${last.replace(/[. ]+$/, '')}...`, x, y + (maxLines - 1) * lineHeight);
  }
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

export class DebateAvatar {
  group = new THREE.Group();
  #material = createHologramMaterial();
  #target = new THREE.Vector3();
  #lookTarget = new THREE.Vector3(0, 1.2, -1);
  #nameTag;
  #bubble = null;
  #tentacles = [];
  #stance = 'neutral';

  constructor({ label = 'YOU' } = {}) {
    this.group.visible = false;

    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.04, 16, 52),
      new THREE.MeshStandardMaterial({ color: 0x5bd8ff, emissive: 0x5bd8ff, emissiveIntensity: 1.1, transparent: true, opacity: 0.9 })
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.02;
    this.group.add(baseRing);
    this.group.userData.baseRing = baseRing;

    const body = new THREE.Group();
    body.position.y = 1.02;

    const bellOuter = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.64),
      this.#material
    );
    bellOuter.position.y = 0.52;
    bellOuter.scale.y = 0.74;
    body.add(bellOuter);

    const bellInner = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      this.#material
    );
    bellInner.position.y = 0.48;
    bellInner.scale.y = 0.68;
    body.add(bellInner);

    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * Math.PI * 2;
      const length = 0.8 * (0.84 + Math.random() * 0.3);
      const tentacle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.006, length, 8),
        this.#material
      );
      tentacle.position.set(Math.cos(angle) * 0.24, 0.2 - length * 0.5, Math.sin(angle) * 0.24);
      tentacle.userData.baseX = tentacle.position.x;
      tentacle.userData.baseZ = tentacle.position.z;
      tentacle.userData.baseLength = length;
      tentacle.userData.phase = angle + Math.random() * 0.6;
      body.add(tentacle);
      this.#tentacles.push(tentacle);
    }

    const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), this.#material);
    coreGlow.position.y = 0.34;
    body.add(coreGlow);

    this.group.userData.body = body;
    this.group.userData.bellOuter = bellOuter;
    this.group.userData.bellInner = bellInner;
    this.group.add(body);

    this.#nameTag = createNameTagSprite(label);
    body.add(this.#nameTag.sprite);
  }

  setVisible(visible) {
    this.group.visible = Boolean(visible);
  }

  setFocusTarget(target) {
    if (!target) return;
    this.#lookTarget.copy(target);
  }

  setStance(stance) {
    this.#stance = stance || 'neutral';
    let color = 0x5bd8ff;
    if (stance === 'agree') color = 0x53ff9f;
    if (stance === 'disagree') color = 0xff5a6b;
    this.#material.uniforms.uColor.value.setHex(color);
    this.group.userData.baseRing.material.color.setHex(color);
    this.group.userData.baseRing.material.emissive.setHex(color);
  }

  moveTo(position, immediate = false) {
    if (!position) return;
    this.#target.copy(position);
    if (immediate) this.group.position.copy(position);
  }

  setContribution(content) {
    if (this.#bubble) {
      this.group.userData.body.remove(this.#bubble.sprite);
      this.#bubble.texture.dispose();
      this.#bubble.sprite.material.dispose();
      this.#bubble = null;
    }

    if (!content) return;
    this.#bubble = createContributionSprite(content);
    this.group.userData.body.add(this.#bubble.sprite);
  }

  update(delta, time) {
    if (!this.group.visible) return;

    this.#material.uniforms.uTime.value = time;
    this.group.position.lerp(this.#target, 1 - Math.pow(0.0001, delta));

    const bob = Math.sin(time * 1.8) * 0.08;
    this.group.userData.body.position.y = 1.02 + bob;
    this.group.userData.bellOuter.scale.y = 0.74 + Math.sin(time * 3.6) * 0.05;
    this.group.userData.bellInner.scale.y = 0.68 + Math.sin(time * 3 + 0.6) * 0.04;
    this.group.userData.baseRing.rotation.z += delta * 0.35;

    this.#tentacles.forEach((tentacle, index) => {
      tentacle.scale.y = 1 + Math.sin(time * 4 + index * 0.3) * 0.06;
      tentacle.rotation.x = Math.sin(time * 1.8 + tentacle.userData.phase) * 0.2;
      tentacle.position.x = tentacle.userData.baseX + Math.sin(time * 1.6 + tentacle.userData.phase) * 0.03;
      tentacle.position.z = tentacle.userData.baseZ + Math.cos(time * 1.4 + tentacle.userData.phase) * 0.03;
    });

    const flatLook = this.#lookTarget.clone();
    flatLook.y = this.group.position.y + 1.1;
    this.group.lookAt(flatLook);
  }
}
