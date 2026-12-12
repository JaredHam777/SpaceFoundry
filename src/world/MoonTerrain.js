import * as T from "three";
import { survey } from "./OrbitalGlobe.js";
import { sites } from "../sim/Moon.js";
import { v,drum,box,rod,graphite,white,amber,cyan,black } from "./DropBay.js";
import { bake,casing } from "./LunarHardware.js";

import { regolith } from "./Regolith.js";
import { MeshBVH,acceleratedRaycast } from "three-mesh-bvh";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

let seed=84726;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const smooth=T.MathUtils.smoothstep;
const noise=Float32Array.from({length:65536},()=>rand()-.5);
function rough(x,z) {
  const a=Math.floor(x),b=Math.floor(z),i=(a+257*b)&65535;
  const u=smooth(x-a,0,1),w=smooth(z-b,0,1);
  return T.MathUtils.lerp(T.MathUtils.lerp(noise[i],noise[(i+1)&65535],u),
    T.MathUtils.lerp(noise[(i+257)&65535],noise[(i+258)&65535],u),w);
}
const pits=Array.from({length:34},()=>{
  const a=rand()*6.283,d=54+rand()**2*530;
  return [Math.sin(a)*d,Math.cos(a)*d,d*(.06+rand()*.22)];
});
export function surfaceY(x,z) {
  const r=Math.hypot(x,z);
  let y=(rough(x*.14,z*.14)*.47+rough(x*.72,z*.72)*.125+
    rough(x*.037,z*.037)*.66)*smooth(r,3,10);
  if(r<45) return y;
  const rim=smooth(r,45,126);
  // Eroded-looking spurs break up the outlines of the crater walls.
  const a=x+rough(x*.025,z*.025)*12,b=z+rough(x*.029,z*.029)*12;
  let ridge=0;
  for(const f of [.008,.019,.043,.089,.19]){
    ridge+=((.48-Math.abs(rough(a*f,b*f)))**2-.05)*.82/f;
  }
  y+=rim*(4+ridge*.84+rough(x*.012,z*.012)*21+rough(x*.2,z*.2)*2.9);
  for(const [cx,cz,radius] of pits) {
    if(Math.abs(x-cx)>radius*1.4 || Math.abs(z-cz)>radius*1.4) continue;
    const d=Math.hypot(x-cx,z-cz)/radius;
    y+=rim*radius*(.105*Math.exp(-((d-1)**2)*47)-.24*(1-smooth(d,.38,1)));
  }
  return y+smooth(r,170,620)*(110*rough(x*.004,z*.004)+43)-r*r*.00013;
}

export const sunlight=v(-61,27,26);

// The camera follows KIT with a small, sharp shadow map. Walk the mesh toward
// the same sun at startup to shade distant crater walls outside that map.
function shadeRidges(p,color,stride) {
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    if(x*x+z*z<45*45)continue;
    let row=Math.floor(i/stride),slope=0;
    for(let k=i%stride-1;k>=0;k--){
      const dx=p.getX(k)-x;
      if(dx< -220)break;
      const target=z+dx*sunlight.z/sunlight.x;
      while(row<stride-1 && p.getZ((row+1)*stride)<target)row++;
      if(row===stride-1)break;
      const start=row*stride+k,end=start+stride;
      const t=(target-p.getZ(start))/(p.getZ(end)-p.getZ(start));
      const rise=T.MathUtils.lerp(p.getY(start),p.getY(end),t)-y;
      slope=Math.max(slope,(rise-.46)/-dx);
    }
    const shadow=smooth(slope,.396,.47);
    color.setXYZ(i,color.getX(i)*(1-.86*shadow),color.getY(i)*(1-.84*shadow),color.getZ(i)*(1-.79*shadow));
  }
}

