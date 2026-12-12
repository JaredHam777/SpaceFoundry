import { getBuildable } from "../build/Buildables.js";
import { Vector3 } from "three";
import { stockKeys } from "./Campaign.js";
import { serializePorts, restorePorts } from "./Pipes.js";

const version=2;
const prefix="foundry.slot.";
export const newSlot=name=>({key:prefix+(crypto.randomUUID?.()??crypto.getRandomValues(new Uint32Array(4)).join("-")),name});
export function listSaves() {
  const slots=[];
  for(let i=0;i<localStorage.length;i++) {
    const key=localStorage.key(i);
    if(!key.startsWith(prefix)) continue;
    try {
      const d=JSON.parse(localStorage.getItem(key));
      if(d.version===version && d.state && Array.isArray(d.layout)) slots.push({key,name:d.name||"Original station",
        time:d.savedAt||0,site:d.state.site,creative:!!d.state.options?.creative});
    } catch { /* A damaged entry should not hide other stations. */ }
  }
  return slots.sort((a,b)=>b.time-a.time);
}
const stocks=[...stockKeys,"battery","money","reserve"];
export function saveCampaign(c,orbit,slot=c.slot) {
  const layout=c.built.map(mesh=>{
    const {userData:u,position,rotation}=mesh;
    return {id:u.defId,pos:position.toArray(),yaw:rotation.y,paused:u.paused,weights:u.weights,
      vertical:u.shaft??u.vertical,retrofit:u.retrofit,pipes:serializePorts(mesh,c.built)};
  });
  const seed=c.station.solids.filter(s=>s.section.userData.retrofit&&!s.section.userData.defId).map(s=>s.section.position.toArray());
  const eva=c.player.group.position.toArray();
  const {firstPerson,radius,pitch,yaw}=c.view;
  const view={firstPerson,radius,pitch,yaw,heading:c.player.group.rotation.y};
  localStorage.setItem(slot.key,JSON.stringify({name:slot.name,savedAt:Date.now(),version,layout,seed,eva,view,state:c.state,time:orbit.t,
    inventory:Object.fromEntries(stocks.map(k=>[k,c.r[k]]))}));
}

export function restoreCampaign(c,orbit,build) {
  const data=JSON.parse(localStorage.getItem(c.slot.key));
  if(data?.version!==version) throw Error("Unsupported save format");
  const station=build.world.station;
  for(const pos of data.seed??[]) {
    const center=new Vector3(...pos);
    station.retrofit(station.solids.find(s=>s.section.position.equals(center)).section);
  }
  // A loop may have lost its original parent. Expand from all reachable ports.
  const queue=data.layout.slice();
  const installed=new Map();
  while(queue.length) {
    let added=false;
    for(const record of queue.slice()) {
      const {pos,yaw,vertical,paused,retrofit}=record;
      const id=retrofit?'hull_segment':record.id;
      const def=getBuildable(id);
      const center=new Vector3(...pos);
      const anchor=station.anchors(id).find(a=>station.destination(a,id).equals(center) &&
        (id==="junction" || (a.yaw===yaw && !!a.dir?.y===!!vertical)));
      if(!anchor) continue;
      const mesh=build.install(def,center,yaw,def.kind==="module"?anchor:null,vertical);
      if(!mesh) continue;
      if(retrofit) station.retrofit(mesh);
      mesh.userData.paused=paused;
      mesh.userData.weights=record.weights;
      installed.set(record,mesh);
      queue.splice(queue.indexOf(record),1);
      added=true;
    }
    if(!added) throw Error("Disconnected campaign layout");
  }
  restorePorts(data.layout,data.layout.map(record=>installed.get(record)));
  if(data.state.learned.storage) c.r.batteryCapacity=15_000_000;
  Object.assign(c.r,data.inventory);
  c.state=data.state;
  if(data.eva) c.player.group.position.fromArray(data.eva);
  if(data.view) {
    const {heading,firstPerson,radius,pitch,yaw}=data.view;
    c.player.group.rotation.y=heading;
    Object.assign(c.view,{firstPerson,radius,pitch,orbitYaw:yaw});
    document.body.classList.toggle("orbit-view",!firstPerson);
  }
  orbit.t=data.time;
}
