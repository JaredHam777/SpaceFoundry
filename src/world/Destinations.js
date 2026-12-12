import { populateLumen } from "./Lumen.js";
import * as THREE from "three";
import { createMiningPreview } from "./MiningPreview.js";

// Generate both the orbital albedo and the lander's relief map from a seeded survey.
export function survey(site) {
  const canvas=document.createElement("canvas");
  canvas.width=1024; canvas.height=512;
  const g=canvas.getContext("2d");
  let seed=site*17877;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  if(site===3) {
    const colors=["#dfbb96","#e8c9ac","#a36143","#ddaa7d","#935542","#f2dfc7"];
    for(let y=-10;y<530;y+=1+random()*7) {
      g.fillStyle=colors[Math.floor(random()*6)];
      g.globalAlpha=.6;
      for(let x=0;x<1024;x++)
        g.fillRect(x,y+Math.sin(x*.024+y*.04)*3+Math.sin(x*.086)*1.4,1,12);
    }
    for(let r=1;r>.02;r-=.04) {
      g.beginPath(); g.ellipse(310,312,60*r,23*r,-.12,0,Math.PI*2);
      g.fillStyle=random()>.48?"#b35336":"#dc8962";g.fill();
    }
  } else {
    g.fillStyle=site===2?"#84868c":"#98baca";
    g.fillRect(0,0,1024,512);
    for(let i=0;i<1800;i++) {
      const x=random()*1024,y=random()*512,r=1+random()**5*48;
      const shade=g.createRadialGradient(x-r*.23,y-r*.21,0,x,y,r);
      shade.addColorStop(0,"#171b25a8");shade.addColorStop(.72,"#66677736");
      shade.addColorStop(.84,"#fffce97a");shade.addColorStop(1,"#56647900");
      g.globalAlpha=site===2?.8:.16;
      g.fillStyle=shade;g.fillRect(x-r,y-r,r*2,r*2);
    }
    if(site===4) for(let i=0;i<80;i++) {
      g.beginPath();g.moveTo(random()*1024,random()*512);
      g.quadraticCurveTo(random()*1024,random()*512,random()*1024,random()*512);
      g.lineWidth=1+random()*7;g.strokeStyle="#834829";g.stroke();
      g.lineWidth=1;g.strokeStyle="#fff";g.stroke();
    }
  }
  // Curl the belts around the oval storm and smaller shear vortices.
  if(site===3) {
    const source=g.getImageData(0,0,1024,512);
    const dest=g.createImageData(1024,512);
    for(let y=0;y<512;y++) for(let x=0;x<1024;x++) {
      const u=(x-310)/95,v=(y-312)/48;
      const angle=2.5*Math.exp(-u*u-v*v);
      const ripple=Math.sin(x/27+Math.sin(y/9))*4+Math.cos(x/8+y/7)*2;
      const sx=Math.round(310+95*(Math.cos(angle)*u-Math.sin(angle)*v)+ripple);
      const sy=Math.round(312+48*(Math.sin(angle)*u+Math.cos(angle)*v)+ripple);
      const index=4*((sx+1024)%1024+1024*Math.max(0,Math.min(511,sy)));
      dest.data.set(source.data.subarray(index,index+4),4*(x+1024*y));
    }
    g.putImageData(dest,0,0);
  }
  const pixels=g.getImageData(0,0,1024,512);
  for(let i=0;i<pixels.data.length;i+=4) {
    const grain=(random()-.5)*(site===3?12:38);
    for(let j=0;j<3;j++) pixels.data[i+j]+=grain;
    pixels.data[i+3]=255;
  }
  g.putImageData(pixels,0,0);
  if(site!==3) {
    const style=document.createElement("style");
    style.textContent=`.terrain-${site}{background-image:url(${canvas.toDataURL("image/webp")})}`;
    document.head.append(style);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

// A pressure envelope with meridian seams and a suspended intake cage.
export function aerostat() {
  const root=new THREE.Group();
  const copper=new THREE.MeshStandardMaterial({color:0xe19155,metalness:.53,roughness:.26});
  const trim=new THREE.MeshStandardMaterial({color:0x3c2c22});
  const mesh=(geometry,material,y)=>{
    const m=new THREE.Mesh(geometry,material);
    root.add(m);m.position.y=y;return m;
  };
  mesh(new THREE.SphereGeometry(1,64,32),copper,0).scale.y=.73;
  for(let i=0;i<12;i++) {
    const hoop=mesh(new THREE.TorusGeometry(1,.009,6,64),trim,0);
    hoop.rotation.y=i*Math.PI/12;
    hoop.scale.y=.73;
  }
  mesh(new THREE.CylinderGeometry(.58,.13,.36,24),copper,-.69);
  mesh(new THREE.CylinderGeometry(.12,.12,.3,16),trim,-.96);
  mesh(new THREE.BoxGeometry(.28,.17,.25),new THREE.MeshStandardMaterial({color:0xe9e6d7}),-1.12);
  mesh(new THREE.CylinderGeometry(.045,.045,.13),new THREE.MeshBasicMaterial({color:0x62eaff}),-1.26);
  return root;
}

export async function destinations(scene,earth,orbit) {
  const bodies=[earth,null];
  for(const site of [2,3,4]) {
    const planet=new THREE.Mesh(new THREE.SphereGeometry(site===3?4400:3150,96,64),
      new THREE.MeshStandardMaterial({map:survey(site),roughness:1}));
    planet.position.set(4300,-2300,-1200);
    planet.rotation.z=.25;
    planet.visible=false;
    scene.add(planet);
    bodies.push(planet);
  }
  const lumen=new THREE.Group();
  lumen.position.set(4300,-2300,-1200);
  lumen.visible=false;
  bodies.push(lumen);
  scene.add(lumen);
  const balloon=aerostat();
  const cable=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),
    new THREE.LineBasicMaterial({color:0xd7b593}));
  scene.add(balloon,cable);
  const [ship,rock]=(await createMiningPreview(orbit.sunDir)).children.slice();
  scene.add(ship,rock);
  bodies[1]=rock;
  const home=bodies.map(b=>b.position.clone());
  const update=(site,dt,job,built)=>{
    if((site===5 || job?.target===5) && !lumen.children.length) populateLumen(lumen);
    ship.visible=job?.id==="mine";
    if(ship.visible) {
      const hangar=built.find(m=>m.userData.defId==="hangar");
      const t=1-job.left/job.seconds;
      ship.position.copy(hangar?.position??new THREE.Vector3());
      ship.position.y+=10+Math.sin(t*Math.PI)*(site===1?12:160);
      ship.position.lerp(rock.position,site===1?.65*Math.sin(t*Math.PI):0);
      ship.rotation.y=t*Math.PI;
    }
    balloon.visible=cable.visible=site===3 && job?.id==="skim";
    if(balloon.visible) {
      const bay=built.find(m=>m.userData.defId==="skimmer");
      const span=10+85*Math.sin(Math.PI*job.left/job.seconds);
      balloon.position.copy(bay.position).addScaledVector(bodies[3].position.clone().normalize(),span);
      balloon.scale.setScalar(2.6);
      cable.geometry.setFromPoints([bay.position,balloon.position.clone().add(new THREE.Vector3(0,-3,0))]);
      cable.geometry.computeBoundingSphere();
    }
    bodies.forEach((b,i)=>{
      b.visible=i===site;
      if(i!==1) b.position.copy(home[i]);
    });
    if(site>=2) bodies[site].rotation.y+=dt*.002;
  };
  return Object.assign(update,{bodies,rock});
}
