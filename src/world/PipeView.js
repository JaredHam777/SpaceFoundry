import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { routeType, targets } from "../sim/Pipes.js";

const v=(...args)=>new THREE.Vector3(...args);
const up=v(0,1,0);
const steel=new THREE.MeshStandardMaterial({color:0x384754,roughness:.42,metalness:.55});
const input=new THREE.MeshStandardMaterial({color:0x139ef2,roughness:.32,metalness:.28});
const output=new THREE.MeshStandardMaterial({color:0xf4771d,roughness:.36,metalness:.28});
const guide=new THREE.MeshBasicMaterial({color:0x54ffdb,transparent:true,opacity:.75,depthTest:false,depthWrite:false});

function port(m,key) {
  const keys=Object.keys(m.ports);
  const x=(keys.indexOf(key)-(keys.length-1)/2)*.82;
  return v(x,1.31,.1).applyQuaternion(m.quaternion).add(m.position);
}
function wall(m,key) {
  const p=port(m,key);
  p.y+=.49;
  return p.add(v(0,0,m.shaftRack?-1.69:-1.46).applyQuaternion(m.quaternion));
}
function path(m,key,to) {
  const a=port(m,key),b=to==="wall"?wall(m,key):port(to,key);
  const lift=(p,h)=>p.clone().addScaledVector(up,h);
  const points=[a,lift(a,.22)];
  if(to==="wall") {
    points.push(lift(a,.47),lift(a,.49).lerp(b,.21),b);
  } else if(routeType(m,to)==="Adjacent") {
    const h=key==="steel" ? 1.01 : .77;
    if(m.shaftRack) {
      // Run the riser beside the two cabinets, clear of the shaft axis.
      const side=v(1.78,0,.1).applyQuaternion(m.quaternion);
      for(const rack of [m,to]) points.push(rack.position.clone().add(side).addScaledVector(up,1.77));
    } else {
      points.push(lift(a,h),lift(a,h).lerp(lift(b,h),.12),lift(b,h).lerp(lift(a,h),.12),lift(b,h));
    }
    points.push(lift(b,.22),b);
  } else {
    // The crown follows the tube in local cross section, even on rotated decks.
    const across=v(0,0,1).applyQuaternion(m.quaternion);
    const arch=m.shaftRack?v(1,0,0).applyQuaternion(m.quaternion):up;
    const start=lift(a,.52),end=lift(b,.52);
    points.push(start);
    for(let i=0;i<=16;i++) {
      const t=i/16,angle=(.26+.48*t)*Math.PI;
      const p=start.clone().lerp(end,t);
      p.addScaledVector(across,(1-2*t)*2.12-3.04*Math.cos(angle));
      p.addScaledVector(arch,3.04*Math.sin(angle)-(m.shaftRack?0:1.48));
      points.push(p);
    }
    points.push(end,lift(b,.22),b);
  }
  return new THREE.CatmullRomCurve3(points);
}

// Batch static hardware by finish. Only rebuild when a rack or endpoint changes.
export class PipeView {
  constructor(scene) {
    this.hardware=new THREE.Group();
    this.handles=new THREE.Group();
    scene.add(this.hardware,this.handles);
    this.marker=new THREE.OctahedronGeometry(.19);
    this.ray=new THREE.Raycaster();
    this.last="";
  }
  update(machines) {
    const racks=machines.filter(m=>m.ports);
    const signature=racks.map(m=>m.id+":"+Object.values(m.ports).map(p=>p.link?.id??p.link).join(",")).join(";");
    if(signature===this.last) return;
    this.last=signature;
    for(const part of this.hardware.children) part.geometry.dispose();
    this.hardware.clear();
    const batches=new Map();
    function add(mat,g) {
      if(!batches.has(mat)) batches.set(mat,[]);
      batches.get(mat).push(g);
    }
    function ring(p,axis,r,h,mat=steel) {
      const g=new THREE.CylinderGeometry(r,r,h,14);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,axis));
      add(mat,g.translate(p.x,p.y,p.z));
    }
    for(const m of racks) for(const [key,{link,side}] of Object.entries(m.ports)) {
      const pos=port(m,key),mat=side==="in"?input:output;
      ring(pos.clone().addScaledVector(up,-.1),up,.175,.33);
      ring(pos,up,.181,.071,mat);
      if(!link || link!=="wall" && side==="in") continue;
      const curve=path(m,key,link);
      const length=curve.getLength(),n=Math.ceil(length/1.5);
      add(mat,new THREE.TubeGeometry(curve,Math.ceil(length*10),.089,12,false));
      for(let i=1;i<n;i++) {
        const center=curve.getPointAt(i/n),dir=curve.getTangentAt(i/n);
        ring(center,dir,.118,.155);
        ring(center,dir,.123,.035,mat);
      }
      if(link==="wall") {
        const dir=curve.getTangentAt(1);
        ring(curve.getPoint(1),dir,.215,.36);
        ring(curve.getPoint(1).addScaledVector(dir,-.19),dir,.146,.048,mat);
      }
    }
    for(const [mat,parts] of batches) {
      this.hardware.add(new THREE.Mesh(mergeGeometries(parts),mat));
      for(const g of parts) g.dispose();
    }
  }
  start(machine,key,built) {
    this.cancel();
    this.active={machine,key};
    for(const target of ["wall",...targets(machine,key,built)]) {
      const handle=new THREE.Mesh(this.marker,guide);
      handle.position.copy(target==="wall"?wall(machine,key):port(target,key));
      handle.renderOrder=100;
      handle.target=target;
      this.handles.add(handle);
    }
  }
  aim(camera) {
    if(!this.active) return;
    this.ray.setFromCamera({x:0,y:0},camera);
    let nearest=.12;
    let selected=null;
    for(const h of this.handles.children) {
      if(!h.target) continue;
      const delta=h.position.clone().sub(camera.position);
      const angle=delta.angleTo(this.ray.ray.direction);
      if(angle<nearest) {nearest=angle;selected=h;}
    }
    if(this.selected===selected) return;
    this.clearPreview();
    this.selected=selected;
    if(!selected) return;
    const {machine,key}=this.active;
    const route=path(machine,key,selected.target);
    this.preview=new THREE.Mesh(new THREE.TubeGeometry(route,64,.09,10,false),guide);
    this.preview.renderOrder=99;
    this.handles.add(this.preview);
  }
  clearPreview() {
    if(this.preview) {
      this.handles.remove(this.preview);
      this.preview.geometry.dispose();
      this.preview=null;
    }
    this.selected=null;
  }
  cancel() {
    this.clearPreview();
    this.handles.clear();
    this.active=null;
  }
}
