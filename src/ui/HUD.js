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
      fuel: document.getElementById("hud-fuel"),
      money: document.getElementById("hud-money"),
      ore: document.getElementById("hud-ore"),
      aluminum: document.getElementById("hud-aluminum"),
      iron: document.getElementById("hud-iron"),
      steel: document.getElementById("hud-steel"),
      context: document.getElementById("hud-context"),
      prompt: document.getElementById("hud-prompt"),
    };
    this._lastCtx = null;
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

    e.water.textContent = fmtMass(res.water);
    e.fuel.textContent = fmtMass(res.fuel);
    e.money.textContent = fmtMoney(res.money);
    e.ore.textContent = fmtMass(res.ore);
    e.aluminum.textContent = fmtMass(res.aluminum);
    e.iron.textContent = fmtMass(res.iron);
    e.steel.textContent = fmtMass(res.steel);
  }

  /** Context panel: what the AI can do right now. */
  setContext(text) {
    if (text === this._lastCtx) return;
    this._lastCtx = text;
    if (!text) {
      this.el.context.classList.add("hidden");
    } else {
      this.el.context.textContent = text;
      this.el.context.classList.remove("hidden");
    }
  }

  /** Center-screen interaction prompt. */
  setPrompt(text) {
    if (text === this._lastPrompt) return;
    this._lastPrompt = text;
    if (!text) {
      this.el.prompt.classList.add("hidden");
    } else {
      this.el.prompt.textContent = text;
      this.el.prompt.classList.remove("hidden");
    }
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

