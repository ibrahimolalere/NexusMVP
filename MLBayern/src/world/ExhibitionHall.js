import * as THREE from 'three';

function createCyberFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 2048; // Longer for repeat
  const ctx = canvas.getContext('2d');

  // Deep dark floor
  ctx.fillStyle = '#010204';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle guide lines on sides
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(100, 0); ctx.lineTo(100, canvas.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(canvas.width - 100, 0); ctx.lineTo(canvas.width - 100, canvas.height);
  ctx.stroke();

  // Draw subtle arrows (V shapes)
  ctx.shadowBlur = 10;
  ctx.shadowColor = 'rgba(255,255,255,0.4)';
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 14;

  const arrowSpacing = 256;
  for (let y = 0; y < canvas.height; y += arrowSpacing) {
    // Left side arrows
    ctx.beginPath();
    ctx.moveTo(140, y + 60); ctx.lineTo(100, y + 20); ctx.lineTo(60, y + 60);
    ctx.stroke();

    // Right side arrows
    ctx.beginPath();
    ctx.moveTo(canvas.width - 140, y + 60); ctx.lineTo(canvas.width - 100, y + 20); ctx.lineTo(canvas.width - 60, y + 60);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 10);
  return texture;
}

export class ExhibitionHall {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.bounds = {
      minX: -4.0,
      maxX: 4.0,
      minZ: -120.0,
      maxZ: 6.0
    };
    this.floor = null;
  }

  build() {
    const floorTexture = createCyberFloorTexture();

    const corridorWidth = 10;
    const corridorLength = 140;
    const corridorHeight = 7;
    const centerOffset = -60;

    // Floor
    const floorGeo = new THREE.PlaneGeometry(corridorWidth, corridorLength);
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: 0x000000,
      map: floorTexture,
      roughness: 0.1,
      metalness: 0.2, // Low metalness to avoid over-reflection
      clearcoat: 0.5,
      emissive: 0x000000
    });
    this.floor = new THREE.Mesh(floorGeo, floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.z = centerOffset;
    this.group.add(this.floor);

    // Ceiling
    const ceilingGeo = new THREE.PlaneGeometry(corridorWidth, corridorLength);
    const ceilingMat = new THREE.MeshPhysicalMaterial({ color: 0x010204, roughness: 0.3 });
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = corridorHeight;
    ceiling.position.z = centerOffset;
    this.group.add(ceiling);

    // Vertical Wall Panels (The Slats from the image)
    const panelWidth = 0.8;
    const panelSpacing = 1.2;
    const panelDepth = 0.4;
    const panelMat = new THREE.MeshPhysicalMaterial({
      color: 0x05070a,
      roughness: 0.5,
      metalness: 0.5
    });

    const lightMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });

    for (let z = 5; z > -corridorLength; z -= panelSpacing) {
      // Left side panel
      const lp = new THREE.Mesh(new THREE.BoxGeometry(panelDepth, corridorHeight, panelWidth), panelMat);
      lp.position.set(-corridorWidth / 2, corridorHeight / 2, z + centerOffset + corridorLength / 2);
      this.group.add(lp);

      // Right side panel
      const rp = new THREE.Mesh(new THREE.BoxGeometry(panelDepth, corridorHeight, panelWidth), panelMat);
      rp.position.set(corridorWidth / 2, corridorHeight / 2, z + centerOffset + corridorLength / 2);
      this.group.add(rp);

      // Vertical light strips in between panels
      const ls = new THREE.Mesh(new THREE.BoxGeometry(0.05, corridorHeight, 0.05), lightMat);
      ls.position.set(-corridorWidth / 2 + 0.2, corridorHeight / 2, z + centerOffset + corridorLength / 2 - panelSpacing / 2);
      this.group.add(ls);

      const rs = new THREE.Mesh(new THREE.BoxGeometry(0.05, corridorHeight, 0.05), lightMat);
      rs.position.set(corridorWidth / 2 - 0.2, corridorHeight / 2, z + centerOffset + corridorLength / 2 - panelSpacing / 2);
      this.group.add(rs);
    }

    // Ceiling light strips tracking the hall
    const stripMat = new THREE.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x3b82f6, emissiveIntensity: 3 });
    const leftCeilLight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, corridorLength), stripMat);
    leftCeilLight.position.set(-corridorWidth / 2 + 1, corridorHeight - 0.1, centerOffset);
    this.group.add(leftCeilLight);

    const rightCeilLight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, corridorLength), stripMat);
    rightCeilLight.position.set(corridorWidth / 2 - 1, corridorHeight - 0.1, centerOffset);
    this.group.add(rightCeilLight);

    const ambient = new THREE.AmbientLight(0xffffff, 0.15); // Neutral White
    this.group.add(ambient);

    const key = new THREE.DirectionalLight(0xffffff, 0.6); // Neutral White
    key.position.set(0, 10, 5);
    this.group.add(key);

    this.scene.add(this.group);

    return {
      bounds: this.bounds,
      floorMeshes: [this.floor]
    };
  }

  dispose() {
    this.group.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((mat) => {
          if (mat.map) mat.map.dispose();
          mat.dispose();
        });
      } else {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    });
    this.scene.remove(this.group);
  }
}
