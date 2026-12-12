import { Hotbar, PauseMenu } from "./ui/Controls.js";
import { Construction } from "./build/Construction.js";
import { airlockControl } from "./world/Airlock.js";
import { Sound } from "./core/Sound.js";
import { enableMouseLook } from "./core/MouseLook.js";
import { FlightView } from "./player/FlightView.js";
import { finishHardware } from "./world/Finishes.js";
import * as THREE from "three";
import { OrbitClock } from "./core/OrbitClock.js";
import { Input } from "./core/Input.js";
import { Resources } from "./sim/Resources.js";
import { HUD } from "./ui/HUD.js";
import { BuildMenu, placementTarget } from "./ui/BuildMenu.js";
import { createSkybox } from "./world/Skybox.js";
import { createEarth } from "./world/Earth.js";
import { createStation } from "./world/Station.js";
import { PlayerCore } from "./player/PlayerCore.js";
import { BuildSystem } from "./build/BuildSystem.js";
import { getBuildable } from "./build/Buildables.js";
import { MachinePanel } from "./ui/MachinePanel.js";

const canvas = document.getElementById("app");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 40000);
camera.position.set(0, 2, 20);

// --- World ---
const skybox = createSkybox();
scene.add(skybox);

const sun = new THREE.DirectionalLight(0xfff4e0, 3.0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias = .026;
sun.shadow.bias = -.00013;
Object.assign(sun.shadow.camera, {left:-24,right:24,top:24,bottom:-24,near:1,far:130});
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xc2deff, 0x7288ab, 1.15));

const earth = createEarth();
earth.position.set(.26, -.96, -.12).normalize().multiplyScalar(6831);
scene.add(earth);

const station = createStation();

scene.add(finishHardware(station));

const player = new PlayerCore();
scene.add(player.group);

// Optional starting viewpoint for exterior inspection. R returns to the habitat.
const view = new URLSearchParams(location.search).get("view");
if (view === "exterior") {
  player.group.position.set(25, 12, 10);
  player.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(
    player.group.position, new THREE.Vector3(-1, 0, 0), player.group.up
  ));
}

// --- Systems ---
const orbit = new OrbitClock();
if (view === "mining") {
  const { createMiningPreview } = await import("./world/MiningPreview.js");
  scene.add(finishHardware(await createMiningPreview(orbit.sunDir)));
  orbit.t = orbit.period * .18;
  player.group.position.set(-10, 5, 165);
  player.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(
    player.group.position, new THREE.Vector3(-1, 0, 150), player.group.up
  ));
}
if (view === "exterior" || view === "expanded") orbit.t = orbit.period * .09;
const resources = new Resources();
const input = new Input();
const sound = new Sound();
const hud = new HUD();

// Build system.
const world = { station, player, sockets: station.userData.sockets };
const build = new BuildSystem(scene, camera, renderer, world);

player.move = (position, velocity, dt) => station.move(position, velocity, dt, build.built);

