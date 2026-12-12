import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";

export const radius = .6;
const trees = new WeakMap();
const inverse = new THREE.Matrix4();
const local = new THREE.Vector3();
const hit = {point:new THREE.Vector3()};
const normal = new THREE.Vector3();
const contact = new THREE.Vector3();
const nearby = [];
const contacts = new WeakMap();

// Reuse the geometry index across repeated bays. Only actual installed meshes
// participate, including transparent windows and closed hatch leaves.
function nearestDepth(mesh, position) {
  const {geometry, matrixWorld} = mesh;
  local.copy(position).applyMatrix4(inverse.copy(matrixWorld).invert());
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  // Station modules and machines are rigid, occasionally reflected.
  if (geometry.boundingBox.distanceToPoint(local)>radius) return 0;
  let tree = trees.get(geometry);
  if (!tree) {
    tree = new MeshBVH(geometry,{indirect:true});
    trees.set(geometry,tree);
  }
  if (!tree.closestPointToPoint(local,hit,0,radius)) return 0;
  contact.subVectors(position,hit.point.applyMatrix4(matrixWorld));
  return radius-contact.length();
}

export function moveCore(position,velocity,dt,station,built) {
  if (dt<=0) return;
  if (velocity.lengthSq()<1e-14) {
    contacts.delete(station);
    return;
  }
  let impact = 0;
  const travel = velocity.length()*dt;
  nearby.length = 0;
  const addMesh = mesh => { if (mesh.isMesh && !mesh.userData.trim) nearby.push(mesh); };
  if(station.asteroid?.visible && station.asteroid.position.distanceTo(position)<20) station.asteroid.traverse(addMesh);
  // Use the section bounds only to narrow the search. Testing the actual
  // triangles keeps interior passageways open and also works outside the hull.
  for (const {section,box} of station.solids) {
    if (box.distanceToPoint(position)<travel+radius+1) section.traverse(addMesh);
  }
  for (const ends of [station.ends,station.verticalEnds]) {
    for (const end of ends) {
      if (end.position.distanceTo(position)<travel+radius+4.3) end.frame.traverse(addMesh);
    }
  }
  for (const item of built) {
    if (item.parent!==station && item.position.distanceTo(position)<travel+radius+3) {
      item.updateWorldMatrix(true,true);
      item.traverse(addMesh);
    }
  }

  // Substeps shorter than the radius prevent crossing thin shells. Resolve
  // deepest contacts first and preserve the velocity tangential to each wall.
  const steps = Math.max(1,Math.ceil(travel/(radius*.45)));
  for (let i=0;i<steps;i++) {
    position.addScaledVector(velocity,dt/steps);
    for (let pass=0;pass<5;pass++) {
      let depth = 0;
      for (const mesh of nearby) {
        const d = nearestDepth(mesh,position);
        if (d>depth) {
          depth = d;
          normal.copy(contact);
        }
      }
      if (!depth) break;
      normal.normalize();
      position.addScaledVector(normal,depth+.00001);
      const speed = Math.max(0,-velocity.dot(normal));
      impact = Math.max(impact,speed);
      velocity.addScaledVector(normal,speed);
    }
  }

  // One hit for all substeps, no chatter when continuously thrusting into
  // a wall. A new hard impact on another surface can still interrupt a slide.
  const previous = contacts.get(station) ?? 0;
  if (impact>0 && (!previous || impact>previous+1.4)) station.onImpact?.(impact);
  contacts.set(station,impact);
}
