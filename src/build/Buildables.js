import { specialistIds, createAirlock, createJunction, createBay, createArrayModule, moduleHalfSize } from "../world/Station.js";

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import drillUrl from "../../assets/models/drill.glb?url";
import smelterUrl from "../../assets/models/smelter.glb?url";

import electrolyzerUrl from "../../assets/models/electrolyzer.glb?url";
import furnaceUrl from "../../assets/models/alloy_furnace.glb?url";
import kilnUrl from "../../assets/models/kiln.glb?url";
import assemblerUrl from "../../assets/models/assembler.glb?url";

import { cargoDock, terminal, specialist, exteriorUnit } from "../world/SpecialBays.js";

const loader = new GLTFLoader();
const [drill, smelter, electrolyzer, furnace, kiln, assembler] = await Promise.all(
  [drillUrl, smelterUrl, electrolyzerUrl, furnaceUrl, kilnUrl, assemblerUrl].map(url => loader.loadAsync(url)));

/**
 * Buildable definitions. Each entry knows how to build its real geometry, its
 * hologram geometry, its footprint (for clearance checks), and its cost.
 *
 * Sizes are in metres, matching the 1m build grid.
 */


function appliance(id,name,model,draw,cost,process) {
  return { id,name,category:"Production",kind:"machine",cost,
    half:new THREE.Vector3(1.55,1.27,1.2),snapTo:["socket"],
    power:{draw},process,status:"IDLE",makeMesh:() => model.scene.clone() };
}

export const BUILDABLES = {
  hull_segment: {
    id: "hull_segment",
    name: "Hull Segment",
    category: "Structure",
    kind: "module",
    cost: { steel: 40, aluminum: 20 },
    // Half-extents of the occupancy box.
    half: moduleHalfSize("hull_segment"),
    snapTo: ["anchor"],
    makeMesh: createBay,
  },

  junction: {
    id: "junction",
    name: "Four-Way Junction",
    category: "Structure",
    kind: "module",
    cost: { steel: 60, aluminum: 30 },
    half: moduleHalfSize("junction"),
    snapTo: ["anchor"],
    makeMesh: createJunction,
  },

  airlock: {
    id: "airlock",
    name: "Airlock",
    category: "Structure",
    kind: "module",
    cost: { steel: 40, aluminum: 25 },
    half: moduleHalfSize("airlock"),
    snapTo: ["anchor"],
    makeMesh: createAirlock,
  },

  solar_panel: {
    id: "solar_panel",
    name: "Solar Array",
    category: "Power",
    kind: "module",
    cost: { aluminum: 30, silicon: 20 },
    half: moduleHalfSize("solar_panel"),
    snapTo: ["anchor"],
    // Power is a station-wide pool, so a generator just adds to the bus.
    power: { generate: 60000 },
    makeMesh: createArrayModule,
  },

  drill: {
    id: "drill",
    name: "Ore Separator",
    category: "Production",
    kind: "machine",
    cost: { steel: 25, iron: 15 },
    half: new THREE.Vector3(1.55, 1.27, 1.2),
    snapTo: ["socket"],
    power: { draw: 12000 },
    process: { in: "ore", out: "aluminum", rate: 0.8, outputs: { aluminum: .45 } },
    status: "IDLE",
    makeMesh() { return drill.scene.clone(); },
  },

  smelter: {
    id: "smelter",
    name: "Smelter",
    category: "Production",
    kind: "machine",
    cost: { steel: 30, iron: 20 },
    half: new THREE.Vector3(1.55, 1.27, 1.2),
    snapTo: ["socket"],
    power: { draw: 25000 },
    process: { in: "ore", out: "iron", rate: 1.0, outputs:{iron:.7} },
    status: "IDLE",
    makeMesh() { return smelter.scene.clone(); },
  },

  electrolyzer: appliance("electrolyzer","Electrolyzer",electrolyzer,16000,
    {steel:20,aluminum:12},{in:"water",out:"hydrogen",rate:1.5,outputs:{hydrogen:1/9,oxygen:8/9}}),
  alloy_furnace: appliance("alloy_furnace","Alloy Furnace",furnace,32000,
    {steel:35,iron:22},{in:"iron",out:"steel",rate:.55,inputs:{iron:.99,carbon:.01}}),
  kiln: appliance("kiln","Glass Kiln",kiln,18000,
    {steel:18,iron:12},{in:"ore",out:"glass",rate:.35,outputs:{glass:.6}}),
  assembler: appliance("assembler","Assembler",assembler,11000,
    {steel:28,aluminum:12},{in:"steel",out:"components",rate:.45,inputs:{steel:.75,glass:.25}}),

};