// A reloadable inspection scene. Exercise the same snap, clearance and
// commit path as the build menu, with normal gameplay left untouched.
if (["expanded","branches","junction","vertical","machines","shaft"].includes(view)) {
  // Inspection layouts are assembled before the drone enters the scene.
  world.player = null;
  function attach(id, origin, target) {
    build.select(id);
    camera.position.set(...origin);
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    build.update();
    if (!build.commit()) throw new Error("Could not attach " + id);
    build.clear();
  }
  if (view === "expanded") {
    for (const x of [12,-12,20]) attach("hull_segment",[0,0,0],[x,0,0]);
    attach("solar_panel",[18,0,19],[18,0,4]);
    attach("solar_panel",[18,0,-19],[18,0,-4]);
    attach("drill",[14,0,0],[14,-.35,-3]);
    attach("smelter",[18,0,0],[18,-.35,3]);
    player.group.position.set(37,20,27);
    player.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(
      player.group.position, new THREE.Vector3(4,0,0), player.group.up
    ));
  } else if (["vertical","machines","shaft"].includes(view)) {
    orbit.t = orbit.period * .06;
    attach("junction",[8,0,0],[12,0,0]);
    for (const side of [-1,1]) {
      attach("hull_segment",[17,0,0],[17,side*3,0]);
      attach("junction",[17,side*9,0],[17,side*13,0]);
      const deck = side*18;
      attach("hull_segment",[17,deck,0],[12,deck,0]);
      attach("hull_segment",[17,deck,0],[17,deck,side*5]);
    }
    attach("electrolyzer",[2,0,0],[2,-.35,-3]);
    attach("alloy_furnace",[2,0,0],[2,-.35,3]);
    attach("kiln",[6,0,0],[6,-.35,-3]);
    attach("assembler",[6,0,0],[6,-.35,3]);
    attach("electrolyzer",[17,7,0],[17,7,-3]);
    attach("assembler",[17,11,0],[17,11,3]);
    attach("kiln",[17,-7,0],[17,-7,-3]);
    attach("smelter",[8,18,0],[10,17.65,3]);
    attach("drill",[8,-18,0],[10,-18.35,-3]);
    Object.assign(resources,{ore:250,iron:65,carbon:8,steel:25,glass:12});
    if (view === "vertical") {
      player.group.position.set(40,20,33);
      player.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(
        player.group.position,new THREE.Vector3(9,0,0),player.group.up
      ));
    } else if (view === "shaft") {
      player.group.position.set(15.05,6.28,1.88);
      player.group.rotation.set(.56,-.55,0,"YXZ");
    } else {
      player.group.position.set(-1.4,-.52,0);
    }
  } else {
    orbit.t = orbit.period * .06;
    attach("junction",[8,0,0],[12,0,0]);
    attach("hull_segment",[17,0,0],[22,0,0]);
    for (const z of [-5,5]) attach("hull_segment",[17,0,0],[17,0,z]);
    attach("junction",[17,0,9],[17,0,13]);
    attach("hull_segment",[17,0,18],[12,0,18]);
    attach("hull_segment",[17,0,18],[22,0,18]);
    attach("drill",[17,0,7],[20,-.35,7]);
    attach("smelter",[17,0,11],[14,-.35,11]);
    if (view === "branches") {
      player.group.position.set(36,35,35);
      player.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(
        player.group.position,new THREE.Vector3(10,0,5),player.group.up
      ));
    } else {
      player.group.position.set(14,-.45,-1.7);
      player.group.rotation.set(0,-2.21,0);
    }
  }
  world.player = player;
}

const buildHint = document.getElementById("build-hint");
const buildReticle = document.getElementById("build-reticle");
const hotbar = new Hotbar();
const construction = new Construction(scene,player,station);
station.onImpact = speed => sound.impact(speed);
let repeatBuild = null;
let approachStarted = null;

function finishWork() {
  repeatBuild = null;
  approachStarted = null;
  construction.cancel();
  sound.torch(0);
}

function selectItem(id) {
  finishWork();
  buildMenu.close();
  sound.play("select");
  build.select(id);
  mouseLook.menuClosed(true);
}

const buildMenu = new BuildMenu(selectItem, exitBuilding, hotbar);
const machinePanel = new MachinePanel(resources, () => {
  sound.play("close");
  mouseLook.menuClosed();
});
const pause = new PauseMenu(input, resume);

function pauseGame() {
  if (usingCursor()) return;
  input.keys.clear();
  pause.show();
  sound.thrust(0);
  sound.torch(0);
  sound.play("open");
  mouseLook.menuOpened();
}

function resume() {
  pause.close();
  sound.play("close");
  mouseLook.menuClosed();
}

// Prefer the machine under the reticle when multiple racks are in reach.
const inspectRay = new THREE.Raycaster(undefined, undefined, 0, 6);
const reticle = new THREE.Vector2();
const screen = new THREE.Vector3();
function nearestMachine() {
  const nearby = build.built.filter(b => getBuildable(b.userData.defId).kind === "machine"
    && player.group.position.distanceTo(b.position) < 6);
  if (!nearby.length) return null;
  camera.updateMatrixWorld();
  inspectRay.setFromCamera(reticle, camera);
  let target = inspectRay.intersectObjects(nearby, true)[0]?.object;
  while (target && !nearby.includes(target)) target = target.parent;
  if (target) return target;
  nearby.sort((a, b) => player.group.position.distanceToSquared(a.position)
    - player.group.position.distanceToSquared(b.position));
  return nearby.find(m => {
    screen.copy(m.position).project(camera);
    return Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z)) <= 1;
  }) ?? nearby[0];
}

const flightView = new FlightView(player.group, camera);
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const usingCursor = () => buildMenu.open || machinePanel.open || pause.open;
const mouseLook = enableMouseLook(canvas, flightView, usingCursor);

function exitBuilding() {
  finishWork();
  sound.play("close");
  buildMenu.close();
  build.clear();
  mouseLook.menuClosed();
}

function updateCamera() {
  flightView.update(flightView.firstPerson ? null :
    [station, ...build.built.filter(item => item.parent !== station)]);
  camera.updateMatrixWorld();
}

