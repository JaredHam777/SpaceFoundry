import * as THREE from "three";

const up = new THREE.Vector3(0, 1, 0);
const across = new THREE.Vector3(1, 0, 0);

// Keep the original surface finish on the completed side of a moving plane.
// Each job owns its uniforms, never changing the shared GLB materials.
function reveal(source, plane) {
  const material = source.clone();
  material.userData.constructing = true;
  material.customProgramCacheKey = () => "weld:" + source.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
    shader.uniforms.weldPlane = plane;
    const varying = "varying float weldDistance;\n";
    shader.vertexShader = varying + "uniform vec4 weldPlane;\n" + shader.vertexShader
      .replace("#include <project_vertex>", `
        #include <project_vertex>
        weldDistance = dot(weldPlane, modelMatrix * vec4(transformed, 1.));
      `);
    shader.fragmentShader = varying + shader.fragmentShader
      .replace("#include <clipping_planes_fragment>", `
        #include <clipping_planes_fragment>
        if (weldDistance > 0.) discard;
      `)
      .replace("#include <opaque_fragment>", `
        outgoingLight += vec3(.18, 2.1, 4.) * exp(22. * weldDistance);
        #include <opaque_fragment>
      `);
  };
  return material;
}

function torch() {
  const group = new THREE.Group();
  group.name = "Welding torch";
  const beam = new THREE.CylinderGeometry(.65, 1, 1, 10);
  beam.translate(0, .5, 0);
  for (const [radius, color, opacity] of [[.009, 0xc2fbff, 1], [.025, 0x32afff, .4], [.056, 0x1375ff, .15]]) {
    const arc = new THREE.Mesh(beam, new THREE.MeshStandardMaterial({
      color: 0, emissive: color, emissiveIntensity: 4, opacity,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    arc.scale.set(radius, 1, radius);
    group.add(arc);
  }
  return group;
}

const count = 56;
function makeSparks() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 6), 3)
    .setUsage(THREE.DynamicDrawUsage));
  const colors = new Float32Array(count * 6);
  for (let i = 0; i < count; i++) colors.set([.9, .14, .01, 1, .92, .5], i * 6);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const sparks = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sparks.frustumCulled = false;
  sparks.name = "Weld sparks";
  return sparks;
}

export class Construction {
  constructor(scene, player, station) {
    this.scene = scene;
    this.player = player;
    this.station = station;
    this.torch = torch();
    this.sparks = makeSparks();
    this.particles = Array.from({length: count}, () => ({
      origin: new THREE.Vector3(), velocity: new THREE.Vector3(), life: 0, age: 0,
    }));
    this.torch.visible = this.sparks.visible = false;
    scene.add(this.torch, this.sparks);
    this.active = this.welding = this.retracting = false;
    this.progress = 0;
    this.originals = new Map();
    this.materials = new Map();
    this.ray = new THREE.Raycaster();
    this.vector = new THREE.Vector3();
    this.contact = new THREE.Vector3();
    this.travel = new THREE.Vector3();
    this.speed = new THREE.Vector3();
    this.inverse = new THREE.Quaternion();
  }

  start(mesh, anchor, stationaryOrigin) {
    this.cancel();
    if (!mesh) return;
    this.active = true;
    this.elapsed = this.progress = this.extension = 0;
    // Windows, blanking plates and seam gaskets are siblings of their section.
    this.parts = [mesh, ...this.station.children.filter(part => part.section === mesh)];
    const bounds = new THREE.Box3();
    this.axis = anchor?.dir?.y ? across : up;
    this.plane = {value: new THREE.Vector4(...this.axis, 0)};
    for (const part of this.parts) {
      bounds.expandByObject(part);
      part.traverse(node => {
        if (!node.isMesh) return;
        const source = node.material;
        this.originals.set(node, {material: source, castShadow: node.castShadow});
        node.castShadow = false;
        if (!this.materials.has(source)) this.materials.set(source, reveal(source, this.plane));
        node.material = this.materials.get(source);
      });
    }
    this.bottom = bounds.min.dot(this.axis) - .01;
    this.height = bounds.max.dot(this.axis) - this.bottom + .01;
    this.plane.value.w = -this.bottom;
    this.center = bounds.getCenter(new THREE.Vector3());
    this.duration = THREE.MathUtils.clamp(this.height * .43, 1.6, 3);

    // Approach the near opening or mounting face from the original side.
    const position = stationaryOrigin ?? this.player.group.position;
    const target = anchor?.dir ? anchor.position : this.center;
    const toward = target.clone().sub(position);
    const distance = toward.length();
    const standOff = anchor?.owner ? 7 : anchor?.dir ? 3.6 : 2.5;
    this.work = position.clone().addScaledVector(toward.normalize(), distance - standOff);
    this.travel.subVectors(this.work, position);
    this.approach = THREE.MathUtils.clamp(this.travel.length() / 3, .35, 1);
    if (stationaryOrigin) {
      this.work.copy(position);
      this.approach = 0;
    }
    this.player.velocity.setScalar(0);
    this.contact.copy(this.center).addScaledVector(this.axis, this.bottom - this.center.dot(this.axis));
    this.ray.ray.direction.subVectors(this.center, this.work).projectOnPlane(this.axis).normalize();
    if (!this.ray.ray.direction.lengthSq()) this.ray.ray.direction.set(0, 0, 1);
    this.side = new THREE.Vector3().crossVectors(this.ray.ray.direction, this.axis);
    this.span = bounds.getSize(new THREE.Vector3()).length();
    for (const p of this.particles) p.life = 0;
  }

