const assert = require("node:assert/strict");
async function run() {
  const THREE = await import("three");
  const { Construction } = require("../src/build/Construction.js");
  const { moveCore, radius } = require("../src/world/Collision.js");
  const { WeldingArm } = await import("../src/player/WeldingArm.js");
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const bytes = require("node:fs").readFileSync(require.resolve("../assets/models/ai_core.glb"));
  const {scene: model} = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, "");
  model.rotation.y = Math.PI;
  model.scale.setScalar(1.8);

  const scene = new THREE.Scene();
  const station = new THREE.Group();
  Object.assign(station, {ends: [], verticalEnds: [], solids: []});
  scene.add(station);
  const player = {group: new THREE.Group(), velocity: new THREE.Vector3(), thrustPower: 14};
  player.group.rotation.y = -Math.PI / 2;
  player.group.add(model);
  player.group.visible = false;
  player.arm = new WeldingArm(model);
  scene.add(player.group);
  const shared = new THREE.MeshStandardMaterial();
  const machine = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 2), shared);
  machine.position.x = 9;
  machine.castShadow = true;
  const second = machine.clone();
  second.position.x = -8;
  scene.add(machine, second);
  const built = [machine, second];
  player.move = (p, v, t) => moveCore(p, v, t, station, built);
  const job = new Construction(scene, player, station);
  assert.equal(job.update(.1), null);
  job.start(machine);
  assert.equal(job.active, true);
  assert.equal(job.welding, false);
  assert.equal(machine.material.userData.constructing, true);
  assert.equal(second.material, shared);
  assert.equal(machine.castShadow, false);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  machine.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /if \(weldDistance > 0\.\) discard/);
  assert.match(shader.vertexShader, /dot\(weldPlane, modelMatrix/);
  const plane = shader.uniforms.weldPlane.value;
  const start = plane.w;
  const dt = 1 / 60;
  function step(seconds = dt) {
    const intent = job.update(seconds);
    if (!intent) return;
    assert.ok(intent.guided);
    const force = new THREE.Vector3(intent.strafe, intent.up, -intent.forward);
    assert.ok(force.length() <= 1.00001);
    job.pose();
  }
  let welding = 0;
  let retracting = 0;
  const {shoulder, elbow, wrist, tip, barrel, lens, base} = player.arm;
  for (let i = 0; i < 500 && job.active; i++) {
    step();
    if (job.retracting) {
      retracting++;
      assert.ok(!job.torch.visible && barrel.position.z < .077);
    }
    if (!job.welding) continue;
    if (!welding) assert.equal(i + 1, 60);
    welding++;
    assert.ok(Math.abs(player.group.position.x - 6.5) < 1e-6);
    assert.ok(shoulder.rotation.x !== 0 && elbow.rotation.y !== 0 && wrist.rotation.y !== 0);
    assert.equal(shoulder.parent.parent, scene);
    assert.ok(lens.emissiveIntensity >= 8 && barrel.position.z > .075);
    assert.ok(tip.getWorldPosition(new THREE.Vector3()).distanceTo(job.torch.position) < 1e-6);
    const direction = job.contact.clone().sub(job.torch.position).normalize();
    assert.ok(tip.getWorldDirection(new THREE.Vector3()).dot(direction) > .99999);
    assert.ok(job.torch.children.every(m => m.material.emissiveIntensity > 1));
    assert.ok(Math.abs(plane.w - (start - job.progress * 3.02)) < 1e-6);
    assert.ok(job.torch.visible && job.torch.scale.y > 0 && job.sparks.visible);
    assert.ok(job.sparks.geometry.attributes.position.array.some(value => value > 1));
  }
  assert.ok(welding > 60 && retracting > 10 && plane.w < -1.45);
  assert.equal(shoulder.parent, base);
  assert.equal(barrel.position.z, 0);
  assert.ok(!job.active && !job.torch.visible && !job.sparks.visible);
  assert.equal(machine.material, shared);
  assert.equal(machine.castShadow, true);

  // Short hops finish early. Long flights take a second even at uneven frame rates.
  player.group.position.x = 5.8;
  job.start(machine);
  step(.4);
  assert.ok(job.welding);
  job.cancel();
  player.group.position.x = -54;
  job.start(second);
  for (const seconds of [.2, .07, .39, .33]) step(seconds);
  assert.equal(job.welding, false);
  step(.01);
  assert.ok(job.welding);
  assert.ok(Math.abs(player.group.position.x + 10.5) < 1e-6);
  job.cancel();
  assert.equal(shoulder.parent, base);

  // An intervening hull must stop approach but allow a remote weld to finish.
  const wall = new THREE.Mesh(new THREE.BoxGeometry(.1, 6, 6), shared);
  wall.position.x = 3;
  station.add(wall);
  station.updateMatrixWorld(true);
  station.solids.push({section: wall, box: new THREE.Box3().setFromObject(wall)});
  player.group.position.setScalar(0);
  player.velocity.setScalar(0);
  job.start(machine);
  for (let i = 0; i < 400 && job.active; i++) {
    step();
    assert.ok(player.group.position.x <= 2.95 - radius + .0001);
  }
  assert.ok(!job.active);

  // Starting another placement must retire all overrides and the active rig.
  job.start(machine);
  step(.9);
  job.start(second);
  assert.equal(shoulder.parent, base);
  assert.equal(wall.material, shared);
  assert.equal(machine.material, shared);
  assert.notEqual(second.material, shared);
  job.cancel();
  job.cancel();
  assert.equal(second.material, shared);
  assert.equal(job.update(dt), null);
  const frame = second.clone();
  frame.section = second;
  station.add(frame);
  job.start(second, {dir: new THREE.Vector3(0, 1, 0), position: second.position});
  assert.equal(job.plane.value.x, 1);
  assert.notEqual(frame.material, shared);
  job.cancel();
  assert.equal(frame.material, shared);
  console.log("Passed timed approach, collision, arm articulation, laser tracking, retraction and reveal.");
}

run().catch(error => { console.error(error); process.exitCode = 1; });
