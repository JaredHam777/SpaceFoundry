import { warpField } from "./Lumen.js";
import * as THREE from "three";
import { Excavation, nearestStone } from "./Excavation.js";
import { sites } from "../sim/Campaign.js";

const v=(...a)=>new THREE.Vector3(...a);
const up=v(0,1,0);
const smooth=t=>THREE.MathUtils.smoothstep(t,0,1);

export class Expeditions {
  constructor(scene,world,campaign,destination) {
    this.scene=scene;
    this.world=world;
    this.c=campaign;
    this.destination=destination;
    this.rock=world.station.asteroid=destination.rock;
    this.ray=new THREE.Raycaster();
    this.beam=new THREE.Mesh(new THREE.CylinderGeometry(.023,.014,1,8),new THREE.MeshBasicMaterial({color:0x59eaff}));
    this.light=new THREE.PointLight(0xffac4d,5,3);
    this.effects=new THREE.Group().add(this.beam,this.light);
    this.effects.visible=false;
    const halo=new THREE.Mesh(new THREE.CylinderGeometry(.08,.046,1,12),
      new THREE.MeshBasicMaterial({color:0x11ceff,transparent:true,opacity:.24,blending:THREE.AdditiveBlending,depthWrite:false}));
    this.beam.add(halo);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d"),g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,"white");
    g.addColorStop(.28,"#ffffffba");
    g.addColorStop(1,"#ffffff00");
    ctx.fillStyle=g;
    ctx.fillRect(0,0,64,64);
    const map=new THREE.CanvasTexture(canvas);
    this.plume=new THREE.Group();
    scene.add(this.plume);
    this.particles=Array.from({length:54},(_,i)=>{
      const dust=i<18;
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,depthWrite:false,
        blending:dust?THREE.NormalBlending:THREE.AdditiveBlending,
        color:dust?0xc7ae94:i%2?0xff942a:0xffffab,toneMapped:false}));
      sprite.visible=false;
      this.plume.add(sprite);
      return {sprite,dust,age:1,velocity:v()};
    });
    scene.add(this.effects);
    this.time=0;
    this.label=document.createElement("div");
    this.label.id="transit";
    this.label.hidden=true;
    this.beacon=document.createElement("div");
    this.beacon.id="ore-beacon";
    this.beacon.hidden=true;
    document.body.append(this.label,this.beacon);
  }
  get travelling() { return this.c.state.job?.target!=null; }

  align(built,dt) {
    const {station}=this.world,s=this.c.state;
    const drill=built.find(m=>m.userData.defId==="auger");
    const lock=station.airlocks[0];
    const origin=drill?.position??lock?.position??v();
    const axis=drill?v(0,0,1).transformDirection(drill.matrixWorld):
      lock?v(lock.outside,0,0).transformDirection(lock.matrixWorld):v(1,0,0);
    let distance=drill?22:29;
    for(const {box} of station.solids) {
      const projected=box.clampPoint(origin.clone().addScaledVector(axis,1000),v()).sub(origin);
      const d=projected.dot(axis);
      if(projected.addScaledVector(axis,-d).length()<14) distance=Math.max(distance,d+16);
    }
    this.rock.position.copy(origin).addScaledVector(axis,distance);
    this.rock.updateMatrixWorld(true);
    if(!drill) return;
    if(this.lastDrill!==drill || this.span!==distance) {
      this.ray.set(origin,axis);
      this.ray.far=Infinity;
      this.depth=(this.ray.intersectObject(this.rock,true)[0]?.distance??distance)-3.9;
      this.lastDrill=drill;this.span=distance;
    }
    const len=(s.extension||0)*(this.depth-1.3);
    for(const m of drill.children) {
      if(m.name==="rotor") {
        m.position.z=1.3+len;
        if(s.drilling) m.rotation.z+=dt*9*this.c.r.throttle;
      }
      if(m.name==="piston") {
        m.scale.y=.45+len;
        m.position.z=1.1+len*.5;
      }
    }
  }
  update(dt,built) {
    this.time+=dt;
    const s=this.c.state,{station,player}=this.world;
    this.c.away=!station.insideHull(player.group.position);
    this.destination(s.site,dt,s.job,built);
    if(s.job?.id==="home" || s.story?.log.includes("gate")) this.destination.bodies[0].userData.industrialize();
    if(s.site===1 && !this.stone) this.stone=new Excavation(this.rock,s.cuts);
    if(s.site===1 || s.job?.target===1) this.align(built,dt);
    if(this.warp) this.warp.visible=s.job?.id==="warp";
    this.label.hidden=!this.travelling;
    document.body.classList.toggle("travelling",this.travelling);
    for(const pod of built) if(pod.userData.defId==="thruster") {
      // Keep the visible exhaust clear of neighboring wings and branches.
      let clearance=9;
      if(this.travelling) {
        const aft=v(-1,0,0).transformDirection(pod.matrixWorld);
        const ray=new THREE.Ray(pod.position,aft);
        const hit=v();
        for(const {section,box} of station.solids) {
          if(section!==pod && ray.intersectBox(box,hit))
            clearance=Math.min(clearance,Math.max(.4,hit.distanceTo(pod.position)-2.1));
        }
      }
      pod.traverse(m=>{
        if(m.name!=="exhaust") return;
        m.visible=this.travelling;
        const length=clearance*(.94+.06*Math.sin(this.time*36));
        m.scale.y=length;
        m.position.x=-1.78-length/2;
      });
    }
  }
  // Station-relative frame. Orbit past the exhaust, drop the origin behind
  // the stern and sweep around the destination as the station brakes.
  fly(camera,built) {
    const s=this.c.state,j=s.job, t=1-j.left/j.seconds;
    const {station}=this.world;
    const center=station.userData.bounds.getCenter(v());
    const radius=Math.max(25,station.userData.bounds.getSize(v()).length()*.93);
    const pod=built.find(m=>m.userData.defId==="thruster");
    const heading=pod?v(1,0,0).transformDirection(pod.matrixWorld):v(1,0,0);
    const side=v().crossVectors(heading,up).multiplyScalar(pod?.scale.z??1);
    if(j.id==="warp") {
      if(!this.warp) {
        this.warp=warpField();
        this.scene.add(this.warp);
      }
      this.warp.position.copy(center);
      this.warp.quaternion.setFromUnitVectors(v(0,0,1),heading);
      this.warp.children.forEach((ring,i)=>{
        const f=(i/16+t*5)%1;
        ring.position.z=(.5-f)*radius*4;
        ring.scale.setScalar(radius*(.6+f*.45));
        ring.material.opacity=.48*Math.sin(f*Math.PI)*Math.sin(t*Math.PI);
      });
    }
    const [from,to]=[this.destination.bodies[s.site],this.destination.bodies[j.target]];
    const start=from.position.clone(),end=to.position.clone();
    const sweep=smooth(t);
    // Keep the closest approach outside each body, even when the pod faces
    // away from the arrival anchor. Blend radial motion with tangential drift.
    const offset=(point,sign,amount)=>{
      const radial=point.clone().normalize();
      const tangent=heading.clone().projectOnPlane(radial).multiplyScalar(sign);
      return point.addScaledVector(tangent.addScaledVector(radial,.85).normalize(),amount);
    };
    offset(from.position,-1,sweep*(s.site===1?600:29000));
    to.visible=true;
    offset(to.position,1,(1-sweep)*(j.target===1?750:26000));
    const a=-.82+1.23*sweep;
    const chase=1-smooth(t*3);
    const focus=center.clone().lerp(pod?.position??center,.62*chase);
    const range=THREE.MathUtils.lerp(radius,Math.min(26,radius),chase);
    camera.position.copy(focus).addScaledVector(heading,Math.sin(a)*range)
      .addScaledVector(side,Math.cos(a)*range).addScaledVector(up,(.22+.27*Math.sin(Math.PI*t))*range);
    const look=focus.clone().addScaledVector(heading,range*.1);
    const arrival=smooth((t-.58)/.42);
    if(j.target===1) look.lerp(end,.42*arrival);
    else {
      const targetDir=end.clone().normalize();
      const view=camera.position.clone().sub(center);
      const tangent=v().crossVectors(up,targetDir).normalize();
      if(tangent.dot(view)<0) tangent.negate();
      view.lerp(tangent.addScaledVector(targetDir,-.72).addScaledVector(up,.26).normalize().multiplyScalar(range),arrival);
      camera.position.copy(center).add(view.normalize().multiplyScalar(range));
    }
    camera.lookAt(look);
    camera.updateMatrixWorld();
    this.label.innerHTML=`<strong>${sites[s.site]} &nbsp; → &nbsp; ${sites[j.target]}</strong><span>${t<.2?"Ignition":t<.8?(j.id==="warp"?"Folding space":"Transfer"):"Approach"} · ${Math.ceil(j.left)} s</span><progress max="1" value="${t}"></progress>`;
    return ()=>{from.position.copy(start);to.position.copy(end);};
  }
  guide(camera,hidden) {
    const {player,station}=this.world,s=this.c.state;
    const home=this.c.carried>=this.c.holdLimit-.01;
    const target=home ? station.airlocks[0] : this.rock;
    const b=this.beacon;
    b.hidden=!!(hidden || !target || !this.c.away || s.site!==1 || (!home && this.hit));
    if(b.hidden) return;
    const p=target.position.clone();
    if(home) p.addScaledVector(v(target.outside,0,0).transformDirection(target.matrixWorld),4);
    const dist=p.distanceTo(player.group.position);
    const behind=camera.worldToLocal(p.clone()).z>=0;
    p.project(camera);
    const x=behind?(p.x<=0?1:-1):THREE.MathUtils.clamp(p.x,-1,1);
    const y=behind?0:THREE.MathUtils.clamp(p.y,-1,1);
    b.style.left=(innerWidth/2+x*(innerWidth/2-88))+"px";
    b.style.top=(innerHeight/2-y*(innerHeight/2-85)-22)+"px";
    b.textContent=(x===-1?"◀ ":"")+(home?"Airlock":"Kestrel")+" • "+Math.round(dist)+" m"+(x===1?" ▶":"");
  }

  contact(camera) {
    if(!this.c.away || this.c.state.site!==1 || this.c.state.job) return null;
    const p=this.world.player.group.position;

    this.ray.setFromCamera({x:0,y:0},camera);
    this.ray.far=camera.position.distanceTo(p)+4.5;
    const hit=this.ray.intersectObject(this.rock,true)[0];
    return hit && hit.point.distanceTo(p)<4.5 ? hit.point : nearestStone(this.rock,p,4.5);
  }
  sample(camera,held,dt) {
    const {player}=this.world, arm=player.arm;
    this.hit=this.contact(camera);
    const active=!!(this.hit && held && this.c.carried<this.c.holdLimit-1e-6);
    if(!active && this.effects.visible) arm?.reset();
    this.effects.visible=active;
    this.particles.forEach(particle=>{
      const {sprite,dust,velocity}=particle;
      if(particle.age>=1 && active) {
        particle.age=Math.random()*.36;
        sprite.position.copy(this.hit);
        velocity.subVectors(player.group.position,this.hit).normalize()
          .addScaledVector(v().randomDirection(),1.25).multiplyScalar(dust?.6:2.3);
        sprite.material.rotation=Math.random()*Math.PI;
      }
      const age=particle.age;
      if(!(sprite.visible=age<1)) return;
      sprite.position.addScaledVector(velocity,dt);
      sprite.material.opacity=(1-age)*(dust?.52:1);
      sprite.scale.set(dust?.36+age: .052,dust?.36+age:.19,1);
      particle.age+=dt/(dust?.92:.32);
    });
    if(!active) {
      this.pending=0;
      return;
    }
    this.pending=(this.pending||0)+dt;
    if(this.pending>=.2-1e-6) {
      const mass=this.c.mine(this.pending);
      if(mass) this.stone.cut(this.hit,player.group.position,mass);
      this.pending=0;
    }
    arm?.pose(this.scene,this.hit,1,true,this.time);
    const start=arm?arm.tip.getWorldPosition(v()):player.group.position;
    const d=this.hit.clone().sub(start);
    this.beam.position.lerpVectors(start,this.hit,.5);
    this.beam.scale.y=d.length();
    this.beam.quaternion.setFromUnitVectors(up,d.normalize());
    this.light.position.copy(this.hit).addScaledVector(d,-.36);
    this.beam.material.color.setHex(Math.sin(67*this.time)>0?0xcaffff:0x5eeaff);
  }
}
