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
    // Save elapsed time across power cycles so the sky never jumps when a
    // three-minute battery cycle wraps or a player resumes a save.
    this.t += dt;
    const a = (this.t % ORBIT_PERIOD / ORBIT_PERIOD) * Math.PI * 2;
    // Sun sweeps around the station in the orbital plane with a slight axial tilt.
    this.sunDir.copy(this.noon).multiplyScalar(Math.cos(a)).addScaledVector(this.tangent, Math.sin(a));
  }

  get phase() { return (this.t % this.period) / this.period; }

  /** 0..1 how much sunlight reaches the station (eclipse shortens this). */
  get solarFactor() {
    // Preserve production, eclipse duration and the station light envelope.
    const f = Math.cos(this.phase * 2 * Math.PI);
    return THREE.MathUtils.clamp(f * 1.4 + 0.1, 0, 1);
  }

  get isDay() { return this.solarFactor > 0.15; }
}

