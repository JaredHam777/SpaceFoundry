import * as T from "three";
import { survey } from "./OrbitalGlobe.js";
import { sites } from "../sim/Moon.js";
import { v,drum,box,rod,graphite,white,amber,cyan,black } from "./DropBay.js";
import { finishHardware } from "./Finishes.js";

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
  let y=(rough(x*.14,z*.14)*.32+rough(x*.6,z*.6)*.085)*smooth(r,3,7);
  if(r<45) return y;
  const rim=smooth(r,45,125);
  y+=rim*(8+rough(x*.015,z*.015)*28+rough(x*.07,z*.07)*6+rough(x*.3,z*.3)*2);
  for(const [cx,cz,radius] of pits) {
    if(Math.abs(x-cx)>radius*1.4 || Math.abs(z-cz)>radius*1.4) continue;
    const d=Math.hypot(x-cx,z-cz)/radius;
    y+=rim*radius*(.105*Math.exp(-((d-1)**2)*47)-.24*(1-smooth(d,.38,1)));
  }
  return y+smooth(r,170,620)*(110*rough(x*.004,z*.004)+43)-r*r*.00013;
}

export function moonscape(root) {
  const world=new T.Group();
  root.add(world);
  // Denser close to the playable area. The horizon extends beyond the
  // descent path, so the entire approach uses the same ground mesh.
  const n=300,geo=new T.PlaneGeometry(2,2,n,n);
  geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position;
  const color=new T.BufferAttribute(new Float32Array(p.count*3),3);
  const spread=x=>x*112+Math.sign(x)*Math.abs(x)**6*4300;
  for(let i=0;i<p.count;i++) {
    const x=spread(p.getX(i)),z=spread(p.getZ(i)),y=surfaceY(x,z);
    p.setXYZ(i,x,y,z);
    const value=.33+rough(x*.068,z*.068)*.19+rough(x*.41,z*.41)*.09+rand()*.042;
    color.setXYZ(i,value*.94,value*.97,value*1.04);
  }
  geo.setAttribute("color",color);
  geo.computeVertexNormals();
  const grains=Uint8Array.from({length:512*512},()=>Math.floor(148+rand()*107));
  const dust=new T.DataTexture(grains,512,512,T.RedFormat);
  dust.wrapS=dust.wrapT=T.RepeatWrapping;
  dust.minFilter=T.LinearMipmapLinearFilter; dust.magFilter=T.LinearFilter;
  dust.generateMipmaps=true; dust.needsUpdate=true;
  const uv=geo.attributes.uv;
  for(let i=0;i<p.count;i++) uv.setXY(i,p.getX(i)/8,p.getZ(i)/8);
  const mat=new T.MeshStandardMaterial({vertexColors:true,bumpMap:dust,bumpScale:.042,roughness:1});
  // Break up the metre-scale mesh with real lunar albedo and fine grit.
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lunarMap={value:survey(2)};
    shader.fragmentShader="uniform sampler2D lunarMap;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 uvMoon=vBumpMapUv;
      float stone=texture2D(lunarMap,fract(uvMoon*.003+vec2(.51,.45))).r;
      float rock=texture2D(lunarMap,fract(uvMoon*.023+vec2(.75,.52))).g;
      float grit=texture2D(bumpMap,uvMoon).r;
      diffuseColor.rgb*=clamp(.49+1.15*stone+.68*rock+.73*(grit-.79),.36,1.46);
    `);
  };
  const ground=new T.Mesh(geo,mat);
  ground.receiveShadow=true;
  world.add(ground);
  const rock=new T.DodecahedronGeometry(1,0),attr=rock.attributes.position;
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
    attr.setXYZ(i,x*(1+.34*y),y+.23*z,z*(1-.25*x));
  }
  rock.computeVertexNormals();
  const rocks=new T.InstancedMesh(rock,new T.MeshStandardMaterial({flatShading:true}),3800);
  const obj=new T.Object3D();
  for(let i=0;i<rocks.count;i++){
    const a=rand()*6.283,r=4+rand()**1.5*164,x=r*Math.sin(a),z=r*Math.cos(a);
    const size=.035+rand()**4*(r<48?.29:3.3);
    obj.scale.set(size,size*(.5+rand()*.46),size*(.6+rand()));
    obj.position.set(x,surfaceY(x,z)-size*.15,z);
    obj.rotation.set(rand()*.5,a,rand()*.4);
    obj.updateMatrix();
    rocks.setMatrixAt(i,obj.matrix);
    rocks.setColorAt(i,new T.Color(0xaca9a6).multiplyScalar(.28+rand()*.65));
  }
  rocks.castShadow=rocks.receiveShadow=true;
  world.add(rocks);
  const earth=new T.MeshStandardMaterial({map:survey(0),emissive:0x0b2645});
  earth.onBeforeCompile=shader=>{
    shader.uniforms.weather={value:survey("clouds")};
    shader.fragmentShader="uniform sampler2D weather;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      float cloud=texture2D(weather,vMapUv).r;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),cloud);
      totalEmissiveRadiance+=diffuseColor.rgb*.42;
    `);
  };
  const planet=new T.Mesh(new T.SphereGeometry(148,96,64),earth);
  planet.position.set(-650,470,-2060);
  planet.rotation.set(-.2,1.8,-.24);
  const limb=new T.Mesh(new T.SphereGeometry(151,80,64),new T.MeshBasicMaterial({side:T.BackSide,color:0x65bfff}));
  planet.add(limb);
  world.add(planet);
  for(const [i,{x,z}] of sites.entries()){
    const spot=new T.Group();
    spot.position.set(x,surfaceY(x,z),z);world.add(spot);
    rod(spot,v(0,-.24,0),v(0,2.95,0),.046,white);
    box(spot,1.12,.55,.065,0xff6623,.56,2.53,0);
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

export function facility(id) {
  const g=new T.Group();
  for(const s of [-1,1]) for(const d of [-1,1]){
    const x=s*(id==="lab"?2:1),z=d*(id==="lab"?1.1:.7);
    rod(g,v(x,-.14,z),v(x*.87,1,z*.83),.09,graphite);
    drum(g,.22,.26,.13,amber,x,.07,z);
  }
  if(id==="lab"){
    const shell=drum(g,1.52,1.52,4.85,white,0,1.98,0);
    shell.rotation.z=Math.PI/2;
    for(const x of [-2.32,-1,1,2.32]) drum(g,1.55,1.55,.11,graphite,x,1.98,0).rotation.z=Math.PI/2;
    for(const s of [-1,1]){
      for(const x of [-1.65,0,1.65]){
        box(g,1.19,.9,.28,black,x,2.11,s*1.41);
        box(g,1.06,.71,.17,0x155279,x,2.11,s*1.49);
        box(g,1.01,.06,.19,cyan,x,2.4,s*1.5,true);
        box(g,.04,.73,.21,graphite,x,2.11,s*1.5);
      }
      drum(g,1.18,1.18,.18,graphite,s*2.45,1.98,0).rotation.z=Math.PI/2;
      drum(g,.93,.93,.21,white,s*2.47,1.98,0).rotation.z=Math.PI/2;
      box(g,.1,.85,.18,amber,s*2.56,1.98,0);
      rod(g,v(-1,1.19,s*1.41),v(1,1.19,s*1.41),.065,amber);
    }
    box(g,2.7,.18,1.21,graphite,0,3.45,0);
    for(let i=-3;i<=3;i++) box(g,.34,.07,1.12,0x204784,i*.37,3.57,0);
  } else {
    box(g,2.18,.61,1.55,white,0,.68,0);
    box(g,2.23,.17,1.6,graphite,0,.72,0);
    drum(g,.19,.3,1.55,graphite,0,1.55,0);
    if(id==="solar"){
      const frame=new T.Group();g.add(frame);
      frame.position.y=2.12;frame.rotation.x=.56;
      box(frame,4.42,.11,2.39,white,0,0,0);
      for(let i=0;i<8;i++) for(let j=0;j<4;j++)
        box(frame,.51,.09,.542,0x193e88,i*.544-1.904,.08,j*.58-.87);
    } else if(id==="relay"){
      const dish=new T.Group();g.add(dish);dish.position.y=2.8;dish.rotation.x=.8;
      const bowl=new T.Mesh(new T.LatheGeometry(Array.from({length:13},(_,i)=>new T.Vector2(i*.11,i*i*.004)),40),new T.MeshStandardMaterial({color:white,side:T.DoubleSide}));
      dish.add(bowl);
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
  return finishHardware(g);
}
