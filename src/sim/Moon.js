// Grid positions are metres in the landing zone, independent of station pose.
export const sites=[
  {x:-12,z:-11},{x:17,z:-28},{x:27,z:12},{x:-26,z:18}
];
export const plans={
  lab:{name:"Field lab",radius:3.3,height:3.7,cost:{},help:"Deploy the packed lab to transmit data"},
  solar:{name:"Solar array",radius:2.6,height:3.1,cost:{aluminum:8,steel:4},help:"Powers two local facilities"},
  relay:{name:"Relay dish",radius:2,height:4.6,cost:{aluminum:5,components:1},help:"Adds 1 data/s with power and a lab"},
  drill:{name:"Extractor",radius:1.9,height:3.6,cost:{steel:8,iron:5},help:"Stockpiles the nearest mineral within 7 m"}
};
export const nearestSite=(x,z)=>sites.reduce((best,s,i)=>
  Math.hypot(x-s.x,z-s.z)<Math.hypot(x-sites[best].x,z-sites[best].z)?i:best,0);
export function moonBase(s) {
  if(!s.moon) {
    const sector=s.bases[2];
    const buildings=[];
    // Locate an existing uplink beside its original survey marker.
    if(sector!=null) buildings.push({id:"lab",x:sites[sector].x+5,z:sites[sector].z,yaw:0});
    s.moon={buildings};
  }
  return s.moon;
}
export function placement(c,id,x,z) {
  const f=c.state.flight, plan=plans[id];
  if(!plan || !f || c.state.site!==2) return "Lunar flight required";
  if(id==="lab" && !f.kit) return c.state.flags.lunar?"Field lab deployed":"Bring a lab kit from orbit";
  if(Math.hypot(x,z)>43) return "Outside the survey area";
  if(Math.hypot(x,z)<plan.radius+4) return "Keep the landing zone clear";
  if(sites.some(p=>Math.hypot(p.x-x,p.z-z)<plan.radius+1.35)) return "Keep the deposit clear";
  if(moonBase(c.state).buildings.some(b=>Math.hypot(b.x-x,b.z-z)<plan.radius+plans[b.id].radius+.25))
    return "Overlapping structures";
  const p=sites[nearestSite(x,z)];
  if(id==="drill" && Math.hypot(x-p.x,z-p.z)>7) return "Place within 7 m of a deposit";
  return c.missing(plan.cost);
}
export function construct(c,id,x,z,yaw) {
  if(placement(c,id,x,z)) return false;
  const sector=nearestSite(x,z);
  if(id==="lab") {
    c.surface("move",sector);
    if(!c.surface("deploy")) return false;
  } else c.adjust(plans[id].cost,-1);
  moonBase(c.state).buildings.push({id,x,z,yaw,sector,stock:0});
  return true;
}
export function dismantle(c,b) {
  const list=moonBase(c.state).buildings;
  if(!list.includes(b) || b.id==="lab") return false;
  if(!c.state.options?.unlimited) c.adjust(plans[b.id].cost);
  list.splice(list.indexOf(b),1);
  return true;
}
export function updateMoon(s,dt) {
  const list=s.moon?.buildings;
  if(!list?.length) return 0;
  let supply=list.filter(b=>b.id==="solar").length*2;
  let data=0;
  for(const b of list) {
    if(!["relay","drill"].includes(b.id)) continue;
    b.powered=supply>0;
    if(!b.powered) continue;
    supply--;
    if(b.id==="relay" && s.flags.lunar) data++;
    if(b.id==="drill") b.stock=Math.min(40,b.stock+dt*.5);
  }
  return data;
}
