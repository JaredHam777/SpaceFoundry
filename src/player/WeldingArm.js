import * as THREE from "three";

const forward = new THREE.Vector3(0, 0, 1); // local forward in the Blender export
const ease = THREE.MathUtils.smoothstep;

/** Rigid shoulder, elbow, wrist and sliding optical barrel in ai_core.glb. */
export class WeldingArm {
  constructor(model) {
    this.shoulder = model.getObjectByName("ToolShoulder");
    this.elbow = model.getObjectByName("ToolElbow");
    this.wrist = model.getObjectByName("ToolWrist");
    this.barrel = model.getObjectByName("LaserBarrel");
    this.barrel.traverse(node => {
      if (node.material?.name === "A7 Laser") this.lens = node.material;
    });
    this.base = this.shoulder.parent;
    this.mount = new THREE.Group();
    this.mount.name = "Active tool mount";
    this.mount.matrixAutoUpdate = false;
    this.tip = new THREE.Object3D();
    this.tip.position.z = .095;
    this.barrel.add(this.tip);
    this.direction = new THREE.Vector3();
    this.aim = new THREE.Quaternion();
    this.reset();
  }

  pose(scene, target, extension, firing, elapsed) {
    // Keep the same physical tool visible from the internal camera even when
    // FlightView hides the rest of the chassis.
    if (!this.mount.parent) {
      scene.add(this.mount);
      this.mount.add(this.shoulder);
    }
    this.base.updateWorldMatrix(true, false);
    this.mount.matrix.copy(scene.matrixWorld).invert().multiply(this.base.matrixWorld);
    this.mount.matrixWorldNeedsUpdate = true;
    const reach = ease(extension, 0, .85);
    const unfold = ease(extension, .12, .9);
    const local = this.base.worldToLocal(this.direction.copy(target)).normalize();
    const elevation = Math.asin(THREE.MathUtils.clamp(local.y, -1, 1));
    this.shoulder.rotation.set((-.80 - elevation * .16) * reach, (-.17 + local.x * .15) * reach, 0);
    this.elbow.rotation.set((.14 - elevation * .35) * unfold, (-.15 + local.x * .26) * unfold, 0);
    // Aim the wrist in the elbow's reference frame. The beam exits along the
    // barrel axis regardless of the drone's banking and world orientation.
    this.elbow.worldToLocal(this.direction.copy(target)).sub(this.wrist.position).normalize();
    this.aim.setFromUnitVectors(forward, this.direction);
    this.wrist.quaternion.identity().slerp(this.aim, unfold);
    this.barrel.position.z = .076 * ease(extension, .4, 1);
    this.lens.emissiveIntensity = firing ? 9 + Math.sin(elapsed * 67) : extension * 2;
  }

  reset() {
    if (this.shoulder.parent !== this.base) this.base.add(this.shoulder);
    this.mount.removeFromParent();
    this.shoulder.quaternion.identity();
    this.elbow.quaternion.identity();
    this.wrist.quaternion.identity();
    this.barrel.position.z = 0;
    this.lens.emissiveIntensity = .2;
  }
}
