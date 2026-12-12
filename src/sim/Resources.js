import { allocate } from "./Allocation.js";
import { balancePipes, connected, inputs, outputs } from "./Pipes.js";
import { stockKeys } from "./Campaign.js";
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

    this.reserve={};
    this.water = 500;    // kg
    for (const key of stockKeys) this[key] ??= 0;
    Object.assign(this,{processor:1,steel:395,iron:100,aluminum:190,silicon:20,fuel:130});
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
    const lines=[];
    for (const m of machines) {
      const def = getBuildable(m.userData.defId);
      if (!def) continue;
      if (def.power?.generate) peak += def.power.generate;
      if (def.id==='auger' && !m.userData.enabled) continue;
      if(m.userData.paused || !connected(m)) continue;
      if(def.process) lines.push({machine:m,recipe:def.process,draw:def.power.draw});
      else machineDraw+=def.power?.draw||0;
    }
    const unlimited=this.options?.unlimited;
    const limits=balancePipes(lines,unlimited
      ?new Map(lines.map(({machine,recipe})=>[machine,recipe.rate*dt]))
      :allocate(lines,this,this.reserve,dt));
    for(const {machine,recipe,draw} of lines)
      machineDraw+=draw*limits.get(machine)/Math.max(.000001,recipe.rate*dt);

    this.solarNow = peak * orbit.solarFactor;

    // Share the available bus capacity and track actual processed mass.
    const available = Math.max(0,this.solarNow + this.battery/Math.max(dt,.001) - this.baseDraw);
    this.throttle = !this.options?.power && machineDraw > 0 ? clamp01(available / machineDraw) : 1;
    this.drawNow = this.baseDraw;
    for (const m of machines) {
      const def = getBuildable(m.userData.defId);
      if (m.userData.paused || def?.id==='auger' && !m.userData.enabled) {
        Object.assign(m.userData,{actualDraw:0,status:"PAUSED",throughput:0});
        continue;
      }
      if(!connected(m)) {
        Object.assign(m.userData,{actualDraw:0,status:"CONNECT PIPES",throughput:0});
        continue;
      }
      if (!def?.process) {
        m.userData.actualDraw=(def?.power?.draw||0)*this.throttle;
        this.drawNow+=m.userData.actualDraw;
        continue;
      }
      const recipe = def.process;
      const requested = recipe.rate * dt;
      const mass=limits.get(m)*this.throttle;
      const storage=key=>!m.ports || m.ports[key].link==="wall";
      if(!unlimited) for (const [key,fraction] of Object.entries(inputs(recipe))) {
        if(storage(key)) this._stock(key,-mass*fraction);
      }
      for (const [key,fraction] of Object.entries(outputs(recipe))) {
        if(storage(key)) this._stock(key,mass*fraction);
      }
      m.userData.actualDraw = requested ? def.power.draw * mass/requested : 0;
      const piped=Object.values(m.ports??{}).some(p=>p.link!=="wall");
      m.userData.status = !this.throttle ? "NO POWER" : mass > 0 ? "RUNNING" : piped?"LINE BLOCKED":"AWAITING INPUT";
      m.userData.throughput = dt ? mass*60/dt : 0;
      this.drawNow += m.userData.actualDraw;
    }
    this.netNow = this.solarNow - this.drawNow;
    this.battery = this.options?.power ? this.batteryCapacity : clamp(this.battery + this.netNow * dt, 0, this.batteryCapacity);
  }

  _stock(key, delta) {
    if (delta === undefined) return this[key] || 0;
    const value=(this[key]||0)+delta;
    this[key]=value<1e-10?0:value;
  }
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function clamp01(v) { return clamp(v, 0, 1); }
