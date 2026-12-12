import * as THREE from "three";
import { BUILDABLES } from "../src/build/Buildables.js";

const renderer = new THREE.WebGLRenderer({ alpha:true, antialias:true });
renderer.setSize(540,420);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xf3faff,0xb5c8da,1.75));
for (const [color, intensity, x,y,z] of [
  [0xffedd3,3.4,-3,5,4], [0xb2ecff,4,1,2,-4], [0xc6deff,1.6,4,1,2]
]) {
  const light = new THREE.DirectionalLight(color,intensity);
  light.position.set(x,y,z);
  scene.add(light);
}
const cam = new THREE.OrthographicCamera(-1,1,1,-1,.01,100);
const catalog = {};
for (const def of Object.values(BUILDABLES)) {
  const model = def.makeMesh(false);
  if(def.specialist) {
    // Expose the instrument racks behind the near hull.
    model.remove(...model.children.slice(0,2));
    model.remove(...model.children.slice(2));
  }
  scene.add(model);
  const bounds = new THREE.Box3().setFromObject(model,true);
  const center = bounds.getCenter(new THREE.Vector3());
  const eye = { hull_segment:[1,.51,1.15], junction:[.84,.74,1], solar_panel:[.9,.82,.45], airlock:[1,.36,.58] };
  cam.position.set(...(eye[def.id] || [.67,.47,1.42])).normalize().multiplyScalar(30).add(center);
  cam.lookAt(center);
  cam.updateMatrixWorld();
  // Fit the silhouette in camera space, including mounting hardware.
  const fit = new THREE.Box3(), point = new THREE.Vector3();
  model.traverse(o=>{
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    const mat = new THREE.Matrix4().multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld);
    for(let i=0;i<pos.count;i++)fit.expandByPoint(point.fromBufferAttribute(pos,i).applyMatrix4(mat));
  });
  const size = fit.getSize(point);
  const half = .55*Math.max(size.x*420/540,size.y);
  const {x,y} = fit.getCenter(point);
  Object.assign(cam,{left:x-half*540/420,right:x+half*540/420,top:y+half,bottom:y-half});
  cam.updateProjectionMatrix();
  renderer.render(scene,cam);
  catalog[def.id] = renderer.domElement.toDataURL("image/webp",.95);
  scene.remove(model);
}
window.catalog = catalog;
