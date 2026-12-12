import * as T from "three";
import {Parts,tau} from "./Valley.js";
import {buildings} from "../sim/Lumen.js";

const white=0xeee6d6, dark=0x253747, trim=0x42666b, amber=0xe78a28, light=-0xffe1a1;
const signs=new Map();
function sign(title) {
  if(!signs.has(title)) {
    const canvas=document.createElement("canvas");
    canvas.width=512;canvas.height=96;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#163743";ctx.fillRect(0,0,512,96);
    ctx.fillStyle="#ffb449";ctx.fillRect(0,0,10,96);
    ctx.fillStyle="#eeffff";ctx.textAlign="center";ctx.font="bold 45px system-ui";
    ctx.fillText(title.toUpperCase(),256,64,474);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    signs.set(title,new T.MeshBasicMaterial({map,toneMapped:false}));
  }
  return new T.Mesh(new T.PlaneGeometry(2.1,.395),signs.get(title));
}

const displays=new Map();
function monitor(id) {
  if(!displays.has(id)) {
    const canvas=document.createElement("canvas");
    canvas.width=768;canvas.height=272;
    const g=canvas.getContext("2d");
    g.fillStyle="#072336";g.fillRect(0,0,768,272);
    g.strokeStyle="#19485c";
    for(let i=0;i<768;i+=32) {
      g.strokeRect(i,0,32,272);
      g.strokeRect(0,i,768,32);
    }
    g.font="bold 28px monospace";g.fillStyle="#ffc37b";
    g.fillText("THREAD   /   "+buildings[id][0].toUpperCase(),26,44);
    g.fillStyle="#99fded";
    if(id==="nursery") {
      g.fillText("DOT   •   07",50,233);
      for(const x of [97,171]) g.fillRect(x,99,12,23);
      g.beginPath();g.arc(140,128,42,.15,Math.PI-.15);
      g.lineWidth=7;g.strokeStyle=g.fillStyle;g.stroke();
    } else {
      g.fillText(({home:"12 BEDS",pump:"24 PEOPLE",farm:"12 PEOPLE",clinic:"CARE",hall:"COUNCIL",school:"80 LANGUAGES"})[id],28,148);
    }
    g.strokeStyle="#7efddd";g.lineWidth=4;
    for(let j=0;j<2;j++) {
      g.beginPath();
      for(let i=0;i<440;i++) g.lineTo(289+i,100+85*j+Math.sin(i*.063+j)*Math.sin(i*.017)*31);
      g.stroke();
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    displays.set(id,new T.MeshBasicMaterial({map,toneMapped:false}));
  }
  const m=new T.Mesh(new T.PlaneGeometry(1.72,.61),displays.get(id));
  m.position.set(0,1.73,-3.145);
  return m;
}

export const plotCenter=i=>[(i%6-2.5)*12,(Math.floor(i/6)-1.5)*12];

export function plotModel(index,id) {
  const root=new T.Group();
  const [x,z]=plotCenter(index);
  root.position.set(x,0,z);
  const p=new Parts(),put=p.put.bind(p);
  const box=(...args)=>put("box",...args);
  const post=(color,x,y,z,r,h)=>put("pipe",color,x,y,z,r,h,r);
  const name=sign(id?buildings[id][0]:"Plot "+String(index+1).padStart(2,"0"));
  root.add(name);
  if(!id) {
    name.scale.setScalar(.5);
    name.position.set(0,.82,4.05);
    post(trim,0,.39,4,.042,.78);
    for(const a of [-1,1]) for(const b of [-1,1]) {
      post(dark,a*3,.14,b*3,.08,.32);
      post(-0x83efe6,a*3,.33,b*3,.07,.065);
    }
    p.build(root);
    return root;
  }
  const accent={clinic:0xb94136,school:0xed9b30,nursery:0xffbc52,home:0x437d95,hall:0x45816e,pump:0x358e9e}[id]||trim;
  if(id==="solar") {
    name.position.set(0,1.12,3.42);
    for(const side of [-1,1]) for(const row of [-1,1]) {
      const x=side*2,z=row*1.85;
      post(dark,x,.67,z,.14,1.34);
      post(white,x,.14,z,.38,.25);
      box(trim,x,1.38,z,3.88,.18,3.2,.36);
      for(let i=0;i<8;i++) for(let j=0;j<6;j++) {
        const dz=(j-2.5)*.52;
        box((i+j)%3?0x173f79:0x224c8c,x+(i-3.5)*.48,1.48-dz*Math.sin(.36),z+dz*Math.cos(.36),.462,.05,.5,.36);
      }
    }
  } else {
    post(0x7f7567,0,.03,0,4.08,.12);
    post(0xc9b79b,0,.097,0,3.86,.028);
    const greenhouse=id==="farm";
    for(const [y,h,r,color] of [[.28,.38,4.02,trim],[.69,.49,4,white],[.99,.12,4.02,accent],
      [1.61,1.14,4,"glass"],[2.36,.39,4,white],[2.6,.13,4.04,trim]]) {
      put("wall",color,0,y,0,r,h,r);
    }
    put("cap",greenhouse?"glass":white,0,2.64,0,4,2.3,4);
    for(let i=0;i<20;i++) {
      const a=i*tau/20;
      if(i) box(trim,4*Math.sin(a),1.58,4*Math.cos(a),.088,1.28,.11,0,a);
      if(i%2===0) put("arc",greenhouse?trim:0xb6bbb1,0,2.64,0,4.02,2.32,4.02,0,a);
    }
    for(const s of [-1,1]) {
      box(trim,s*1.11,1.35,3.88,.23,2.7,.48);
      box(amber,s*.965,1.32,4.1,.055,2.42,.045);
      box(light,s*1.118,1.86,4.135,.045,.55,.02);
    }
    box(trim,0,2.64,3.89,2.45,.5,.51);
    box(light,0,2.39,3.84,1.4,.055,.3);
    name.position.set(0,2.65,4.16);
    for(const side of [-1,1]) {
      const x=side*1.82;
      box(trim,x,.32,3.95,1.03,.54,.66);
      box(white,x,.57,3.95,1.11,.12,.73);
      for(let j=0;j<19;j++) {
        const xx=x+Math.sin(j*3.8)*.45,zz=3.94+Math.cos(j*4)*.24;
        put("ball",j%2?0x54952b:0x8aa431,xx,.72,zz,.12,.25,.09,j,j,.48);
        put("ball",j%3?0xffc93a:0xffefe4,xx,.88+.12*Math.cos(j),zz,.093,.066,.096);
      }
      box(white,side*1.27,1.37,3.89,.13,2.67,.35);
      for(let j=0;j<6;j++) box(dark,side*1.27,.29+j*.395,4.073,.055,.055,.026);
    }
    for(let j=0;j<3;j++) box(white,0,.07-j*.012,4.12+j*.34,1.99,.11,.33);
    post(trim,0,4.92,0,.92,.17);
    post(accent,0,5.02,0,.76,.08);
    for(const r of [1.1,2.3]) put("band",light,0,4.45-r*.18,0,r,r,r,Math.PI/2);
    post(accent,0,.119,0,1.6,.012);
    post(0xd9c8a7,0,.13,0,1.45,.01);
    // Service console on the rear wall, with physical switch levers.
    box(trim,0,.69,-2.94,2.16,1.24,.73);
    box(white,0,1.34,-2.9,2.35,.12,.96);
    box(dark,0,1.73,-3.22,1.85,.74,.1);
    const screen=monitor(id);
    root.add(screen);
    for(let j=0;j<8;j++) {
      box(dark,(j-3.5)*.19,1.408,-2.65,.14,.026,.31);
      box(-0x75f6ea,(j-3.5)*.19,1.426,-2.49,.055,.012,.04);
      box(j%3?amber:white,(j-3.5)*.19,1.45,-2.65,.09,.17,.08,.4);
    }
    for(const side of [-1,1]) {
      const x=2.33*side;
      if(id==="farm") {
        box(trim,x,.43,0,1.25,.68,4.5);
        box(0x59372e,x,.79,0,1.13,.08,4.34);
        for(let i=0;i<16;i++) {
          const dx=x+(i%2-.5)*.52,z=(Math.floor(i/2)-3.5)*.53;
          post(0x436c26,dx,1.28,z,.023,1);
          for(let j=0;j<6;j++) {
            put("ball",j%2?0x76ae28:0x3c8030,dx+.14*Math.cos(j),.94+.15*j,z+.15*Math.sin(j),.29,.075,.16,.26,j,.4);
            if(j%2) put("ball",0xe24724,dx+.18*Math.sin(j),.94+.15*j,z+.2*Math.cos(j),.09,.11,.09);
          }
        }
      } else if(id==="pump") {
        for(const z of [-1.45,1.45]) {
          post(white,x,1.36,z,.67,2.54);
          for(const y of [.31,1.89,2.53]) post(trim,x,y,z,.7,.12);
          post(accent,x,2.88,z,.2,.6);
        }
        for(const y of [.6,1,1.4]) put("pipe",y===1?amber:trim,x,y,0,.13,3,.13,Math.PI/2);
      } else if(id==="nursery" || id==="clinic" || id==="home") {
        for(const z of [-1.33,1.33]) {
          const crib=id==="nursery";
          box(trim,x,.42,z,1.23,.56,2.05);
          box(white,x,.79,z,1.2,.19,2);
          box(accent,x,.92,z,1.18,.12,1.32);
          box(white,x,.94,z-.76,.95,.17,.35);
          if(crib) for(const s of [-1,1]) {
            box(white,x+s*.61,1.23,z,.065,.08,2.02);
            for(let j=-5;j<=5;j++) post(white,x+s*.61,.99,z+.18*j,.022,.51);
          }
          if(id==="clinic") {
            post(trim,x+.56,1.3,z-.82,.026,1.97);
            box(-0x9af4dd,x+.56,1.87,z-.82,.4,.32,.07);
          }
        }
      } else {
        for(const z of [-1.65,0,1.65]) {
          box(0xae7141,x,.88,z,1.36,.1,.75);
          for(const dx of [-.54,.54]) post(trim,x+dx,.47,z,.045,.82);
          box(accent,x,.54,z+.56,.65,.13,.45);
          post(dark,x,.32,z+.56,.055,.48);
          box(white,x,.96,z,.5,.05,.38);
        }
      }
    }
    if(id==="hall" || id==="pump") {
      post(dark,0,6,0,.07,2.2);
      for(let i=0;i<3;i++) box(white,0,6.35+i*.26,0,1.5-i*.36,.05,.05);
      post(-0xff6346,0,7.16,0,.06,.14);
    }
  }
  p.build(root);
  return root;
}

// The avatar has a 27 cm shoulder radius. Slide against curved shells
// and keep the passage between furniture and the rear console clear.
export function walkable(plots,x,z) {
  if(x< -38.6 && Math.abs(z+5)<4.4) {
    const d=x+43;
    return Math.abs(z+5)<(d>3.6?.72:1.31) && d> -2.16;
  }
  if(Math.abs(x)>38.6 || Math.abs(z)>25.8) return false;
  const col=Math.floor((x+36)/12),row=Math.floor((z+24)/12);
  if(col<0 || col>=6 || row<0 || row>=4) return true;
  const i=6*row+col,id=plots[i];
  if(!id) return true;
  const [cx,cz]=plotCenter(i),dx=Math.abs(x-cx),dz=z-cz,r=Math.hypot(dx,dz);
  if(id==="solar") return dx>4.18 || Math.abs(dz)>3.68;
  if(dx>1.21 && dx<2.48 && dz>3.38 && dz<4.54) return false;
  if(r>4.39) return true;
  if(r>3.61) return dz>0 && dx<.72;
  return dx<1.32 && dz> -2.16;
}

// The expedition brings a permanent command post, independent of plot costs.
export function outpost(scene) {
  const hub=plotModel(0,"home");
  hub.position.set(-43,0,-5);
  const label=hub.children[0];
  label.material=sign("Landing base").material;
  hub.rotation.y=Math.PI/2;
  scene.add(hub);
  const p=new Parts(),put=p.put.bind(p);
  for(let j=0;j<3;j++) {
    const z=-12-j*4;
    put("pipe",trim,-42,1.7,z,.22,3.4,.22);
    put("box",dark,-42,3.25,z,5,.14,3.9,0,0,.31);
    for(let a=-3;a<=3;a++) for(let b=-3;b<=3;b++)
      put("box",0x23437b,-42+a*.66,3.34+a*.21,z+b*.55,.667,.04,.53,0,0,.31);
  }
  for(let i=0;i<4;i++) {
    const x=-41-(i%2)*2,z=2+Math.floor(i/2)*2;
    put("box",i%2?white:amber,x,.86,z,1.8,1.68,1.8);
    for(const dx of [-.65,.65]) put("box",dark,x+dx,.86,z,.13,1.72,1.85);
  }
  put("pipe",white,-43,6,-5,.1,7,.1);
  for(let i=0;i<4;i++) put("box",dark,-43,9.45-i*.45,-5,.09,.08,i+.8);
  put("ball",-0xff5444,-43,9.6,-5,.11,.12,.11);
  p.build(scene);
}
