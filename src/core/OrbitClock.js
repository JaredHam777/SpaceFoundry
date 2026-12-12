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
    this.noon = new THREE.Vector3(.34,.91,.24).normalize();
    this.tangent = new THREE.Vector3(0,0,1).projectOnPlane(this.noon).normalize();
    this.sunDir = this.noon.clone();
  }

  update(dt) {
    this.t = (this.t + dt) % this.period;
    const a = (this.t / this.period) * Math.PI * 2;
    // Sun sweeps around the station in the orbital plane with a slight axial tilt.
    this.sunDir.copy(this.noon).multiplyScalar(Math.cos(a)).addScaledVector(this.tangent, Math.sin(a));
  }

  get phase() { return this.t / this.period; }

  /** 0..1 how much sunlight reaches the station (eclipse shortens this). */
  get solarFactor() {
    // Simple model: daylight when the sun is roughly facing the station's sunward side.
    const f = this.sunDir.dot(this.noon);
    return THREE.MathUtils.clamp(f * 1.4 + 0.1, 0, 1);
  }

  get isDay() { return this.solarFactor > 0.15; }
}

