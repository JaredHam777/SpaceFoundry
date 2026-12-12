import { icon } from "./Inventory.js";
import { getBuildable } from "../build/Buildables.js";

const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat("en", {maximumFractionDigits: 2});

export class MachinePanel {
  constructor(resources, onClose) {
    this.resources = resources;
    this.onClose = onClose;
    this.el = byId("machine-panel");
    this.machine = null;
    this.toggle=document.createElement("button");
    this.toggle.id="toggle-machine";
    byId("machine-status").after(this.toggle);
    this.toggle.onclick=()=>{
      const u=this.machine.userData;
      u.paused=!u.paused;
      this.nextUpdate=0;
    };
    byId("machine-panel-close").onclick = () => this.close();
    this.el.onclick = e => { if (e.target === this.el) this.close(); };
  }

  get open() { return !!this.machine; }

  show(machine) {
    this.machine = machine;
    const def = getBuildable(machine.userData.defId);
    byId("machine-panel-title").textContent = def.name;
    byId("machine-tag").textContent = machine.userData.tag;
    byId("machine-image").src = `${import.meta.env.BASE_URL}catalog/` + (def.art??def.id) + ".webp";
    const recipe = def.process;
    this.flows = [];
    const rows = (label, materials) => Object.entries(materials).map(([key, fraction]) => {
      const index = this.flows.push({key, fraction}) - 1;
      return `<tr><th scope="row"><small>${label}</small>${icon(key)}${key}</th>
        <td id="flow-${index}"></td><td id="stock-${index}"></td></tr>`;
    }).join("");
    byId("machine-flows").innerHTML = `<table><thead><tr><th>Material</th><th>kg/min</th><th>Stock (kg)</th></tr></thead>
      <tbody>${rows("In", recipe.inputs ?? {[recipe.in]:1})}
      ${rows("Out", recipe.outputs ?? {[recipe.out]:1})}</tbody></table>`;
    this.meters = [["Feed rate", recipe.rate*60, "kg/min"], ["Power draw", def.power.draw/1000, "kW"]];
    byId("machine-meters").innerHTML = this.meters.map(([name,max,unit],i) =>
      `<label>${name}<span id="rate-${i}"></span><progress max="${max}" id="meter-${i}"></progress></label>`).join("");
    this.el.classList.remove("hidden");
    this.nextUpdate = 0;
    this.update();
    byId("machine-panel-close").focus();
  }

  update() {
    if (!this.open || performance.now() < this.nextUpdate) return;
    this.nextUpdate = performance.now() + 150;
    const {status, throughput, actualDraw} = this.machine.userData;
    this.toggle.textContent=this.machine.userData.paused?'Resume':'Pause';
    byId("machine-status").textContent = status;
    byId("machine-status").classList.toggle("running", status === "RUNNING");
    this.flows.forEach(({key,fraction}, i) => {
      byId("flow-"+i).textContent = number.format(throughput*fraction);
      byId("stock-"+i).textContent = number.format(this.resources[key]);
    });
    this.meters.forEach(([,max,unit],i) => {
      const value = i ? actualDraw/1000 : throughput;
      byId("rate-"+i).textContent = number.format(value) + " / " + number.format(max) + " " + unit;
      byId("meter-"+i).value = value;
    });
  }

  close() {
    this.el.classList.add("hidden");
    this.machine = null;
    this.onClose();
  }
}
