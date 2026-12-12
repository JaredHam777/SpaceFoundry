import { airlockControl, updateAirlock } from "./Airlock.js";
export { createAirlock } from "./Airlock.js";
import { moveCore, radius as coreRadius } from "./Collision.js";
import { createJacket, createWing, paintBay } from "./Exterior.js";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import bayUrl from "../../assets/models/habitat_bay.glb?url";

import junctionUrl from "../../assets/models/junction.glb?url";
import verticalUrl from "../../assets/models/vertical_bay.glb?url";
const loader = new GLTFLoader();
const [bay, crossing, upright] = await Promise.all([bayUrl,junctionUrl,verticalUrl].map(
  async url => (await loader.loadAsync(url)).scene
));

export function createJunction() {
  return new THREE.Group().add(crossing.clone());
}

// Match the clear opening and recessed lip in blender/build_junction.py.
const BORE_RADIUS = 2.5;
const LIP_HEIGHT = 3.14;
const PLUG_RADIUS = BORE_RADIUS + .02;

// Unused junction openings have a flush plug. Joining a bay removes the
// plug permanently, so travel between built sections never crosses a door.
function plug() {
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(PLUG_RADIUS,PLUG_RADIUS,.06,96),metal);
  for (const side of [-1,1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(.085,.064,3.8),hatchTrim);
    stripe.position.x = side*.17;
    plate.add(stripe);
  }
  return plate;
}

