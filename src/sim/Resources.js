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
    this.hydrogen = this.oxygen = this.carbon = 0;
    this.glass = this.components = 0;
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

    // Share the available bus capacity and track actual processed mass.
    const available = Math.max(0,this.solarNow + this.battery/Math.max(dt,.001) - this.baseDraw);
    this.throttle = machineDraw > 0 ? clamp01(available / machineDraw) : 1;
    this.drawNow = this.baseDraw;
    for (const m of machines) {
      const def = getBuildable(m.userData.defId);
      if (!def?.process) continue;
      const recipe = def.process;
      const requested = recipe.rate * dt;
      let mass = requested * this.throttle;
      const inputs = recipe.inputs ?? { [recipe.in]:1 };
      const outputs = recipe.outputs ?? { [recipe.out]:1 };
      for (const [key,fraction] of Object.entries(inputs)) {
        mass = Math.min(mass,this._stock(key)/fraction);
      }
      for (const [key,fraction] of Object.entries(inputs)) this._stock(key,-mass*fraction);
      for (const [key,fraction] of Object.entries(outputs)) this._stock(key,mass*fraction);
      m.userData.actualDraw = requested ? def.power.draw * mass/requested : 0;
      m.userData.status = !this.throttle ? "NO POWER" : mass > 0 ? "RUNNING" : "AWAITING INPUT";
      m.userData.throughput = dt ? mass*60/dt : 0;
      this.drawNow += m.userData.actualDraw;
    }
    this.netNow = this.solarNow - this.drawNow;
    this.battery = clamp(this.battery + this.netNow * dt, 0, this.batteryCapacity);
  }

  _stock(key, delta) {
    if (delta === undefined) return this[key] || 0;
    this[key] = Math.max(0, (this[key] || 0) + delta);
  }
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function clamp01(v) { return clamp(v, 0, 1); }