export function moonscape(root) {
  const world=new T.Group();
  root.add(world);
  // Denser close to the playable area. The horizon extends beyond the
  // descent path, so the entire approach uses the same ground mesh.
  const n=384,geo=new T.PlaneGeometry(2,2,n,n);
  geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  const color=new T.BufferAttribute(new Float32Array(p.count*3),3);
  const spread=x=>x*87+Math.sign(x)*Math.abs(x)**8*4300;
  for(let i=0;i<p.count;i++) {
    const x=spread(p.getX(i)),z=spread(p.getZ(i)),y=surfaceY(x,z);
    p.setXYZ(i,x,y,z);
    const value=.249+rough(x*.068,z*.068)*.19+rough(x*.41,z*.41)*.12+rand()*.038;
    color.setXYZ(i,value*.96,value*.96,value*1.025);
  }
  shadeRidges(p,color,n+1);
  geo.setAttribute("color",color);
  geo.computeVertexNormals();
  const mat=regolith();
  const ground=new T.Mesh(geo,mat);
  geo.boundsTree=new MeshBVH(geo);
  ground.raycast=acceleratedRaycast;
  ground.receiveShadow=true;
  world.add(ground);
  const obj=new T.Object3D();
  let rock;
  // Large breccia blocks, smaller fragments and dense pockets of scree.
  for(let j=0;j<8;j++){
    const raw=new T.IcosahedronGeometry(1,j<4?3:0);
    raw.deleteAttribute("uv");raw.deleteAttribute("normal");
    rock=mergeVertices(raw);
    const points=rock.attributes.position;
    const colors=new T.BufferAttribute(new Float32Array(points.count*3),3);
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
      const h=1+rough(x*3+8*j+y,z*2+y)*.47+.16*Math.sin(6*x+4*z+j);
      points.setXYZ(i,(x-.22*y)*h,Math.min(y*h,.69+.29*x-.13*z),z*h);
      const c=.58+.32*y+rand()*.27;
      colors.setXYZ(i,c,c,c*1.04);
    }
    rock.setAttribute("color",colors);
    rock.computeVertexNormals();
    const rocks=new T.InstancedMesh(rock,mat,j<4?160:1450);
    for(let i=0;i<rocks.count;i++){
      const a=rand()*6.283,r=4+rand()**1.35*(j<4?148:62),x=r*Math.sin(a),z=r*Math.cos(a);
      const size=j<4?.12+rand()**3*(r<46?.56:1.88):.017+rand()**4*.123;
      obj.scale.set(size,size*(.42+rand()*.63),size*(.65+rand()));
      obj.position.set(x,surfaceY(x,z)-size*.14,z);
      obj.rotation.set(rand()*.5,a,rand()*.4);
      obj.updateMatrix();
      rocks.setMatrixAt(i,obj.matrix);
      rocks.setColorAt(i,new T.Color(0xa39e9b).multiplyScalar(.29+rand()*.66));
    }
    rocks.castShadow=rocks.receiveShadow=true;
    world.add(rocks);
  }
  const earth=new T.ShaderMaterial({
    uniforms:{land:{value:survey(0)},weather:{value:survey("clouds")}},
    vertexShader:`
      varying vec2 coord;
      varying vec3 n,eye;
      void main(){
        coord=uv;n=normalMatrix*normal;
        vec4 point=modelViewMatrix*vec4(position,1.);
        eye=-point.xyz;
        gl_Position=projectionMatrix*point;
      }`,
    fragmentShader:`
      uniform sampler2D land,weather;
      varying vec2 coord;
      varying vec3 n,eye;
      void main(){
        vec3 N=normalize(n),V=normalize(eye);
        float day=dot(N,normalize(mat3(viewMatrix)*vec3(-.72,.31,.37)));
        float limb=pow(1.-max(0.,dot(N,V)),2.8);
        vec3 rgb=texture2D(land,coord).rgb*vec3(.82,.94,1.2)+vec3(.004,.019,.07);
        rgb=mix(rgb,vec3(1.),smoothstep(.12,.99,texture2D(weather,coord).r));
        rgb*=.013+1.3*max(0.,day);
        rgb+=vec3(.12,.44,1.)*(limb+.055)*smoothstep(-.32,.56,day);
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const planet=new T.Mesh(new T.SphereGeometry(141,96,64),earth);
  planet.position.set(-507,563,-2260);
  planet.rotation.set(-.2,1.8,-.24);
  world.add(planet);
  for(const [i,{x,z}] of sites.entries()){
    const spot=new T.Group();
    spot.position.set(x,surfaceY(x,z),z);world.add(spot);
    rod(spot,v(0,-.24,0),v(0,2.95,0),.046,white);
    // A top crossbar holds the creased survey cloth out in vacuum.
    rod(spot,v(0,2.81,0),v(1.18,2.77,0),.016,alloy);
    const cloth=new T.PlaneGeometry(1.16,.63,24,8);
    const vertex=cloth.attributes.position;
    for(let n=0;n<vertex.count;n++){
      const x=vertex.getX(n)+.58,y=vertex.getY(n);
      vertex.setXYZ(n,x,y+2.48-.04*x+.046*x*Math.sin(7*x+y),
        .081*Math.sin(11*x+3*y)*x*(.42-y));
    }
    cloth.computeVertexNormals();
    const flag=new T.Mesh(cloth,new T.MeshStandardMaterial({color:0xea5915,side:T.DoubleSide}));
    flag.castShadow=true;spot.add(flag);
    drum(spot,.09,.09,.18,cyan,0,2.94,0,true);
    for(let j=0;j<15;j++) {
      const a=rand()*6.283;
      const node=new T.Mesh(rock,new T.MeshStandardMaterial({color:[0x524f5d,0xb8e7ff,0x9e6145,0x4f5263][i],metalness:.37,roughness:.44}));
      node.position.set(Math.sin(a)*rand(),0,Math.cos(a)*rand());
      node.rotation.y=a;node.scale.set(.39,.25+rand()*.51,.43);node.castShadow=true;spot.add(node);
    }
  }
  return ground;
}

const alloy=0x818890, trim=0x424952, ivory=0xcac9c3, brass=0xc18439;
function mast(g,x,y,z,h){
  drum(g,.047,.068,h,alloy,x,y+h/2,z);
  drum(g,.092,.092,.27,graphite,x,y+h*.61,z);
  drum(g,.04,.04,.46,white,x,y+h,z);
  box(g,.04,.21,.08,cyan,x+.085,y+h*.61,z,true);
  drum(g,.057,.057,.055,amber,x,y+h+.23,z,true);
}

function photovoltaics(parent,x,y,z,tilt,panels,w,h) {
  const frame=new T.Group();
  parent.add(frame);
  frame.position.set(x,y,z);frame.rotation.x=tilt;
  for(let k=0;k<panels;k++){
    const cx=(k-(panels-1)/2)*(w+.045);
    box(frame,w,.054,h,ivory,cx,0,0);
    box(frame,w-.033,.027,h-.038,0x101f39,cx,.035,0);
    for(let i=0;i<6;i++)for(let j=0;j<9;j++){
      const x=cx+(i-2.5)*(w-.06)/6,z=(j-4)*(h-.055)/9;
      box(frame,(w-.06)/6-.005,.012,(h-.055)/9-.006,
        [0x244274,0x233965,0x19315c,0x2c4571][(k*3+i+3*j)%4],x,.053,z);
    }
    box(frame,.009,.015,h-.05,alloy,cx,.059,0);
    box(frame,.038,.07,h-.05,graphite,cx,-.052,0);
  }
  rod(frame,v(-panels*w/2,-.08,0),v(panels*w/2,-.08,0),.052,alloy);
}

function instruments(g){
  // Insulated sample containers ride on a tray beside the access ladder.
  for(let i=0;i<2;i++){
    const x=i*.71-.37,y=.54,z=1.54;
    casing(box(g,.67,.56,.47,i?ivory:alloy,x,y,z));
    box(g,.69,.055,.48,trim,x,.716,z);
    for(const side of [-1,1]){
      box(g,.067,.59,.48,graphite,x+side*.224,y,z);
      box(g,.075,.117,.057,brass,x+side*.224,.68,z+.248);
      box(g,.042,.043,.06,black,x+side*.224,.69,z+.253);
    }
    box(g,.182,.064,.023,trim,x,.61,z+.237);
    box(g,.1,.022,.028,cyan,x,.61,z+.238,true);
  }
  box(g,1.61,.085,.68,graphite,0,.217,1.47);
  for(const s of [-1,1]){
    rod(g,v(.67*s,.22,1.57),v(.83*s,.69,1.11),.049,alloy);
    rod(g,v(.74*s,.27,1.12),v(.74*s,.27,1.74),.038,brass);
  }
}

function laboratory(g) {
  instruments(g);
  // The service spine stops behind the window bays to leave room for benches.
  casing(box(g,5.06,2.37,1.94,ivory,0,1.88,0),.24);
  casing(box(g,5.2,.56,2.75,white,0,2.83,0),.2);
  casing(box(g,5.19,.46,2.78,white,0,1.04,0),.12);
  casing(box(g,5,.24,2.54,trim,0,.74,0));
  for(let i=0;i<8;i++) {
    const x=i*.62-2.17;
    box(g,.59,.072,2.03,i%2?white:ivory,x,3.11,0);
    for(const s of [-1,1]) {
      box(g,.57,.16,.04,trim,x,.74,s*1.28);
      box(g,.54,.08,.05,black,x,.74,s*1.29);
      for(const t of [-1,1])box(g,.042,.09,.07,brass,x+t*.19,.74,s*1.29);
    }
  }
  for(const s of [-1,1]){
    const wall=new T.Group();g.add(wall);wall.rotation.y=s===1?0:Math.PI;
    for(let j=0;j<10;j++){
      const x=j*.495-2.228;
      casing(box(wall,.478,.205,.071,j%3?ivory:white,x,1.049,1.365),.017);
      for(const d of [-1,1])box(wall,.019,.018,.045,trim,x+d*.19,1.105,1.387);
      if(j%3===0)box(wall,.148,.04,.052,brass,x,1.017,1.382);
    }
    for(const x of [-2.46,-1.07,.32,1.7,2.46]){
      casing(box(wall,.19,1.6,.49,white,x,1.9,1.17));
      for(const y of [1.18,2.59,2.86])box(wall,.055,.045,.033,trim,x,y,1.42);
      box(wall,.06,.035,.05,brass,x,2.59,1.43);
    }
    for(const [i,x] of [-1.77,-.38,1.01].entries()){
      const bay=new T.Group();wall.add(bay);
      bay.position.set(x,1.9,1.011);
      casing(box(bay,1.28,1.34,.09,0x0d3656,0,0,0,true));
      for(const side of [-1,1]){
        box(bay,1.27,.12,.42,trim,0,.61*side,.21);
        box(bay,.066,1.18,.42,graphite,.61*side,0,.21);
        box(bay,1.21,.042,.041,alloy,0,.568*side,.43);
        box(bay,.025,1.14,.04,brass,.583*side,0,.43);
      }
      box(bay,1.05,.035,.11,0x90eeff,0,.505,.38,true);
      box(bay,1.2,.075,.38,0x415974,0,-.34,.19,true);
      for(let k=-2;k<=2;k++){
        if((k+2+i)%3===0){
          drum(bay,.062,.068,.27,0x7695a3,k*.23,-.184,.264,true);
          drum(bay,.047,.047,.04,0x20384e,k*.23,-.034,.264,true);
          continue;
        }
        box(bay,.173,.235,.066,0x102d46,k*.23,-.19,.09,true);
        box(bay,.124,.107,.02,0x2879a5,k*.23,-.157,.131,true);
        box(bay,.08,.01,.025,cyan,k*.23,-.207,.134,true);
      }
      const pivot=v(.19,-.31,.22),joint=v(.29-i*.125,.13+i*.065,.2),tool=v(-.11-i*.14,.22-i*.11,.25);
      rod(bay,pivot,joint,.061,0x233c52,true);
      rod(bay,joint,tool,.049,0x122d44,true);
      rod(bay,tool,tool.clone().add(v(0,-.13,0)),.023,black);
      for(const p of [pivot,joint,tool])drum(bay,.069,.069,.09,0x6a98aa,...p,true).rotation.x=Math.PI/2;
      for(let j=0;j<4;j++){
        box(bay,.036,.89,.024,0x19344a,j*.3-.45,.02,.068,true);
        box(bay,.141,.019,.02,0x78b5c6,j*.3-.46,.36,.091,true);
      }
      bay.traverse(m=>{if(m.material?.isMeshBasicMaterial)m.userData.bench=true;});
      box(bay,1.1,.017,.061,0xacffff,0,.49,.412,true);
      const pane=box(bay,1.16,1.11,.015,0x409dcc,0,0,.411);
      pane.material=new T.MeshStandardMaterial({color:0x47abe4,transparent:true});
      for(let j=0;j<3;j++)box(bay,.17,.077,.052,trim,-.36+j*.21,.84,.36);
    }
    casing(box(wall,.62,1.48,.44,ivory,2.08,1.88,1.17));
    box(wall,.35,.42,.06,graphite,2.07,1.87,1.395);
    for(let j=0;j<6;j++)box(wall,.29,.026,.06,alloy,2.07,1.72+j*.055,1.43);
    // Recessed pressure hatch, locking dogs and grated steps at both ends.
    const end=new T.Group();g.add(end);end.rotation.y=s*Math.PI/2;end.position.x=s*2.42;
    casing(box(end,2.55,2.35,.21,trim,0,1.91,.06),.105);
    casing(box(end,2.38,2.21,.23,white,0,1.91,.13),.11);
    casing(box(end,1.51,2.08,.27,graphite,0,1.83,.19),.13);
    casing(box(end,1.29,1.93,.23,alloy,0,1.84,.26),.105);
    casing(box(end,1.14,1.72,.16,ivory,0,1.82,.33),.08);
    box(end,.62,.42,.12,graphite,0,2.17,.39);
    box(end,.5,.3,.13,0x18394d,0,2.17,.4);
    box(end,.54,.065,.07,cyan,0,2.66,.405,true);
    for(let i=0;i<4;i++){
      box(end,1.36,.085,.25,trim,0,.8-i*.2,.54+i*.21);
      box(end,1.27,.036,.045,alloy,0,.84-i*.2,.66+i*.21);
    }
    for(const t of [-1,1]){
      for(let j=0;j<3;j++)box(end,.13,.09,.09,brass,t*.63,1.24+j*.52,.382);
      rod(end,v(.68*t,.76,.47),v(.68*t,-.14,1.36),.06,alloy);
      rod(end,v(.65*t,.76,.51),v(.65*t,1.43,.51),.028,amber);
      rod(end,v(.65*t,1.43,.51),v(.65*t,.77,1.2),.028,amber);
      rod(end,v(.65*t,.77,1.2),v(.65*t,.13,1.2),.028,amber);
      rod(end,v(.91*t,.97,.29),v(.91*t,2.67,.29),.032,cyan,true);
    }
    for(const d of [-1,1]){
      const x=s*2.06,z=d*1.32;
      rod(g,v(x,0,z),v(x*.85,.88,z*.73),.122,white);
      rod(g,v(x,.06,z),v(x*.56,.73,z*.86),.053,trim);
      drum(g,.199,.19,.32,trim,x,.02,z);
      drum(g,.24,.24,.06,brass,x,.18,z);
      box(g,.22,.46,.17,graphite,x*.93,.43,z*.89).rotation.z=-s*.38;
    }
    mast(g,s*2.34,3.04,-.79,1.14);
    mast(g,s*2.18,3.04,-.79,.73);
    rod(g,v(s*1.4,3.16,0),v(s*1.4,3.61,0),.069,trim);
  }
  photovoltaics(g,0,3.7,0,.84,5,.79,1.24);
}

export function facility(id) {
  const g=new T.Group();
  for(const s of [-1,1]) for(const d of [-1,1]){
    const x=s*(id==="lab"?2:1),z=d*(id==="lab"?1.1:.7);
    rod(g,v(x,-.14,z),v(x*.87,1,z*.83),.09,graphite);
    drum(g,.22,.26,.13,amber,x,.07,z);
  }
  if(id==="lab"){
    laboratory(g);
    g.scale.x=.9;
  } else {
    casing(box(g,2.18,.61,1.55,white,0,.68,0));
    for(const s of [-1,1]){
      for(let i=-2;i<=2;i++){
        box(g,.36,.41,.04,trim,i*.4,.66,.781*s);
        for(let j=0;j<4;j++)box(g,.32,.033,.05,alloy,i*.4,.55+.065*j,.8*s);
      }
      rod(g,v(.87*s,.89,-.8),v(.87*s,.89,.8),.048,brass);
      box(g,.24,.041,.08,cyan,s*.8,.97,.756,true);
    }
    box(g,2.23,.17,1.6,graphite,0,.72,0);
    drum(g,.19,.3,id==="relay"?1.93:1.08,graphite,0,id==="relay"?1.93:1.49,0);
    if(id==="solar"){
      photovoltaics(g,0,2.23,0,.67,4,1.04,2.39);
      for(const s of [-1,1]){
        rod(g,v(.88*s,.68,0),v(s*1.46,2.13,-.07),.06,trim);
        rod(g,v(.88*s,.68,0),v(s*.3,2.13,-.07),.049,alloy);
        rod(g,v(.9*s,.45,.55),v(.9*s,.45,-.55),.14,brass);
      }
    } else if(id==="relay"){
      const dish=new T.Group();g.add(dish);dish.position.y=2.8;dish.rotation.x=.8;
      const bowl=new T.Mesh(new T.LatheGeometry(Array.from({length:13},(_,i)=>new T.Vector2(i*.11,i*i*.004)),40),new T.MeshStandardMaterial({color:white,side:T.DoubleSide}));
      dish.add(bowl);
      const lip=new T.Mesh(new T.TorusGeometry(1.32,.04,8,48),new T.MeshStandardMaterial({color:alloy}));
      lip.rotation.x=Math.PI/2;lip.position.y=.585;dish.add(lip);
      for(const s of [-1,1]) rod(dish,v(s*1.32,.58,0),v(0,1.36,0),.03,graphite);
      drum(dish,.16,.16,.32,amber,0,1.31,0);
    } else {
      for(const s of [-1,1]){
        box(g,.19,3.16,.29,amber,s*.71,1.58,0);
        drum(g,.33,.33,1.49,graphite,s*.64,1.14,.61);
        drum(g,.34,.34,.09,cyan,s*.64,1.74,.61,true);
      }
      for(let i=0;i<7;i++) drum(g,.29,.34,.17,graphite,0,1.25+i*.23,0);
      box(g,1.87,.35,.82,white,0,3.16,0);
    }
  }
  return bake(g);
}
