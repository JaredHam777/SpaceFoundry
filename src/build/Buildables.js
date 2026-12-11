import * as THREE from "three";

/**
 * Buildable definitions. Each entry knows how to build its real geometry, its
 * hologram geometry, its footprint (for clearance checks), and its cost.
 *
 * Sizes are in metres, matching the 1m build grid.
 */
export const CATEGORIES = ["Structure", "Power", "Production", "Logistics"];

function mat(color, metalness = 0.7, roughness = 0.4) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

export const BUILDABLES = {
  hull_segment: {
    id: "hull_segment",
    name: "Hull Segment",
    category: "Structure",
    kind: "module",
    cost: { steel: 40, aluminum: 20 },
    // Half-extents of the occupancy box.
    half: new THREE.Vector3(3, 3, 3),
    snapTo: ["anchor", "grid"],
    makeMesh() {
      const g = new THREE.Group();
      const shell = new THREE.Mesh(
        new THREE.CylinderGeometry(3, 3, 6, 32, 1, true),
        mat(0x9aa3ad, 0.85, 0.4)
      );
      shell.rotation.z = Math.PI / 2;
      g.add(shell);
      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.22, 12, 40), mat(0x3a4048, 0.7, 0.5));
        ring.position.x = s * 3;
        ring.rotation.y = Math.PI / 2;
        g.add(ring);
      }
      return g;
    },
  },

  solar_panel: {
    id: "solar_panel",
    name: "Solar Array",
    category: "Power",
    kind: "module",
    cost: { aluminum: 30, silicon: 20 },
    half: new THREE.Vector3(4, 0.3, 2.5),
    snapTo: ["anchor", "grid"],
    // Power is a station-wide pool, so a generator just adds to the bus.
    power: { generate: 60000 },
    makeMesh() {
      const g = new THREE.Group();
      const panel = new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 5), mat(0x22304a, 0.6, 0.25));
      g.add(panel);
      // Cell grid lines.
      const lineMat = new THREE.LineBasicMaterial({ color: 0x4fd6ff, transparent: true, opacity: 0.35 });
      for (let i = -3; i <= 3; i++) {
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(i, 0.11, -2.5), new THREE.Vector3(i, 0.11, 2.5)]);
        g.add(new THREE.Line(geo, lineMat));
      }
      return g;
    },
  },

  drill: {
    id: "drill",
    name: "Ore Drill",
    category: "Production",
    kind: "machine",
    cost: { steel: 25, iron: 15 },
    half: new THREE.Vector3(1.5, 1.5, 1.5),
    snapTo: ["socket", "grid"],
    power: { draw: 12000 },
    process: { in: "ore", out: "ore", rate: 2.0 },
    status: "IDLE",
    makeMesh() {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), mat(0x5a626c, 0.8, 0.45));
      g.add(base);
      const bit = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 12), mat(0xcaa24a, 0.9, 0.3));
      bit.position.set(0, 1.6, 0);
      bit.rotation.x = Math.PI;
      g.add(bit);
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 12), mat(0x4fd6ff, 0.2, 0.3));
      port.rotation.z = Math.PI / 2;
      port.position.set(1.35, 0, 0);
      g.add(port);
      return g;
    },
  },

  smelter: {
    id: "smelter",
    name: "Smelter",
    category: "Production",
    kind: "machine",
    cost: { steel: 30, iron: 20 },
    half: new THREE.Vector3(2, 1.6, 1.6),
    snapTo: ["socket", "grid"],
    power: { draw: 25000 },
    process: { in: "ore", out: "iron", rate: 1.0 },
    status: "IDLE",
    makeMesh() {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3, 3), mat(0x6b5340, 0.75, 0.6));
      g.add(body);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.2), mat(0x2a2f36, 0.6, 0.5));
      door.position.set(0, -0.2, 1.5);
      g.add(door);
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.6, 12), mat(0x3a4048, 0.7, 0.5));
      chimney.position.set(1, 2, 0);
      g.add(chimney);
      return g;
    },
  },

  tube: {
    id: "tube",
    name: "Conveyor Tube",
    category: "Logistics",
    kind: "tube",
    cost: { steel: 4 },
    half: new THREE.Vector3(0.4, 0.4, 0.4),
    snapTo: ["port", "grid"],
    // Tubes are two-click: build a segment between two points.
    twoClick: true,
    color: 0x4fd6ff,
    makeMesh(length) {
      const g = new THREE.Group();
      const run = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, length || 2, 10),
        mat(0x4fd6ff, 0.4, 0.35)
      );
      run.rotation.z = Math.PI / 2;
      g.add(run);
      return g;
    },
  },
};

export function getBuildable(id) {
  return BUILDABLES[id];
}

