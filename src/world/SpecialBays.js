import * as THREE from "three";
import { createBay } from "./Station.js";

function part(root,shape,color,x,y,z,lit=false) {
  const mat=lit ? new THREE.MeshBasicMaterial({color}) :
    new THREE.MeshStandardMaterial({color,metalness:.48,roughness:.4});
  const mesh=new THREE.Mesh(shape,mat);
  mesh.position.set(x,y,z);
  root.add(mesh);
  return mesh;
}
const box=(root,w,h,d,...args)=>part(root,new THREE.BoxGeometry(w,h,d),...args);
const drum=(root,r,t,h,...args)=>part(root,new THREE.CylinderGeometry(r,t,h,24),...args);
const shell=0xb9c6cb, ink=0x172331, gold=0xe99037;

function display(root,label,tint) {
  const c=document.createElement("canvas");
  c.width=512; c.height=212;
  const g=c.getContext("2d");
  g.fillStyle="#061523"; g.fillRect(0,0,512,212);
  g.fillStyle="#"+tint.toString(16).padStart(6,"0");
  g.font="bold 22px monospace"; g.fillText("OF  /  SYSTEMS    •    LINK",24,37);
  for(let i=0;i<46;i++) g.fillRect(25+10*i,178,6,-12-30*Math.sin(i*.37)**2);
  g.fillStyle="#effaff"; g.font="bold 38px monospace"; g.fillText(label.toUpperCase(),24,103,466);
  const map=new THREE.CanvasTexture(c); map.colorSpace=THREE.SRGBColorSpace;
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1),new THREE.MeshBasicMaterial({map}));
  plane.position.set(0,.22,.55);
  root.add(plane);
}

// The socket plate is 1.06 m behind the machine origin. Recess the
// mounting sleeve into it without moving the console face or docking ring.
function wallMount() {
  const g=new THREE.Group();
  box(g,2.62,1.76,.66,ink,0,0,-.78);
  box(g,2.7,1.84,.1,0x627384,0,0,-.57);
  for(const side of [-1,1]) {
    box(g,.1,1.68,.38,0x465362,side*1.3,0,-.8);
    for(const y of [-.59,.59]) box(g,.14,.13,.31,gold,side*1.3,y,-.78);
  }
  return g;
}

export function cargoDock() {
  const g=wallMount();
  box(g,2.72,2.28,.68,ink,0,0,-.14);
  for(const side of [-1,1]) {
    box(g,.39,2.25,.65,shell,side*1.16,0,.22);
    box(g,.24,.53,.19,gold,side*1.16,-.44,.52);
    box(g,.11,.45,.08,0x54eaff,side*1.16,.6,.57,true);
    box(g,1.98,.18,.45,shell,0,side*1.04,.16);
  }
  for(const [r,t,z,color] of [[.94,.21,.33,shell],[.83,.22,.48,ink],[.7,.08,.6,0x48efff],[.63,.09,.65,ink],[.28,.12,.72,gold]]) {
    drum(g,r,r,t,color,0,0,z,r===.7).rotation.x=Math.PI/2;
  }
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    box(g,.21,.18,.25,i%2?gold:shell,Math.sin(a)*.81,Math.cos(a)*.81,.64).rotation.z=-a;
  }
  return g;
}

export function terminal(title) {
  const g=wallMount();
  box(g,2.85,1.9,1,shell,0,0,0);
  box(g,2.65,1.24,.1,ink,0,.22,.49);
  box(g,2.6,.18,.62,ink,0,-.58,.62);
  for(let i=0;i<12;i++) box(g,.14,.035,.18,i<3?gold:0x5ddfff,-1.1+i*.2,-.48,.72,true);
  display(g,typeof title==="string"?title:"Mission control",0x57dffa);
  return g;
}

