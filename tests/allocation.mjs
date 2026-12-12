import assert from "node:assert/strict";
import {allocate,inputGroups,setShare,shares} from "../src/sim/Allocation.js";
const line=rate=>({machine:{userData:{}},recipe:{rate,in:"ore"}});
const a=line(.8),b=line(.35),lines=[a,b],group=inputGroups(lines).ore;
let supply=allocate(lines,{ore:100},{},1);
assert.equal(supply.get(a.machine),.8);
assert.equal(supply.get(b.machine),.35);
setShare(group,"ore",0,.10);
assert.ok(Math.abs(shares(group,"ore")[0]-.8)<1e-6);
for(const order of [lines,[b,a]]) {
  supply=allocate(order,{ore:5.5},{ore:5},1);
  assert.ok(Math.abs(supply.get(a.machine)-.4)<1e-6);
  assert.ok(Math.abs(supply.get(b.machine)-.1)<1e-6);
}
setShare(group,"ore",0,-1);
assert.equal(allocate(lines,{ore:10},{},1).get(a.machine),0);
assert.equal(allocate([a],{ore:10},{},1).get(a.machine),.8);
assert.equal(allocate(lines,{ore:10},{ore:10},1).get(b.machine),0);
setShare(group,"ore",0,.5);
assert.deepEqual(shares(group,"ore"),[.5,.5]);
console.log("Passed feed shares, protected stock, reversed order, full shutoff and restart.");

import * as THREE from "three";
import { addPorts, balancePipes, connect, connected, restorePorts, routeType, serializePorts, wallConnect } from "../src/sim/Pipes.js";
const rack=(x,z,recipe)=>{
  const machine=new THREE.Group();
  machine.position.set(x,-.35,z);
  if(z>0) machine.rotation.y=Math.PI;
  addPorts(machine,recipe);
  return {machine,recipe};
};
const ore=rack(0,-2.22,{rate:1,in:"ore",outputs:{iron:.7}});
const alloy=rack(0,2.22,{rate:.55,inputs:{iron:.99,carbon:.01},out:"steel"});
const assembly=rack(4,2.22,{rate:.45,inputs:{steel:.75,glass:.25},out:"parts"});
const kiln=rack(4,-2.22,{rate:.35,in:"ore",outputs:{glass:.6}});
const chain=[ore,alloy,assembly,kiln];
const racks=chain.map(l=>l.machine);
assert.ok(racks.every(m=>!connected(m)));
restorePorts(racks.map(()=>({})),racks);
assert.ok(racks.every(connected),"legacy machines connect to station stock");
assert.equal(routeType(ore.machine,alloy.machine),"Opposite");
assert.equal(routeType(alloy.machine,assembly.machine),"Adjacent");
assert.equal(routeType(ore.machine,assembly.machine),undefined);
assert.equal(connect(ore.machine,"ore",kiln.machine),false);
connect(ore.machine,"iron",alloy.machine);
connect(alloy.machine,"steel",assembly.machine);
connect(kiln.machine,"glass",assembly.machine);
assert.deepEqual(Object.keys(inputGroups(chain)),["ore","carbon"]);
const layout=racks.map(m=>({pipes:serializePorts(m,racks)}));
assert.equal(layout[1].pipes.iron,0);
connect(ore.machine,"iron",null);
assert.ok(!connected(alloy.machine));
restorePorts(layout,racks);
assert.equal(alloy.machine.ports.iron.link,ore.machine);
for(const order of [chain,[...chain].reverse()]) {
  const limited=balancePipes(order,allocate(order,{ore:20,carbon:1},{},1));
  const mass=limited.get(assembly.machine);
  assert.equal(mass,.45);
  assert.ok(Math.abs(limited.get(ore.machine)*.7-mass*.75*.99)<1e-9);
  assert.ok(Math.abs(limited.get(kiln.machine)*.6-mass*.25)<1e-9);
  const stopped=balancePipes(order,allocate(order,{ore:20,carbon:1},{carbon:1},1));
  assert.ok([...stopped.values()].every(x=>x===0));
}
connect(ore.machine,"iron",null);
wallConnect(alloy.machine);
assert.equal(alloy.machine.ports.iron.link,"wall");
assert.equal(ore.machine.ports.iron.link,null);
console.log("Passed legacy connections, closed material balance, protected stock, and serializing direct routes.");