const domeDepth=r=>1.48*(1-(r/3.96)**2);
function viewport() {
  const frame = new THREE.Group();
  const alloy = new THREE.MeshStandardMaterial({ color: 0x8493a6, metalness: .52 });
  const seal = new THREE.MeshStandardMaterial({ color: 0x202834 });
  for (const radius of [1.45, 1.59, 3.77, 3.96]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, .085, 20, 128), alloy);
    ring.rotation.y = Math.PI / 2;
    ring.position.x=domeDepth(radius);
    frame.add(ring);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const curve=Array.from({length:17},(_,j)=>{
      const r=1.58+2.3*j/16;
      return new THREE.Vector3(domeDepth(r),r*Math.cos(a),r*Math.sin(a));
    });
    const spoke=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve),20,.093,10),seal);
    frame.add(spoke);
  }
  // Dead-end receivers leave with the viewport when a new segment snaps on.
  // Heights and offsets match the Blender bay and junction service runs.
  for (const side of [-1,1]) {
    for (const [y,z,r] of [[3.26,1.02,.143],[3.14,1.42,.09],[1.64,2.98,.105],[-2.05,2.76,.16]]) {
      const length = Math.hypot(y,z);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(.26,4-length,2*r+.125),seal);
      bridge.rotation.x = Math.atan2(side*z,y);
      bridge.position.set(0,y,side*z).multiplyScalar((length+3.8)/(2*length));
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(r+.059,r+.059,.31,32),alloy);
      collar.rotation.z = Math.PI/2;
      collar.position.set(0,y,side*z);
      frame.add(bridge,collar);
    }
  }
  const flange = new THREE.Mesh(new THREE.RingGeometry(3.81, 4.16, 128),
    new THREE.MeshStandardMaterial({ color: 0x7f8791, metalness: .48, side: THREE.DoubleSide }));
  flange.rotation.y = Math.PI / 2;
  frame.add(flange);
  const geo=new THREE.RingGeometry(0,3.96,96,24);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++) p.setZ(i,domeDepth(Math.hypot(p.getX(i),p.getY(i))));
  geo.computeVertexNormals();
  const glass=new THREE.Mesh(geo,new THREE.MeshPhongMaterial({
    color:0x6daeff,specular:0xffffff,shininess:95,transparent:true,opacity:.14,
    side:THREE.DoubleSide,depthWrite:false
  }));
  glass.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      float grazing=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),3.);
      diffuseColor.a+=.38*grazing;
      outgoingLight+=vec3(.37,.68,1.)*grazing;
      #include <opaque_fragment>
    `);
  };
  glass.rotation.y=Math.PI/2;
  frame.add(glass);
  return frame;
}

export const BAY_LENGTH = 8;
const HALF = BAY_LENGTH / 2;

// A small illuminated plate on the overhead rib. Use a signed section
// coordinate so the original bay IDs never change after an extension.
function addWayfinding(section, id) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#101a24";
  ctx.fillRect(0,0,512,112);
  ctx.fillStyle = "#ffc064";
  ctx.fillRect(0,0,16,112);
  ctx.fillRect(496,0,16,112);
  ctx.font = "bold 64px monospace";
  ctx.fillStyle = "#d1ebfc";
  ctx.textAlign = "center";
  ctx.fillText("BAY  " + id,256,79);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(1.43,.313),
    new THREE.MeshBasicMaterial({map,toneMapped:false}));
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(.18,.38,1.5),seal);
  bracket.position.y = 3.39;
  section.add(bracket);
  section.releaseSign = () => {
    map.dispose();
    label.material.dispose();
  };
  for (const side of [-1,1]) {
    const plate = label.clone();
    plate.position.set(side*.092,3.39,0);
    plate.rotation.y = side*Math.PI/2;
    section.add(plate);
  }
}

const metal = new THREE.MeshStandardMaterial({color: 0x8997a2, metalness: .52});
const hatchTrim = new THREE.MeshStandardMaterial({color:0xffac39,emissive:0x683302});
const seal = new THREE.MeshStandardMaterial({color: 0x242d38, roughness: .62});
const joint = new THREE.Group();
// The seam bridges the gap between the two rows of fasteners. No end faces
// cross the bore, even when looking along the wall at a shallow angle.
for (const [r, width, x, material] of [
  [4.18, .135, 0, seal], [4.208, .046, 0, metal],
]) {
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r,r,width,144,1,true), material);
  band.rotation.z = Math.PI/2;
  band.position.x = x;
  joint.add(band);
}

export function createBay(vertical = false) {
  if (vertical === true) {
    const jacket = createJacket();
    jacket.rotation.z = Math.PI/2;
    const section = new THREE.Group().add(upright.clone(),jacket);
    section.userData.vertical = true;
    return section;
  }
  return new THREE.Group().add(bay.clone(), createJacket());
}

// Origin sits halfway between the hull and the wingtip. Reflect across Z to
// attach the same assembly to the opposite side.
export function createArrayModule() {
  const mount = new THREE.Group();
  for (const [z, radius, length] of [[5,.24,2.2],[4.36,.61,.52],[5.8,.48,.56]]) {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,48),metal);
    hub.rotation.x = Math.PI/2;
    hub.position.z = z - 9;
    mount.add(hub);
  }
  const pivot = new THREE.Group();
  pivot.position.z = 1;
  pivot.rotation.z = -.93;
  const wing = createWing();
  wing.rotation.y = Math.PI/2;
  pivot.add(wing);
  return mount.add(pivot);
}

export const external=id=>["solar_panel","auger"].includes(id);
export const specialistIds = new Set();
const X = new THREE.Vector3(1,0,0);
const Z = new THREE.Vector3(0,0,1);
const up = new THREE.Vector3(0,1,0);
const directions = [X, X.clone().negate(), Z, Z.clone().negate()];
const frameTemplate = viewport();
const plugTemplate = plug();

export function moduleHalfSize(id,vertical = false) {
  if (id === "junction") return new THREE.Vector3(5,5,5);
  if (vertical) return new THREE.Vector3(4.38,HALF,4.38);
  if (id==="thruster") return new THREE.Vector3(2.25,4.1,4.1);
  if (external(id)) return new THREE.Vector3(1.75,2.2,5.1);
  return new THREE.Vector3(HALF,4.38,4.38);
}

export function extent(center,half,yaw) {
  const size = half.clone().multiplyScalar(2);
  if (Math.abs(Math.sin(yaw)) > .5) [size.x,size.z] = [size.z,size.x];
  return new THREE.Box3().setFromCenterAndSize(center,size);
}

// Reserve room to clear the outer door, even when a new branch loops back.
function exitClearance(anchor) {
  const center = anchor.center.clone().addScaledVector(anchor.dir,HALF+1.5);
  return new THREE.Box3().setFromCenterAndSize(center,new THREE.Vector3(3,3,3));
}

class Station extends THREE.Group {
  constructor() {
    super();
    this.name = "Station";
    this.userData.bounds = new THREE.Box3();
    this.userData.sockets = [];
    this.ends = [];
    this.verticalEnds = [];
    this.mounts = [];
    this.solids = [];
    this.joins = [];
    this.airlocks = [];
    this.lampSites = [];

    this.bayCount = 0;

    this.installBay(createBay(),new THREE.Vector3(),0);
    for (const end of [...this.ends]) this.attach(createBay(),end);
    for (const mount of this.mounts.filter(m => m.center.x === -6)) {
      this.attach(createArrayModule(),mount);
    }
    this.lamps = Array.from({length: 8}, () => {
      const lamp = new THREE.PointLight(0xffc38a,20,7.5,2);
      this.add(lamp);
      return lamp;
    });
    this.lightAisle(new THREE.Vector3());
  }

  move(position,velocity,dt,built = []) {
    moveCore(position,velocity,dt,this,built);
  }

  airlockPrompt(position) {
    return airlockControl(this.airlocks,position)?.prompt;
  }

  pressAirlock(position) {
    const control = airlockControl(this.airlocks,position);
    control?.press?.();
    return !!control;
  }

  updateAirlocks(dt,position) {
    for (const lock of this.airlocks) updateAirlock(lock,dt,position);
  }

  inVerticalBay(position) {
    return this.solids.some(s => s.section.userData.vertical && s.box.containsPoint(position));
  }

  lightAisle(position) {
    this.lampSites.sort((a,b) => a.distanceToSquared(position)-b.distanceToSquared(position));
    this.lamps.forEach((lamp,i) => {
      lamp.visible = i < this.lampSites.length;
      if (lamp.visible) {
        const site = this.lampSites[i];
        lamp.position.copy(site);
        lamp.intensity = 20;
      }
    });
  }

  // A matching pair of openings becomes one seamless connection. This also
  // resolves the far end automatically when the final section closes a loop.
  port(section,dir,radius) {
    const center = section.position;
    const position = center.clone().addScaledVector(dir,radius);
    const yaw = dir.z ? -Math.PI/2 : 0;
    const vertical = !!dir.y;
    const ports = vertical ? this.verticalEnds : this.ends;
    const throat = vertical && (radius === 5 || section.userData.retrofit);
    const index = ports.findIndex(e => e.position.equals(position) && e.dir.dot(dir) === -1);
    if (index >= 0) {
      const [old] = ports.splice(index,1);
      this.remove(old.frame);
      const gasket = joint.clone();
      gasket.rotation.y = yaw;
      if (vertical) gasket.rotation.z = Math.PI/2;
      gasket.position.copy(position);
      this.add(gasket);
      gasket.section = section;
      const a = {section:old.section, dir:old.dir, radius:old.radius};
      this.joins.push({a, b:{section,dir,radius}, gasket});
      return;
    }
    const frame = throat ? new THREE.Group() : frameTemplate.clone();
    const target = position.clone();
    if (throat) {
      const y = dir.y * LIP_HEIGHT;
      for (const height of [y-dir.y*radius,dir.y*.31]) {
        const plate = plugTemplate.clone();
        plate.position.y = height;
        frame.add(plate);
      }
      target.y = center.y + y;
    } else if (vertical) {
      frame.rotation.z = Math.PI/2;
    }
    if(!throat) frame.scale.x=dir.x||dir.y||dir.z;
    frame.position.copy(position);
    frame.rotation.y = yaw;
    this.add(frame);
    frame.section = section;
    ports.push({position,target,dir,yaw,frame,section,radius,throat,
      throatRadius:throat ? PLUG_RADIUS : undefined, center:position.clone().addScaledVector(dir,HALF)});
  }

  destination(anchor,id) {
    if(id==="thruster") return anchor.position.clone().addScaledVector(anchor.dir,2.25);
    return id === "junction" ? anchor.position.clone().addScaledVector(anchor.dir,5) : anchor.center.clone();
  }

  // Test in station coordinates. Shared end planes are allowed, volumes are not.
  fits(id,anchor) {
    if (!anchor) return false;
    const panel = external(id);
    if (panel ? !this.mounts.includes(anchor) || anchor.occupied : !this.anchors(id).includes(anchor)) return false;
    const half = moduleHalfSize(id,!!anchor.dir?.y);
    const box = extent(this.destination(anchor,id),half,anchor.yaw).expandByScalar(-.001);
    if (this.airlocks.some(lock => box.intersectsBox(lock.clearance))) return false;
    const exit = id === "airlock" ? exitClearance(anchor) : null;
    return !this.solids.some(s => !(panel && s.section === anchor.owner) &&
      (box.intersectsBox(s.box) || exit?.intersectsBox(s.box)));
  }

  register(section,id) {
    const box = extent(section.position,moduleHalfSize(id,section.userData.vertical),section.rotation.y);
    this.solids.push({section,box,id});
    if (!external(id) && id!=="thruster") this.userData.bounds.union(box);
    this.add(section);
  }

  installBay(section,center,yaw) {
    paintBay(section,center);
    section.position.copy(center);
    section.rotation.y = yaw;
    if (section.userData.vertical) {
      this.register(section,"hull_segment");
      this.port(section,up,HALF);
      this.port(section,up.clone().negate(),HALF);
      for (const dy of [-2,2]) {
        const axis = center.clone().addScaledVector(up,dy);
        this.lampSites.push(axis.clone().addScaledVector(X,dy*.97));
        for (const side of [-1,1]) {
          this.userData.sockets.push({
            position:axis.clone().addScaledVector(Z,side*3.04),
            center:axis.clone().addScaledVector(Z,side*2.22),
            yaw:side>0 ? Math.PI : 0,
          });
        }
      }
      return;
    }
    const local = (x,y,z) => new THREE.Vector3(x,y,z).applyAxisAngle(up,yaw).add(center);
    const id = center.y === 0 && center.z === 0 && !yaw && center.x % BAY_LENGTH === 0
      ? (center.x < 0 ? "A" : center.x > 0 ? "B" : "C") + String(Math.abs(center.x/BAY_LENGTH)).padStart(2,"0")
      : "D" + String(this.bayCount).padStart(2,"0");
    this.bayCount++;
    addWayfinding(section,id);
    this.register(section,"hull_segment");
    const axis = yaw ? Z : X;
    this.port(section,axis,HALF);
    this.port(section,axis.clone().negate(),HALF);
    for (const dx of [-2,2]) {
      this.lampSites.push(local(dx,2.1,0));
      for (const side of [-1,1]) {
        if (!section.userData.specialist) this.userData.sockets.push({
          position:local(dx,-.35,side*3.04), center:local(dx,-.35,side*2.22),
          yaw:yaw+(side>0 ? Math.PI : 0),
        });
      }
    }
    for (const side of [-1,1]) {
      this.mounts.push({
        position:local(2,0,side*4.2), center:local(2,0,side*9),
        yaw, mirror:side, owner:section, occupied:false,
      });
    }
  }

  anchors(id) {
    if (id === "thruster" || id === "airlock" || specialistIds.has(id)) return this.ends.filter(e=>!e.engine);
    if (id === "hull_segment") return this.ends.filter(e=>!e.engine).concat(this.verticalEnds);
    if (id === "junction") return this.ends.filter(e=>!e.engine).concat(this.verticalEnds.filter(e => !e.throat));
    if (external(id)) return this.mounts.filter(m => !m.occupied);
    return this.userData.sockets;
  }

  retrofitReason(section,built,player) {
    const solid=this.solids.find(s=>s.section===section);
    if(!solid || solid.id!=="hull_segment" || section.userData.specialist) return "Select a straight tube";
    if(this.ends.some(e=>e.section===section && e.engine) || this.mounts.some(m=>m.owner===section && m.occupied) ||
       built.some(m=>m.parent!==this && solid.box.containsPoint(m.position))) return "Remove mounted hardware first";
    const box=this.crossingBox(section).expandByScalar(-.001);
    if(this.solids.some(s=>s!==solid && s.box.intersectsBox(box)) ||
       this.airlocks.some(a=>a.clearance.intersectsBox(box))) return "Branch clearance blocked";
    if(player && box.distanceToPoint(player)<coreRadius && player.distanceTo(section.position)>2)
      return "Move to tube center or clear the tube";
    return "";
  }

  crossingBox(section) {
    return extent(section.position,section.userData.vertical?new THREE.Vector3(5,4,5):new THREE.Vector3(4,5,5),section.rotation.y);
  }

  retrofit(section) {
    // Keep the two existing joins at their exact eight-metre spacing. Shorten
    // only the outer collar vertices so the bore and side ports remain round.
    const solid=this.solids.find(s=>s.section===section);
    const vertical=!!section.userData.vertical;
    const newBox=this.crossingBox(section);
    const axis=vertical?up:section.rotation.y?Z:X;
    const model=createJunction();
    model.updateMatrixWorld(true);
    const point=new THREE.Vector3();
    model.traverse(mesh=>{
      if(!mesh.isMesh) return;
      const geo=mesh.geometry=mesh.geometry.clone();
      const inverse=mesh.matrixWorld.clone().invert();
      const dim=vertical?"y":"x",p=geo.attributes.position;
      for(let i=0;i<p.count;i++) {
        point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
        const d=point[dim];
        if(Math.abs(d)>3.2) point[dim]=Math.sign(d)*(3.2+(Math.abs(d)-3.2)*.8/1.8);
        point.applyMatrix4(inverse);
        p.setXYZ(i,point.x,point.y,point.z);
      }
      geo.computeBoundingBox();geo.computeBoundingSphere();
    });
    section.releaseSign?.();
    section.releaseSign=null;
    section.clear().add(model);
    section.userData.retrofit=true;
    section.userData.shaft=vertical;
    section.userData.vertical=false;
    if(section.userData.defId) section.userData.defId="junction";
    const sockets=this.userData.sockets;
    for(let i=sockets.length-1;i>=0;i--) if(solid.box.containsPoint(sockets[i].center)) sockets.splice(i,1);
    this.mounts=this.mounts.filter(m=>m.owner!==section);
    this.lampSites=this.lampSites.filter(p=>!solid.box.containsPoint(p));
    solid.id="junction";
    solid.box=newBox;
    this.userData.bounds.union(solid.box);
    for(const dir of [...directions,up,up.clone().negate()]) {
      if(dir.dot(axis)===0) this.port(section,dir,5);
      else if(vertical) {
        const port=this.verticalEnds.find(e=>e.section===section && e.dir.equals(dir));
        if(port) {
          this.remove(port.frame);
          this.verticalEnds.splice(this.verticalEnds.indexOf(port),1);
          this.port(section,dir,4);
        }
      }
      if(!dir.y) this.lampSites.push(section.position.clone().addScaledVector(dir,2.5).setY(section.position.y+2.15));
    }
    this.updateMatrixWorld(true);
  }

  insideHull(position) {
    for(const end of [...this.ends,...this.verticalEnds]) {
      if(end.throat || end.engine || end.position.distanceToSquared(position)>16) continue;
      const delta=position.clone().sub(end.position);
      const axial=delta.dot(end.dir);
      if(axial>=0 && axial<domeDepth(delta.addScaledVector(end.dir,-axial).length())) return true;
    }
    return this.solids.some(({section,id,box}) => {
      if (id==="thruster" || external(id) || !box.containsPoint(position)) return false;
      // The corners of the broad-phase bounding box are in space.
      const {x,y,z} = section.worldToLocal(position.clone());
      if (section.userData.vertical) return Math.hypot(x,z) < 4;
      if (id === "junction") return Math.hypot(x,y) < 4 || Math.hypot(y,z) < 4 || Math.hypot(x,z) < BORE_RADIUS;
      return Math.hypot(y,z) < 4;
    });
  }

  // A branch may be removed in the middle of a loop as long as every
  // remaining module is still reachable from the seed bay.
  removalReason(section,position,built) {
    const solid = this.solids.find(s => s.section === section);
    if (!solid || !section.userData.defId) return "Original station hardware";
    if(this.ends.some(e=>e.section===section && e.engine)) return "Remove the thruster first";
    if (external(solid.id) || solid.id==="thruster") return "";
    if (solid.box.distanceToPoint(position) < coreRadius + .2) return "Move clear of this module";
    if (this.mounts.some(m => m.owner === section && m.occupied)) return "Remove exterior attachments first";
    if (built.some(m => m.parent !== this && solid.box.containsPoint(m.position))) return "Remove the machines first";
    if (solid.id === "airlock" && this.airlocks.length === 1 && !this.insideHull(position)) {
      return "Return inside before removing the last airlock";
    }
    const links = new Map();
    for (const s of this.solids) {
      if (!external(s.id) && s.id!=="thruster" && s !== solid) links.set(s.section,[]);
    }
    for (const {a,b} of this.joins) {
      if (a.section === section || b.section === section) {
        // Junction closures include an inner plate recessed into the throat.
        const other = a.section === section ? b : a;
        if ((other.radius === 5 || other.section.userData.retrofit) && other.dir.y) {
          const local = position.clone().sub(other.section.position);
          const y = other.dir.y * LIP_HEIGHT;
          if (Math.hypot(local.x,local.z) < PLUG_RADIUS + coreRadius && (local.y-y)*other.dir.y > -coreRadius-.032 &&
            Math.abs(local.y)<6) return "Move clear of the junction hatch";
        }
        continue;
      }
      links.get(a.section).push(b.section);
      links.get(b.section).push(a.section);
    }
    const reached = new Set([this.solids[0].section]);
    for (const current of reached) {
      for (const neighbour of links.get(current)) reached.add(neighbour);
    }
    return reached.size === links.size ? "" : "Would disconnect a station branch";
  }

  detach(section) {
    const solid = this.solids.find(s => s.section === section);
    if (!solid || !section.userData.defId) return;
    this.solids.splice(this.solids.indexOf(solid),1);
    this.remove(section);
    // The generated primitives belong to this module. Imported GLB buffers
    // and materials are shared with the templates and other installations.
    const unique = new Set();
    section.traverse(mesh => {
      if (mesh.geometry?.parameters) unique.add(mesh.geometry);
    });
    for (const geometry of unique) geometry.dispose();
    section.releaseSign?.();
    for (const gate of section.gates ?? []) gate.indicator.dispose();
    if(solid.id==="thruster") {
      const end=this.ends.find(e=>e.engine===section);
      if(end) {
        delete end.engine;
        end.frame.clear().add(...frameTemplate.clone().children);
        end.frame.updateMatrixWorld(true);
      }
      return;
    }
    if (external(solid.id)) {
      const mount = this.mounts.find(m => m.array === section);
      mount.occupied = false;
      mount.array = null;
      return;
    }
    for (const ports of [this.ends,this.verticalEnds]) {
      for (const port of ports.slice()) {
        if (port.section !== section) continue;
        this.remove(port.frame);
        ports.splice(ports.indexOf(port),1);
      }
    }
    this.joins = this.joins.filter(({a,b,gasket}) => {
      if (a.section !== section && b.section !== section) return true;
      this.remove(gasket);
      const other = a.section === section ? b : a;
      this.port(other.section,other.dir,other.radius);
      return false;
    });
    this.airlocks = this.airlocks.filter(lock => lock !== section);
    this.mounts = this.mounts.filter(m => m.owner !== section);
    this.lampSites = this.lampSites.filter(site => !solid.box.containsPoint(site));
    // Preserve the shared socket array held by the builder.
    const sockets = this.userData.sockets;
    for (let i=sockets.length-1; i>=0; i--) {
      if (solid.box.containsPoint(sockets[i].center)) sockets.splice(i,1);
    }
    this.userData.bounds.makeEmpty();
    for (const s of this.solids) {
      if (!external(s.id) && s.id!=="thruster") this.userData.bounds.union(s.box);
    }
    this.updateMatrixWorld(true);
  }

  attach(module,anchor) {
    const id = module.userData.defId ?? (anchor.dir ? "hull_segment" : "solar_panel");
    if (!this.fits(id,anchor)) return false;
    const center = this.destination(anchor,id);
    module.position.copy(center);
    module.rotation.y = anchor.yaw;
    if(id==="thruster") {
      anchor.engine=module;
      // The adapter replaces the bulging window with a sealed bulkhead.
      const cap=new THREE.Mesh(new THREE.CircleGeometry(4,96),new THREE.MeshStandardMaterial({color:0x495564,side:THREE.DoubleSide}));
      cap.rotation.y=Math.PI/2;
      anchor.frame.clear().add(cap);
      module.scale.x=-(anchor.dir.x||anchor.dir.z);
      this.register(module,id);
    } else if (id === "airlock") {
      this.register(module,id);
      module.outside = anchor.dir.x || anchor.dir.z;
      module.clearance = exitClearance(anchor);
      this.airlocks.push(module);
      this.port(module,anchor.dir.clone().negate(),HALF);
      this.lampSites.push(center.clone().addScaledVector(up,2.2));
    } else if (id === "junction") {
      this.register(module,id);
      this.port(module,up,5);
      this.port(module,up.clone().negate(),5);
      for (const dir of directions) {
        this.port(module,dir,5);
        this.lampSites.push(center.clone().addScaledVector(dir,2.85).setY(center.y+2.15));
      }
    } else if (id === "hull_segment" || module.userData.specialist) {
      this.installBay(module,center,anchor.yaw);
    } else {
      anchor.occupied = true;
      anchor.array = module;
      module.scale.z = anchor.mirror;
      this.register(module,id);
    }
    this.updateMatrixWorld(true);
    return true;
  }
}

export function createStation() {
  return new Station();
}
