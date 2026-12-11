/**
 * The resource sim. Watts flow, joules store. Everything here is intentionally
 * legible: the HUD reads these numbers straight out.
 */
export class Resources {
  constructor() {
    this.batteryCapacity = 5_000_000; // J
    this.battery = 2_000_000;         // J
    this.solarPeak = 60_000;          // W at full sun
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
  }

  update(dt, orbit) {
    this.solarNow = this.solarPeak * orbit.solarFactor;
    this.drawNow = this.baseDraw;
    this.netNow = this.solarNow - this.drawNow;
    this.battery = Math.max(0, Math.min(this.batteryCapacity, this.battery + this.netNow * dt));
  }
}

