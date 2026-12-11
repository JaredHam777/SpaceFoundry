import { getBuildable } from "../build/Buildables.js";

/**
 * The resource sim. Watts flow, joules store. Power is a single station-wide pool
 * (v0.4): generators add to the bus, machines draw from it, and if the bus is short
 * the machines throttle proportionally instead of failing.
 */
export class Resources {
  constructor() {
    this.batteryCapacity = 5_000_000; // J
    this.battery = 2_000_000;         // J
    this.baseSolarPeak = 60_000;      // W at full sun, from the seed station itself
    this.baseDraw = 4_000;            // W idle station draw

    this.water = 500;    // kg
    this.fuel = 200;     // kg
    this.ore = 0;        // kg
    this.aluminum = 0;   // kg
    this.iron = 0;       // kg
    this.steel = 0;      // kg
    this.money = 5_000;  // credits

    this.solarNow = 0;
    this.drawNow = 0;
    this.netNow = 0;
    this.throttle = 1;   // 0..1 fraction of machine demand that power can cover
  }

  /**
   * @param {number} dt
   * @param {import("../core/OrbitClock.js").OrbitClock} orbit
   * @param {Array} machines placed machines with def ids and userData
   */
  update(dt, orbit, machines = []) {
    // Generation: seed solar plus any placed solar arrays.
    let peak = this.baseSolarPeak;
    let machineDraw = 0;
    for (const m of machines) {
      const def = getBuildable(m.userData.defId);
      if (!def) continue;
      if (def.power?.generate) peak += def.power.generate;
      if (def.power?.draw) machineDraw += def.power.draw;
    }

    this.solarNow = peak * orbit.solarFactor;
    this.drawNow = this.baseDraw + machineDraw;
    this.netNow = this.solarNow - this.baseDraw;

    // Throttle: how much of the machine demand the bus can actually serve.
    const available = this.battery > 0 ? this.solarNow : 0;
    this.throttle = machineDraw > 0 ? clamp01(available / machineDraw) : 1;

    // Battery: charges from surplus solar minus base draw.
    this.battery = clamp(this.battery + this.netNow * dt, 0, this.batteryCapacity);

    // Machines refine while powered.
    for (const m of machines) {
      const def = getBuildable(m.userData.defId);
      if (!def || !def.process) continue;
      m.userData.actualDraw = def.power.draw * this.throttle;
      const canRun = this.throttle > 0.05;
      m.userData.status = canRun ? "RUNNING" : "NO POWER";
      const rate = def.process.rate * this.throttle;
      m.userData.throughput = canRun ? rate * 60 : 0;
      if (canRun && def.process.in !== def.process.out) {
        const have = this._stock(def.process.in);
        const move = Math.min(have, rate * dt);
        if (move > 0) {
          this._stock(def.process.in, -move);
          this._stock(def.process.out, move * 0.7); // mass loss in refining
        }
      }
    }
  }

  _stock(key, delta) {
    if (delta === undefined) return this[key] || 0;
    this[key] = Math.max(0, (this[key] || 0) + delta);
  }
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function clamp01(v) { return clamp(v, 0, 1); }