BUILDABLES.console = {
  id:"console",name:"Mission Control",kind:"machine",category:"Structure",cost:{},
  half:new THREE.Vector3(1.55,1.27,1.2),snapTo:["socket"],makeMesh:terminal,
  description:"Station navigation and orbital transfers. Press T to access remotely."
};

BUILDABLES.dock={...BUILDABLES.console,id:"dock",name:"Cargo Dock",makeMesh:cargoDock,
  description:"Plug into station storage to unload asteroid samples or take supplies aboard the drone."};

for(const [id,name,description] of [
  ["freight","Freight Terminal","Order supplies from Earth with credits."],
  ["industry","Industry Terminal","Manage inventory, factory lines and the mounted drill."]
]) BUILDABLES[id]={...BUILDABLES.console,id,name,description,makeMesh:()=>terminal(name)};
for(const [id,name,cost,description] of [
  ["thruster","Thruster Pod",{steel:25,aluminum:15},"Cap an end window from outside. Build a junction first to leave room for expansion."],
  ["auger","Asteroid Drill",{steel:28,aluminum:12},"Deploy at Kestrel from the Industry Terminal. Retract before departure."]
]) BUILDABLES[id]={id,name,cost,description,kind:"module",category:id==="auger"?"Production":"Power",
  half:moduleHalfSize(id),snapTo:["anchor"],power:id==="auger"?{draw:18000}:null,makeMesh:()=>exteriorUnit(id)};

function bay(id,name,cost,kw,description,tint,process) {
  specialistIds.add(id);
  BUILDABLES[id]={id,name,cost,description,kind:"module",category:process?"Production":"Structure",
    specialist:true,half:moduleHalfSize(id),snapTo:["anchor"],power:{draw:kw*1000},process,
    makeMesh:()=>specialist(id,name,tint)};
}
bay("hangar","Mining Hangar",{steel:30,aluminum:15,components:4},0,"Dispatch a dedicated mining ship. Maintains resupply beyond Kestrel.",0xffbe52);
bay("drive","Transfer Drive",{steel:40,aluminum:20},0,"Routes power and propellant to exterior Thruster Pods.",0xffad51);
bay("survey","Orbital Survey",{steel:22,aluminum:15},6,"Continuously transmit orbital data. More distant sites yield more.",0x66ffcb);
bay("lab","Research Lab",{steel:30,aluminum:20,processor:1},18,"Convert archived data into Science without consuming it.",0x60cfff);
bay("lander","Lander Bay",{steel:45,aluminum:25,components:8,processor:1},0,"Reusable 40 kg lander. Reserve 20 fuel for each round trip.",0xffbd57);
bay("skimmer","Cloud Skimmer",{steel:35,components:8,ceramic:4},0,"Deploy a tethered balloon in Jupiter orbit to collect helium and hydrogen.",0xe395ff);
bay("fuel_plant","Propellant Works",{steel:32,aluminum:15},24,"Liquefy hydrogen and oxygen into flight fuel.",0x59dfff,
  {rate:1.5,inputs:{hydrogen:1/9,oxygen:8/9},outputs:{fuel:1}});
bay("sinter","Ceramic Foundry",{steel:30,components:6},32,"Fire lunar ilmenite with glass to make ceramic.",0xff9050,
  {rate:.5,inputs:{ilmenite:.8,glass:.2},outputs:{ceramic:.6}});
bay("cryo","Cryogenic Plant",{steel:30,components:8,ceramic:4},28,"Compress Jovian helium into coolant.",0x8aafff,
  {rate:.5,inputs:{helium:1},outputs:{coolant:.75}});
bay("observatory","Ice Observatory",{ice:30,coolant:5,components:12,processor:2},16,"Complete the expedition with a permanent Europa research station.",0x80ffe1);

export function getBuildable(id) {
  return BUILDABLES[id];
}
