import * as THREE from "three";

/**
 * The seed station: a single habitat tube with glass at both ends.
 * Greybox geometry for now; Blender hero models replace these later.
 */
export function createStation() {
  const group = new THREE.Group();
  group.name = "Station";

  const tubeLength = 24;
  const tubeRadius = 4;

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x9aa3ad,
    metalness: 0.85,
    roughness: 0.45,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9fd8ff,
    metalness: 0.0,
    roughness: 0.08,
    transmission: 0.9,
    transparent: true,
    opacity: 0.5,
    thickness: 0.5,
    ior: 1.45,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x3a4048,
    metalness: 0.7,
    roughness: 0.5,
  });

  // Outer hull (open cylinder, no caps).
  const hull = new THREE.Mesh(
    new THREE.CylinderGeometry(tubeRadius, tubeRadius, tubeLength, 48, 1, true),
    hullMat
  );
  hull.rotation.z = Math.PI / 2;
  hull.name = "Hull";
  group.add(hull);

  // Interior floor strip.
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(tubeLength, 0.4, tubeRadius * 1.2),
    frameMat
  );
  floor.position.y = -tubeRadius + 0.6;
  group.add(floor);

  // Ribbed frames along the tube.
  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(tubeRadius + 0.05, 0.18, 12, 48),
      frameMat
    );
    rib.position.x = i * (tubeLength / 5);
    rib.rotation.y = Math.PI / 2;
    group.add(rib);
  }

  // Glass ends.
  const glassGeo = new THREE.SphereGeometry(tubeRadius, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2.2);
  for (const sign of [-1, 1]) {
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.x = sign * (tubeLength / 2);
    glass.rotation.z = sign * -Math.PI / 2;
    glass.name = "GlassEnd";
    group.add(glass);
  }

  // A spare solar wing bracket to hint at future modules.
  const bracket = new THREE.Mesh(
    new THREE.BoxGeometry(2, 1, 1),
    frameMat
  );
  bracket.position.set(tubeLength / 2 - 3, tubeRadius, 0);
  group.add(bracket);

  // Approximate bounds for interaction distance checks.
  group.userData.bounds = new THREE.Box3(
    new THREE.Vector3(-tubeLength / 2 - 2, -tubeRadius - 1, -tubeRadius - 1),
    new THREE.Vector3(tubeLength / 2 + 2, tubeRadius + 1, tubeRadius + 1)
  );

  // Wall sockets where machines will later snap.
  group.userData.sockets = [];
  for (let i = -1; i <= 1; i++) {
    for (const ang of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
      const x = i * (tubeLength / 3);
      const y = Math.sin(ang) * (tubeRadius - 0.3);
      const z = Math.cos(ang) * (tubeRadius - 0.3);
      group.userData.sockets.push(new THREE.Vector3(x, y - (ang > Math.PI ? 0 : 0), z));
    }
  }

  return group;
}

