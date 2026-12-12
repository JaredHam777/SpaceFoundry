import assert from "node:assert/strict";
import * as THREE from "three";
import { synthesize } from "../src/core/IndustrialAudio.js";
import { Sound } from "../src/core/Sound.js";
import { moveCore } from "../src/world/Collision.js";

for (const name of ["open","close","select","view","reset","blocked","hatch",
                    "burn","maneuver","motor","torch","impact","build","delete"]) {
  const signal = synthesize(name,48000);
  let peak = 0;
  for (const value of signal) peak = Math.max(peak,Math.abs(value));
  assert.ok(peak>.01 && peak<=1,name+" peak "+peak);
}

// A slide into a wall should sound like a 2 m/s strike, not the 5 m/s
// tangential motion. Continuing to press forward shouldn't retrigger it.
const section = new THREE.Mesh(new THREE.BoxGeometry(.1,50,50));
const box = new THREE.Box3().setFromObject(section);
const impacts = [];
const station = {solids:[{section,box}],ends:[],verticalEnds:[],onImpact:s=>impacts.push(s)};
const position = new THREE.Vector3(-1,0,0);
const fly = (x,y=0) => moveCore(position,new THREE.Vector3(x,y,0),.25,station,[]);
fly(2,5);
fly(1);
fly(1);
assert.equal(impacts.length,1);
assert.ok(Math.abs(impacts[0]-2)<.001);
fly(-2);
fly(6);
assert.equal(impacts.length,2);
assert.ok(Math.abs(impacts[1]-6)<.001);

const sound = Object.create(Sound.prototype);
const events = [];
sound.ctx = {currentTime:0};
sound.effects = true;
sound.source = (...args) => events.push(args);
sound.impact(.05);
for (const speed of impacts) sound.impact(speed);
sound.effects = false;
sound.impact(6);
sound.play("build");
assert.equal(events.length,2);
assert.ok(events[0][1]<events[1][1]);

const param = () => ({setTargetAtTime(value) { this.value = value; }});
sound.jet = {rate:param(),volume:param()};
sound.arc = {rate:param(),volume:param()};
sound.thrust(.3);
const slow = sound.jet.rate.value;
sound.thrust(1);
assert.ok(sound.jet.rate.value>slow);
sound.torch(true);
assert.ok(sound.arc.volume.value>0);
sound.torch(false);
sound.thrust(0);
assert.equal(sound.arc.volume.value,0);
assert.equal(sound.jet.volume.value,0);
console.log("Passed industrial cues, motor and torch envelopes, contact speed and impact suppression.");
