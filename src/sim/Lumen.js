// Kit travels with the foundry. The capsule stays in the cache until the ring is fitted.
export const runs=[
  {id:"address",name:"Survey archive",cargo:"Lumen coordinates",
    prompt:"Join the empty train. Copy its running lights in order.",
    clues:["Amber → Blue → White","Blue → White","White"],keys:["Blue","Amber","White"],code:[1,0,2]},
  {id:"plans",name:"Engine yard",cargo:"Warp drawings",
    prompt:"Set the three printing rings to match the corrected drawing. The inner radius has a minus sign.",
    clues:["Outer radius  8","Middle radius  4","Inner radius  4  •  apply correction"],keys:["+4","−4","+8"],code:[2,0,1]},
  {id:"heart",name:"Survey cradle",cargo:"Prototype core",
    prompt:"Move the tug one lane or hold. Stay in shadow at each crossing.",
    clues:["Port and center lit","Port and starboard lit","Center and starboard lit","Center and starboard lit"],
    keys:["Port","Center","Starboard"],code:[2,1,0,0]}
];

export function maneuver(c,key) {
  const {story:t,site,job}=c.state;
  if(site!==0 || job || t?.stage!=="escaped" || t.carry || !t.shelter) return;
  const run=runs[t.run||0];
  if(!run || !Number.isInteger(key) || !run.keys[key]) return;
  if(key!==run.code[t.step||0]) {
    t.step=0;
    t.missed=true;
    return;
  }
  t.missed=false;
  t.step=(t.step||0)+1;
  if(t.step===run.code.length) {
    t.step=0;
    t.carry=true;
    c.record(run.id);
  }
}

export function laterMissions(c,add) {
  const {site,story:t}=c.state;
  if(t?.stage==="colony") {
    add("mine","Process local asteroid ore","hangar",36,{});
    return true;
  }
  if(t?.stage!=="escaped" || !t.shelter || (site!==0 && site!==1)) return false;
  const run=runs[t.run||0];
  if(site===0) {
    if(t.carry) add("withdraw","Return with "+run.cargo,"drive",10,{},"",1);
    return true;
  }
  add("mine","Dispatch mining ship","hangar",36,{});
  if(run) add("covert","Freight cover • "+run.name,"drive",12,{fuel:30},"",0);
  else if(!t.ring) add("ring","Fit warp ring and recover capsule","drive",20,{steel:40,glass:12,components:12});
  else add("warp","One-way jump to Lumen","drive",20,{fuel:80},
    !c.count("lander")?"Install Lander Bay":"",5);
  return true;
}

export function laterComplete(c,id) {
  const t=c.state.story;
  if(id==="shelter") { t.shelter=true; c.record("letter"); }
  if(id==="covert" && t.run===2) c.record("stoneCall");
  if(id==="withdraw") { t.carry=false; t.run=(t.run||0)+1; }
  if(id==="ring") { t.ring=true; c.record("ready"); }
  if(id==="warp") {
    t.stage="colony";
    t.base={plots:Array(24).fill(null),kits:18,year:0};
    c.record("river");
  }
}

export function laterGoal(s) {
  const t=s.story;
  if(t.stage==="colony") {
    const b=t.base;
    if(b.free) return "Campaign complete • Lumen governs itself • Continue building";
    if(b.year===24) return "Hand the grid controls to Alma";
    return b.year?"Expand the settlement • Open the colony map":"Mission Control • Build a home on the Thread";
  }
  if(s.site>1) return "Act II • Return to Kestrel to hide nursery supplies";
  if(!t.shelter) return "Act II • Use the Mining Hangar to hide nursery supplies";
  const run=runs[t.run||0];
  if(s.site===0) return t.carry?"Cargo secured • Return to Kestrel":"Mission Control • "+run.name;
  if(run) return "Act II • Earth run "+((t.run||0)+1)+" / 3 • "+run.cargo;
  return t.ring?"Act II • Jump to Lumen":"Mission Control • Assemble the warp drive";
}