canvas.addEventListener("mousedown", e => {
  if (usingCursor()) return;
  if (e.button === 1) { e.preventDefault(); return; }
  if (!build.active && !build.editing && !construction.active) return;
  if (e.button === 2) return exitBuilding();
  if (e.button !== 0 || document.pointerLockElement !== canvas || construction.active) return;
  updateCamera();
  build.update();
  if (build.editing) {
    sound.play(build.dismantle() ? "delete" : "blocked");
    return;
  }
  const anchor = build.hologram.userData.anchor;
  const mesh = build.commit();
  if (!mesh) return sound.play("blocked");
  repeatBuild = build.currentId;
  build.clear();
  sound.play("build");
  flightView.setHeading(flightView.yaw);
  construction.start(mesh,anchor);
  approachStarted = performance.now();
});
canvas.addEventListener("contextmenu", e => e.preventDefault());
addEventListener("keydown", e => {
  if (e.repeat || e.metaKey || e.altKey) return;
  const action = input.action(e.code);
  const escape = e.code === "Escape";
  if (pause.open) {
    if (pause.capture(e.code)) { e.preventDefault(); return; }
    if (escape || action === "pause") return resume();
    if (action === "music" || action === "effects") sound.toggle(action);
    return;
  }
  if (escape) {
    if (machinePanel.open) machinePanel.close();
    else if (buildMenu.open || build.active || build.editing || construction.active) exitBuilding();
    else pauseGame();
    return;
  }
  if (action === "music" || action === "effects") return sound.toggle(action);
  if (machinePanel.open) {
    if (action === "interact") machinePanel.close();
    return;
  }
  if (/^(Digit|Numpad)[0-9]$/.test(e.code)) {
    const slot = (Number(e.code.at(-1))+9)%10;
    if (buildMenu.open) {
      buildMenu.bindSlot(slot);
      sound.play("select");
    } else selectItem(hotbar.slots[slot]);
    return;
  }
  if (action === "build") {
    if (buildMenu.open) return exitBuilding();
    finishWork();
    build.clear();
    sound.play("open");
    input.keys.clear();
    buildMenu.show();
    mouseLook.menuOpened();
    return;
  }
  if (buildMenu.open) return;
  if (action === "pause") return pauseGame();
  if (action === "edit") {
    if (build.editing) return exitBuilding();
    finishWork();
    build.setEditing(true);
    sound.play("select");
    mouseLook.menuClosed(true);
    return;
  }
  if (action === "interact" && !build.active && !build.editing && !construction.active) {
    if (station.pressAirlock(player.group.position)) return sound.play("hatch");
    const machine = nearestMachine();
    if (machine) {
      input.keys.clear();
      sound.play("open");
      machinePanel.show(machine);
      mouseLook.menuOpened();
    }
    return;
  }
  if (action === "view") {
    sound.play("view");
    flightView.toggle();
    document.body.classList.toggle("orbit-view", !flightView.firstPerson);
  } else if (action === "reset") {
    finishWork();
    build.clear();
    sound.play("reset");
    player.reset();
    flightView.reset();
  } else if (action) {
    e.preventDefault();
    input.keys.add(e.code);
  }
});
addEventListener("wheel", (e) => {
  if (build.active && !usingCursor()) build.rotate(e.deltaY > 0 ? 1 : -1);
  else if (!usingCursor() && !flightView.firstPerson && e.target === canvas) {
    flightView.zoom(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1));
  }
}, { passive: true });

// --- Loop ---
const clock = new THREE.Clock();

function frame() {
  requestAnimationFrame(frame);
  const elapsed = clock.getDelta();
  const dt = Math.min(elapsed, 0.1);

  if (pause.open) return;
  orbit.update(dt);
  // The newly mounted item joins the resource pool when welding finishes.
  resources.update(dt, orbit, construction.active ? build.built.slice(0,-1) : build.built);

  const bounds = station.userData.bounds;
  const focus = THREE.MathUtils.clamp(player.group.position.x, bounds.min.x+12, bounds.max.x-12);
  sun.target.position.set(focus, THREE.MathUtils.clamp(player.group.position.y,bounds.min.y,bounds.max.y), THREE.MathUtils.clamp(player.group.position.z, bounds.min.z, bounds.max.z));
  sun.position.copy(sun.target.position).addScaledVector(orbit.sunDir, 65);
  sun.intensity = 3.7 * orbit.solarFactor;
  sun.target.updateMatrixWorld();
  earth.userData.updateSun(orbit.sunDir, dt);
  station.lightAisle(player.group.position);

  const intent = input.intent;
  flightView.look(intent.yaw * 1.6 * dt, intent.pitch * 1.6 * dt);
  // Orbit freely while stopped. Horizontal thrust follows the view heading.
  if (!flightView.firstPerson && (intent.forward || intent.strafe)) {
    flightView.setHeading(flightView.yaw);
  }
  station.updateAirlocks(dt, player.group.position);
  // Do not charge time before the click to the first approach frame.
  const approachDt = approachStarted === null ? elapsed : Math.min(elapsed,(performance.now()-approachStarted)/1000);
  approachStarted = null;
  const assisted = construction.update(construction.welding || construction.retracting ? dt : approachDt);
  if (!construction.active && repeatBuild) {
    build.select(repeatBuild);
    repeatBuild = null;
  }
  player.update(dt, assisted ?? intent);
  sound.torch(construction.welding ? 1 : 0);
  sound.thrust(player.thrust);
  machinePanel.update();
  player.group.updateMatrixWorld();
  updateCamera();
  construction.pose();
  if (build.active || build.editing) build.update();
  updateHud();
  renderer.render(scene, camera);
}

