import { icon } from "./Inventory.js";
import { BUILDABLES } from "../build/Buildables.js";
import { drillSeconds, drillYield, imports } from "../sim/Campaign.js";

const icons = {
  Structure: "M3 19V7l9-4 9 4v12l-9 3z M3 7l9 4 9-4M12 11v11",
  Power: "M14 2 4 14h7l-1 8 10-12h-7z",
  Production: "M3 21V10l6 4v-4l6 4V5h4l2 16z M7 18h1m3 0h1m3 0h1",
};

const descriptions = {
  hull_segment: "Add an eight-metre bay with four machine slots.",
  airlock: "Cycle the doors to leave the station or return from space.",
  junction: "Add a crossing. To convert an empty tube instead, aim at its wall in Edit and press J.",
  solar_panel: "Generate power for the entire station while the array is in sunlight.",
  drill: "Separate aluminum from ore in a sealed centrifugal drum.",
  smelter: "Refine ore into iron for structural production.",
  alloy_furnace: "Combine iron and carbon to produce steel.",
  kiln: "Fire mineral feedstock to produce glass.",
  electrolyzer: "Split water into hydrogen and oxygen.",
  assembler: "Assemble steel and glass into components.",
};

export function placementTarget(def) {
  if (def.id === "hull_segment") return "End window or junction floor / ceiling";
  if(def.id==="thruster") return "Outside only · Aim at an end window";
  if (["solar_panel","auger"].includes(def.id)) return "Outside only · Side mount";
  if (def.specialist || def.id === "junction" || def.id === "airlock") return "End window";
  return "Inside only · Free wall socket";
}

function productionInfo(item,input) {
  const rateRows=(parts,rate)=>Object.entries(parts).map(([key,fraction])=>
    `<div class="catalog-material"><span>${icon(key)}${key==="money"?"credits":key}</span>
      <strong>${Number((fraction*rate).toFixed(2))}${key==="money"?" cr":" kg"}</strong></div>`).join("");
  if(item.id==="auger") return `<h4>Input</h4>Kestrel asteroid
    <h4>Output per ${drillSeconds} s at full power</h4>${rateRows(drillYield,1)}`;
  const p=item.process;
  if(!p) return "";
  const supply=item.specialist?"Uses station storage directly.":
    "Inspect ["+(input?.label("interact")??"E")+"] to route pipes to storage or another machine.";
  return `<div class="catalog-recipe"><h4>Inputs / min</h4>${rateRows(p.inputs??{[p.in]:1},p.rate*60)}
    <h4>Outputs / min</h4>${rateRows(p.outputs??{[p.out]:1},p.rate*60)}
    <p>Rates at full power. ${supply}</p></div>`;
}

