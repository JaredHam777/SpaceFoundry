import { populateLumen } from "./Lumen.js";
import * as THREE from "three";
import { createMiningPreview } from "./MiningPreview.js";
import { orbitalGlobe, installCharts, survey } from "./OrbitalGlobe.js";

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
  installCharts(earth);
  const bodies=[earth,null];
  for(const site of [2,3,4]) {
    const pivot=new THREE.Group();
    pivot.position.set(4300,-2300,-1200);
    pivot.lookAt(0,0,0);
    pivot.rotateZ(-.23);
    pivot.rotateX(site===3?-.36:.07);
    pivot.visible=false;
    scene.add(pivot);
    bodies.push(pivot);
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
    for(const id of [site,job?.target]) {
      if(id===5 && !lumen.children.length) populateLumen(lumen,orbit.sunDir);
      if(id>=2 && id<=4 && !bodies[id].children.length) {
        const globe=orbitalGlobe(id,id===3?3500:3150,orbit.sunDir);
        // Start near the lunar maria, the Great Red Spot and Europa's dark lineae.
        globe.rotation.y=2*Math.PI*(.25-[0,0,.51,.148,.36][id]);
        bodies[id].add(globe);
        // Load the background body before the lander takes its first still.
        if(id===4) survey(3);
      }
    }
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
    if(site>=2) bodies[site].children[0].rotateY(dt*.002);
  };
  return Object.assign(update,{bodies,rock});
}
