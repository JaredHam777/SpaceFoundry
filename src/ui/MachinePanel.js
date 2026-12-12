import { icon } from "./Inventory.js";
import { getBuildable } from "../build/Buildables.js";
import { connect, targets, wallConnect, routeType, inputs } from "../sim/Pipes.js";
import "./pipes.css";

const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat("en", {maximumFractionDigits: 2});

function lineProblem(machine,stock) {
  const chain=new Set([machine]);
  for(const m of chain) {
    const id=m===machine?"":m.userData.tag+" · ";
    if(m.userData.paused) return id+"Paused";
    for(const [key,p] of Object.entries(m.ports??{})) {
      if(!p.link) return id+"Connect "+key;
      if(p.link!=="wall") chain.add(p.link);
    }
    if(stock.options?.unlimited) continue;
    for(const key of Object.keys(inputs(getBuildable(m.userData.defId).process))) {
      if(m.ports && m.ports[key].link!=="wall") continue;
      if(stock[key]<=(stock.reserve[key]||0)+1e-9)
        return id+(stock.reserve[key]?"Protected stock reached · ":"Out of ")+key;
    }
  }
  return "Check input allocation in Industry";
}

export class MachinePanel {
  constructor(resources, built, startPipe, onClose) {
    this.resources = resources;
    this.built=built;
    this.startPipe=startPipe;
    this.onClose = onClose;
    this.el = byId("machine-panel");
    this.machine = null;
    this.toggle=document.createElement("button");
    this.toggle.id="toggle-machine";
    this.reason=document.createElement("div");
    this.reason.id="pipe-reason";
    byId("machine-status").after(this.reason,this.toggle);
    this.toggle.onclick=()=>{
      const u=this.machine.userData;
      u.paused=!u.paused;
      this.nextUpdate=0;
    };
    byId("machine-panel-close").onclick = () => this.close();
    this.el.onclick = e => { if (e.target === this.el) this.close(); };
  }

  get open() { return !!this.machine; }

  routes() {
    const m=this.machine,el=byId("machine-pipes");
    this.nextUpdate=0;
    el.hidden=!m.ports;
    if(!m.ports) return;
    el.innerHTML='<header><h2>Pipe connections</h2><button id="pipe-all">Connect open ports to wall</button></header>';
    byId("pipe-all").disabled=Object.values(m.ports).every(p=>p.link);
    byId("pipe-all").onclick=()=>{wallConnect(m);this.routes();};
    for(const [key,p] of Object.entries(m.ports)) {
      const row=document.createElement("div");
      row.className="pipe-row "+p.side;
      row.innerHTML=`<label for="route-${key}"><small>${p.side}</small>${key}</label>
        <select id="route-${key}"></select><button title="Aim at a highlighted connector in the station">Place</button>`;
      const select=row.querySelector("select");
      const choices=[null,"wall",...targets(m,key,this.built)];
      for(const peer of choices) {
        const text=!peer?"Disconnected":peer==="wall"?"Wall · station stock":
          routeType(m,peer)+" · "+peer.userData.tag;
        select.add(new Option(text,peer?.userData?.tag??peer??"",false,p.link===peer));
      }
      select.onchange=()=>{
        connect(m,key,choices[select.selectedIndex]);
        this.routes();
      };
      row.querySelector("button").onclick=()=>{this.close();this.startPipe(m,key);};
      el.append(row);
    }
    const hint=document.createElement("p");
    hint.textContent="Choose a route or use Place to aim. Direct pipes replace the other wall connection and bypass stock. Linked machines run together.";
    el.append(hint);
    const feeds=Object.keys(m.ports).filter(k=>m.ports[k].side==="in" && m.ports[k].link==="wall");
    if(feeds.length && !this.resources.options?.unlimited) {
      const reserve=document.createElement("div");
      reserve.className="pipe-reserve";
      reserve.textContent="Keep for building";
      for(const key of feeds) {
        const label=document.createElement("label");
        label.innerHTML=`${key} <input type="number" min="0" step="5" value="${this.resources.reserve[key]||0}"> kg`;
        const field=label.querySelector("input");
        field.oninput=()=>{
          this.resources.reserve[key]=Math.max(0,Number(field.value)||0);
        };
        field.onchange=()=>field.value=this.resources.reserve[key];
        reserve.append(label);
      }
      el.append(reserve);
      const note=document.createElement("p");
      note.textContent="All machines leave this amount in storage. Construction can still spend it.";
      el.append(note);
    }
  }

  show(machine) {
    this.machine = machine;
    const def = getBuildable(machine.userData.defId);
    byId("machine-panel-title").textContent = def.name;
    byId("machine-tag").textContent = machine.userData.tag;
    byId("machine-image").src = `${import.meta.env.BASE_URL}catalog/` + (def.art??def.id) + ".webp";
    const recipe = def.process;
    this.flows = [];
    this.routes();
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
    byId("machine-panel-body").scrollTop=0;
    byId("machine-flows").parentElement.scrollTop=0;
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
    this.reason.textContent=["LINE BLOCKED","AWAITING INPUT","CONNECT PIPES"].includes(status)?
      lineProblem(this.machine,this.resources):"";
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