export class BuildMenu {
  constructor(onSelect,onClose,hotbar,campaign,input) {
    this.campaign=campaign;
    this.input=input;
    this.hotbar = hotbar;
    this.category = campaign?"Structure":"Production";
    this.onSelect = onSelect;
    this.el = document.getElementById("build-menu");
    this.grid = document.getElementById("build-menu-grid");
    this.info = document.getElementById("build-menu-info");
    this.open = false;
    this.categories = new Map();
    for (const def of Object.values(BUILDABLES)) {
      if (!this.categories.has(def.category)) this.categories.set(def.category,[]);
      this.categories.get(def.category).push(def);
    }
    const tabs = document.getElementById("build-menu-tabs");
    for (const [category,items] of this.categories) {
      const button = document.createElement("button");
      button.className = "build-tab";
      button.dataset.category = category;
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[category]}"/></svg>
        ${category}<small>${items.length}</small>`;
      button.onclick = () => this.renderCategory(category);
      tabs.append(button);
    }
    document.getElementById("catalog-close").onclick = onClose;
    this.el.addEventListener("click",e => { if (e.target === this.el) onClose(); });
    this.renderCategory(this.category);
  }

  bindSlot(index) {
    const item = this.highlighted;
    if(this.campaign?.locked(item.id)) return;
    this.hotbar.assign(index,item.id);
    this.updateBadges();
    document.getElementById("slot-feedback").textContent = item.name + " assigned to " + ((index+1)%10);
  }

  updateBadges() {
    for (const card of this.grid.children)
      card.querySelector("kbd").textContent = this.hotbar.slots.includes(card.dataset.id) ? (this.hotbar.slots.indexOf(card.dataset.id)+1)%10 : '';
  }

  show() {
    document.getElementById("slot-feedback").textContent = "Press 1–0 to assign the highlighted item";
    this.renderCategory(this.category);
    this.open = true;
    this.el.classList.remove("hidden");
    this.el.querySelector(".build-tab.active").focus({preventScroll:true});
  }

  close() {
    this.open = false;
    this.el.classList.add("hidden");
  }

  renderCategory(category) {
    this.category = category;
    const items = this.categories.get(category).filter(item=>!this.campaign?.locked(item.id));
    this.el.querySelectorAll(".build-tab").forEach(button => {
      const active = button.dataset.category === category;
      button.querySelector("small").textContent=this.categories.get(button.dataset.category).filter(d=>!this.campaign?.locked(d.id)).length;
      button.classList.toggle("active",active);
      button.setAttribute("aria-pressed",String(active));
    });
    document.getElementById("catalog-category").textContent = category;
    document.getElementById("catalog-count").textContent = items.length + (items.length===1 ? " item" : " items");
    this.grid.replaceChildren();
    for (const item of items) {
      const card = document.createElement("button");
      card.className = "build-card";
      card.dataset.id = item.id;
      card.innerHTML = `<img alt="" draggable="false" src="${import.meta.env.BASE_URL}catalog/${item.art??item.id}.webp">
        <kbd></kbd><span>${item.name}</span>`;
      card.onmouseenter = card.onfocus = () => this.describe(item,card);
      card.onclick = () => { if(!this.campaign?.buildReason(item)) this.onSelect(item.id); };
      this.grid.append(card);
    }
    this.updateBadges();
    this.grid.scrollTop = 0;
    this.describe(items[0],this.grid.firstElementChild);
    this.refresh();
  }

  refresh() {
    if(!this.campaign) return;
    for(const card of this.grid.children) {
      const missing=this.campaign.buildReason(BUILDABLES[card.dataset.id]);
      card.disabled=!!missing;
      card.title=missing;
    }
    const card=this.grid.querySelector(".selected");
    if(!card) return;
    const text=Object.keys(this.highlighted.cost).map(k=>Math.floor(this.campaign.r[k])).join(",");
    if(card.dataset.stock!==text) {
      card.dataset.stock=text;
      const scroll=this.info.scrollTop;
      card.classList.remove("selected");
      this.describe(this.highlighted,card);
      this.info.scrollTop=scroll;
    }
  }

  describe(item,card) {
    if (card.classList.contains("selected")) return;
    this.grid.querySelector(".selected")?.classList.remove("selected");
    card.classList.add("selected");
    this.highlighted = item;
    const power = item.power;
    const processor=item.cost.processor || item.id==="freight";
    const cost = Object.entries(item.cost).map(([name,amount]) =>
      `<div class="catalog-material ${this.campaign && !this.campaign.state.options?.unlimited && this.campaign.r[name]+1e-8<amount?"missing":""}"><span>${icon(name)}${name}</span><strong>${this.campaign?.state.options?.unlimited?"∞ / ":this.campaign?Math.floor(this.campaign.r[name])+' / ':''}${amount} kg</strong></div>`).join("");
    this.info.innerHTML = `
      <img alt="" src="${import.meta.env.BASE_URL}catalog/${item.art??item.id}.webp">
      <h3>${item.name}</h3>
      <p>${item.description??descriptions[item.id]}</p><p class='shortage'>${this.campaign?.buildReason(item)??''}</p>
      ${processor?`<p class="catalog-source">${icon("processor")}Processors are import-only. Buy them at the Freight Terminal for ${imports.processor[1]} credits each.</p>`:""}
      ${productionInfo(item,this.input)}
      <h4>Placement</h4><div>${placementTarget(item)}</div>
      ${power ? `<h4>${power.generate ? "Peak output" : "Power draw"}</h4>
        <div>${(power.draw ?? power.generate)/1000} kW</div>` : ""}
      <h4>Build cost</h4>${cost||"Free"}`;
    this.info.scrollTop = 0;
  }
}
