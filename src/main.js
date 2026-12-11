import * as THREE from "three";
import { OrbitClock } from "./core/OrbitClock.js";
import { Input } from "./core/Input.js";
import { Resources } from "./sim/Resources.js";
import { HUD } from "./ui/HUD.js";
import { createSkybox } from "./world/Skybox.js";
import { createEarth } from "./world/Earth.js";
import { createStation } from "./world/Station.js";
import { PlayerCore } from "./player/PlayerCore.js";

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
earth.position.set(0, -2000 - 460, 0); // hangs below the station, low orbit feel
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

let firstPerson = true;
camera.rotation.order = "YXZ";

// --- Resize ---
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// --- Loop ---
const clock = new THREE.Clock();
const _camDir = new THREE.Vector3();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);

  orbit.update(dt);
  resources.update(dt, orbit);

  // Sun.
  sun.position.copy(orbit.sunDir).multiplyScalar(500);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
  earth.userData.updateSun(orbit.sunDir);

  // Player.
  if (input.justPressed("KeyV")) firstPerson = !firstPerson;
  if (input.justPressed("KeyR")) player.reset();
  player.update(dt, firstPerson ? input.intent : { forward: 0, strafe: 0, up: 0, roll: 0, pitch: 0, yaw: 0 });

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

  // Context-sensitive prompts (first pass).
  const distToCore = camera.position.distanceTo(player.group.position);
  const stationCenter = new THREE.Vector3(0, 0, 0);
  const distStation = camera.position.distanceTo(stationCenter);

  if (distStation < 30) {
    hud.setContext("DOCKED WITH HABITAT TUBE // SOCKETS: " + station.userData.sockets.length + " AVAILABLE");
    hud.setPrompt(distStation < 8 ? "[E] INSPECT HULL" : "");
  } else {
    hud.setContext("");
    hud.setPrompt("");
  }
}

frame();

