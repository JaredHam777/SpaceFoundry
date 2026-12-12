import * as THREE from "three";

// Build in station-relative coordinates, then parent to Earth so the gate
// follows the same transfer trajectory as the planet.
export function orbitalWorks(earth) {
  const works=new THREE.Group();
  works.quaternion.copy(earth.quaternion).invert();
  works.position.copy(earth.position).negate().applyQuaternion(works.quaternion);
  const alloy=new THREE.MeshStandardMaterial({color:0x556573,metalness:.6,roughness:.4,emissive:0x111622});
  const amber=new THREE.MeshBasicMaterial({color:0xffb458,toneMapped:false});
  const gate=new THREE.Group();
  gate.position.set(720,-170,-440);
  gate.lookAt(0,0,0);
  works.add(gate);
  for(let i=0;i<3;i++) {
    const r=175+i*44;
    for(const [radius,width,material] of [[r,10,alloy],[r-10,1.6,amber],[r+13,2,alloy]]) {
      const hoop=new THREE.Mesh(new THREE.TorusGeometry(radius,width,10,128),material);
      hoop.position.z=-i*55;
      gate.add(hoop);
    }
  }
  const block=new THREE.BoxGeometry();
  const ribs=new THREE.InstancedMesh(block,alloy,96);
  const beacons=new THREE.InstancedMesh(block,amber,96);
  const transform=new THREE.Object3D();
  for(let i=0;i<96;i++) {
    const a=i*Math.PI/48;
    transform.position.set(Math.cos(a)*219,Math.sin(a)*219,-55);
    transform.rotation.set(0,-.68,a,"ZXY");
    transform.scale.set(i%8?5:26,i%8?4:19,168);
    transform.updateMatrix();
    ribs.setMatrixAt(i,transform.matrix);
    transform.translateZ(85);
    transform.scale.set(4,3,2);
    transform.updateMatrix();
    beacons.setMatrixAt(i,transform.matrix);
  }
  gate.add(ribs,beacons);
  const hubs=new THREE.InstancedMesh(new THREE.CylinderGeometry(5,6,45,10),alloy,72);
  const docks=new THREE.InstancedMesh(new THREE.TorusGeometry(19,3,6,24),alloy,72);
  const trim=new THREE.InstancedMesh(new THREE.TorusGeometry(19,1,6,24),amber,72);
  for(let i=0;i<72;i++) {
    const a=i*2.4,d=560+(i*139)%1400;
    transform.position.set(Math.cos(a)*d,Math.sin(i*19)*180-130,Math.sin(a)*d);
    transform.rotation.set(.2*Math.sin(i),0,.14*Math.cos(i));
    transform.scale.setScalar(.4+(i%7)/9);
    transform.updateMatrix();
    hubs.setMatrixAt(i,transform.matrix);
    transform.rotateX(Math.PI/2);
    transform.updateMatrix();
    docks.setMatrixAt(i,transform.matrix);
    transform.translateZ(3*transform.scale.x);
    transform.updateMatrix();
    trim.setMatrixAt(i,transform.matrix);
  }
  works.add(hubs,docks,trim);
  earth.add(works);
}
