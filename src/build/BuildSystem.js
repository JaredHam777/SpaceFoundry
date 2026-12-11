import * as THREE from "three";
import { getBuildable } from "./Buildables.js";

const VALID = new THREE.Color(0x4fa8ff);
const INVALID = new THREE.Color(0xff4d4d);
const SOFT = new THREE.Color(0xffcf4d);
const SNAP = new THREE.Color(0x66ff9c);

/**
 * Grid-snapped placement system, modeled on Satisfactory.
 *
 * Flow: enter build mode with a buildable selected, a hologram follows the snapped
 * cursor, colours communicate validity, left click commits (two clicks for tubes).
 */
export class BuildSystem {
  /**
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   * @param {THREE.WebGLRenderer} renderer
   */
  constructor(scene, camera, renderer, world) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.world = world; // { station, sockets }

    this.grid = 1; // 1 metre cells
    this.active = false;
    this.currentId = null;
    this.rotationSteps = 0; // 45 degree steps
    this.hologram = null;
    this.holoGroup = new THREE.Group();
    this.holoGroup.name = "Holograms";
    scene.add(this.holoGroup);

    this.built = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(0, 0);

    this.snapMarkers = new THREE.Group();
    this.snapMarkers.name = "SnapMarkers";
    scene.add(this.snapMarkers);

    this.guidelines = new THREE.Group();
    this.guidelines.name = "Guidelines";
    scene.add(this.guidelines);

    // Two-click state for tubes/cables.
    this.pendingStart = null;
    this.pendingPreview = null;

    this.result = { valid: true, state: "none", text: "" };

    this._buildSnapMarkers();

