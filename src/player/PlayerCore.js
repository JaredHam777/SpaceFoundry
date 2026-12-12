import { finishHardware } from "../world/Finishes.js";
import { DroneDrive } from "./DroneDrive.js";
import { WeldingArm } from "./WeldingArm.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import coreUrl from "../../assets/models/ai_core.glb?url";
import * as THREE from "three";

/**
 * The AI core: a small floating drone. This is the player's body and, in first
 * person, the camera. Command-watch flight means we move it with simple thrust,
 * not a rigid-body sim.
 */
export class PlayerCore {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = "AICore";
    this.motion = new DroneDrive();
    this.group.add(this.motion.body);

    const fallback = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({ color: 0xcfd6dd })
    );
    this.motion.body.add(fallback);
    new GLTFLoader().load(coreUrl, ({ scene }) => {
      // Blender -Y exports as +Z. The camera and flight axes face -Z.
      scene.rotation.y = Math.PI;
      scene.scale.setScalar(1.8);
      scene.traverse((node) => {
        if (node.material?.name === "A7 Drive") this.drive = node.material;
      });
      this.motion.body.remove(fallback);
      fallback.geometry.dispose();
      fallback.material.dispose();
      this.motion.body.add(finishHardware(scene));
      this.arm = new WeldingArm(scene);
    }, undefined, (error) => console.error("Drone model unavailable", error));

    const light = new THREE.PointLight(0xa0deff, 2.0, 30, 2);
    light.position.set(-0.55, 0.84, 1.6);
    this.motion.body.add(light);
    this.light = light;

    this.velocity = new THREE.Vector3();
    this.accel = new THREE.Vector3();
    this.reset();

    this.thrustPower = 14;
    this.damp = 2.2;
  }

  /**
   * @param {number} dt
   * @param {{forward:number,strafe:number,up:number,guided?:boolean}} input
   */
  update(dt, input) {
    // Guided construction already moved through the collision solver.
    if (!input.guided) {
      this.accel.set(input.strafe, input.up, -input.forward).clampLength(0, 1)
        .applyQuaternion(this.group.quaternion).multiplyScalar(this.thrustPower);
      const decay = Math.exp(-this.damp * dt);
      this.velocity.multiplyScalar(decay).addScaledVector(this.accel, this.damp ? (1 - decay) / this.damp : dt);
      if (this.move) this.move(this.group.position, this.velocity, dt);
      else this.group.position.addScaledVector(this.velocity, dt);
    }

    this.motion.update(dt, this.group.rotation.y, input);
    if (this.drive) this.drive.emissiveIntensity = this.motion.reverse.visible ? .1 : 1.5 + this.thrust * 6;
    this.light.position.z = this.motion.reverse.visible ? -.9 : 1.6;
    this.light.intensity = 1.5 + this.thrust * 2.5;
  }

  get thrust() { return this.motion.thrust; }

  reset() {
    this.group.position.set(-8.6, -.48, 0);
    this.group.rotation.set(0, -Math.PI / 2, 0, "YXZ");
    this.velocity.set(0, 0, 0);
    this.motion.reset();
    this.arm?.reset();
  }
}
