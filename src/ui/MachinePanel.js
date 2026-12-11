import { getBuildable } from "../build/Buildables.js";

/**
 * The per-machine interaction panel. Opened by interacting with a placed machine.
 * Shows inputs, outputs, rate, power draw, and status. This is the one-panel-per-
 * machine model locked in v0.4: no global routing graph.
 */
export class MachinePanel {
  constructor(onClose) {
    this.onClose = onClose;
    this.el = document.getElementById("machine-panel");
    this.titleEl = document.getElementById("machine-panel-title");
    this.bodyEl = document.getElementById("machine-panel-body");
    this.machine = null;

    document.getElementById("machine-panel-close").addEventListener("click", () => this.close());
  }

  get open() { return !this.el.classList.contains("hidden"); }

  show(machine) {
    this.machine = machine;
    const def = getBuildable(machine.userData.defId);
    this.titleEl.textContent = def.name.toUpperCase() + "  //  " + machine.userData.tag;
    this._render();
    this.el.classList.remove("hidden");
  }

  _render() {
    const m = this.machine;
    if (!m) return;
    const def = getBuildable(m.userData.defId);
    const st = m.userData;

    const rows = [];
    const port = (label, kind) =>
      '<div class="mp-row"><span class="k">' + label + '</span><span class="v">' +
      (kind === "in" ? "INPUT" : "OUTPUT") + "</span></div>";

    if (def.power?.draw) port("Power draw", "in");
    if (def.power?.generate) port("Power output", "out");
    if (def.process) { port("Material in", "in"); port("Material out", "out"); }

    rows.push('<div class="mp-row"><span class="k">STATUS</span><span class="v">' + (st.status || def.status || "IDLE") + "</span></div>");
    if (st.throughput != null) {
      rows.push('<div class="mp-row"><span class="k">THROUGHPUT</span><span class="v">' + st.throughput.toFixed(1) + " kg/min</span></div>");
    }
    if (def.power?.draw) {
      rows.push('<div class="mp-row"><span class="k">POWER</span><span class="v">' + fmtW(st.actualDraw ?? 0) + " / " + fmtW(def.power.draw) + "</span></div>");
    }

    this.bodyEl.innerHTML = rows.join("");
  }

  update() {
    if (this.open) this._render();
  }

  close() {
    this.el.classList.add("hidden");
    this.machine = null;
    if (this.onClose) this.onClose();
  }
}

function fmtW(w) {
  if (Math.abs(w) >= 1e6) return (w / 1e6).toFixed(2) + " MW";
  if (Math.abs(w) >= 1e3) return (w / 1e3).toFixed(1) + " kW";
  return Math.round(w) + " W";
}

