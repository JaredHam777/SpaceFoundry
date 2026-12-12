import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import jacketUrl from "../../assets/models/jacket.glb?url";
import arrayUrl from "../../assets/models/solar_array.glb?url";


const loader = new GLTFLoader();
const [jacket, array] = await Promise.all(
  [jacketUrl, arrayUrl].map(url => loader.loadAsync(url))
);

export function createJacket(length = 8, radius = 4.38) {
  const shell = jacket.scene.clone();
  shell.scale.set(length / 8, radius / 4.38, radius / 4.38);
  return shell;
}

export function createWing() {
  return array.scene.clone();
}