// Price in locally fabricated kits, then continuous electrical load.
export const buildings={
  solar:["Solar array",3,-5],pump:["River pump",3,1],farm:["Glasshouse",4,2],
  home:["Habitat",3,1],clinic:["Clinic",4,2],nursery:["Nursery",5,2],
  school:["School",4,1],hall:["Assembly hall",5,2]
};
export const years=[0,1,6,24];
export const population={0:0,1:12,6:24,24:36};
export const goals=[
  [12,"Welcome the first twelve","births"],
  [24,"Open the school","lamp"],
  [36,"Hold the first election","switches"],
  [36,"Give Alma the switches","end"]
];
// Each shift ends at a physical console in the settlement.
export const shifts={
  0:[["solar","Connect the array"],["pump","Prime the river intake"],["farm","Pick the first tomatoes"],["clinic","Check the clinic"],["nursery","Welcome the first twelve"]],
  1:[["home","Light Alma’s window"],["school","Open the school"]],
  6:[["hall","Hold the first election"]],
  24:[["pump","Give Alma the switches"]]
};
export function nextShift(b) {
  if(!b.free) return shifts[b.year].find(([id])=>!b.done?.includes(id));
}
export function operate(c,i) {
  const b=c.state.story?.base;
  if(!b || c.state.site!==5 || c.state.job || b.free) return false;
  const id=b.plots[i],task=nextShift(b);
  if(!task || task[0]!==id || services(b).power<0) return false;
  if(shifts[b.year].at(-1)===task) return colonyAction(c,"advance",id,i);
  (b.done??=[]).push(id);
  c.record("field_"+id);
  return true;
}
export function services(b) {
  const count=id=>b.plots.filter(p=>p===id).length;
  const power=b.plots.reduce((p,id,i)=>id?p-buildings[id][2]+(id==="solar" && i<6?3:0):p,0);
  const water=count("pump")*24,food=count("farm")*12,beds=count("home")*12;
  const [target,label,chapter]=goals[years.indexOf(b.year)];
  const needs=[];
  if(power<0) needs.push("more power");
  if(water<target) needs.push("river pump");
  if(food<target) needs.push("glasshouse");
  if(beds<target) needs.push("habitat");
  for(const [id,year] of [["clinic",0],["nursery",0],["school",1],["hall",6]]) {
    if(b.year>=year && !count(id)) needs.push(buildings[id][0]);
  }
  return {power,water,food,beds,needs,target,label,chapter};
}

export function colonyAction(c,action,id,index) {
  const b=c.state.story?.base;
  if(!b || c.state.site!==5 || c.state.job) return false;
  if(action==="supply" && c.count("lander") && !c.missing({steel:10})) {
    c.adjust({steel:10},-1);
    b.kits+=6;
  } else if(action==="advance") {
    const {needs,chapter}=services(b);
    if(b.free || needs.length || nextShift(b)!==shifts[b.year].at(-1) || id!==nextShift(b)[0] || b.plots[index]!==id) return false;
    if(b.year===24) b.free=true;
    else b.year=years[years.indexOf(b.year)+1];
    b.done=[];
    c.record(chapter);
  } else if(action==="place" && Number.isInteger(index) && index>=0 && index<24) {
    const old=b.plots[index];
    if(id==="remove" && old) {
      const trial={...b,plots:b.plots.with(index,null)};
      const {power,water,food,beds}=services(trial);
      const residents=population[b.year];
      if(residents && (Math.min(water,food,beds)<residents || power<0 ||
        ["clinic","nursery","school","hall"].includes(old) && !trial.plots.includes(old))) return false;
      b.plots[index]=null;
      if(!b.plots.includes(old)) b.done=b.done?.filter(id=>id!==old);
      b.kits+=buildings[old][1];
    } else {
      if(old || !Object.hasOwn(buildings,id) || b.kits<buildings[id][1] || id==="pump" && index<18) return false;
      if(b.year && services(b).power<buildings[id][2]) return false;
      b.plots[index]=id;
      b.kits-=buildings[id][1];
      if(id==="farm") c.record("rain");
    }
  } else return false;
  return true;
}
