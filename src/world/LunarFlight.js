import * as T from "three";
import { Construction } from "../build/Construction.js";
import { sites,plans,moonBase,placement,construct,dismantle } from "../sim/Moon.js";
import { deposits,goods } from "../sim/Campaign.js";
import { moonscape,facility,surfaceY,sunlight } from "./MoonTerrain.js";
import { exhaust } from "../player/DroneDrive.js";
import { v,rig,drum,graphite,cyan,parkedY,cradleY,lockY } from "./DropBay.js";
import "./lunar.css";

const keys=Object.keys(plans);
const smooth=T.MathUtils.smoothstep;
const mix=T.MathUtils.lerp;
const altitude=620,rest=1.52;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const label=(c,i)=>c.material(i).toUpperCase();
const initialPose=()=>({x:0,z:6,y:1.9,yaw:0,pitch:-.13});
const approach=(t,a,b)=>smooth(t,a,b);

export class LunarFlight {
  constructor(c,input,sound,scene,camera,checkpoint) {
    Object.assign(this,{c,input,sound,scene,camera,checkpoint});
    this.hud=document.createElement("div");
    this.hud.id="lunar";
    this.hud.innerHTML='<div class="location"></div><div class="payload"></div><div class="aim"></div><div class="markers"></div><div class="instruction"></div><div class="palette"></div>';
    document.body.append(this.hud);
    this.ui=name=>this.hud.querySelector("."+name);
    this.ray=new T.Raycaster();
    this.ray.firstHitOnly=true;
    this.models=new Map();
    this.ghostMaterial=new T.MeshBasicMaterial({transparent:true,opacity:.51,depthWrite:false});
    this.velocity=v();
    this.zoom=5.6;
  }
  get state(){return this.c.state}
  get active(){
    const s=this.state;
    return s.site===2 && !!(s.flight || ["base","land"].includes(s.job?.id));
  }
  get landed(){return this.active && this.state.flight?.phase==="surface"}
  get pose(){return this.state.flight.pose}
  get list(){return moonBase(this.state).buildings}

  // Persist the actual launch bay in case a station has multiple landers.
  prepare(job) {
    const p=this.c.player.group.position;
    const bays=this.c.built.filter(m=>m.userData.defId==="lander");
    const bay=bays.sort((a,b)=>a.position.distanceToSquared(p)-b.position.distanceToSquared(p))[0];
    const local=bay.worldToLocal(p.clone());
    job.bay=bay.position.toArray();
    job.origin=local.toArray();
    job.heading=this.c.player.group.rotation.y-bay.rotation.y;
    job.side=local.x<0?-1:1;
    this.input.keys.clear();
    this.c.player.velocity.setScalar(0);
  }

