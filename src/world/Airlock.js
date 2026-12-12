import * as THREE from "three";
import { createJacket } from "./Exterior.js";

const plate = new THREE.MeshStandardMaterial({color:0x778797, metalness:.55, roughness:.42});
const seal = new THREE.MeshStandardMaterial({color:0x202c39, roughness:.6});
const stripe = new THREE.MeshStandardMaterial({color:0xf7a036, emissive:0x693209});
const lamp = new THREE.MeshBasicMaterial({color:0xadfaff, toneMapped:false});
const gateX = 3.54;

function part(parent, geometry, material, x=0, y=0, z=0) {
  const mesh = new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

function makeSign() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#101a24";
  ctx.fillRect(0,0,512,112);
  ctx.fillStyle = "#ffc064";
  for (const x of [12,36,464,488]) ctx.fillRect(x,12,12,88);
  ctx.font = "bold 72px monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#d1ebfc";
  ctx.fillText("AIRLOCK",256,82);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map,toneMapped:false});
}
const signMaterial = makeSign();

function makeGate(lock, side) {
  const gate = new THREE.Group();
  gate.position.x = side*gateX;
  lock.add(gate);
  const indicator = new THREE.MeshBasicMaterial({color:0xffae48,toneMapped:false});
  const leaves = [];
  for (const sign of [-1,1]) {
    const leaf = new THREE.Group();
    leaves.push(leaf);
    gate.add(leaf);
    // A millimetre of overlap closes the picking gap at the centre seam.
    const slab = part(leaf,new THREE.BoxGeometry(.18,3.36,1.681),seal,0,0,sign*.84);
    part(leaf,new THREE.BoxGeometry(.21,3.2,1.51),plate,0,0,sign*.84);
    part(leaf,new THREE.BoxGeometry(.24,3.22,.055),stripe,0,0,sign*.15);
    for (let i=-3;i<=3;i++) {
      part(leaf,new THREE.BoxGeometry(.23,.055,.9),seal,0,.26*i,sign*.98).rotation.x = -.25*sign;
    }
    // Treat the panel as one flat contact so the seam and trim do not
    // deflect a straight approach away from the centre of the opening.
    for (const mesh of leaf.children) mesh.userData.trim = mesh !== slab;
    // Twin faces enclose the sliding leaves. Both have an illuminated push plate.
    part(gate,new THREE.RingGeometry(1.57,4.12,96),plate,sign*.16).rotation.y = sign*Math.PI/2;
    for (const [r,width,mat] of [[1.56,.09,seal],[1.72,.045,indicator],[3.62,.15,seal],[3.83,.045,stripe]]) {
      part(gate,new THREE.TorusGeometry(r,width,8,80),mat,sign*.175).rotation.y = Math.PI/2;
    }
    part(gate,new THREE.PlaneGeometry(1.83,.4),signMaterial,sign*.17,2.22).rotation.y = sign*Math.PI/2;
    part(gate,new THREE.BoxGeometry(.16,.86,.56),seal,sign*.22,0,sign*2.18);
    part(gate,new THREE.BoxGeometry(.085,.4,.4),indicator,sign*.32,.1,sign*2.18);
    for (let i=0;i<16;i++) {
      const a = i*Math.PI/8;
      part(gate,new THREE.BoxGeometry(.05,.68,.16),i%4===0 ? lamp : seal,
        sign*.18,2.99*Math.cos(a),2.99*Math.sin(a)).rotation.x = a;
    }
  }
  part(gate,new THREE.CylinderGeometry(1.57,1.57,.32,80,1,true),seal).rotation.z = Math.PI/2;
  return {side, leaves, indicator, open:0, group:gate};
}

export function createAirlock() {
  const lock = new THREE.Group();
  lock.add(createJacket());
  const lining = seal.clone();
  lining.side = THREE.DoubleSide;
  part(lock,new THREE.CylinderGeometry(3.88,3.88,8,96,1,true),lining).rotation.z = Math.PI/2;
  for (let i=0;i<12;i++) {
    const a = i*Math.PI/6;
    part(lock,new THREE.BoxGeometry(6.66,.16,1.9),plate,0,3.71*Math.cos(a),3.71*Math.sin(a)).rotation.x = a;
    part(lock,new THREE.BoxGeometry(5.8,.18,.08),i%3===0 ? lamp : stripe,
      0,3.69*Math.cos(a),3.69*Math.sin(a)).rotation.x = a;
  }
  lock.gates = [-1,1].map(s => makeGate(lock,s));
  lock.requested = 0;
  lock.hold = 0;
  return lock;
}

// The approach side chooses the switch. Once inside the central chamber,
// default to the far hatch so a straight-through transit takes two presses.
const local = new THREE.Vector3();
export function airlockControl(locks, position) {
  for (const lock of locks) {
    lock.worldToLocal(local.copy(position));
    if (Math.hypot(local.y,local.z)>3.55 || Math.abs(local.x)>gateX+3.6) continue;
    const side = Math.abs(local.x)<1.75 && lock.last ? -lock.last : Math.sign(local.x) || lock.outside;
    const gate = lock.gates.find(g => g.side===side);
    const name = side===lock.outside ? "EVA HATCH" : "STATION HATCH";
    if (Math.abs(local.x-side*gateX)<.93 && gate.open>0)
      return {target:gate.group, prompt:"MOVE CLEAR OF HATCH"};
    const close = lock.requested===side;
    return {target:gate.group, prompt:"[E] " + (close ? "CLOSE " : "OPEN ") + name, press() {
      lock.requested = close ? 0 : side;
      lock.hold = 7;
    }};
  }
}

export function updateAirlock(lock, dt, position) {
  lock.worldToLocal(local.copy(position));
  if (Math.abs(local.x)>1.75 && Math.abs(local.x)<gateX && Math.hypot(local.y,local.z)<1.57)
    lock.last = Math.sign(local.x);
  lock.hold = Math.max(0,lock.hold-dt);
  if (lock.hold===0) lock.requested = 0;
  // Interlock the doors and hold a moving hatch clear of the drone.
  for (const gate of lock.gates) {
    const occupied = Math.abs(local.x-gate.side*gateX)<.93 && Math.hypot(local.y,local.z)<2.35;
    const enabled = lock.requested===gate.side && !lock.gates.some(g => g!==gate && g.open>0);
    const opening = enabled || (occupied && gate.open>0);
    const fraction = THREE.MathUtils.clamp(gate.open + (opening ? dt : -dt)*1.6,0,1);
    if (fraction===gate.open) continue;
    gate.open = fraction;
    gate.indicator.color.setHex(fraction===1 ? 0x50ffc1 : 0xffae48);
    gate.leaves.forEach((leaf,i) => {
      leaf.position.z = (i ? 1 : -1)*1.65*THREE.MathUtils.smoothstep(fraction,0,1);
      leaf.updateWorldMatrix(true,true);
    });
  }
}
