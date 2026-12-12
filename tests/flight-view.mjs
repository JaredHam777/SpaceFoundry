import assert from "node:assert/strict";
import * as THREE from "three";
import { FlightView } from "../src/player/FlightView.js";


const body = new THREE.Group();
const camera = new THREE.PerspectiveCamera();
const view = new FlightView(body,camera);
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+" != "+b);

function check() {
  view.update([]);
  near(body.rotation.x,0);
  near(body.rotation.z,0);
  near(camera.rotation.z,0);
  const right = new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
  near(right.y,0);
  assert.ok(new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion).y>0);
}

for (let i=0;i<150;i++) {
  view.look(.13, i%2 ? -10 : 10);
  check();
}
const before = camera.quaternion.clone();
view.toggle();
check();
near(camera.quaternion.angleTo(before),0);
const heading = body.quaternion.clone();
for (let i=0;i<90;i++) {
  view.look(.1, i%2 ? .2 : -.2);
  check();
  near(camera.position.distanceTo(body.position),view.radius);
  near(body.quaternion.angleTo(heading),0);
  near(camera.getWorldDirection(new THREE.Vector3()).dot(camera.position.clone().normalize()),-1);
}
view.zoom(-200);
assert.ok(view.radius<3.1);
const orbit = camera.quaternion.clone();
view.toggle();
check();
near(camera.quaternion.angleTo(orbit),0);
view.reset();
view.toggle();
view.setHeading(0);
const wall = new THREE.Mesh(new THREE.BoxGeometry(5,5,.1));
wall.position.copy(body.position).z += 2;
wall.updateMatrixWorld();
view.update([wall]);
assert.ok(camera.position.z < wall.position.z && body.visible);
view.update([]);
near(camera.position.z-body.position.z,3.1);
console.log("Passed upright look, arcball, mode switching, zoom and wall clearance.");

const finish = new THREE.MeshStandardMaterial();
const shell = new THREE.Mesh(new THREE.SphereGeometry(.5),finish);
body.add(shell);
for (const obstacles of [[], [wall]]) {
  view.update(obstacles);
  const eye = camera.position.clone(), look = camera.quaternion.clone();
  for (let i=0; i<20; i++) {
    view.update(obstacles);
    assert.equal(shell.material,finish);
    assert.equal(shell.material.transparent,false);
    assert.equal(shell.material.opacity,1);
    near(camera.position.distanceTo(eye),0);
    near(camera.quaternion.angleTo(look),0);
  }
}
