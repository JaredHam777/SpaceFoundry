import * as T from "three";
import { bake,casing } from "./LunarHardware.js";

export const white=0xdadddc, graphite=0x24303c, amber=0xf29527, cyan=0x62edff, black=0x0d151e;
export const v=(...a)=>new T.Vector3(...a);
const up=v(0,1,0);
const materials=new Map();
function part(root,geometry,color,x,y,z,lit=false) {
  const key=color+(lit?"L":"");
  if(!materials.has(key)) materials.set(key,lit?new T.MeshBasicMaterial({color,toneMapped:false}):
    new T.MeshStandardMaterial({color,metalness:color===white?.18:.42,roughness:.48}));
  const m=new T.Mesh(geometry,materials.get(key));
  m.castShadow=m.receiveShadow=!lit;
  m.position.set(x,y,z);
  root.add(m);
  return m;
}
export const box=(root,w,h,d,...a)=>part(root,new T.BoxGeometry(w,h,d),...a);
export const drum=(root,r,b,h,...a)=>part(root,new T.CylinderGeometry(r,b,h,16),...a);
export function rod(root,a,b,r,color,lit) {
  const axis=b.clone().sub(a), mid=a.clone().lerp(b,.5);
  const m=drum(root,r,r,axis.length(),color,...mid,lit);
  m.quaternion.setFromUnitVectors(up,axis.normalize());
  return m;
}
function hoop(g,r,y,tint,width=.055,lit=false) {
  const m=part(g,new T.TorusGeometry(r,width,8,64),tint,0,y,0,lit);
  m.rotation.x=Math.PI/2;
  return m;
}

