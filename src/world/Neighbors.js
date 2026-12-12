import * as T from "three";
import {geometry} from "./Valley.js";

// Colonists follow the pedestrian lanes. Each stride uses opposing shoulder
// and hip rotations, with a short knee bend on the returning foot.
function resident(i,age) {
  const root=new T.Group();
  const skin=[0x9b5e42,0xc58b68,0x794335,0xe3ae84][i%4];
  const coat=[0xe6a728,0x418a92,0xdf7044,0xe2e3db][i%4];
  const cloth=new Map();
  function part(parent,shape,c,x,y,z,w,h,d) {
    if(!cloth.has(c)) cloth.set(c,new T.MeshStandardMaterial({color:c}));
    const m=new T.Mesh(geometry[shape],cloth.get(c));
    m.scale.set(w,h,d);
    m.position.set(x,y,z);
    m.castShadow=false;
    parent.add(m);
    return m;
  }
  const sphere=(...a)=>part(root,"ball",...a);
  const dark=0x253342;
  sphere(coat,0,1.12,0,.232,.36,.155);
  sphere(dark,0,.91,0,.206,.14,.14);
  sphere(0xe3ded3,0,1.32,0,.245,.108,.173);
  sphere(skin,0,1.47,0,.079,.13,.079);
  sphere(skin,0,1.62,0,.134,.166,.147);
  sphere(0x332525,0,1.69,-.032,.148,.128,.15);
  sphere(0x332525,0,1.77,-.122,.098,.1,.105);
  sphere(skin,0,1.593,.138,.021,.034,.028);
  part(root,"box",dark,0,1.17,-.16,.31,.39,.14);
  part(root,"box",coat,0,1.18,-.22,.25,.31,.06);
  const limbs=[];
  for(const s of [-1,1]) {
    sphere(dark,s*.052,1.635,.132,.012,.014,.012);
    const hip=new T.Group(),arm=new T.Group(),knee=new T.Group();
    root.add(hip,arm);
    hip.position.set(s*.11,.9,0);
    hip.add(knee);
    knee.position.y=-.414;
    arm.position.set(s*.237,1.31,0);
    part(hip,"ball",dark,0,-.207,0,.103,.27,.113);
    part(knee,"ball",dark,0,-.183,0,.081,.226,.085);
    part(knee,"ball",0x433a32,0,-.405,.045,.091,.085,.145);
    part(arm,"ball",coat,0,-.122,0,.083,.22,.089);
    part(arm,"ball",coat,0,-.4,.045,.069,.181,.069).rotation.x=-.27;
    part(arm,"ball",skin,0,-.57,.095,.054,.081,.052);
    limbs.push({s,hip,arm,knee});
  }
  const height=age===6?.68:1;
  root.scale.setScalar(height);
  root.userData.step=(t,walking)=>{
    const cycle=walking?Math.sin(t*4):0;
    root.position.y=height*(.025*Math.abs(cycle)+.006*Math.sin(t*2));
    for(const {s,hip,arm,knee} of limbs) {
      hip.rotation.x=s*cycle*.46;
      arm.rotation.x=-s*cycle*.33-.1;
      knee.rotation.x=walking?.48*Math.max(0,s*Math.cos(t*4)):0;
    }
  };
  return root;
}

export function neighbors(scene,b) {
  const people=[];
  if(b.year<6) return ()=>{};
  const pump=b.plots.indexOf("pump");
  for(let i=0;i<(b.year===6?4:8);i++) {
    const person=resident(i,b.year);
    people.push(person);
    scene.add(person);
  }
  return t=>people.forEach((p,i)=>{
    const waiting=i===0 && b.year===24 && !b.free;
    if(waiting) {
      p.position.x=(pump%6-2.5)*12+.95;
      p.position.z=16.55;
      p.rotation.y=-.6;
    } else {
      const time=t+i*12;
      p.position.x=Math.sin(time*.052)*31;
      p.position.z=(i%5-2)*12+(i>=5?-.52:.52);
      p.rotation.y=Math.sin(Math.cos(time*.052)*14)*.08+Math.tanh(Math.cos(time*.052)*12)*Math.PI/2;
    }
    p.userData.step(t+i,!waiting);
  });
}