export function specialist(id,name,tint) {
  const bay=createBay();
  bay.userData.specialist=true;
  for(const side of [-1,1]) for(const x of [-2,2]) {
    const rack=new THREE.Group();
    rack.position.set(x,-.35,side*2.15);
    if(side>0) rack.rotation.y=Math.PI;
    bay.add(rack);
    box(rack,3.35,2.65,.42,ink,0,0,-.65);
    for(const y of [-1.23,1.23]) {
      box(rack,3.36,.2,1.6,shell,0,y,0);
      box(rack,3.14,.042,.03,tint,0,y,.81,true);
    }
    if(id==="drive") {
      if(side===-1) {
        // One long induction stack spanning the port wall.
        drum(rack,.74,.74,3.95,ink,0,0,0).rotation.z=Math.PI/2;
        for(let i=-3;i<=3;i++) {
          drum(rack,.89,.89,.22,shell,i*.52,0,0).rotation.z=Math.PI/2;
          drum(rack,.81,.81,.07,tint,i*.52+.2,0,0,true).rotation.z=Math.PI/2;
        }
      } else if(x>0) {
        for(const i of [-1,0,1]) {
          drum(rack,.43,.43,2.1,shell,i,0,0);
          drum(rack,.45,.45,.22,gold,i,.46,0);
        }
      } else {
        box(rack,3.2,2.2,.94,ink,0,0,.09);
        for(let j=0;j<6;j++) box(rack,.36,.19,.18,gold,j*.45-1.1,-.75,.57);
      }
    } else if(id==="lander" && x>0) {
      drum(rack,.56,.86,.78,shell,0,.19,.05);
      drum(rack,.57,.57,.16,ink,0,.64,.05);
      drum(rack,.3,.5,.43,gold,0,-.41,.05);
      for(const d of [-1,1]) {
        box(rack,.1,1.22,.11,shell,d*.88,-.57,.39).rotation.z=d*.48;
        box(rack,.43,.08,.38,gold,d*1.17,-1.06,.39);
      }
    } else if(["lab","survey","observatory"].includes(id)) {
      for(let i=-2;i<=2;i++) {
        box(rack,.58,2.2,1,0x273c4a,i*.63,0,.06);
        box(rack,.032,2.12,.035,tint,i*.63-.27,0,.58,true);
        for(let j=-4;j<=4;j++) {
          box(rack,.46,.17,.05,0x111c26,i*.63,j*.22,.57);
          box(rack,.12,.027,.04,(i+j)%3?0xffae45:tint,i*.63+.11,j*.22,.60,true);
        }
      }
    } else {
      for(const i of [-1,0,1]) {
        drum(rack,.43,.43,1.95,shell,i,0,0);
        for(const y of [-.8,0,.8]) drum(rack,.46,.46,.14,y?ink:tint,i,y,0,!y);
        if(id==="skimmer") {
          drum(rack,.46,.24,.68,ink,i,0,.39).rotation.x=Math.PI/2;
          drum(rack,.34,.34,.04,tint,i,0,.74,true).rotation.x=Math.PI/2;
        }
      }
    }
    if(x<0 && (id!=="drive" || side>0)) {
      const panel=new THREE.Group();
      panel.position.z=.26;
      box(panel,2.6,1.17,.15,ink,0,.22,.46);
      display(panel,name,tint);
      rack.add(panel);
    }
  }
  return bay;
}

export function exteriorUnit(id) {
  const g=new THREE.Group();
  const ring=(r,len,color,z,lit=false)=>{
    const m=drum(g,r,r,len,color,0,0,z,lit);
    m.rotation.x=Math.PI/2;
    return m;
  };

  if(id==="thruster") {
    for(const [x,r,w,c] of [[1.94,4,.59,ink],[1.58,3.91,.23,shell],[1.39,3.58,.14,gold],[1.22,3.43,.22,ink],[1,3.05,.35,shell],[.72,2.64,.4,ink]]) {
      drum(g,r,r,w,c,x,0,0).rotation.z=Math.PI/2;
    }
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      const rib=box(g,.58,.72,.3,i%4===0?gold:ink,1.18,Math.cos(a)*3.45,Math.sin(a)*3.45);
      rib.rotation.x=a;
    }
    for(const y of [-1.05,1.05]) {
      const pod=new THREE.Group();
      g.add(pod);
      pod.position.set(0,y,0);
      const barrel=(r,t,w,x,c,lit=false)=>{
        const m=drum(pod,r,t,w,c,x,0,0,lit);
        m.rotation.z=Math.PI/2;
      };
      barrel(.86,.76,2.7,0,shell);
      for(const x of [-1.26,-.85,.8,1.26]) barrel(.9,.9,.14,x,x<0?gold:ink);
      barrel(.86,.5,.54,-1.47,ink);
      barrel(.66,.66,.05,-1.75,0x54ceff,true);
      for(const [r,c] of [[.62,0x197aff],[.33,0x93faff]]) {
        const jet=part(pod,new THREE.ConeGeometry(r,1,28,1,true),c,-1.78,0,0,true);
        jet.rotation.z=Math.PI/2;
        const pos=jet.geometry.attributes.position;
        const colors=new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
        for(let i=0;i<pos.count;i++) colors.setXYZ(i,...(pos.getY(i)>0?[0,0,0]:[1,1,1]));
        jet.geometry.setAttribute("color",colors);
        jet.material.vertexColors=true;
        jet.name="exhaust";
        Object.assign(jet.material,{transparent:true,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
        jet.visible=false;
      }
    }
  } else {
    ring(.55,3.5,ink,-3.25);
    for(const z of [-4.5,-3.9,-2.8,-1.7]) ring(.79,.23,shell,z);
    ring(1.16,2.85,ink,-.48);
    for(const z of [-1.8,-1.35,-.8,.35,.88]) ring(1.24,.19,gold,z);
    const shaft=ring(.45,1,shell,1.4);shaft.name="piston";
    const hose=ring(.14,1,ink,1.4);hose.name="piston";hose.position.x=.68;
    const tip=new THREE.Group();
    tip.position.z=1.3;tip.name="rotor";g.add(tip);
    drum(tip,.08,1.12,3,0x384253,0,0,1.5).rotation.x=Math.PI/2;
    const path=Array.from({length:121},(_,i)=>{
      const t=i/120,r=1.1-t;
      return new THREE.Vector3(Math.cos(30*t)*r,Math.sin(30*t)*r,3*t);
    });
    part(tip,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),120,.115,8),shell,0,0,0);
  }
  return g;
}
