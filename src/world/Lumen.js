import * as THREE from "three";
import { orbitalGlobe } from "./OrbitalGlobe.js";

// Periodic height field for Lumen's archipelagos. Every octave, including
// the domain warp, closes at longitude zero.
function atlas() {
  const width=2048,height=1024;
  const data=new Uint8Array(width*height*2);
  let seed=113;
  const grid=Float32Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  const mix=(a,b,f)=>a+(b-a)*f*f*(3-2*f);
  const sample=(a,b,n)=>grid[((a+n)%n+257*b)&65535];
  const noise=(u,v,n)=>{
    const x=Math.floor(u*n),y=Math.floor(v*n);
    return mix(mix(sample(x,y,n),sample(x+1,y,n),u*n-x),
      mix(sample(x,y+1,n),sample(x+1,y+1,n),u*n-x),v*n-y);
  };
  for(let i=0;i<width*height;i++) {
    // Scale both axes by width. Latitude spans 0..0.5 on the 2:1 chart.
    const u=(i%width)/width,v=Math.floor(i/width)/width;
    const x=u+.06*noise(u,v,8),y=v+.055*noise(u,v+5,9);
    let h=0,gain=.48;
    for(let j=0;j<8;j++) {
      h+=noise(x,y,6<<j)*gain;
      gain*=.55;
    }
    const ridge=noise(x,y,230);
    const pole=THREE.MathUtils.smoothstep(Math.abs(v-.25),.225,.25);
    data[2*i]=Math.min(255,Math.max(0,255*(h-.095)*(1-pole)));
    data[2*i+1]=255*ridge;
  }
  const map=new THREE.DataTexture(data,width,height,THREE.RGFormat);
  map.wrapS=THREE.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function populateLumen(root,sun) {
  const world=orbitalGlobe(5,3600,sun,atlas());
  world.lookAt(root.position.clone().negate());
  world.rotateZ(-.23);
  world.rotateY(1.41);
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
