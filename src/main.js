import * as THREE from "three";
import { OrbitClock } from "./core/OrbitClock.js";
import { Input } from "./core/Input.js";
import { Resources } from "./sim/Resources.js";
import { HUD } from "./ui/HUD.js";
import { BuildMenu } from "./ui/BuildMenu.js";
import { createSkybox } from "./world/Skybox.js";
import { createEarth } from "./world/Earth.js";
import { createStation } from "./world/Station.js";
import { PlayerCore } from "./player/PlayerCore.js";
import { BuildSystem } from "./build/BuildSystem.js";
import { getBuildable } from "./build/Buildables.js";
import { MachinePanel } from "./ui/MachinePanel.js";

const canvas = document.getElementById("app");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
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
scene.add(sun);
scene.add(new THREE.AmbientLight(0x223344, 0.6));

const earth = createEarth(2000);
earth.position.set(0, -2000 - 460, 0);
scene.add(earth);

const station = createStation();
station.add(new THREE.PointLight(0x88ccff, 1.2, 60, 2));
scene.add(station);

const player = new PlayerCore();
scene.add(player.group);

// --- Systems ---
const orbit = new OrbitClock();
const resources = new Resources();
const input = new Input();
const hud = new HUD();

// Build system.
const world = { station, sockets: station.userData.sockets };
const build = new BuildSystem(scene, camera, renderer, world);

const buildHint = document.getElementById("build-hint");
const buildMenu = new BuildMenu((id) => {
  const def = build.select(id);
  hud.setPrompt("");
  buildHint.classList.remove("hidden");
  buildHint.innerHTML = "<b>LMB</b> place &nbsp; <b>Scroll</b> rotate &nbsp; <b>Esc</b> cancel" +
    (def.twoClick ? " &nbsp; <i>two clicks for a tube</i>" : "");
});

const machinePanel = new MachinePanel(() => {});

/** Find a machine the core is close enough to interact with. */
function nearestMachine() {
  let best = null, bestD = 6;
  for (const b of build.built) {
    const def = getBuildable(b.userData.defId);
    if (!def || def.kind !== "machine") continue;
    const d = camera.position.distanceTo(b.position);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

let firstPerson = true;
camera.rotation.order = "YXZ";

// --- Resize ---
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// --- Mouse ---
canvas.addEventListener("mousedown", (e) => {
  if (build.active) {
    if (e.button === 0) build.commit();
    else if (e.button === 2) build.clear();
    else if (e.button === 1) build.rotate(1);
    return;
  }
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("keydown", (e) => {
  if (e.code === "KeyE" && !build.active) {
    const m = nearestMachine();
    if (m) machinePanel.show(m);
  }
  if (e.code === "Escape") {
    if (machinePanel.open) machinePanel.close();
  }
});
addEventListener("wheel", (e) => {
  if (build.active) build.rotate(e.deltaY > 0 ? 1 : -1);
}, { passive: true });

// --- Loop ---
const clock = new THREE.Clock();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);

  orbit.update(dt);
  resources.update(dt, orbit, build.built);

  sun.position.copy(orbit.sunDir).multiplyScalar(500);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
  earth.userData.updateSun(orbit.sunDir);

  // Player.
  if (input.justPressed("KeyV")) firstPerson = !firstPerson;
  if (input.justPressed("KeyR") && !build.active) player.reset();
  if (input.justPressed("KeyB")) buildMenu.toggle();
  player.update(dt, input.intent);

  // Build.
  if (build.active) build.update();
  machinePanel.update();

  // Camera.
  if (firstPerson) {
    const head = new THREE.Vector3(0, 0.35, 0.4).applyMatrix4(player.group.matrixWorld);
    camera.position.copy(head);
    camera.quaternion.copy(player.group.quaternion);
    player.group.visible = false;
  } else {
    player.group.visible = true;
    const back = new THREE.Vector3(0, 1.2, 5).applyMatrix4(player.group.matrixWorld);
    camera.position.lerp(back, 1 - Math.exp(-8 * dt));
    camera.lookAt(player.group.position);
  }

  updateHud();
  input.endFrame();
  renderer.render(scene, camera);
}

function updateHud() {
  hud.update(resources, orbit);

  if (build.active) {
    const def = getBuildable(build.currentId);
    const state = build.result.state;
    const label = state === "valid" ? "VALID" : state === "soft" ? "SOFT CLEARANCE" : "BLOCKED";
    buildMenu.setInfo("PLACING " + def.name.toUpperCase() + "  //  " + label + "  //  " + fmtCost(def.cost), state !== "invalid");
    hud.setContext("");
    hud.setPrompt("");
    return;
  }

  buildHint.classList.add("hidden");

  const distStation = camera.position.distanceTo(new THREE.Vector3(0, 0, 0));
  const near = nearestMachine();
  if (near) {
    const def = getBuildable(near.userData.defId);
    hud.setPrompt("[E] INSPECT " + def.name.toUpperCase());
    hud.setContext("MACHINE IN RANGE // " + near.userData.tag);
    return;
  }
  if (distStation < 30) {
    hud.setContext("DOCKED WITH HABITAT TUBE // SOCKETS: " + station.userData.sockets.length + " AVAILABLE");
    hud.setPrompt(distStation < 8 ? "[B] OPEN BUILD MENU" : "");
  } else {
    hud.setContext("");
    hud.setPrompt("");
  }
}

function fmtCost(cost) {
  return Object.entries(cost).map(([k, v]) => v + " " + k).join(", ");
}

frame();

// Dev hook for automated verification and debugging. Harmless in production.
window.__OF__ = { build, station, player, orbit, resources, camera, machinePanel, buildMenu };

// Self-test: ?selftest=1 auto-places machines on hull sockets so the placement
// and machine-panel paths can be verified without manual aiming.
if (new URLSearchParams(location.search).has("selftest")) {
  const sockets = station.userData.sockets;
  const place = (id, socket, rot) => {
    build.select(id);
    build.rotationSteps = rot || 0;
    build.hologram.position.copy(socket.position);
    build.hologram.userData.snappedPos = socket.position.clone();
    build.hologram.userData.validity = "valid";
    return build.commit();
  };
  const d = place("drill", sockets[0], 2);
  const s = place("smelter", sockets[4], 0);
  resources.ore = 40; // give the sim something to refine
  if (s) machinePanel.show(s);
  build.clear();
  // Park at an exterior vantage so the placed machines are visible.
  firstPerson = false;
  player.group.position.set(-4, 3, 16);
  window.__selftest = { placed: [d && d.userData.tag, s && s.userData.tag], built: build.built.length };
}

