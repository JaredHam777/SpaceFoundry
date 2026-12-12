import * as THREE from "three";

// Three aft nozzles from blender/build_core.py, in metres after the GLB's
// half turn. Stack soft camera-facing discs to keep the exhaust visible
// both from the side and when looking straight into the bells.
const SLICES = 12;
function exhaust() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      varying float power;
      void main() {
        coord = uv * 2.0 - 1.0;
        power = instanceMatrix[1].y;
        vec4 center = modelViewMatrix * instanceMatrix[3];
        center.xy += position.xy * instanceMatrix[0].x;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying float power;
      void main() {
        float glow = max(0.0, 1.0 - dot(coord, coord));
        vec3 color = mix(vec3(0.06, 0.38, 1.0), vec3(0.7, 1.0, 1.0), pow(glow, 8.0));
        gl_FragColor = vec4(color, power * glow * glow * glow);
      }`,
  });
  const jets = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, 3 * SLICES);
  jets.name = "Aft exhaust";
  jets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  jets.frustumCulled = false;
  return jets;
}

export class DroneDrive {
  constructor() {
    this.body = new THREE.Group();
    this.jets = exhaust();
    this.body.add(this.jets);
    this.slice = new THREE.Matrix4();
    this.time = 0;
    this.reset();
  }

  reset() {
    this.heading = null;
    this.thrust = 0;
    this.body.rotation.set(0, 0, 0, "YXZ");
  }

  update(dt, yaw, {forward, strafe, up}) {
    // The camera and controls respond immediately. The chassis follows the
    // shortest arc, even after orbiting multiple times before applying thrust.
    this.heading ??= yaw;
    const delta = yaw - this.heading;
    const error = Math.atan2(Math.sin(delta), Math.cos(delta));
    const turn = THREE.MathUtils.clamp(error * (1 - Math.exp(-10 * dt)), -7 * dt, 7 * dt);
    this.heading = yaw - error + turn;
    const bank = THREE.MathUtils.clamp(error * .24 - strafe * .12, -.24, .24);
    const rot = this.body.rotation;
    rot.set(THREE.MathUtils.damp(rot.x, .10 * up - .06 * forward, 9, dt),
      this.heading - yaw, THREE.MathUtils.damp(rot.z, bank, 9, dt), "YXZ");

    const demand = Math.min(1, Math.abs(forward) + .7 * Math.hypot(strafe, up) + .4 * Math.abs(error));
    this.thrust = THREE.MathUtils.damp(this.thrust, demand, demand > this.thrust ? 18 : 8, dt);
    this.time += dt;
    for (let i = 0; i < 3; i++) {
      const angle = Math.PI / 2 + i * Math.PI * 2 / 3;
      const x = -Math.cos(angle) * .102 * 1.8, y = Math.sin(angle) * .102 * 1.8;
      const pulse = 1 + .065 * Math.sin(this.time * 34 + i * 2) + .035 * Math.sin(this.time * 51 + i);
      const length = (.075 + .36 * this.thrust) * pulse;
      for (let s = 0; s < SLICES; s++) {
        const t = s / SLICES;
        const size = s === 0 ? .32 + .14 * this.thrust : (.14 + .07 * this.thrust) * (1 - .6 * t);
        const power = (s === 0 ? .55 : .08) * (1 - t) * (.65 + 2.6 * this.thrust) * pulse;
        this.slice.makeScale(size, power, 1).setPosition(x, y, .6 + length * t);
        this.jets.setMatrixAt(i * SLICES + s, this.slice);
      }
    }
    this.jets.instanceMatrix.needsUpdate = true;
  }
}
