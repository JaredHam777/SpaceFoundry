import * as T from "three";
import {buildings,services,shifts,population,nextShift,colonyAction,operate} from "../sim/Lumen.js";
import {landscape} from "./Valley.js";
import {plotModel,plotCenter,walkable,outpost} from "./Habitats.js";
import {neighbors} from "./Neighbors.js";
import "./walk.css";

const spawn=()=>({x:-35,z:2,yaw:.43,pitch:.065});
const ids=Object.keys(buildings);
const inspect={
  solar:"Photovoltaic feed • Connected to the settlement grid",
  pump:"Intake stable • Water for 24 residents",
  farm:"Tomatoes ripening • Food for 12 residents",
  clinic:"All stations ready • Emergency power checked",
  home:"Twelve beds • A lamp in every window",
  nursery:"Dot is watching over the cots",
  school:"Library online • 80 languages",
  hall:"Assembly hall • Local council"
};
const direction=new T.Vector3();
export class Walk {
  constructor(c,input,sound,mission) {
    this.c=c;
    this.input=input;
    this.sound=sound;
    this.mission=mission;
    this.clock=0;
    this.distance=0;
    this.hud=document.createElement("div");
    this.hud.id="on-foot";
    this.hud.innerHTML='<div class="trail header"></div><div class="trail status"></div><div class="marker"></div><div class="trail prompt"></div><div class="tools"></div><div class="cross"></div>';
    document.body.append(this.hud);
    this.tiles=[];
  }
  get base(){return this.c.state.story?.base}
  get active(){return this.c.state.site===5 && this.base && !this.base.orbit}
  get atBase(){return this.pos.x< -38.6 && Math.abs(this.pos.z+5)<4.4}
  get pos(){return this.base.walk??=spawn()}
  init() {
    const scene=this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(69,innerWidth/innerHeight,.055,600);
    this.time=landscape(scene);
    outpost(scene);
    this.lamp=new T.PointLight(0xffbf74,20,7);
    scene.add(this.lamp);
    this.crowd=new T.Group();
    scene.add(this.crowd);
    this.target=new T.Mesh(new T.RingGeometry(4.17,4.24,80),new T.MeshBasicMaterial({color:0x7beaff,side:T.DoubleSide}));
    this.target.rotation.x=-Math.PI/2;
    scene.add(this.target);
  }
  look(yaw,pitch) {
    const p=this.pos;
    p.yaw+=yaw;
    p.pitch=T.MathUtils.clamp(p.pitch+pitch,-1.35,1.35);
  }
  sync() {
    const b=this.base;
    b.plots.forEach((id,i)=>{
      const old=this.tiles[i];
      if(old && old.userData.id===id) return;
      if(old) {
        this.scene.remove(old);
        old.traverse(m=>{if(m.isInstancedMesh) m.dispose();else if(m.isMesh) m.geometry.dispose()});
      }
      this.scene.userData.sun.shadow.needsUpdate=true;
      const tile=this.tiles[i]=plotModel(i,id);
      tile.userData.id=id;
      this.scene.add(tile);
    });
    const crowdKey=[b.year,b.free,b.plots.indexOf("pump")].join();
    if(this.crowdKey!==crowdKey) {
      this.crowdKey=crowdKey;
      this.crowd.traverse(m=>m.material?.dispose());
      this.crowd.clear();
      this.people=neighbors(this.crowd,b);
    }
    if(!walkable(b.plots,this.pos.x,this.pos.z)) {
      const i=this.nearest();
      if(i<0) b.walk=spawn();
      else {
        const [x,z]=plotCenter(i);
        Object.assign(this.pos,{x,z:z+5.3,yaw:0});
      }
    }
  }
  nearest() {
    if(this.atBase) return -1;
    const p=this.pos;
    let best=-1,score=-Infinity;
    for(let i=0;i<24;i++) {
      const [x,z]=plotCenter(i),dx=x-p.x,dz=z-p.z;
      const d=Math.hypot(dx,dz);
      const facing=-(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))/Math.max(.01,d);
      if(d>8 || d>4.4 && facing<.2) continue;
      const value=(d<4.4?20:0)+facing*3-d;
      if(value>score) {score=value;best=i}
    }
    return best;
  }
  console(i) {
    if(i<0) return false;
    const [x,z]=plotCenter(i);
    return Math.hypot(this.pos.x-x,this.pos.z-z-(this.base.plots[i]==="solar"?3.9:-2.13))<2.45;
  }
  notify(text,ok=true) {
    this.note=text;
    this.until=this.clock+3;
    this.sound.play(ok?"build":"blocked");
  }
  interact() {
    const b=this.base,i=this.nearest(),id=b.plots[i],plan=this.mission.plan;
    if(this.atBase) {
      if(this.pos.x> -42) return this.notify("Approach the landing base console",false);
      if(!colonyAction(this.c,"supply")) return this.notify("Supply flight needs a free lander and 10 steel",false);
      return this.notify("6 construction kits delivered");
    }
    if(i<0) return this.notify("Face a nearby plot",false);
    if(this.c.state.job) return this.notify("Wait for the current flight",false);
    if(!id || plan==="remove") {
      if(!colonyAction(this.c,"place",plan,i)) return this.notify(plan==="remove"?"Keep occupied services online":plan==="pump" && i<18?"Pumps need riverbank plots 19–24":"Check power and construction kits",false);
      this.sync();
      return this.notify(!id?buildings[plan][0]+" installed":"Construction kits recovered");
    }
    if(!this.console(i)) return this.notify(id==="solar"?"Approach the array label":"Enter from the river side and approach the rear console",false);
    const task=nextShift(b);
    if(task?.[0]!==id) return this.notify(inspect[id]);
    if(b.year===24 && i!==b.plots.indexOf("pump")) return this.notify("Meet Alma at the marked pump house",false);
    if(!operate(this.c,i)) return this.notify("Need "+services(b).needs.join(", "),false);
    this.notify("✓ "+task[1]);
  }
  key(e,action) {
    const n=Number(e.code.at(-1));
    if(/^(Digit|Numpad)[1-8]$/.test(e.code)) {
      this.mission.plan=ids[n-1];
      this.sound.play("select");
    } else if(action==="edit") this.mission.plan=this.mission.plan==="remove"?"solar":"remove";
    else if(action==="reset") this.base.walk=spawn();
    else if(action==="interact") this.interact();
    else if(action || e.code.startsWith("Shift")) this.input.keys.add(e.code);
  }
  move(dt) {
    const {forward,strafe,pitch,yaw}=this.input.intent,p=this.pos;
    this.look(yaw*dt*1.95,pitch*dt*1.6);
    const speed=this.input.keys.has("ShiftLeft") || this.input.keys.has("ShiftRight")?7:4;
    const step=speed*dt/Math.max(1,Math.hypot(forward,strafe));
    const dx=step*(strafe*Math.cos(p.yaw)-forward*Math.sin(p.yaw));
    const dz=step*(-forward*Math.cos(p.yaw)-strafe*Math.sin(p.yaw));
    const ox=p.x,oz=p.z;
    for(let i=0;i<5;i++) {
      if(walkable(this.base.plots,p.x+dx/5,p.z)) p.x+=dx/5;
      if(walkable(this.base.plots,p.x,p.z+dz/5)) p.z+=dz/5;
    }
    const dist=Math.hypot(ox-p.x,oz-p.z);
    const phase=Math.floor(this.distance/1.52);
    this.distance+=dist;
    if(Math.floor(this.distance/1.52)!==phase && this.sound.ctx && this.sound.effects)
      this.sound.tone(this.sound.fx,phase%2?93:84,this.sound.ctx.currentTime,.095,.06,.01,"triangle");
    this.camera.position.set(p.x,1.69+(dist?.034*Math.sin(this.distance*4.13):0),p.z);
    this.camera.rotation.set(p.pitch,p.yaw,0,"YXZ");
    this.camera.updateMatrixWorld();
  }
  render(renderer,dt) {
    if(!this.scene) this.init();
    this.sync();
    this.clock+=dt;
    this.time.value=this.clock;
    this.camera.aspect=innerWidth/innerHeight;
    this.camera.updateProjectionMatrix();
    this.move(dt);
    this.people(this.clock);
    const i=this.nearest();
    this.target.visible=i>=0;
    this.lamp.visible=this.atBase;
    if(this.atBase) this.lamp.position.set(-43,2.8,-5);
    if(i>=0) {
      const [x,z]=plotCenter(i);
      this.target.position.set(x,.068,z);
      this.lamp.visible=!!this.base.plots[i];
      this.lamp.position.set(x,2.85,z);
    }
    this.display(i);
    renderer.render(this.scene,this.camera);
  }
  display(i) {
    const b=this.base,id=b.plots[i],plan=this.mission.plan;
    const {needs,power}=services(b),task=nextShift(b);
    const key=a=>this.input.label(a);
    const set=(selector,html)=>{
      const el=this.hud.querySelector(selector);
      if(el.dataset.value!==html){el.innerHTML=html;el.dataset.value=html}
    };
    const index=task?b.plots.indexOf(task[0]):-1;
    const goal=!task?"Local control • The night shift":index<0?"Build "+buildings[task[0]][0]+(task[0]==="pump"?" • Plots 19–24":""):
      needs.length && (power<0 || shifts[b.year].at(-1)===task)?"Need "+needs.join(", "):task[1];
    set(".header",`<b>LUMEN &nbsp; / &nbsp; YEAR ${b.year}</b><br>${goal}`);
    set(".status",`<b>${population[b.year]} residents &nbsp; · &nbsp; ${b.kits} kits &nbsp; · &nbsp; ${power} power</b><br>[${key("mission")}] Map & supplies &nbsp; [${key("view")}] Orbit`);
    const marker=this.hud.querySelector(".marker");
    marker.hidden=index<0 || this.console(index);
    if(!marker.hidden) {
      const [x,z]=plotCenter(index);
      const dist=Math.hypot(x-this.pos.x,z-this.pos.z);
      direction.set(x,3.2,z+4).project(this.camera);
      const behind=direction.z>1;
      const offset=behind?(direction.x>0?-1:1):direction.x;
      marker.style.left=50+T.MathUtils.clamp(offset,-.8,.8)*50+"%";
      marker.style.top=behind?"40%":50-T.MathUtils.clamp(direction.y,-.4,.54)*50+"%";
      marker.textContent=(offset<-.8?"◀ ":"")+buildings[task[0]][0]+" • "+Math.round(dist)+" m"+(offset>.8?" ▶":"");
    }
    const action=plan==="remove"?"Reclaim":!id?"Build "+buildings[plan][0]:this.console(i)?
      task?.[0]===id?task[1]:"Inspect "+buildings[id][0]:id==="solar"?"Approach the array label":Math.hypot(this.pos.x-plotCenter(i)[0],this.pos.z-plotCenter(i)[1])<4?"Approach the rear console":"Enter "+buildings[id][0]+" • river side";
    const help=this.atBase?"["+key("interact")+"] Landing base • 6 kits for 10 steel":"Walk to a plot • Shift to run";
    set(".prompt",this.clock<this.until?this.note:i<0?help:`Plot ${i+1} &nbsp; / &nbsp; [${key("interact")}] ${action}`);
    set(".tools",ids.map((v,j)=>`<span class="${v===plan?"chosen":""}">${j+1} &nbsp;${buildings[v][0]} <small>${buildings[v][1]}</small></span>`).join("")+`<span class="${plan==="remove"?"chosen":""}">${key("edit")} &nbsp; Reclaim</span>`);
  }
}
