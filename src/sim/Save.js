import { getBuildable } from "../build/Buildables.js";
import { Vector3 } from "three";
import { stockKeys } from "./Campaign.js";

const key="foundry.campaign.v1";
const stocks=[...stockKeys,"battery","money"];
export function saveCampaign(c,orbit) {
  const layout=c.built.map(({userData:u,position,rotation})=>({
    id:u.defId,pos:position.toArray(),yaw:rotation.y,paused:u.paused,vertical:u.shaft??u.vertical,retrofit:u.retrofit
  }));
  const seed=c.station.solids.filter(s=>s.section.userData.retrofit&&!s.section.userData.defId).map(s=>s.section.position.toArray());
  const eva=c.state.pack>0 ? c.player.group.position.toArray() : null;
  localStorage.setItem(key,JSON.stringify({layout,seed,eva,state:c.state,time:orbit.t,
    inventory:Object.fromEntries(stocks.map(k=>[k,c.r[k]]))}));
}

export function restoreCampaign(c,orbit,build) {
  const data=JSON.parse(localStorage.getItem(key));
  if(!data) return;
  const station=build.world.station;
  for(const pos of data.seed??[]) {
    const center=new Vector3(...pos);
    station.retrofit(station.solids.find(s=>s.section.position.equals(center)).section);
  }
  // A loop may have lost its original parent. Expand from all reachable ports.
  const queue=data.layout.slice();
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
      queue.splice(queue.indexOf(record),1);
      added=true;
    }
    if(!added) throw Error("Disconnected campaign layout");
  }
  if(data.state.learned.storage) c.r.batteryCapacity=15_000_000;
  Object.assign(c.r,data.inventory);
  const old=data.state;
  if(old.science===undefined) {
    old.science=old.rp||0;
    delete old.rp;
    if(old.learned.logistics) old.learned.boring=true;
    if(!old.site && !c.count("lab")) c.r.processor=Math.max(1,c.r.processor);
  }
  c.state={...c.state,...old};
  c.state.farthest??=c.state.site;
  if(data.eva && c.state.pack>0) c.player.group.position.fromArray(data.eva);
  orbit.t=data.time;
}
