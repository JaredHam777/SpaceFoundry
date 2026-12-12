import * as THREE from "three";

// Three aft nozzles from blender/build_core.py, in metres after the GLB's
// half turn. Stack soft camera-facing discs to keep the exhaust visible
// both from the side and when looking straight into the bells.
const SLICES = 12;
export function exhaust(count = 3) {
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
  const jets = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, count * SLICES);
  jets.name = "Aft exhaust";
  jets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  jets.frustumCulled = false;
  return jets;
}

export class DroneDrive {
  constructor() {
    this.body = new THREE.Group();
    this.jets = exhaust();
    this.reverse = exhaust(1);
    this.reverse.name = "Reverse exhaust";
    this.body.add(this.jets, this.reverse);
    // A recessed forward-facing bell under the nose.
    for (const [radius, depth, z, color] of [
      [.139,.23,-.39,0x263342], [.126,.035,-.51,0xd98b38],
      [.113,.044,-.54,0x111a26], [.074,.012,-.566,0x459dc7]
    ]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,depth,24),
        new THREE.MeshStandardMaterial({color,metalness:.55,roughness:.35}));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0,-.34,z);
      this.body.add(ring);
    }
    this.slice = new THREE.Matrix4();
    this.time = 0;
    this.reset();
  }

  reset() {
    this.heading = null;
    this.thrust = 0;
    this.reverse.visible = this.jets.visible = false;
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

    const demand = Math.min(1, Math.hypot(forward, strafe, up) + .4 * Math.abs(error));
    this.thrust = THREE.MathUtils.damp(this.thrust, demand, demand > this.thrust ? 18 : 8, dt);
    this.time += dt;
    // Let the nose plume fade on release without flashing the aft jets.
    const reversing = forward < 0 || (this.reverse.visible && !forward && !strafe && !up && this.thrust > .01);
    this.reverse.visible = reversing;
    this.jets.visible = !reversing;
    const jets = reversing ? this.reverse : this.jets;
    for (let i = 0; i < (reversing ? 1 : 3); i++) {
      const angle = Math.PI / 2 + i * Math.PI * 2 / 3;
      const x = -Math.cos(angle) * .102 * 1.8, y = Math.sin(angle) * .102 * 1.8;
      const pulse = 1 + .065 * Math.sin(this.time * 34 + i * 2) + .035 * Math.sin(this.time * 51 + i);
      const length = (.075 + .36 * this.thrust) * pulse;
      for (let s = 0; s < SLICES; s++) {
        const t = s / SLICES;
        const size = s === 0 ? .32 + .14 * this.thrust : (.14 + .07 * this.thrust) * (1 - .6 * t);
        const power = (s === 0 ? .55 : .08) * (1 - t) * (.65 + 2.6 * this.thrust) * pulse;
        this.slice.makeScale(size, power, 1).setPosition(
          reversing ? 0 : x, reversing ? -.34 : y, reversing ? -.575 - length * t : .6 + length * t);
        jets.setMatrixAt(i * SLICES + s, this.slice);
      }
    }
    jets.instanceMatrix.needsUpdate = true;
  }
}
