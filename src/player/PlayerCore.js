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

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xcfd6dd,
      metalness: 0.9,
      roughness: 0.25,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x4fd6ff });

    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), bodyMat);
    this.group.add(body);

    // Glowing eye / sensor.
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), glowMat);
    eye.position.z = 0.55;
    this.group.add(eye);
    this.eye = eye;

    // Small manipulator arms (hint of future capability).
    for (const sign of [-1, 1]) {
      const arm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.06, 0.5, 4, 8),
        bodyMat
      );
      arm.position.set(sign * 0.6, -0.1, 0);
      arm.rotation.z = sign * 0.5;
      this.group.add(arm);
    }

    // Thruster glow points.
    this.thrusters = [];
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 8), glowMat);
      const a = (i / 4) * Math.PI * 2;
      t.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.5);
      t.rotation.x = Math.PI / 2;
      this.group.add(t);
      this.thrusters.push(t);
    }

    const light = new THREE.PointLight(0x4fd6ff, 2.0, 30, 2);
    this.group.add(light);
    this.light = light;

    this.velocity = new THREE.Vector3();
    this.angular = new THREE.Vector3();
    this.group.position.set(0, -1.5, 0);

    this.thrustPower = 14;
    this.damp = 2.2;
  }

  /**
   * @param {number} dt
   * @param {{forward:number,strafe:number,up:number,roll:number,pitch:number,yaw:number}} input
   */
  update(dt, input) {
    const q = this.group.quaternion;

    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0);

    const accel = new THREE.Vector3();
    accel.addScaledVector(fwd, input.forward * this.thrustPower);
    accel.addScaledVector(right, input.strafe * this.thrustPower);
    accel.addScaledVector(up, input.up * this.thrustPower);

    this.velocity.addScaledVector(accel, dt);
    this.velocity.multiplyScalar(Math.max(0, 1 - this.damp * dt));
    this.group.position.addScaledVector(this.velocity, dt);

    // Rotation.
    this.angular.set(input.pitch, input.yaw, input.roll).multiplyScalar(1.6 * dt);
    const dq = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(this.angular.x, this.angular.y, this.angular.z, "YXZ")
    );
    this.group.quaternion.multiply(dq);

    // Thruster glow follows thrust.
    const mag = Math.min(1, accel.length() / this.thrustPower);
    this.light.intensity = 1.5 + mag * 2.5;
  }

  reset() {
    this.group.position.set(0, -1.5, 0);
    this.group.quaternion.identity();
    this.velocity.set(0, 0, 0);
  }
}