  init() {
    const root=this.root=new T.Group();
    this.scene.add(root);
    const floor=this.floor=new T.Group();
    floor.position.y=-altitude;
    root.add(floor);
    this.ground=moonscape(floor);
    const key=this.sun=new T.DirectionalLight(0xfff5eb,5.1);
    key.castShadow=true;
    key.shadow.mapSize.set(2048,2048);
    key.shadow.normalBias=.02;
    key.shadow.bias=-.00015;
    Object.assign(key.shadow.camera,{left:-33,right:33,bottom:-33,top:33,near:1,far:180});
    key.shadow.camera.updateProjectionMatrix();
    floor.add(key,key.target,new T.HemisphereLight(0xbcccf4,0xb6a69e,.46));
    this.lamp=new T.PointLight(0xc3eeff,18,8);
    root.add(this.lamp);
    this.bot=new T.Group();
    floor.add(this.bot);
    this.hover=new T.Group();
    this.jets=exhaust(2);
    this.jets.name="Lunar lift";
    this.hover.add(this.jets);
    for(const x of [-.27,.27]){
      drum(this.hover,.108,.084,.17,graphite,x,-.463,.15);
      drum(this.hover,.065,.065,.016,cyan,x,-.552,.15,true);
    }
    this.slice=new T.Matrix4();
    this.clock=0;
    this.stand=new T.Group();
    floor.add(this.stand);
    this.weld=new Construction(this.scene,this.c.player,this.stand);
    this.sky=this.scene.getObjectByName("Skybox").material.uniforms;
    this.sunDirection=v();
    const motes=new T.BufferGeometry();
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d"),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,"#ffffff");gradient.addColorStop(1,"#ffffff00");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
    this.plume=new T.Points(motes,new T.PointsMaterial({color:0xc7c5c0,transparent:true,size:1.36,depthWrite:false,map:new T.CanvasTexture(canvas)}));
    motes.setAttribute("position",new T.BufferAttribute(new Float32Array(850*3),3));
    this.plume.frustumCulled=false;
    floor.add(this.plume);
  }
  enter() {
    if(!this.root) this.init();
    const trip=this.state.flight??this.state.job;
    const bays=this.c.built.filter(m=>m.userData.defId==="lander");
    this.bay=bays.find(m=>trip.bay && m.position.equals(v(...trip.bay)))??bays[0];
    this.ship=this.bay.getObjectByName("Descent stage");
    if(this.state.flight && (!trip.phase || this.landed)){
      this.ship.position.y=rest-altitude-.69;
      rig(this.bay,0,0,1,1,0,1);
    }
    this.root.position.copy(this.bay.position);
    this.root.quaternion.copy(this.bay.quaternion);
    this.fov=this.camera.fov;
    this.root.visible=true;
    this.root.updateMatrixWorld(true);
    this.bot.add(this.c.player.motion.body);
    this.c.player.motion.body.add(this.hover);
    this.c.player.motion.reset();
    this.c.player.group.visible=false;
    this.c.player.velocity.setScalar(0);
    this.velocity.setScalar(0);
    this.sound.torch(0);
    this.sound.thrust(0);
    this.input.keys.clear();
    this.select(null);
    this.sync();
    document.body.classList.add("lunar");
  }
  leave() {
    this.camera.fov=this.fov;
    this.camera.updateProjectionMatrix();
    this.root.visible=false;
    this.ship.position.set(0,parkedY,0);
    this.ship.rotation.set(0,0,0);
    rig(this.bay,0,0,0,0,0);
    const player=this.c.player;
    player.motion.body.remove(this.hover);
    player.group.add(player.motion.body);
    player.motion.reset();
    this.bay.updateMatrixWorld(true);
    this.bay=null;
    this.sound.burn(0);
    this.input.keys.clear();
    document.body.classList.remove("lunar");
    this.c.surface("return");
    this.checkpoint();
  }
  model(id) {
    if(!this.models.has(id)) this.models.set(id,facility(id));
    return this.models.get(id).clone();
  }
  sync() {
    this.weld.cancel();
    this.stand.clear();
    for(const b of this.list){
      const mesh=this.model(b.id);
      mesh.position.set(b.x,surfaceY(b.x,b.z),b.z);
      mesh.rotation.y=b.yaw;
      mesh.record=b;
      this.stand.add(mesh);
    }
    this.stand.updateMatrixWorld(true);
  }
  select(id) {
    this.mode=id;
    this.angle=0;
    this.candidate=null;
    if(this.ghost) this.floor.remove(this.ghost);
    this.ghost=null;
    if(plans[id]) {
      this.pose.pitch=Math.min(this.pose.pitch,-.25);
      const ghost=this.ghost=this.model(id);
      ghost.traverse(m=>{if(m.isMesh){m.material=this.ghostMaterial;m.castShadow=false;}});
      this.floor.add(ghost);
    }
    this.ui("palette").innerHTML=keys.map((k,i)=>
      '<span class="'+(k===id?"current":"")+'"><b>'+(i+1)+'</b> '+plans[k].name+'</span>').join("");
  }
  look(yaw,pitch) {
    if(!this.landed) return;
    const p=this.pose;
    p.yaw+=yaw;
    p.pitch=T.MathUtils.clamp(p.pitch+pitch,-1.38,1.17);
  }
  wheel(delta) {
    if(!this.landed) return;
    if(this.ghost) this.angle+=Math.sign(delta)*Math.PI/4;
    else this.zoom=T.MathUtils.clamp(this.zoom+delta*.003,2.4,10);
  }
  key(code,action) {
    if(!this.landed) return;
    if(code==="Escape") return this.select(null);
    if(action==="view") this.pose.first=!this.pose.first;
    else if(action==="reset") Object.assign(this.pose,initialPose());
    else if(action==="build") this.select(this.mode?null:this.state.flight.kit?"lab":"solar");
    else if(action==="edit") this.select(this.mode==="remove"?null:"remove");
    else if(/^(Digit|Numpad)[1-4]$/.test(code)) this.select(keys[Number(code.at(-1))-1]);
    else if(action==="interact") this.act();
    else if(action) this.input.keys.add(code);
  }
  act() {
    if(!this.landed) return;
    const f=this.state.flight,b=this.candidate;
    if(this.mode) {
      if(!b || b.reason) return this.sound.play("blocked");
      const success=this.mode==="remove"?dismantle(this.c,b):
        construct(this.c,this.mode,b.x,b.z,this.angle);
      if(!success) return this.sound.play("blocked");
      this.sound.play(this.mode==="remove"?"delete":"build");
      this.sync();
      if(this.mode!=="remove") this.weld.start(this.stand.children.at(-1),null,this.bot.getWorldPosition(v()));
      this.select(null);
    } else if(this.near==="ship") {
      this.weld.cancel();
      this.sound.torch(0);
      f.phase="return";
      f.elapsed=0;
      f.depart={...f.pose};
      this.input.keys.clear();
      this.sound.thrust(0);
      this.sound.play("hatch");
    } else if(this.near!=null) {
      const drill=typeof this.near==="object"?this.near:null;
      if(drill && drill.stock<10) return this.sound.play("blocked");
      this.c.surface("move",drill?drill.sector:this.near);
      if(!this.c.surface("extract")) return this.sound.play("blocked");
      if(drill) drill.stock-=10;
      this.sound.play("build");
    } else return;
    this.checkpoint();
  }
  // Camera and vehicle share the bay's coordinate frame, including branches.
  cameraAt(eye,target) {
    this.lamp.position.copy(eye);
    this.camera.position.copy(eye.applyMatrix4(this.root.matrixWorld));
    this.camera.lookAt(target.applyMatrix4(this.root.matrixWorld));
    this.camera.updateMatrixWorld();
  }
  dust(t,power) {
    this.plume.visible=power>.001;
    if(!this.plume.visible) return;
    const points=this.plume.geometry.attributes.position;
    for(let i=0;i<points.count;i++){
      const u=(t*.85+i*.618034)%1,a=i*13.1354,r=1+u*(3+i%8);
      points.setXYZ(i,r*Math.sin(a),.08+u*(1-u)*(2+i%5),r*Math.cos(a));
    }
    points.needsUpdate=true;
    this.plume.material.opacity=power*.13;
  }
  lift(dt,power) {
    this.hover.visible=power>0;
    if(!this.hover.visible)return;
    this.clock+=dt;
    const slices=this.jets.count/2;
    for(let i=0;i<this.jets.count;i++){
      const t=(i%slices)/slices;
      const pulse=1+.065*Math.sin(this.clock*33+i);
      const x=i<slices?-.27:.27;
      this.slice.makeScale((.226-.13*t)*pulse,power*.62*(1-t)**1.6,1);
      this.slice.setPosition(x,-.553-.63*t*power*pulse,.15);
      this.jets.setMatrixAt(i,this.slice);
    }
    this.jets.instanceMatrix.needsUpdate=true;
  }
  transit(dt) {
    const f=this.state.flight,trip=f??this.state.job;
    const back=f?.phase==="return";
    if(f) f.elapsed+=dt;
    const t=!f?trip.seconds-trip.left:back?22-f.elapsed*1.45:7+f.elapsed;
    const s=trip.side??1;
    const ramp=(a,b)=>approach(t,a,b);
    const clamped=ramp(0,2.35);
    const inner=ramp(2.5,3.4)-ramp(5.35,6.15),outer=ramp(6.25,7.35)-ramp(9.1,10.1);
    const fall=ramp(3.45,5.3),clear=ramp(7.4,9.7);
    // Smooth acceleration out of the lock, then brake above the regolith.
    const u=T.MathUtils.clamp((t-9.7)/10.3,0,1);
    const descent=1-(1-u)**3*(1+3*u);
    const y=mix(mix(mix(parkedY,lockY,fall),-15.29,clear),rest-altitude,descent);
    const height=y+altitude-rest;
    const legs=ramp(14.2,17.5);
    const jet=(ramp(8.9,10.2)*.46+ramp(13.2,17.3)*.91)*(1-ramp(19.45,20.1));
    // Kneel after KIT has lifted off the roof cradle. The piston stroke
    // shortens by exactly the drop in hull height, keeping pads planted.
    const kneel=ramp(20.84,22);
    this.ship.position.y=y-.69*kneel;
    rig(this.bay,inner,outer,ramp(2.3,3.25),legs,jet*(1+.085*Math.sin(t*34)),kneel);
    this.sound.burn(jet*.68);
    for(const stamp of [2.35,3.42,5.4,6.24,7.38,19.97]) {
      if((this.lastT-stamp)*(t-stamp)<=0 && this.lastT!==t) this.sound.play("hatch");
    }
    this.lastT=t;
    this.dust(t,jet*(1-smooth(height,0,18)));
    this.setLens(ramp(14,20));
    const release=ramp(20,22);
    this.lift(dt,1-ramp(1.98,2.34)+ramp(20,20.36));
    const destination=back?f.depart:initialPose();
    const start=v(...(trip.origin??[s*2,-.4,0]));
    // Rise beside the hull, traverse above the cradle, then settle vertically.
    const approachPos=start.lerp(v(s*2.41,.48,0),ramp(0,.62))
      .lerp(v(s*2.41,2.94,0),ramp(.42,1.19))
      .lerp(v(0,2.94,0),ramp(1.08,1.94))
      .lerp(v(0,y+cradleY,0),ramp(1.94,2.35));
    this.bot.position.copy(approachPos);
    this.bot.position.y+=altitude;
    // Clear the rails before moving sideways, including on the reverse trip.
    const away=ramp(20.42,22);
    this.bot.position.y+=.85*ramp(20,20.55);
    this.bot.position.x+=destination.x*away;
    this.bot.position.z+=destination.z*away;
    this.bot.position.y=mix(this.bot.position.y,destination.y,ramp(21.12,22));
    this.bot.rotation.y=mix((trip.heading??0)*(1-clamped),destination.yaw,release);
    this.bot.visible=true;
    this.c.player.motion.update(dt,0,{forward:0,up:0,strafe:0});
    const swing=ramp(8.65,11.7);
    const reveal=ramp(7.4,8.7)*(1-ramp(9.4,11.75));
    const radius=mix(3.48,2.92,ramp(2.5,3.43))+swing*5.8+3*ramp(8.3,9.5)*(1-swing);
    const angle=s*Math.PI*.755*(1-swing);
    const onboard=1-ramp(5.42,7.4);
    const eye=v(Math.sin(angle)*radius,y+.22+2.75*onboard+3.4*swing+3*Math.sin(Math.PI*u),Math.cos(angle)*radius);
    eye.y-=6.4*reveal;
    const target=v(0,y+1.54+.91*onboard-3.1*Math.sin(Math.PI*u),0);
    target.lerp(v(this.bot.position.x,this.bot.position.y-altitude,this.bot.position.z),1-clamped);
    const end=destination.first?this.focus(destination):this.follow(destination);
    eye.lerp(end,release);
    target.lerp(end.add(v(0,0,-4).applyEuler(new T.Euler(destination.pitch,destination.yaw,0,"YXZ"))),release);
    this.cameraAt(eye,target);
    this.lamp.intensity=22*(1-swing)+3;
    const phase=t<2.4?"Securing KIT":t<3.45?"Releasing dock clamps":t<5.35?"Lowering into lock":
      t<7.4?"Cycling pressure doors":t<10?"Clearing station":t<15?"Powered descent":t<20?"Landing burn":"Releasing KIT";
    this.ui("location").innerHTML="<b>LUNA &nbsp; / &nbsp; "+(back?"ASCENT":"DESCENT")+"</b><br>"+
      (back?(t>20?"Securing KIT":t>9?"Returning to station":t>3?"Cycling pressure doors":"Returning KIT to bay"):phase);
    this.ui("payload").textContent=Math.max(0,height).toFixed(1)+" m above pad";
    if(f && !back && t>=22) {
      f.phase="surface";
      f.pose=initialPose();
      this.checkpoint();
    }
    if(back && t<=0) this.leave();
  }
  focus(p) {
    return v(p.x,p.y-altitude,p.z);
  }
  follow(p) {
    const arm=v(1.34,.42,this.zoom).applyEuler(new T.Euler(p.pitch,p.yaw,0,"YXZ"));
    const eye=this.focus(p).add(arm);
    eye.y=Math.max(eye.y,surfaceY(eye.x,eye.z)-altitude+.43);
    return eye;
  }
  setLens(amount){
    const fov=mix(this.fov,56,amount);
    if(this.camera.fov===fov) return;
    this.camera.fov=fov;
    this.camera.updateProjectionMatrix();
  }
  fly(dt) {
    this.setLens(1);
    const p=this.pose,intent=this.input.intent;
    this.look(intent.yaw*dt*1.7,intent.pitch*dt*1.7);
    const wish=v(intent.strafe,intent.up,-intent.forward).applyAxisAngle(v(0,1,0),p.yaw).clampLength(0,1);
    this.velocity.lerp(wish.multiplyScalar(7),1-Math.exp(-7*dt));
    p.x+=this.velocity.x*dt; p.z+=this.velocity.z*dt; p.y+=this.velocity.y*dt;
    const push=(x,z,r)=>{
      const d=Math.hypot(p.x-x,p.z-z);
      if(d<r){p.x=x+(p.x-x)*r/(d||1);p.z=z+(d?(p.z-z)*r/d:r);}
    };
    if(p.y<4.5) push(0,0,2.5);
    for(const b of this.list) if(p.y<plans[b.id].height+.65) push(b.x,b.z,plans[b.id].radius+.48);
    const edge=Math.max(1,Math.hypot(p.x,p.z)/46);
    p.x/=edge;p.z/=edge;
    p.y=T.MathUtils.clamp(p.y,surfaceY(p.x,p.z)+.82,14);
    this.bot.position.set(p.x,p.y,p.z);
    this.bot.rotation.y=p.yaw;
    this.c.player.motion.update(dt,p.yaw,intent);
    this.lift(dt,.86+intent.up*.45);
    this.weld.update(dt);
    this.weld.pose();
    this.sound.torch(this.weld.welding?1:0);
    this.sound.thrust(this.c.player.thrust);
    const focus=this.focus(p);
    const eye=this.follow(p);
    const look=v(0,0,-1).applyEuler(new T.Euler(p.pitch,p.yaw,0,"YXZ"));
    if(!p.first) {
      const arm=eye.clone().sub(focus);
      this.ray.set(focus.clone().applyMatrix4(this.root.matrixWorld),arm.clone().normalize().applyQuaternion(this.root.quaternion));
      this.ray.far=arm.length();
      const hit=this.ray.intersectObjects([this.ship,this.stand],true)[0];
      if(hit) eye.copy(focus).add(arm.setLength(Math.max(.05,hit.distance-.2)));
    }
    if(p.first) eye.copy(focus);
    this.bot.visible=eye.distanceTo(focus)>.9;
    this.cameraAt(eye,eye.clone().addScaledVector(look,10));
    this.lamp.intensity=4;
    const idx=nearest(this.list,p);
    const local=sites.map((a,i)=>({...a,i})).sort((a,b)=>distance(a,p)-distance(b,p))[0];
    this.near=null;
    const key="["+this.input.label("interact")+"] ";
    const lab=this.state.flight.kit;
    let hint=lab?"Build the field lab from your cargo":"Fly to an orange flag to collect samples";
    let detail="["+this.input.label("build")+"] Build   ·   ["+this.input.label("edit")+"] Remove   ·   ["+this.input.label("view")+"] View";
    const nearby=this.list[idx];
    if(p.y<5 && distance(p,{x:0,z:0})<5) {
      this.near="ship";hint=key+"Mount lander and return to orbit";
    } else if(p.y<5 && distance(p,local)<3.7) {
      this.near=local.i;
      hint=this.c.free()<10?"Hold full · return to the lander":key+"Collect 10 kg "+this.c.material(local.i);
    } else if(nearby && distance(p,nearby)<plans[nearby.id].radius+2 && p.y<6) {
      hint=plans[nearby.id].name;
      if(nearby.id==="drill"){
        this.near=nearby;
        hint+=nearby.powered?" · "+Math.floor(nearby.stock)+" / 40 kg "+this.c.material(nearby.sector):" · Needs solar power";
        if(nearby.stock>=10) hint+=this.c.free()>=10?" · "+key+"Collect 10 kg":" · Hold full";
      }
      if(nearby.id==="relay") hint+=!nearby.powered?" · Needs solar power":this.state.flags.lunar?" · Transmitting":" · Needs field lab";
    }
    this.candidate=null;
    if(this.mode==="remove") {
      this.ray.setFromCamera({x:0,y:0},this.camera);this.ray.far=13;
      let target=this.ray.intersectObject(this.stand,true)[0]?.object;
      while(target && !target.record) target=target.parent;
      this.candidate=target?.record;
      hint=!target?"Aim at a facility":this.candidate.id==="lab"?"Field lab required for transmission":
        "Remove "+plans[this.candidate.id].name+" · "+key+"or click";
      detail="Esc to cancel · Stored extractor output is lost";
    } else if(this.ghost) {
      const id=this.mode,plan=plans[id];
      this.ray.setFromCamera({x:0,y:0},this.camera);this.ray.far=25;
      const hit=this.ray.intersectObject(this.ground)[0];
      const at=hit?this.floor.worldToLocal(hit.point):v(p.x,0,p.z).addScaledVector(look,6);
      const x=Math.round(at.x),z=Math.round(at.z);
      let reason=placement(this.c,id,x,z);
      if(Math.hypot(x-p.x,z-p.z)<plan.radius+.65) reason="Move clear of the site";
      if(Math.hypot(x-p.x,z-p.z)>13) reason="Move closer";
      if(!hit) reason="Aim at nearby ground";
      this.ghost.visible=!!hit;
      this.candidate={x,z,reason};
      this.ghost.position.set(x,surfaceY(x,z),z);
      this.ghost.rotation.y=this.angle;
      this.ghostMaterial.color.setHex(reason?0xff513f:0x56fadb);
      hint=plan.name+" · "+(reason||key+"or click to build");
      detail=(id==="lab"?"Packed kit":goods(plan.cost))+" · "+plan.help+" · Wheel rotates";
    }
    this.ui("location").innerHTML="<b>LUNA &nbsp; / &nbsp; SHACKLETON</b><br>"+this.list.length+" facilities · "+
      this.list.filter(b=>b.id==="solar").length*2+" power slots";
    this.ui("payload").innerHTML="<b>LANDER &nbsp; "+(this.c.capacity()-this.c.free())+" / "+this.c.capacity()+" KG</b><br>"+
      (goods(this.state.flight.cargo)||(lab?"Field lab kit":"Empty hold"));
    this.ui("instruction").innerHTML=hint+"<small>"+detail+"</small>";
    this.markers(p);
  }
  markers(p) {
    const entries=[{x:0,z:0},...sites];
    this.ui("markers").innerHTML=entries.map((a,i)=>{
      const d=distance(a,p);
      if(d<3) return "";
      const pos=v(a.x,i?3.35:5,a.z).applyMatrix4(this.floor.matrixWorld).project(this.camera);
      const name=i?label(this.c,i-1):"LANDER";
      if(pos.z>1 || Math.abs(pos.x)>.84 || Math.abs(pos.y)>.88) {
        if(i) return "";
        const right=(a.x-p.x)*Math.cos(p.yaw)-(a.z-p.z)*Math.sin(p.yaw)>0;
        return '<span style="top:46%;left:'+(right?89:11)+'%">'+(right?"LANDER ›":"‹ LANDER")+' · '+Math.round(d)+' m</span>';
      }
      return '<span style="left:'+(50+pos.x*50)+'%;top:'+(50-pos.y*50)+'%" title="'+(i?deposits[2][i-1]:"")+'">'+name+' · '+Math.round(d)+' m</span>';
    }).join("");
  }
  render(renderer,dt,moon) {
    if(!this.bay) this.enter();
    const f=this.state.flight;
    if(f && !f.phase) { f.phase="surface";f.pose=initialPose(); }
    this.hud.classList.toggle("piloting",!!this.landed);
    if(this.landed) this.fly(dt);
    else this.transit(dt);
    if(!this.bay) return;
    const pos=this.bot.position;
    this.sun.target.position.copy(pos);
    this.sun.position.copy(pos).add(sunlight);
    // The orbital disc and dawn cycle would intersect the landing site.
    const masked=this.scene.children.filter(m=>m.visible && (m===moon || m.isHemisphereLight || m.isDirectionalLight));
    for(const m of masked) m.visible=false;
    // Keep the orbital sky, aligning its solar disc with the surface shadows.
    const orbitSun=this.sky.sunDir.value;
    this.sky.sunDir.value=this.sunDirection.copy(sunlight).normalize().applyQuaternion(this.root.quaternion);
    try {
      renderer.render(this.scene,this.camera);
    } finally {
      this.sky.sunDir.value=orbitSun;
      for(const m of masked) m.visible=true;
    }
  }
}

function nearest(list,p) {
  let index=-1;
  list.forEach((b,i)=>{if(index<0 || distance(p,b)<distance(p,list[index])) index=i;});
  return index;
}
