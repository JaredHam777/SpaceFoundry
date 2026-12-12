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
