import * as THREE from 'three';

export class CameraFollowSystem {
  constructor({ camera, bounds, sceneMeshes = [] }) {
    this.camera = camera;
    this.bounds = bounds;
    this.sceneMeshes = sceneMeshes;

    this.followDistance = 3.8;
    this.followHeight = 2.0;
    this.positionLerp = 7.5;
    this.pitch = -0.18;

    this.raycaster = new THREE.Raycaster();
    this.tmpForward = new THREE.Vector3();
    this.tmpRight = new THREE.Vector3();
    this.tmpDesired = new THREE.Vector3();
    this.tmpTarget = new THREE.Vector3();
    this.tmpHead = new THREE.Vector3();
    this.tmpOffset = new THREE.Vector3();
    this.tmpDir = new THREE.Vector3();

  }

  setBounds(bounds) {
    this.bounds = bounds;
  }

  setSceneMeshes(sceneMeshes) {
    this.sceneMeshes = sceneMeshes;
  }

  update(delta, targetPosition, targetForward) {
    this.tmpForward.copy(targetForward);
    if (this.tmpForward.lengthSq() < 0.0001) this.tmpForward.set(0, 0, 1);
    this.tmpHead.copy(targetPosition);
    this.tmpHead.y += 1.5;

    this.tmpDesired.copy(this.tmpHead)
      .addScaledVector(this.tmpForward, -this.followDistance)
      .add(this.tmpOffset.set(0, this.followHeight, 0));

    this.tmpDesired.x = THREE.MathUtils.clamp(this.tmpDesired.x, this.bounds.minX + 0.3, this.bounds.maxX - 0.3);
    this.tmpDesired.z = THREE.MathUtils.clamp(this.tmpDesired.z, this.bounds.minZ + 0.3, this.bounds.maxZ - 0.3);

    this.tmpDir.copy(this.tmpDesired).sub(this.tmpHead).normalize();
    this.raycaster.set(this.tmpHead, this.tmpDir);
    const dist = this.tmpHead.distanceTo(this.tmpDesired);
    const hits = this.raycaster.intersectObjects(this.sceneMeshes, true);

    if (hits.length && hits[0].distance < dist) {
      const away = this.tmpDir.copy(this.tmpHead).sub(hits[0].point).normalize();
      this.tmpDesired.copy(hits[0].point).addScaledVector(away, 0.2);
    }

    this.camera.position.lerp(this.tmpDesired, Math.min(1, delta * this.positionLerp));

    this.tmpTarget.copy(this.tmpHead);
    this.tmpTarget.y += this.pitch * 1.4;
    this.camera.lookAt(this.tmpTarget);
  }

  getFlatForward() {
    this.camera.getWorldDirection(this.tmpForward);
    this.tmpForward.y = 0;
    if (this.tmpForward.lengthSq() < 0.0001) this.tmpForward.set(0, 0, -1);
    return this.tmpForward.normalize();
  }

  getFlatRight() {
    const forward = this.getFlatForward();
    return this.tmpRight.set(-forward.z, 0, forward.x).normalize();
  }

  dispose() {
    // No-op for now. Reserved for future listeners if needed.
  }
}
