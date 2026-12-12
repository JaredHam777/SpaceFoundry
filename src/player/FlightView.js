import * as THREE from "three";

const LIMIT = THREE.MathUtils.degToRad(89);
const DEFAULT_RADIUS = 3.1;

/** World-up first-person look and a constrained orbit around the drone. */
export class FlightView {
  constructor(body, camera) {
    this.body = body;
    this.camera = camera;
    this.firstPerson = true;
    this.radius = DEFAULT_RADIUS;
    this.ray = new THREE.Raycaster();
    this.back = new THREE.Vector3();
    // Preview scenes provide an initial viewing direction, including elevation.
    const initial = new THREE.Euler().setFromQuaternion(body.quaternion, "YXZ");
    this.pitch = THREE.MathUtils.clamp(initial.x, -LIMIT, LIMIT);
    this.setHeading(initial.y);
  }

  setHeading(yaw) {
    this.orbitYaw = yaw;
    this.body.rotation.set(0, yaw, 0, "YXZ");
  }

  get yaw() {
    return this.firstPerson ? this.body.rotation.y : this.orbitYaw;
  }

  toggle() {
    // Keep the viewing direction continuous across the switch.
    this.setHeading(this.yaw);
    this.firstPerson = !this.firstPerson;
  }

  reset() {
    this.setHeading(this.body.rotation.y);
    this.pitch = 0;
    this.radius = DEFAULT_RADIUS;
  }

  look(yawDelta, pitchDelta) {
    this.pitch = THREE.MathUtils.clamp(this.pitch + pitchDelta, -LIMIT, LIMIT);
    if (this.firstPerson) this.setHeading(this.yaw + yawDelta);
    else this.orbitYaw += yawDelta;
  }

  zoom(delta) {
    this.radius = THREE.MathUtils.clamp(this.radius * Math.exp(delta * .001), 1.2, 12);
  }

  update(cameraObstacles) {
    const { body, camera } = this;
    camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    camera.position.copy(body.position);
    if (this.firstPerson) {
      body.visible = false;
      camera.position.y += .35;
      return;
    }

    // Shorten the orbit arm at walls without changing the selected zoom.
    // The camera follows exactly the same orbit in every tool mode.
    this.back.set(0, 0, this.radius).applyQuaternion(camera.quaternion);
    const arm = this.back.length();
    this.back.normalize();
    this.ray.set(body.position, this.back);
    this.ray.far = arm + .17;
    const hit = this.ray.intersectObjects(cameraObstacles, true)[0];
    const distance = hit ? Math.max(0, hit.distance - .17) : arm;
    body.visible = distance > .92;
    camera.position.addScaledVector(this.back, distance);
  }
}
