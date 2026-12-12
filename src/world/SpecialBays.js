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

export function terminal() {
  const g=new THREE.Group();
  box(g,2.85,1.9,1,shell,0,0,0);
  box(g,2.65,1.24,.1,ink,0,.22,.49);
  box(g,2.6,.18,.62,ink,0,-.58,.62);
  for(let i=0;i<12;i++) box(g,.14,.035,.18,i<3?gold:0x5ddfff,-1.1+i*.2,-.48,.72,true);
  display(g,"Mission control",0x57dffa);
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
    if(id==="lander" && x>0) {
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
        for(let j=-4;j<=4;j++) box(rack,.42,.045,.04,(i+j)%3?tint:0x527286,i*.63,j*.22,.57,true);
      }
    } else {
      for(const i of [-1,0,1]) {
        drum(rack,.43,.43,1.95,shell,i,0,0);
        for(const y of [-.8,0,.8]) drum(rack,.46,.46,.14,y?ink:tint,i,y,0,!y);
        if(id==="drive" || id==="skimmer") {
          drum(rack,.46,.24,.68,ink,i,0,.39).rotation.x=Math.PI/2;
          drum(rack,.34,.34,.04,tint,i,0,.74,true).rotation.x=Math.PI/2;
        }
      }
    }
    if(x<0) {
      const panel=new THREE.Group();
      panel.position.z=.26;
      box(panel,2.6,1.17,.15,ink,0,.22,.46);
      display(panel,name,tint);
      rack.add(panel);
    }
  }
  return bay;
}
