import { PlacementCutaway } from "./PlacementCutaway.js";
import { addPorts, connect } from "../sim/Pipes.js";
import { external, extent, moduleHalfSize } from "../world/Station.js";
import { radius as coreRadius } from "../world/Collision.js";
import { finishHardware } from "../world/Finishes.js";
import * as THREE from "three";
import { getBuildable } from "./Buildables.js";

const RETICLE = new THREE.Vector2(0, 0);
const VALID = new THREE.Color(0x4fa8ff);
const INVALID = new THREE.Color(0xff4d4d);
const REMOVE = new THREE.Color(0xff4918);
const SNAP = new THREE.Color(0x66ff9c);

/**
 * Grid-snapped placement system, modeled on Satisfactory.
 *
 * Flow: enter build mode with a buildable selected, a hologram follows the snapped
 * reticle, colours communicate validity, left click commits.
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
    this.world = world; // { station, sockets, player }

    this.grid = 1; // 1 metre cells
    this.active = false;
    this.currentId = null;
    this.rotationSteps = 0; // 45 degree steps
    this.hologram = null;
    this.holoGroup = new THREE.Group();
    this.holoGroup.name = "Holograms";
    scene.add(this.holoGroup);

    this.built = [];
    this.nextTag = 1;
    this.editing = false;
    this.editTarget = null;
    this.editReason = "";
    this.highlight = new Map();
    this.raycaster = new THREE.Raycaster();

    this.snapMarkers = new THREE.Group();
    this.snapMarkers.name = "SnapMarkers";
    scene.add(this.snapMarkers);

    this.cutaway = new PlacementCutaway();

    this.result = { valid: false, state: "none", reason: "" };

    this.markerGeometry = new THREE.SphereGeometry(.18,16,12);
    this.markerMaterial = new THREE.MeshBasicMaterial({color: SNAP, transparent: true, opacity: .75});
    this.snapMarkers.visible = false;

  }

  _buildSnapMarkers() {
    this.snapMarkers.clear();
    this.snapMarkers.visible = true;
    const solar = external(this.currentId);
    this.markerMaterial.depthWrite = false;
    const machine = getBuildable(this.currentId).kind === "machine";
    for (const anchor of this.world.station.anchors(this.currentId)) {
      if (machine && this.built.some(b => b.position.equals(anchor.center))) continue;
      const marker = new THREE.Mesh(this.markerGeometry,this.markerMaterial);
      marker.position.copy(anchor.target ?? anchor.position);
      // Raise the exterior marker just above the jacket. The hull occludes
      // mounts on the opposite side, so only visible mounts invite placement.
      if (solar) marker.position.lerp(anchor.center,.08);
      this.snapMarkers.add(marker);
    }
  }

  /** Called when the player picks a buildable in the menu. */
  select(id) {
    this.clear();
    this.currentId = id;
    this.active = true;
    this.rotationSteps = 0;
    this._buildSnapMarkers();
    this._makeHologram();
    return getBuildable(id);
  }

  clear() {
    Object.assign(this.result,{valid:false, state:"none", reason:""});
    this.editing = false;
    this._highlight(null,"");
    this.snapMarkers.clear();
    this.snapMarkers.visible = false;
    this.active = false;
    this.currentId = null;
    this._disposeHologram();
    this.cutaway.dispose();
  }

  setEditing(enabled) {
    this.clear();
    this.editing = enabled;
  }

  // Models share materials between bays. Only the selected instance changes.
  _highlight(target,reason) {
    if (this.editTarget === target && this.editReason === reason) return;
    for (const [mesh,original] of this.highlight) {
      mesh.material.dispose();
      mesh.material = original;
    }
    this.highlight.clear();
    this.editTarget = target;
    this.editReason = reason;
    if (!target) return;
    const color = reason ? INVALID : REMOVE;
    const tint = mesh => {
      if (!mesh.isMesh || !mesh.material.color || mesh.material.userData.constructing) return;
      this.highlight.set(mesh,mesh.material);
      mesh.material = mesh.material.clone();
      mesh.material.color.lerp(color,.78);
      mesh.material.emissive?.copy(color).multiplyScalar(.55);
    };
    target.traverse(tint);
    const station = this.world.station;
    for (const port of [...station.ends,...station.verticalEnds]) {
      if (port.section === target) port.frame.traverse(tint);
    }
  }

  _updateEdit() {
    const {station,player} = this.world;
    this.raycaster.setFromCamera(RETICLE,this.camera);
    const targets = [station,...this.built.filter(m => m.parent !== station)];
    const hit = this.raycaster.intersectObjects(targets,true)[0];
    let root = hit?.object;
    while (root && root.parent !== station && root.parent !== this.scene) root = root.parent;
    // An end window belongs to its bay. Aiming at a fitted array's hub
    // from inside the bay opens a cutaway for dismantling.
    const mount = hit && station.mounts.find(m => m.owner === root && m.array?.userData.defId &&
      this.raycaster.ray.distanceToPoint(m.position) < .85 && hit.point.distanceTo(m.position) < 1.6);
    const candidate = mount?.array ?? root?.section ?? root;
    this.convertTarget=station.solids.find(s=>s.section===candidate && s.id==="hull_segment" && !candidate.userData.specialist)?.section;
    const target = this.built.includes(candidate) ? candidate : null;
    const reason = target?.parent === station ?
      station.removalReason(target,player.group.position,this.built) : "";
    // Restore any old tint before fading the next target's foreground.
    if (target !== this.editTarget) this._highlight(null,"");
    this.cutaway.update(mount,this.camera,station,this.built);
    this._highlight(target,reason || (target && this.world.campaign?.removal(target.userData.defId)) || "");
  }

  conversionReason() {
    const w=this.world;
    return w.station.retrofitReason(this.convertTarget,this.built,w.player.group.position) ||
      w.campaign?.missing({steel:20,aluminum:10}) || "";
  }

  convert() {
    if(!this.editing) return false;
    this._updateEdit();
    if(this.conversionReason()) return false;
    this.clear();
    this.world.station.retrofit(this.convertTarget);
    finishHardware(this.convertTarget);
    this.world.campaign?.adjust({steel:20,aluminum:10},-1);
    return true;
  }

  dismantle() {
    const target = this.editTarget;
    if (!this.editing || !target || this.editReason) return null;
    // Recheck the reticle and core clearance at the moment of removal.
    this._updateEdit();
    if (target !== this.editTarget || this.editReason) return null;
    this._highlight(null,"");
    this.cutaway.clear();
    if (target.parent === this.world.station) this.world.station.detach(target);
    else this.scene.remove(target);
    if(!this.world.campaign?.state.options?.unlimited) this.world.campaign?.adjust(getBuildable(target.userData.defId).cost);
    this.built.splice(this.built.indexOf(target),1);
    for(const key of Object.keys(target.ports??{})) connect(target,key,null);
    return target;
  }

  _disposeHologram() {
    if (!this.hologram) return;
    this.holoGroup.remove(this.hologram);
    this.hologram.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      o.material?.dispose();
    });
    this.hologram = null;
  }

  _makeHologram(vertical = false) {
    this._disposeHologram();
    const def = getBuildable(this.currentId);
    const group = new THREE.Group();

    // Ghost body derived from the real mesh.
    group.userData.vertical = vertical;
    const half = vertical ? moduleHalfSize(def.id,true) : def.half;
    const body = def.makeMesh(vertical);
    body.traverse((o) => {
      if (o.isMesh) {
        o.geometry = o.geometry.clone();
        if (external(def.id)) o.renderOrder = -2;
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
      new THREE.EdgesGeometry(new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2)),
      new THREE.LineBasicMaterial({ color: VALID, transparent: true, opacity: 0.9 })
    );
    if (external(def.id)) box.renderOrder = -1;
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
  _snap(point,object) {
    const g = this.grid;
    const snapped = new THREE.Vector3(
      Math.round(point.x / g) * g,
      Math.round(point.y / g) * g,
      Math.round(point.z / g) * g
    );

    const def = getBuildable(this.currentId);
    if (def.kind === "module") {
      const hull = !external(def.id);
      const anchors = this.world.station.anchors(def.id);
      const anchor = anchors.find(a => {
        if (!hull) return a.position.distanceTo(point) < 2.4;
        if(object?.parent===a.frame) return true;
        if (a.throat) {
          const radial = Math.hypot(point.x-a.position.x,point.z-a.position.z);
          return radial <= a.throatRadius &&
            (Math.abs(point.y-a.target.y) < .42 || Math.abs(point.y-a.position.y) < .42);
        }
        return Math.abs(point.clone().sub(a.position).dot(a.dir)) < .42 &&
          point.distanceTo(a.position) < 4.45;
      });
      return anchor ? { pos: this.world.station.destination(anchor,def.id), yaw: anchor.yaw, anchor, onSocket: true }
        : { pos: snapped };
    }
    // Socket snapping.
    let best = null;
    let bestD = 1.6;
    for (const s of this.world.sockets || []) {
      const sp = s.position || s;
      const d = sp.distanceTo(point);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best) return { pos: best.center.clone(), onSocket: true, yaw: best.yaw };
    return { pos: snapped, onSocket: false };
  }

  /** Compute validity against existing built objects. */
  _validity(pos, def, onSocket = false, anchor, yaw = 0) {
    const half = anchor?.dir?.y ? moduleHalfSize(def.id,true) : def.half;
    const box = extent(pos,half,yaw);
    const player = this.world.player?.group.position;
    if (player && box.distanceToPoint(player) < coreRadius) return "invalid";
    if(def.id==="thruster" && player && anchor && player.clone().sub(anchor.position).dot(anchor.dir)<=0) return "invalid";
    if (def.kind === "module") return this.world.station.fits(def.id,anchor) ? "valid" : "invalid";
    if (!onSocket) return "invalid";
    for (const b of this.built) {
      // Installed hulls contain their sockets. Their shared end planes touch.
      if (getBuildable(b.userData.defId).kind !== "machine") continue;
      const otherBox = extent(b.position,b.userData.half,b.rotation.y);
      if (box.intersectsBox(otherBox)) return "invalid";
    }
    return "valid";
  }

  // Location follows the drone even when orbit view moves the camera across
  // a wall. Fixture assembly runs before the player is attached to the world.
  _locationReason(def) {
    const {station,player} = this.world;
    if (!player) return "";
    const reason=this.world.campaign?.buildReason(def);
    if(reason) return reason;
    if ((external(def.id)||def.id==="thruster") && station.insideHull(player.group.position)) {
      return station.airlocks.length ? "Fly outside through an airlock" : "Build an airlock and fly outside";
    }
    if (def.kind === "machine" && !station.insideHull(player.group.position)) {
      return "Fly inside to install machines";
    }
    return "";
  }

  update() {
    if (this.editing) return this._updateEdit();
    if (!this.active || !this.hologram) return;

    const pulse = .5 + .5 * Math.sin(performance.now() * .005);
    this.markerMaterial.opacity = .48 + .49 * pulse;
    for (const marker of this.snapMarkers.children) marker.scale.setScalar(.85 + .35 * pulse);

    const def = getBuildable(this.currentId);
    this.result.reason = this._locationReason(def);
    this.snapMarkers.visible = !this.result.reason;
    this.raycaster.setFromCamera(RETICLE, this.camera);
    const hit = this.result.reason ? null : this._pickFreePoint();
    if (!hit) {
      this.cutaway.clear();
      this.hologram.visible = false;
      this.hologram.userData.anchor = null;
      this.hologram.userData.snappedPos = null;
      this.result.valid = false;
      this.result.state = "invalid";
      return;
    }
    this.hologram.visible = true;

    const { pos, onSocket, yaw, anchor } = this._snap(hit.point,hit.object);
    if (anchor && def.id === "hull_segment" && !!anchor.dir.y !== this.hologram.userData.vertical) {
      this._makeHologram(!!anchor.dir.y);
    }
    this.hologram.userData.anchor = anchor;
    if(def.id==="thruster" && anchor) this.hologram.scale.x=-(anchor.dir.x||anchor.dir.z);
    this.hologram.scale.z = anchor?.mirror ?? 1;
    if (def.kind === "module" && !anchor) this.hologram.visible = false;
    this.hologram.position.copy(pos);
    this.hologram.rotation.y = yaw ?? this.rotationSteps * (Math.PI / 4);

    const validity = this._validity(pos, def, onSocket, anchor, yaw);
    this.cutaway.update(validity === "valid" && anchor?.frame ? anchor : null,
      this.camera, this.world.station, this.built, def.id, pos);
    const tint = validity === "valid" ? VALID : INVALID;
    this.hologram.userData.bodyForTint.traverse((o) => { if (o.isMesh) o.material.color.copy(tint); });
    this.hologram.userData.boxForTint.material.color.copy(tint);

    this.result.valid = validity === "valid";
    this.result.state = validity;

    this.hologram.userData.snappedPos = pos.clone();
    this.hologram.userData.validity = validity;
  }

  _pickFreePoint() {
    const targets = [this.world.station,...this.built.filter(b => b.parent !== this.world.station)];
    // With only mounted hardware, empty space has no valid snap target.
    return this.raycaster.intersectObjects(targets, true)[0] ?? null;
  }

  /** Commit the current hologram. Returns the built object or null. */
  commit() {
    if (!this.active || !this.hologram) return null;
    const def = getBuildable(this.currentId);

    const pos = this.hologram.userData.snappedPos;
    if (!pos || this.hologram.userData.validity === "invalid" || this._locationReason(def)) return null;

    const anchor = this.hologram.userData.anchor;
    if(def.id==="thruster" && this.world.player && anchor && this._validity(pos,def,true,anchor,anchor.yaw)!=="valid") return null;
    if (def.kind === "module" && (!anchor || !this.world.station.destination(anchor,def.id).equals(pos))) return null;
    this.cutaway.clear();
    const mesh=this.install(def,pos,this.hologram.rotation.y,anchor,this.hologram.userData.vertical);
    if(!mesh) return null;
    this.world.campaign?.adjust(def.cost,-1);
    this.hologram.userData.snappedPos = null;
    this._buildSnapMarkers();
    return mesh;
  }

  install(def,pos,yaw,anchor,vertical) {
    const mesh = finishHardware(def.makeMesh(vertical));
    mesh.position.copy(pos);
    mesh.rotation.y = yaw;
    mesh.userData.defId = def.id;
    mesh.userData.half = mesh.userData.vertical ? moduleHalfSize(def.id,true) : def.half;
    mesh.userData.tag = (def.id === "drill" ? "SEP" : def.id.toUpperCase()) + "-" + String(this.nextTag++).padStart(3, "0");
    mesh.userData.status = def.status || "IDLE";
    mesh.userData.actualDraw = 0;
    mesh.userData.throughput = 0;
    if(def.kind==="machine" && def.process) {
      addPorts(mesh,def.process);
      mesh.shaftRack=this.world.station.inVerticalBay(pos);
    }
    if (anchor) {
      if (!this.world.station.attach(mesh,anchor)) return null;
    } else {
      this.scene.add(mesh);
      // Camera obstruction and picking both run before the next render.
      mesh.updateMatrixWorld(true);
    }
    this.built.push(mesh);
    return mesh;
  }
}
