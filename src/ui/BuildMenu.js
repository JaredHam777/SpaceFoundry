import { BUILDABLES, CATEGORIES } from "../build/Buildables.js";

/**
 * The build menu: category tabs, a grid of buildables, and a cost readout that
 * turns red for anything the station cannot currently afford.
 */
export class BuildMenu {
  constructor(onSelect) {
    this.onSelect = onSelect;
    this.selected = null;
    this.category = CATEGORIES[0];
    this.el = document.getElementById("build-menu");
    this.tabsEl = document.getElementById("build-menu-tabs");
    this.gridEl = document.getElementById("build-menu-grid");
    this.infoEl = document.getElementById("build-menu-info");
    this.open = false;

    this._renderTabs();
    this._renderGrid();
  }

  toggle() { this.open ? this.close() : this.show(); }

  show() {
    this.open = true;
    this.el.classList.remove("hidden");
  }

  close() {
    this.open = false;
    this.el.classList.add("hidden");
  }

  _renderTabs() {
    this.tabsEl.innerHTML = "";
    for (const c of CATEGORIES) {
      const b = document.createElement("button");
      b.textContent = c;
      b.className = "build-tab" + (c === this.category ? " active" : "");
      b.addEventListener("click", () => {
        this.category = c;
        this._renderTabs();
        this._renderGrid();
      });
      this.tabsEl.appendChild(b);
    }
  }

  _renderGrid() {
    this.gridEl.innerHTML = "";
    const items = Object.values(BUILDABLES).filter((b) => b.category === this.category);
    for (const item of items) {
      const card = document.createElement("button");
      card.className = "build-card";
      card.innerHTML =
        '<div class="build-card-name">' + item.name + "</div>" +
        '<div class="build-card-cost">' + fmtCost(item.cost) + "</div>";
      card.addEventListener("click", () => {
        this.selected = item.id;
        for (const c of this.gridEl.children) c.classList.remove("selected");
        card.classList.add("selected");
        this.onSelect(item.id);
      });
      this.gridEl.appendChild(card);
    }
  }

  /** Update the footer info line with affordance. */
  setInfo(text, ok) {
    this.infoEl.textContent = text;
    this.infoEl.style.color = ok ? "#bfe9ff" : "#ff6b6b";
  }
}

function fmtCost(cost) {
  return Object.entries(cost).map(([k, v]) => v + " " + k).join(", ");
}