// Keep the full loaded stack inside both pressure doors.
export const parkedY=-.36, cradleY=2.84, lockY=-5.36;
function descentStage() {
  const g=new T.Group();
  g.name="Descent stage";
  drum(g,1.03,.78,.32,graphite,0,.78,0);
  const brass=0xbc873f,steel=0x737985;
  drum(g,1.06,1.06,.29,graphite,0,1.06,0);
  hoop(g,1.045,.93,brass,.042);
  hoop(g,.97,1.967,steel,.046);
  hoop(g,.728,2.176,brass,.04);
  drum(g,.76,.69,.095,graphite,0,2.24,0);
  hoop(g,.692,2.295,brass,.038);
  hoop(g,.54,2.303,cyan,.026,true);
  drum(g,.43,.49,.024,black,0,2.309,0);
  for(let i=0;i<16;i++){
    const tile=new T.Group();g.add(tile);
    tile.rotation.y=(i+.5)*Math.PI/8;
    casing(box(tile,.39,.675,.099,i%4?white:0xbdbdbc,0,1.57,.991),.023).rotation.x=-.103;
    casing(box(tile,.403,.226,.11,i%4?0xc3c1bb:graphite,0,1.079,1.036),.024);
    for(const j of [-1,1]){
      box(tile,.034,.035,.045,steel,j*.137,1.84,1.02);
      box(tile,.034,.035,.045,steel,j*.137,1.3,1.077);
    }
    if(i%4===2){
      box(tile,.28,.35,.084,graphite,0,1.54,1.064);
      for(let k=0;k<5;k++)box(tile,.25,.026,.043,steel,0,1.42+k*.057,1.109);
    }
    if(i%2) {
      casing(box(tile,.23,.096,.12,brass,0,.77,.963),.021);
      box(tile,.145,.045,.038,black,0,.77,1.017);
    }
  }
  drum(g,.97,1.05,.77,white,0,1.57,0);
  drum(g,.78,.99,.22,graphite,0,2.06,0);
  drum(g,.52,.65,.15,white,0,2.23,0);
  for(const s of [-1,1]) {
    // Two saddles catch the lower chassis, leaving the lift nozzles clear.
    for(const d of [-1,1]){
      const jaw=new T.Group();g.add(jaw);
      jaw.rotation.y=Math.atan2(s,d);
      casing(box(jaw,.28,.16,.33,steel,0,2.34,.578),.034);
      casing(box(jaw,.242,.32,.14,graphite,0,2.48,.652),.03);
      box(jaw,.197,.092,.15,brass,0,2.57,.659);
      box(jaw,.142,.036,.035,cyan,0,2.479,.726,true);
      rod(jaw,v(-.135,2.35,.735),v(.135,2.35,.735),.053,brass);
    }
    drum(g,.06,.089,.38,graphite,s*.899,2.112,0);
    drum(g,.055,.055,.086,cyan,s*.899,2.32,0,true);
    casing(box(g,.69,.54,.15,graphite,0,1.61,s*1.026));
    casing(box(g,.38,.18,.121,brass,0,1.098,s*1.108),.03);
    box(g,.279,.086,.041,black,0,1.095,s*1.17);
    box(g,.23,.024,.034,steel,0,1.097,s*1.19);
    box(g,.55,.36,.14,0x1a3144,0,1.61,s*1.04);
    box(g,.5,.04,.15,cyan,0,1.74,s*1.047,true);
    for(const x of [-.38,.38]) box(g,.052,.72,.13,amber,x,1.61,s*.957);
  }
  drum(g,.69,.61,.09,graphite,0,.61,0);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const panel=new T.Group();
    panel.rotation.y=a;g.add(panel);
    box(panel,.13,.12,.1,steel,0,.733,.826);
    box(panel,.085,.06,.09,i%3?brass:cyan,0,.736,.842,true);
  }
  for(const s of [-1,1]) {
    const x=s*1.21;
    drum(g,.27,.29,.96,graphite,x,1.34,0);
    drum(g,.28,.28,.73,white,x,1.49,0);
    drum(g,.16,.269,.135,steel,x,1.883,0);
    for(const y of [.97,1.11,1.85])drum(g,.293,.293,.048,brass,x,y,0);
    for(let j=0;j<7;j++)drum(g,.153+j*.024,.167+j*.024,.023,0x4a392e,x,.902-.069*j,0);
    for(const d of [-1,1]) {
      rod(g,v(x,.93,d*.304),v(x,1.84,d*.304),.031,steel);
      rod(g,v(x,1.7,d*.303),v(x,1.8,d*.303),.052,brass);
    }
    drum(g,.17,.35,.51,0x795032,x,.65,0);
    drum(g,.34,.35,.07,black,x,.40,0);
    const exhaust=drum(g,.24,.005,1,cyan,x,-.1,0,true);
    exhaust.material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:"varying float height; void main(){height=position.y+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:"varying float height; void main(){gl_FragColor=vec4(mix(vec3(.06,.25,1.),vec3(.72,.96,1.),height),height*height);}"
    });
    exhaust.name="Braking jet";
    exhaust.userData.trim=true;
    exhaust.raycast=()=>{};
    exhaust.visible=false;
    for(const side of [-1,1]) {
      const leg=new T.Group();
      leg.name="Folding leg";
      leg.position.set(.72*s,1.22,.65*side);
      leg.rotation.y=Math.atan2(s,side);
      g.add(leg);
      rod(leg,v(),v(.0,-2.69,.85),.09,graphite);
      rod(leg,v(0,-.14,.04),v(0,-1.42,.45),.15,white);
      rod(leg,v(0,-.72,-.28),v(0,-2,.64),.055,amber);
      drum(leg,.29,.32,.097,brass,0,-2.69,.85);
      drum(leg,.174,.239,.083,steel,0,-2.602,.85);
      rod(leg,v(0,-2.56,.8),v(0,-1.6,.52),.071,steel);
      for(const d of [-1,1]){
        rod(leg,v(d*.16,-.14,.07),v(d*.098,-1.41,.51),.035,graphite);
        rod(leg,v(d*.12,-.18,.1),v(d*.098,-.72,.31),.042,brass);
        rod(leg,v(d*.28,-.21,-.28),v(0,-1.69,.544),.048,steel);
      }
      for(const y of [-.19,-1.41,-2.46]){
        const z=-y*.316;
        rod(leg,v(-.17,y,z),v(.17,y,z),.109,graphite);
        rod(leg,v(-.183,y,z),v(.183,y,z),.075,brass);
      }
      bake(leg);
    }
  }
  const shell=new T.Group();
  for(const m of [...g.children])if(!m.name)shell.add(m);
  g.add(bake(shell));
  return g;
}

