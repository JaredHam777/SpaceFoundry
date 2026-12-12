import * as T from "three";

export const tau=Math.PI*2;
export const geometry={
  box:new T.BoxGeometry(), ball:new T.SphereGeometry(1,12,8),
  pipe:new T.CylinderGeometry(1,1,1,20), rock:new T.DodecahedronGeometry(1,1),
  band:new T.TorusGeometry(1,.045,6,36), cap:new T.SphereGeometry(1,32,12,0,tau,0,Math.PI/2),
  wall:new T.CylinderGeometry(1,1,1,64,1,true,.29,tau-.58),
  arc:new T.TorusGeometry(1,.018,6,32,Math.PI),
  cone:new T.ConeGeometry(1,1,6)
};
const matte=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.73});
const glow=new T.MeshBasicMaterial({toneMapped:false});
const glass=new T.MeshStandardMaterial({color:0xaddffa,side:T.DoubleSide,transparent:true,opacity:.19,depthWrite:false,roughness:.16});
const panels=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.6,metalness:.12});
const hull=panels.clone(),rock=matte.clone();
const tmp=new T.Object3D();

// Batch repeated fittings by geometry, leaving glow and glazing in separate passes.
export class Parts {
  groups=new Map();
  put(type,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const key=type+(color==="glass"?"G":color<0?"L":"");
    if(!this.groups.has(key)) this.groups.set(key,{type,material:color==="glass"?glass:color<0?glow:matte,items:[]});
    const group=this.groups.get(key);
    if(group.material===matte) {
      if(type==="box" || type==="pipe") group.material=panels;
      if(type==="cap" || type==="wall") group.material=hull;
      if(type==="rock") group.material=rock;
    }
    tmp.position.set(x,y,z);
    tmp.rotation.set(rx,ry,rz,"YXZ");
    tmp.scale.set(w,h,d);
    tmp.updateMatrix();
    this.groups.get(key).items.push([tmp.matrix.clone(),new T.Color(color==="glass"?0xffffff:Math.abs(color))]);
  }
  build(root) {
    for(const {type,material,items} of this.groups.values()) {
      const m=new T.InstancedMesh(geometry[type],material,items.length);
      items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)});
      m.castShadow=m.receiveShadow=material!==glow && material!==glass;
      root.add(m);
    }
    this.groups.clear();
  }
}

export function texture(name) {
  const t=new T.TextureLoader().load(import.meta.env.BASE_URL+"lumen/"+name+".webp");
  t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=8;
  return t;
}

