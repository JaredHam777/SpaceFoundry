import { icon } from "./Inventory.js";
/**
 * Thin wrapper around the DOM HUD. Keeps all element lookups in one place so the
 * markup can move without touching the sim.
 */
export class HUD {
  constructor() {
    this.el = {
      orbit: document.getElementById("hud-orbit"),
      sun: document.getElementById("hud-sun"),
      solar: document.getElementById("hud-solar"),
      battery: document.getElementById("hud-battery"),
      batteryFill: document.getElementById("hud-battery-fill"),
      water: document.getElementById("hud-water"),
      waterFill: document.getElementById("hud-water-fill"),
      fuelFill: document.getElementById("hud-fuel-fill"),
      fuel: document.getElementById("hud-fuel"),
      money: document.getElementById("hud-money"),
      ore: document.getElementById("hud-ore"),
      aluminum: document.getElementById("hud-aluminum"),
      iron: document.getElementById("hud-iron"),
      steel: document.getElementById("hud-steel"),
      prompt: document.getElementById("hud-prompt"),
    };
    for(const key of ["money","science","water","fuel","ore","processor","aluminum","iron","steel"])
      document.getElementById("hud-"+key).previousElementSibling.insertAdjacentHTML("afterbegin",icon(key));
    this._lastPrompt = null;
  }

  update(res, orbit) {
    const e = this.el;
    e.orbit.textContent = Math.round(orbit.phase * 100) + "%";
    e.sun.textContent = orbit.isDay ? "DAYLIGHT" : "ECLIPSE";
    e.sun.style.color = orbit.isDay ? "#ffcf6b" : "#6f9cb5";
    e.solar.textContent = fmtW(res.solarNow) + " / " + fmtW(res.drawNow);

    e.battery.textContent = fmtEnergy(res.battery) + " / " + fmtEnergy(res.batteryCapacity);
    e.batteryFill.style.width = Math.round((res.battery / res.batteryCapacity) * 100) + "%";
    e.batteryFill.style.background = res.netNow >= 0
      ? "linear-gradient(90deg,#1a7fa8,#4fd6ff)"
      : "linear-gradient(90deg,#a85c1a,#ffcf6b)";

    // Stock has no hard cap. Keep each starting reserve as the full reference.
    e.waterFill.style.width = Math.min(100, res.water / 500 * 100) + "%";
    e.fuelFill.style.width = Math.min(100, res.fuel / 130 * 100) + "%";
    e.water.textContent = fmtMass(res.water);
    e.fuel.textContent = fmtMass(res.fuel);
    e.money.textContent = fmtMoney(res.money);
    e.ore.textContent = fmtMass(res.ore);
    e.aluminum.textContent = fmtMass(res.aluminum);
    e.iron.textContent = fmtMass(res.iron);
    e.steel.textContent = fmtMass(res.steel);
  }

  // Project the selected machine or hatch into CSS pixels after camera updates.
  prompt(target, camera, text, key) {
    const el = this.el.prompt;
    if (!target) return el.classList.add("hidden");
    this.point ??= target.position.clone();
    const p = target.getWorldPosition(this.point).project(camera);
    if (Math.abs(p.x)>1 || Math.abs(p.y)>1 || Math.abs(p.z)>1)
      return el.classList.add("hidden");
    el.classList.remove("hidden");
    if (this._lastPrompt !== key+text) {
      this._lastPrompt = key+text;
      el.firstElementChild.textContent = key;
      el.lastElementChild.textContent = text;
    }
    el.style.left = "clamp(105px, " + ((1+p.x)*50) + "%, calc(100% - 105px))";
    el.style.top = "max(52px, " + ((1-p.y)*50) + "%)";
  }
}

function fmtW(w) {
  if (Math.abs(w) >= 1e6) return (w / 1e6).toFixed(2) + " MW";
  if (Math.abs(w) >= 1e3) return (w / 1e3).toFixed(1) + " kW";
  return Math.round(w) + " W";
}
function fmtEnergy(j) {
  if (Math.abs(j) >= 1e9) return (j / 1e9).toFixed(2) + " GJ";
  if (Math.abs(j) >= 1e6) return (j / 1e6).toFixed(2) + " MJ";
  if (Math.abs(j) >= 1e3) return (j / 1e3).toFixed(1) + " kJ";
  return Math.round(j) + " J";
}
function fmtMass(kg) {
  if (Math.abs(kg) >= 1000) return (kg / 1000).toFixed(2) + " t";
  return Math.round(kg) + " kg";
}
function fmtMoney(cr) {
  return Math.round(cr).toLocaleString() + " cr";
}