// A continuous tube with a cut-out in the keel and two independent gates.
// The stowed vehicle leaves a full-height transit aisle underneath.
export function dropBay() {
  const g=new T.Group();
  g.userData.specialist=true;
  const n=32;
  for(let i=0;i<n;i++){
    const a=(i+.5)*Math.PI*2/n;
    const y=-Math.cos(a),z=Math.sin(a);
    const cut=y<0 && Math.abs(z)<.65;
    for(const x of (cut?[-3.18,3.18]:[-2,2])) {
      const length=cut?1.64:4;
      box(g,length,.58,.83,white,x,4.02*y,4.02*z).rotation.x=-a;
      box(g,length,.048,.045,graphite,x,3.73*y,3.73*z).rotation.x=-a;
      if(i%4===2) {
        box(g,length*.68,.07,.18,graphite,x,3.68*y,3.68*z).rotation.x=-a;
        box(g,length*.61,.08,.09,cyan,x,3.66*y,3.66*z,true).rotation.x=-a;
      }
    }
  }
  for(const side of [-1,1]){
    for(const x of [side*3.92,side*2.46]) {
      const rib=part(g,new T.TorusGeometry(3.68,.125,8,48),graphite,x,0,0);
      rib.rotation.y=Math.PI/2;
    }
    box(g,1.65,.26,5.96,graphite,side*3.175,-1.72,0);
    box(g,1.62,.08,5.97,white,side*3.175,-1.55,0);
    for(let i=-6;i<=6;i++) box(g,.83,.022,.036,graphite,side*3.16,-1.5,i*.4);
    box(g,4.75,.21,.91,graphite,0,-1.67,side*2.84);
    box(g,4.8,1.86,.22,white,0,-2.49,side*2.58);
    box(g,4.56,.06,.12,amber,0,-1.52,side*2.52);
    for(const x of [-1.88,1.88]) {
      box(g,.14,.95,.14,amber,x,-1.04,side*2.5);
      box(g,.42,1.1,.48,graphite,x,1.92,side*2.84);
    }
    box(g,3.91,.08,.08,amber,0,-.61,side*2.5);
    box(g,1.68,.31,1.54,graphite,0,parkedY+1.75,side*2.61);
    const support=box(g,.53,.23,1.71,amber,0,parkedY+1.75,side*1.72);
    support.name="Dock boom "+side;
    for(const [y,name] of [[-1.65,"Inner"],[-5.5,"Outer"]]){
      const leaf=new T.Group();
      leaf.name=name+" gate "+side;
      g.add(leaf);
      leaf.position.set(0,y,side*1.21);
      box(leaf,4.82,.19,2.42,graphite,0,0,0);
      for(const x of [-1.54,0,1.54]) box(leaf,1.48,.22,2.18,0x495868,x,0,0);
      for(let i=-8;i<=8;i++) box(leaf,.14,.24,.25,i%2?amber:black,i*.26,0,-side*1.05).rotation.y=.4;
    }
    box(g,.2,3.95,5,graphite,side*2.47,-3.58,0);
    for(const x of [-1,1]) {
      box(g,.045,3.45,.097,cyan,x*2.36,-3.58,side*1.62,true);
      box(g,.12,3.7,.16,amber,x*2.34,-3.58,side*1.96);
    }
    box(g,5.1,3.95,.22,graphite,0,-3.58,side*2.49);
    for(let i=-2;i<=2;i++){
      box(g,.91,3.48,.08,0x596572,i*.94,-3.55,side*2.36);
      box(g,.09,2.27,.1,cyan,i*.94,-3.55,side*2.31,true);
    }
  }
  hoop(g,2.24,-1.5,amber,.065);
  hoop(g,2.10,-1.5,cyan,.025,true);
  const ship=descentStage();
  ship.position.y=parkedY;
  g.add(ship);
  rig(g,0,0,0,0,0);
  return g;
}

export function rig(bay,inner,outer,release,legs,thrust,kneel=0) {
  for(const s of [-1,1]){
    for(const [name,t] of [["Inner",inner],["Outer",outer]]) {
      const gate=bay.getObjectByName(name+" gate "+s);
      gate.scale.z=1-.99*t;
      gate.position.z=s*(1.21+1.2*t);
    }
    bay.getObjectByName("Dock boom "+s).position.z=s*(1.72+release*.99);
  }
  const ship=bay.getObjectByName("Descent stage");
  for(const m of ship.children) {
    if(m.name==="Folding leg") {
      m.scale.y=.21+.79*legs-kneel*.69/2.74;
      m.scale.z=.32+.68*legs+kneel*.22;
    }
    if(m.name==="Braking jet") {
      m.visible=thrust>0;
      m.scale.y=thrust;
      m.position.y=.38-thrust*.5;
    }
  }
}