export function landscape(scene) {
  const sky=texture("sky");
  // Place the waterfall line just above the riverbank. Keep parallax in
  // the landscape meshes, not in the infinitely distant sky.
  const dome=new T.Mesh(new T.SphereGeometry(450,96,64),new T.MeshBasicMaterial({
    map:sky,side:T.FrontSide,fog:false,toneMapped:false,depthWrite:false
  }));
  dome.geometry.scale(-1,1,1);
  const uv=dome.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++) {
    const a=uv.getY(i)-.5;
    uv.setY(i,.45+(a>0?.55:.45)*Math.tanh(a*3));
  }
  dome.rotation.y=Math.PI+.32;
  dome.renderOrder=-1;
  dome.onBeforeRender=(_,__,cam)=>{dome.position.copy(cam.position);dome.updateMatrixWorld()};
  scene.add(dome);
  const reflection=texture("sky");
  reflection.mapping=T.EquirectangularReflectionMapping;
  glass.envMap=reflection;
  glass.envMapIntensity=1.6;
  glass.opacity=.39;
  glass.metalness=.7;
  panels.map=texture("panels");
  hull.map=texture("panels");
  hull.map.repeat.set(6,1);
  rock.map=texture("stone");
  scene.fog=new T.FogExp2(0xffdabb,.012);
  const sun=new T.DirectionalLight(0xffce88,4.2);
  sun.position.set(-47,38,-28);
  sun.castShadow=true;
  sun.shadow.autoUpdate=false;
  sun.shadow.needsUpdate=true;
  scene.userData.sun=sun;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-48,right:48,top:40,bottom:-40,near:1,far:140});
  sun.shadow.normalBias=.025;
  sun.shadow.bias=-.00016;
  scene.add(sun,new T.HemisphereLight(0xc6e3ff,0xffd39c,1.16));

  const grass=texture("grass"),stone=texture("stone");
  function ground(x,z,w,h,map,y=0) {
    const geo=new T.PlaneGeometry(w,h);
    const uv=geo.attributes.uv;
    const size=map===grass?6:3.4;
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*w/size,uv.getY(i)*h/size);
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({map,roughness:1}));
    m.rotation.x=-Math.PI/2;
    m.position.set(x,y,z);
    m.receiveShadow=true;
    scene.add(m);
  }
  ground(0,-45,240,144,grass);
  ground(0,95,240,80,grass);
  for(let z=-24;z<=24;z+=12) ground(0,z,78,1.85,stone,.012);
  for(let x=-36;x<=36;x+=12) ground(x,0,1.85,50,stone,.016);
  ground(-38,-5,4,1.9,stone,.014);
  const river=new T.Mesh(new T.PlaneGeometry(250,32),new T.ShaderMaterial({
    uniforms:{time:{value:0},sky:{value:sky}},
    vertexShader:`varying vec3 pos;
    void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader:`uniform sampler2D sky;uniform float time;varying vec3 pos;
    void main(){
      vec2 p=pos.xz;
      float a=sin(4.*p.y+time*1.2+sin(1.6*p.x+time))*.045+sin(15.*p.y-2.*time+sin(p.x*3.))*.019;
      vec3 r=reflect(normalize(pos-cameraPosition),normalize(vec3(.015*cos(p.x*3.+time),1.,a)));
      vec3 c=texture2D(sky,vec2(.55+atan(r.z,r.x)/6.283,.5+asin(r.y)/3.142)).rgb;
      gl_FragColor=vec4(mix(vec3(.012,.24,.29),c,.68-r.y*.5),1.);
      #include <colorspace_fragment>
    }`
  }));
  river.position.set(0,-.28,41);
  river.rotation.x=-Math.PI/2;
  scene.add(river);
  let seed=871;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const p=new Parts(),put=p.put.bind(p);
  for(let i=0;i<390;i++) {
    const a=rand()*tau,r=52+rand()*50;
    const x=r*Math.cos(a),z=r*Math.sin(a);
    if(z>24 && z<60 || x< -38 && x> -59 && Math.abs(z)<27) continue;
    const h=.7+rand()**3*5;
    put("rock",i%3?0x657447:0x75655b,x,-h*.5,z,5+rand()*10,h,6,0,a,.04);
  }
  for(let i=0;i<530;i++) {
    const x=rand()*146-73,z=i%2?27:55;
    const r=.25+rand()*.68;
    put("rock",i%3?0x897661:0x5f6157,x,-.25,z+rand()-.5,r,r*.65,r*.95,rand(),x);
  }
  for(let i=0;i<360;i++) {
    const x=rand()*130-65,z=rand()*145-70;
    if(Math.abs(x)<49 && z>-27 || z>25 && z<56) continue;
    const h=1+rand()*4;
    put("pipe",0x593c2a,x,h*.35,z,.12,h*.7,.12);
    for(let j=0;j<4;j++) put("cone",j%2?0x245d42:0x437441,x,h*(.44+j*.145),z,h*(.33-j*.055),h*.64,h*(.33-j*.055),0,j);
  }
  p.build(scene);
  // Grass tufts, flowers and the native blue umbrellas in drifts beside paths.
  for(let i=0;i<14000;i++) {
    const x=rand()*90-45,z=rand()*56-30;
    const dx=Math.abs(x-12*Math.round(x/12)),dz=Math.abs(z-12*Math.round(z/12));
    if(x< -36 && Math.abs(z+5)<5 || dx<.97 || dz<.97 || dx>2 && dz>2) continue;
    const h=.08+rand()*.31;
    put("cone",i%2?0x86a633:0x637828,x,h*.46,z,.05,h,.055,.26,x,.22);
    if(rand()>.15+.09*Math.sin(x+z)) continue;
    const blue=i%11===0;
    put("cone",0x668047,x,h*.52,z,.015,h,.015);
    put("rock",blue?0x69cafa:i%5?0xffbf28:0xfffbea,x,h,z,blue?.13:.049,blue?.046:.03,blue?.13:.049,.15);
  }
  p.build(scene);
  for(const m of scene.children) if(m.isInstancedMesh && m.count>1000) m.castShadow=false;
  const lamps=new Parts();
  for(let x=-36;x<=36;x+=12) for(let z=-24;z<=24;z+=12) {
    lamps.put("pipe",0x25424a,x+1.1,.32,z+1.1,.075,.64,.075);
    lamps.put("pipe",-0xffeab4,x+1.1,.69,z+1.1,.071,.14,.071);
    lamps.put("pipe",0x324655,x+1.1,.78,z+1.1,.093,.045,.093);
  }
  lamps.build(scene);
  return river.material.uniforms.time;
}
