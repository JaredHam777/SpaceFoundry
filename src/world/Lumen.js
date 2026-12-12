import * as THREE from "three";

// Layer periodic value noise for island chains, shelves and cloud bands.
function atlas() {
  const canvas=document.createElement("canvas");
  canvas.width=1024;canvas.height=512;
  const g=canvas.getContext("2d"),image=g.createImageData(1024,512);
  let seed=113;
  const grid=Float32Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  const mix=(a,b,f)=>a+(b-a)*f*f*(3-2*f);
  const noise=(u,v,n)=>{
    const x=Math.floor(u*n),y=Math.floor(v*n);
    const sample=(a,b)=>grid[(a%n+256*b)&65535];
    return mix(mix(sample(x,y),sample(x+1,y),u*n-x),
      mix(sample(x,y+1),sample(x+1,y+1),u*n-x),v*n-y);
  };
  for(let i=0;i<1024*512;i++) {
    const u=(i%1024)/1024,v=Math.floor(i/1024)/1024;
    let h=0,w=0;
    for(let j=0;j<7;j++) {
      h+=noise(u,v,6<<j)*.57**j;
      w+=noise(u,v*2+12+.03*Math.sin(u*38),12<<j)*.62**j;
    }
    const cloud=THREE.MathUtils.smoothstep(w,1.38,1.86);
    const rgb=h<1.13?[8,43,86]:h<1.18?[25,132,152]:h<1.19?[239,208,151]:h<1.48?[51,137,103]:[131,139,103];
    for(let k=0;k<3;k++) image.data[i*4+k]=rgb[k]*(1-cloud)+245*cloud;
    image.data[i*4+3]=255;
  }
  g.putImageData(image,0,0);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

export function populateLumen(root) {
  const map=atlas();
  const world=new THREE.Mesh(new THREE.SphereGeometry(3600,96,64),
    new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0x7796ad,roughness:.8}));
  world.rotation.z=.25;
  root.add(world);
  for(const [x,y,z,r] of [[-1100,5400,-900,360],[900,6300,-200,180]]) {
    const moon=new THREE.Mesh(new THREE.SphereGeometry(r,48,32),
      new THREE.MeshStandardMaterial({color:0xffe5bc,emissive:0x232333}));
    moon.position.set(x,y,z);
    root.add(moon);
  }
}

export function warpField() {
  const group=new THREE.Group();
  const geo=new THREE.TorusGeometry(1,.014,8,96);
  for(let i=0;i<16;i++) {
    const hoop=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:i%3?0x88efff:0xffd69c,
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    group.add(hoop);
  }
  return group;
}
