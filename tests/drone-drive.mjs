import assert from "node:assert/strict";
import * as THREE from "three";
import { DroneDrive } from "../src/player/DroneDrive.js";
import { FlightView } from "../src/player/FlightView.js";

const drive = new DroneDrive();
const root = new THREE.Group();
root.add(drive.body);
const view = new FlightView(root, new THREE.PerspectiveCamera());
const idle = { forward: 0, strafe: 0, up: 0 };
function tick(input = idle, dt = 1 / 60) {
  drive.update(dt, root.rotation.y, input);
  const direction = drive.body.getWorldDirection(new THREE.Vector3());
  return Math.atan2(direction.x, direction.z);
}
const slice = new THREE.Matrix4();
function plume() {
  drive.jets.getMatrixAt(drive.jets.count / 3 - 1, slice);
  return slice.elements[14];
}

tick();
const resting = plume();
view.toggle();
view.look(Math.PI * 4 + 2, 0);
assert.equal(tick(), 0);
view.setHeading(view.yaw);
const forward = { ...idle, forward: 1 };
const first = tick(forward);
assert.ok(first > 0 && first < .13, "no snap after orbit");
for (let i = 0; i < 60; i++) tick(forward);
assert.ok(Math.abs(tick(forward) - 2) < .001);
assert.ok(drive.thrust > .99 && plume() > resting + .2);
tick({...idle, forward:-1, strafe:1});
assert.ok(!drive.jets.visible && drive.reverse.visible);
drive.reverse.getMatrixAt(drive.reverse.count-1, slice);
assert.ok(slice.elements[13]<0 && slice.elements[14]<-.8);
tick();
assert.ok(!drive.jets.visible && drive.reverse.visible, "no aft flash when reverse is released");
tick(forward);
assert.ok(drive.jets.visible && !drive.reverse.visible);
const peak = plume();
tick(forward);
assert.notEqual(plume(), peak, "plume still animates at full throttle");
for (let i = 0; i < 60; i++) tick();
assert.ok(drive.thrust < .001 && plume() < resting + .02);

drive.reset();
view.setHeading(Math.PI - .1);
tick();
view.setHeading(-Math.PI + .1);
assert.ok(tick() > Math.PI - .1, "shortest turn across angle wrap");
drive.reset();
tick();
assert.equal(drive.thrust, 0);
for (const axis of ["up", "strafe", "forward"]) {
  tick({ ...idle, [axis]: -1 });
  assert.ok(Math.abs(drive.thrust - (1 - Math.exp(-18/60))) < 1e-6, "same motor response on each axis");
  drive.reset();
}
console.log("Passed drone steering, orbit handoff, angle wrap, thrust and plume response.");