  update(dt) {
    if (!this.active) return null;
    const previous = this.elapsed;
    // A suspended tab may resume with a whole flight in one frame. Preserve
    // the weld itself even then.
    if (previous < this.approach) dt = Math.min(dt, this.approach - previous + .1);
    this.elapsed += dt;
    const steering = this.vector.setScalar(0);
    if (previous < this.approach && dt > 0) {
      // Integrate only this frame's fraction of a smooth one-second flight.
      // A collision can shorten it without causing a final teleport or an
      // ever-increasing catch-up velocity against the obstruction.
      const ease = time => THREE.MathUtils.smoothstep(time, 0, this.approach);
      this.speed.copy(this.travel).multiplyScalar((ease(this.elapsed) - ease(previous)) / dt);
      steering.copy(this.speed).multiplyScalar(.2).clampLength(0, 1)
        .applyQuaternion(this.inverse.copy(this.player.group.quaternion).invert());
      this.player.move(this.player.group.position, this.speed, dt);
    }
    const intent = {guided: true, forward: -steering.z, strafe: steering.x, up: steering.y};
    const time = this.elapsed - this.approach;
    this.extension = THREE.MathUtils.smoothstep(time, -Math.min(.5, this.approach), 0);
    if (time < -1e-8) return intent;
    this.progress = THREE.MathUtils.clamp(time / this.duration, 0, 1);
    this.retracting = this.progress === 1;
    this.welding = this.torch.visible = this.sparks.visible = !this.retracting;
    if (this.retracting) {
      this.plane.value.w = -this.bottom - this.height;
      this.extension = 1 - THREE.MathUtils.smoothstep(time - this.duration, 0, .35);
      if (this.extension === 0) {
        this.cancel();
        return null;
      }
    } else {
      this.weld(dt);
    }
    return intent;
  }

  weld(dt) {
    const height = this.bottom + this.progress * this.height;
    this.plane.value.w = -height;
    // Sweep the hot edge, probing the real surface to catch recessed panels.
    const {origin, direction} = this.ray.ray;
    origin.copy(this.center).addScaledVector(this.axis, height - this.center.dot(this.axis))
      .addScaledVector(this.side, Math.sin(this.progress * Math.PI * 5) * this.span * .09)
      .addScaledVector(direction, -this.span);
    const hit = this.ray.intersectObjects(this.parts, true)[0];
    const contact = this.contact.copy(hit?.point ?? origin.addScaledVector(direction, this.span));
    const vertices = this.sparks.geometry.attributes.position;
    for (const [i, p] of this.particles.entries()) {
      p.age += dt;
      if (p.age >= p.life) {
        p.age = Math.random() * .04;
        p.life = .09 + Math.random() * .16;
        p.origin.copy(contact);
        p.velocity.randomDirection().addScaledVector(direction, -.5).multiplyScalar(1 + Math.random() * 3);
      }
      const end = this.vector.copy(p.origin).addScaledVector(p.velocity, p.age);
      vertices.setXYZ(i * 2 + 1, end.x, end.y, end.z);
      end.addScaledVector(p.velocity, -.032 * (1 - p.age / p.life));
      vertices.setXYZ(i * 2, end.x, end.y, end.z);
    }
    vertices.needsUpdate = true;
  }

  // Pose after the chassis banks, so the beam and barrel meet in this frame.
  pose() {
    if (!this.active) return;
    const {arm, motion, group} = this.player;
    arm?.pose(this.scene, this.contact, this.extension, this.welding, this.elapsed);
    if (!this.welding) return;
    if (arm) arm.tip.getWorldPosition(this.torch.position);
    else (motion?.body ?? group).localToWorld(this.torch.position.set(.39, -.35, -.5));
    const beam = this.vector.subVectors(this.contact, this.torch.position);
    this.torch.scale.y = beam.length();
    this.torch.quaternion.setFromUnitVectors(up, beam.normalize());
    this.torch.scale.x = this.torch.scale.z = 1 + .2 * Math.sin(this.elapsed * 80);
  }

  cancel() {
    if (!this.active) return;
    this.player.arm?.reset();
    for (const [mesh, original] of this.originals) Object.assign(mesh, original);
    for (const material of this.materials.values()) material.dispose();
    this.originals.clear();
    this.materials.clear();
    this.parts = null;
    this.progress = 1;
    this.extension = 0;
    this.torch.visible = this.sparks.visible = this.welding = this.active = this.retracting = false;
  }
}
