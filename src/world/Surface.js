import * as THREE from "three";
import { survey } from "./OrbitalGlobe.js";

// Granular albedo and fine relief at the scale of the landing pad.
function regolith(ice,rand) {
  const c=document.createElement("canvas");
  c.width=c.height=1024;
  const g=c.getContext("2d"), pixels=g.createImageData(1024,1024);
  for(let i=0;i<pixels.data.length;i+=4) {
    const grain=140+rand()*108;
    pixels.data.set([grain,grain,grain,255],i);
  }
  g.putImageData(pixels,0,0);
  if(ice) for(let n=0;n<14;n++) {
    let x=rand()*1024;
    const slope=(rand()-.5)*1.5;
    g.beginPath();
    g.moveTo(x,0);
    for(let y=0;y<=1024;y+=8) g.lineTo(x+=slope*8+(rand()-.5)*10,y);
    for(const [w,col] of [[13,"#e5ffff88"],[7,"#b65f35ad"],[2,"#673022"]]) {
      g.lineWidth=w;g.strokeStyle=col;g.stroke();
    }
  }
  const tex=new THREE.CanvasTexture(c);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.repeat.set(9,6);
  tex.anisotropy=8;
  return tex;
}

// A remote camera on the landing party. Reuse the station renderer for a still
// on each hop, leaving the station scene and the player's camera untouched.
export function surfaceCamera(renderer,canvas,site,sector,base) {
  const ice=site===4;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(ice?0x102139:0x010207);
  let seed=3128*site+sector;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const camera=new THREE.PerspectiveCamera(23,3,.1,300);
  camera.position.set(0,2.35,12);
  camera.lookAt(0,1.64,0);
  const sun=new THREE.DirectionalLight(ice?0xffdfb6:0xfff5ec,4);
  sun.position.set(-12,5,5);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-12,right:12,bottom:-8,top:8,near:1,far:40});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.012;
  scene.add(sun,new THREE.HemisphereLight(0xcceaff,0x637391,ice?.68:.32));

  const add=(geometry,color,x,y,z,lit=false)=>{
    const material=lit?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,flatShading:geometry.type!=='SphereGeometry'});
    const m=new THREE.Mesh(geometry,material);
    m.castShadow=m.receiveShadow=true;
    m.position.set(x,y,z);scene.add(m);return m;
  };
  const box=(w,h,d,...args)=>add(new THREE.BoxGeometry(w,h,d),...args);
  const drum=(a,b,h,...args)=>add(new THREE.CylinderGeometry(a,b,h,12),...args);
  const white=0xd2d9e0,dark=0x172435,gold=0xc98128,led=0x63eaff;
  const floor=new THREE.PlaneGeometry(160,110,240,170);
  floor.rotateX(-Math.PI/2);
  floor.translate(0,0,-40);
  const p=floor.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i);
    const ridges=Math.sin(x*.25+sector)*Math.sin(z*.3)+Math.cos(x*.42-z*.17);
    p.setY(i,(rand()-.5)*.08+Math.max(0,-z-9)*(ice?.036:.022)*(ridges+rand()*.48));
  }
  floor.computeVertexNormals();
  const ground=add(floor,ice?0x8fb8e1:0x999a9f,0,0,0);
  const detail=regolith(ice,rand);
  Object.assign(ground.material,{map:detail,bumpMap:detail,bumpScale:.035,roughness:ice?.38:1});
  const rock=new THREE.DodecahedronGeometry(1);
  for(let i=0;i<215;i++) {
    const x=rand()*48-24,z=rand()*32-28;
    if(Math.abs(x)<6 && z>-4) continue;
    const r=rand()**4*.6+.035;
    const m=add(rock,ice?0xaadced:0x514f4c,x,0,z);
    m.scale.set(r,ice?r*1.9:r*.72,r);
    m.rotation.z=rand();
  }
  const stars=new THREE.BufferGeometry();
  stars.setAttribute("position",new THREE.Float32BufferAttribute(Array.from({length:270},()=>rand()-.5),3));
  const sky=new THREE.Points(stars,new THREE.PointsMaterial({size:1,sizeAttenuation:false}));
  sky.scale.set(190,60,1);sky.position.z=-100;scene.add(sky);
  const planet=add(new THREE.SphereGeometry(ice?16:2.3,96,64),ice?0xd79058:0x397bb5,ice?31:-4,ice?5:10,-80);
  planet.material.color.set(ice?0xd7dff2:0xffffff);
  planet.material.map=survey(ice?3:0);
  planet.material.emissive.set(ice?0x14233f:0x072043);
  planet.rotation.set(-.31,.3,-.18);

  // Descent stage, insulated payload canisters and splayed feet.
  planet.castShadow=false;
  drum(.36,.55,.52,dark,-2,.49,0);
  const foil=drum(.91,.92,.47,gold,-2,.96,0);
  foil.material.metalness=.62;
  foil.material.roughness=.29;
  drum(.82,.89,1.07,white,-2,1.71,0);
  for(let j=0;j<12;j++) {
    const a=j*Math.PI/6;
    box(.032,1.52,.04,dark,-2+Math.sin(a)*.89,1.43,Math.cos(a)*.89).rotation.y=a;
  }
  for(const y of [.74,1.18,1.65,2.05]) drum(.91,.91,.04,dark,-2,y,0);
  for(let i=0;i<4;i++) box(.06,.16,.04,gold,-2.38+i*.09,1.48,.90).rotation.z=-.4;
  drum(.86,.86,.22,dark,-2,2.16,0);
  drum(.48,.64,.18,white,-2,2.34,0);
  drum(.025,.025,.85,dark,-2,2.81,0);
  drum(.055,.055,.12,led,-2,3.23,0,true);
  for(const side of [-1,1]) {
    drum(.10,.10,.38,white,-2+side*.85,1.41,0);
    for(const z of [-.64,.64]) {
      box(.13,1.25,.13,dark,-2+side*1.12,.59,z).rotation.z=side*.55;
      box(.16,.54,.16,white,-2+side*1.19,.48,z).rotation.z=side*.55;
      drum(.21,.27,.1,white,-2+side*1.42,.1,z);
    }
    box(.28,.07,.1,led,-2+side*.24,2.13,.84,true);
  }
  if(base) {
    box(2.3,1.25,1.35,white,2,.82,-1);
    box(2.34,.32,1.4,dark,2,1,-1);
    box(1.68,.04,.1,led,2,1,-.29,true);
    for(const x of [1,1.45,2.55,3]) box(.09,1.54,1.42,dark,x,.8,-1);
    for(const y of [.33,.48,.63]) box(.7,.07,.1,dark,2,y,-.29);
    for(let i=0;i<6;i++) box(2.68,.04,.018,white,4.64,1.29-i*.11,-1.61+i*.24);
    drum(.05,.06,1.15,dark,2,1.95,-1);
    add(new THREE.SphereGeometry(.69,24,12,0,Math.PI*2,Math.PI/2,Math.PI/2),white,2,2.63,-1).rotation.z=-.72;
    for(let i=0;i<5;i++) box(.52,.08,1.4,0x194679,3.62+i*.56,1,-1).rotation.x=.42;
    drum(.055,.055,1,dark,5.6,.5,-1);
  }

  const src=renderer.domElement;
  const w=Math.min(src.width,src.height*3),h=Math.floor(w/3);
  const ratio=renderer.getPixelRatio();
  renderer.setViewport(0,0,w/ratio,h/ratio);
  renderer.render(scene,camera);
  canvas.width=w;canvas.height=h;
  canvas.getContext("2d").drawImage(src,0,src.height-h,w,h,0,0,w,h);
  renderer.setViewport(0,0,src.width/ratio,src.height/ratio);
  sun.shadow.dispose();
  scene.traverse(m=>{
    m.geometry?.dispose();
    if(m!==planet) m.material?.map?.dispose();
    m.material?.dispose();
  });
}