function updateHud() {
  hud.update(resources, orbit);
  hotbar.select(repeatBuild ?? build.currentId);
  const aiming = build.active || build.editing;
  buildReticle.classList.toggle("hidden", !aiming);
  buildHint.classList.toggle("hidden", !aiming && !construction.active);
  const overlay = document.getElementById("hud");
  overlay.classList.toggle("editing", !!build.editing);
  overlay.classList.toggle("placeable", !!(build.active && build.result.valid || construction.active));
  if (aiming || construction.active || usingCursor()) {
    hud.prompt(null);
    if (usingCursor()) return;
    const locked = document.pointerLockElement === canvas;
    let hint;
    let progress;
    if (construction.active) {
      const stage = construction.retracting ? "Retracting" : construction.welding ? "Welding" : "Approaching";
      hint = `<b>${stage} · ${getBuildable(repeatBuild).name}</b> &nbsp; RMB Finish now`;
      progress = construction.progress;
    } else if (build.editing) {
      const target = build.editTarget;
      const name = target ? getBuildable(target.userData.defId).name : "Aim at a built object";
      const action = !locked ? "Click to resume aiming" : build.editReason || (target ? "LMB Remove" : "");
      hint = `<b>Edit · ${name}</b><br>${action} &nbsp; RMB Exit`;
    } else {
      const def = getBuildable(build.currentId);
      const blocked = build.hologram.visible && build.hologram.userData.anchor;
      const status = build.result.reason || (!locked ? "Click to resume aiming" : build.result.valid
        ? "LMB Place" : blocked ? "Insufficient clearance" : "Aim at " + placementTarget(def));
      hint = `<b>${def.name} · ${status}</b><br>${fmtCost(def.cost)} &nbsp; · &nbsp; RMB Cancel`;
    }
    if (progress != null) hint += "<progress max='1'></progress>";
    if (buildHint.dataset.hint !== hint) {
      buildHint.dataset.hint = hint;
      buildHint.innerHTML = hint;
    }
    if (progress != null) buildHint.lastElementChild.value = progress;
    return;
  }

  const control = airlockControl(station.airlocks,player.group.position);
  const key = input.label("interact");
  if (control) {
    hud.prompt(control.target,camera,control.prompt.replace("[E] ",""),control.press ? key : "");
    return;
  }
  const near = nearestMachine();
  if (near) hud.prompt(near,camera,"Inspect " + getBuildable(near.userData.defId).name,key);
  else hud.prompt(null);
}
function fmtCost(cost) {
  return Object.entries(cost).map(([k, v]) => v + " " + k).join(", ");
}

frame();

// Dev hook for automated verification and debugging. Harmless in production.
window.__OF__ = { build, station, player, orbit, resources, camera, flightView, machinePanel, buildMenu, sound, hotbar, input, pause, construction };

// Self-test: ?selftest=1 auto-places machines on hull sockets so the placement
// and machine-panel paths can be verified without manual aiming.
if (new URLSearchParams(location.search).has("selftest")) {
  const sockets = station.userData.sockets;
  const place = (id, socket) => {
    build.select(id);
    camera.lookAt(socket.position);
    camera.updateMatrixWorld();
    build.update();
    return build.commit();
  };
  const d = place("drill", sockets.find(s => s.center.x === -6 && s.center.z < 0));
  const s = place("smelter", sockets.find(s => s.center.x === -2 && s.center.z > 0));
  resources.ore = 40; // give the sim something to refine

  build.clear();
  window.__selftest = { placed: [d && d.userData.tag, s && s.userData.tag], built: build.built.length };
}

