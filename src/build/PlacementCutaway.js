import * as THREE from "three";

// A bay is one merged model per finish. Fade a round area of the hull around
// the selected mount, keeping the rest of the bay opaque. The ghost draws
// first, then these surfaces blend over it and still occlude each other.
function cutawayMaterial(source, mount) {
  const material = source.clone();
  material.transparent = true;
  material.depthWrite = true;
  material.onBeforeCompile = shader => {
    source.onBeforeCompile(shader);
    shader.uniforms.mount = { value: mount };
    const varying = "varying vec3 hullPosition;\n";
    shader.vertexShader = varying + shader.vertexShader.replace("#include <project_vertex>", `
      #include <project_vertex>
      hullPosition = (modelMatrix * vec4(transformed, 1.)).xyz;
    `);
    shader.fragmentShader = varying + "uniform vec3 mount;\n" + shader.fragmentShader
      .replace("#include <opaque_fragment>", `
        #include <opaque_fragment>
        vec3 axis = normalize(mount - cameraPosition);
        vec3 delta = hullPosition - mount;
        float radius = length(delta - axis * dot(axis, delta));
        gl_FragColor.a *= mix(.095, 1., smoothstep(1.5, 2.5, radius));
      `);
  };
  material.customProgramCacheKey = () => "mount:" + source.customProgramCacheKey();
  return material;
}

export class PlacementCutaway {
  constructor() {
    this.originals = new Map();
    this.materials = new Map();
    this.frames = [];
    this.mount = new THREE.Vector3();
    this.viewpoint = new THREE.Vector3();
  }

  clear() {
    for (const frame of this.frames) frame.visible = true;
    this.frames.length = 0;
    for (const [mesh, material] of this.originals) mesh.material = material;
    this.originals.clear();
    this.anchor = null;
  }

  dispose() {
    this.clear();
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
  }

  update(anchor, camera, station, built, id, center) {
    if (anchor?.owner) {
      // The outward-facing side of the mount already has an unobstructed view.
      const normal = anchor.center.clone().sub(anchor.position);
      if (normal.dot(camera.position.clone().sub(anchor.position)) >= 0) anchor = null;
    }
    if (this.anchor === anchor &&
      (!anchor?.owner || this.viewpoint.distanceTo(camera.position) < .5)) return;
    this.clear();
    if (!anchor) return;
    this.anchor = anchor;

    if (anchor.frame) {
      // Closing a loop can remove several windows with one placement.
      const length = anchor.position.distanceTo(center);
      for (const port of station.ends.concat(station.verticalEnds)) {
        if (port !== anchor) {
          if (id === "airlock") continue;
          if (id === "hull_segment" && port.dir.dot(anchor.dir) !== -1) continue;
          if (!port.position.clone().addScaledVector(port.dir,length).equals(center)) continue;
        }
        if (port.frame.visible) {
          this.frames.push(port.frame);
          port.frame.visible = false;
        }
      }
      return;
    }

    this.mount.copy(anchor.position);
    this.viewpoint.copy(camera.position);
    const fade = group => group.traverse(mesh => {
      if (!mesh.isMesh || mesh.material.transparent || mesh.material.userData.constructing) return;
      const source = mesh.material;
      if (!this.materials.has(source)) this.materials.set(source, cutawayMaterial(source,this.mount));
      this.originals.set(mesh,source);
      mesh.material = this.materials.get(source);
    });
    // Include ribs and machines along oblique views from neighbouring bays.
    const sight = new THREE.Line3(this.viewpoint,this.mount);
    const nearest = new THREE.Vector3();
    for (const {section,box} of station.solids) {
      if (section === anchor.array) continue;
      sight.closestPointToPoint(section.position,true,nearest);
      if (box.distanceToPoint(nearest) < 3) fade(section);
    }
    for (const item of built) {
      if (item.parent === station) continue;
      sight.closestPointToPoint(item.position,true,nearest);
      if (item.position.distanceTo(nearest) < 5) fade(item);
    }
  }
}