    addEventListener("pointermove", (e) => {
      this.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      this.pointer.y = -(e.clientY / innerHeight) * 2 + 1;
    });
  }

  _buildSnapMarkers() {
    for (const s of this.world.sockets || []) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshBasicMaterial({ color: SNAP, transparent: true, opacity: 0.5 })
      );
      m.position.copy(s.position || s);
      this.snapMarkers.add(m);
    }
  }

  /** Called when the player picks a buildable in the menu. */
  select(id) {
    this.currentId = id;
    this.active = true;
    this.rotationSteps = 0;
    this._makeHologram();
    return getBuildable(id);
  }

  clear() {
    this.active = false;
    this.currentId = null;
    this._disposeHologram();
    this.pendingStart = null;
    if (this.pendingPreview) {
      this.pendingPreview.visible = false;
    }
    this._clearGuidelines();
  }

  _disposeHologram() {
    if (!this.hologram) return;
    this.holoGroup.remove(this.hologram);
    this.hologram.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    this.hologram = null;
  }

  _makeHologram() {
    this._disposeHologram();
    const def = getBuildable(this.currentId);
    const group = new THREE.Group();

    // Ghost body derived from the real mesh.
    const body = def.makeMesh(2).clone();
    body.traverse((o) => {
      if (o.isMesh) {
        o.material = new THREE.MeshBasicMaterial({
          color: VALID,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
        });
      }
    });
    group.add(body);

    // Wireframe edges for the Satisfactory look.
    const box = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(def.half.x * 2, def.half.y * 2, def.half.z * 2)),
      new THREE.LineBasicMaterial({ color: VALID, transparent: true, opacity: 0.9 })
    );
    group.add(box);
    group.userData.bodyForTint = body;
    group.userData.boxForTint = box;

    this.hologram = group;
    this.holoGroup.add(group);
  }

  rotate(dir) {
    this.rotationSteps = (this.rotationSteps + dir + 8) % 8;
  }

  /** Snap a point to the build grid, plus to sockets when close. */
  _snap(point) {
    const g = this.grid;
    const snapped = new THREE.Vector3(
      Math.round(point.x / g) * g,
      Math.round(point.y / g) * g,
      Math.round(point.z / g) * g
    );

    // Socket snapping.
    let best = null;
    let bestD = 1.6;
    for (const s of this.world.sockets || []) {
      const sp = s.position || s;
      const d = sp.distanceTo(point);
      if (d < bestD) { bestD = d; best = sp; }
    }
    if (best) return { pos: snapped.copy(best), onSocket: true };
    return { pos: snapped, onSocket: false };
  }

  /** Compute validity against existing built objects. */
  _validity(pos, def, onSocket = false) {
    const box = new THREE.Box3().setFromCenterAndSize(pos, def.half.clone().multiplyScalar(2));
    for (const b of this.built) {
      if (b.userData.defId === "tube") continue;
      const other = b.userData.half;
      const otherBox = new THREE.Box3().setFromCenterAndSize(b.position, other.clone().multiplyScalar(2));
      if (box.intersectsBox(otherBox)) return "invalid";
    }
    // Also avoid the station tube body.
    if (this.world.station && !onSocket) {
      const sb = this.world.station.userData.bounds;
      if (sb && box.intersectsBox(sb) && def.kind !== "tube") return "invalid";
    }
    return "valid";
  }

  update() {
    if (!this.active || !this.hologram) return;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this._pickFreePoint();
    if (!hit) return;

    const def = getBuildable(this.currentId);
    const { pos, onSocket } = this._snap(hit.point);
    this.hologram.position.copy(pos);
    this.hologram.rotation.y = this.rotationSteps * (Math.PI / 4);

    const validity = this._validity(pos, def, onSocket);
    const tint = validity === "valid" ? VALID : validity === "soft" ? SOFT : INVALID;
    this.hologram.userData.bodyForTint.traverse((o) => { if (o.isMesh) o.material.color.copy(tint); });
    this.hologram.userData.boxForTint.material.color.copy(tint);

    this.result.valid = validity === "valid";
    this.result.state = validity;

    // Update tube preview span.
    if (def.twoClick && this.pendingStart) {
      this._updateTubePreview(this.pendingStart, pos);
    }

    this.hologram.userData.snappedPos = pos.clone();
    this.hologram.userData.validity = validity;
  }

  _pickFreePoint() {
    // Raycast against station and built objects; fall back to a plane in front of camera.
    const targets = [this.world.station, ...this.built].filter(Boolean);
    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length) {
      return { point: hits[0].point.clone(), normal: hits[0].face ? hits[0].face.normal.clone() : new THREE.Vector3(0, 1, 0) };
    }
    // Free plane at station-ish distance.
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const p = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(plane, p)) return { point: p };
    return null;
  }

  _updateTubePreview(a, b) {
    if (!this.pendingPreview) {
      this.pendingPreview = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 1, 10),
        new THREE.MeshBasicMaterial({ color: VALID, transparent: true, opacity: 0.45 })
      );
      this.scene.add(this.pendingPreview);
    }
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    this.pendingPreview.visible = true;
    this.pendingPreview.position.copy(a).addScaledVector(dir, 0.5);
    this.pendingPreview.scale.set(1, Math.max(len, 0.001), 1);
    this.pendingPreview.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  }

  _clearGuidelines() {
    while (this.guidelines.children.length) {
      const c = this.guidelines.children.pop();
      if (c.geometry) c.geometry.dispose();
    }
  }

  /** Commit the current hologram. Returns the built object or null. */
  commit() {
    if (!this.active || !this.hologram) return null;
    const def = getBuildable(this.currentId);

    if (def.twoClick) {
      const pos = this.hologram.userData.snappedPos;
      if (!pos) return null;
      if (!this.pendingStart) {
        this.pendingStart = pos.clone();
        return null; // awaiting second click
      }
      const a = this.pendingStart.clone();
      const b = pos.clone();
      this.pendingStart = null;
      if (this.pendingPreview) this.pendingPreview.visible = false;
      return this._placeTube(a, b, def);
    }

    const pos = this.hologram.userData.snappedPos;
    if (!pos || this.hologram.userData.validity === "invalid") return null;

    const mesh = def.makeMesh();
    mesh.position.copy(pos);
    mesh.rotation.y = this.rotationSteps * (Math.PI / 4);
    mesh.userData.defId = def.id;
    mesh.userData.half = def.half;
    mesh.userData.tag = def.id.toUpperCase() + "-" + String(this.built.length + 1).padStart(3, "0");
    mesh.userData.status = def.status || "IDLE";
    mesh.userData.actualDraw = 0;
    mesh.userData.throughput = 0;
    this.built.push(mesh);
    this.holoGroup.parent.add(mesh);
    return mesh;
  }

  _placeTube(a, b, def) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.2) return null;
    const g = new THREE.Group();
    const mesh = def.makeMesh(len);
    g.add(mesh);
    g.position.copy(a).addScaledVector(dir, 0.5);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.clone().normalize());
    g.userData.defId = "tube";
    g.userData.half = new THREE.Vector3(len / 2, 0.4, 0.4);
    this.built.push(g);
    this.holoGroup.parent.add(g);
    return g;
  }
}

