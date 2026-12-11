import * as THREE from "three";

/**
 * Drives the 20-minute orbit. The station sits at a fixed local position; we model
 * the sun as orbiting the station so lighting sweeps through a full day/night cycle.
 */
export const ORBIT_PERIOD = 20 * 60; // seconds per full orbit

export class OrbitClock {
  constructor() {
    this.t = 0;
    this.period = ORBIT_PERIOD;
    this.sunDir = new THREE.Vector3(1, 0, 0);
  }

  update(dt) {
    this.t = (this.t + dt) % this.period;
    const a = (this.t / this.period) * Math.PI * 2;
    // Sun sweeps around the station in the orbital plane with a slight axial tilt.
    this.sunDir.set(Math.cos(a), Math.sin(a) * 0.15, Math.sin(a)).normalize();
  }

  get phase() { return this.t / this.period; }

  /** 0..1 how much sunlight reaches the station (eclipse shortens this). */
  get solarFactor() {
    // Simple model: daylight when the sun is roughly facing the station's sunward side.
    const f = this.sunDir.dot(new THREE.Vector3(1, 0, 0));
    return THREE.MathUtils.clamp(f * 1.4 + 0.1, 0, 1);
  }

  get isDay() { return this.solarFactor > 0.15; }
}

