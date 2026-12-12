import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import jacketUrl from "../../assets/models/jacket.glb?url";
import arrayUrl from "../../assets/models/solar_array.glb?url";


const loader = new GLTFLoader();
const [jacket, array] = await Promise.all(
  [jacketUrl, arrayUrl].map(url => loader.loadAsync(url))
);

export function createJacket(length = 8, radius = 4.38) {
  const shell = jacket.scene.clone();
  shell.name="Hull jacket";
  shell.scale.set(length / 8, radius / 4.38, radius / 4.38);
  return shell;
}

// Painted chevrons follow the hull curvature. Phase them by section address
// so consecutive modules retain distinct markings after a reload.
const enamel=[0xf48128,0x285baf,0x258c99].map(color=>new THREE.MeshStandardMaterial({color,roughness:.4,side:THREE.DoubleSide}));
export function paintBay(section,center) {
  const shell=section.getObjectByName("Hull jacket");
  if(!shell) return;
  const phase=Math.round((center.x+center.y+center.z)/8);
  const variant=((phase%3)+3)%3;
  // Clock the removable jacket by whole panel widths to stagger access ports.
  shell.rotation.x=[0,4,-3][variant]*Math.PI/9;
  const start=[-2.5,.7,2.2][variant];
  const vertices=[],indices=[];
  for(const side of [-1,1]) for(const [offset,width] of [[0,.42],[.58,.105]]) {
    const base=vertices.length/3;
    for(let i=0;i<=90;i++) {
      const a=.17+i*.034;
      const x=start+offset+Math.max(0,1-Math.abs(a-1.58)*2)*.82;
      for(const edge of [-1,1]) vertices.push(x+edge*width/2,4.151*Math.cos(a),side*4.151*Math.sin(a));
      const j=base+2*i;
      if(i) indices.push(j-2,j-1,j,j-1,j+1,j);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat=enamel[variant];
  const paint=new THREE.Mesh(geo,mat);
  paint.userData.trim=true;
  shell.add(paint);
}

export function createWing() {
  return array.scene.clone();
}
