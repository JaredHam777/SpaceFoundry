import { bindings } from "../core/Input.js";
import { BUILDABLES } from "../build/Buildables.js";

const byId = id => document.getElementById(id);
const slotKey = "foundry.slots.v1";

export class Hotbar {
  constructor(campaign) {
    this.el = byId("hotbar");
    this.slots = ["hull_segment","junction","airlock","thruster","drill","smelter","console","drive","survey","lab"];
    try {
      const saved = JSON.parse(localStorage.getItem(slotKey));
      if (Array.isArray(saved) && saved.length === this.slots.length && new Set(saved).size===10 && saved.every(id=>Object.hasOwn(BUILDABLES,id)))
        this.slots = saved;
    } catch {}
    if(campaign && this.slots.some(id=>campaign.locked(id))) this.slots=["hull_segment","junction","airlock","thruster","drill","smelter","console","drive","survey","lab"];
    this.render();
  }

  assign(index, id) {
    const old = this.slots.indexOf(id);
    if (old >= 0) this.slots[old] = this.slots[index];
    this.slots[index] = id;
    try { localStorage.setItem(slotKey,JSON.stringify(this.slots)); } catch {}
    this.render();
  }

  render() {
    this.el.innerHTML = this.slots.map((id,i) =>
      `<div aria-label="${BUILDABLES[id].name}"><kbd>${(i+1)%10}</kbd><img src="${import.meta.env.BASE_URL}catalog/${BUILDABLES[id].art??id}.webp" alt=""></div>`
    ).join("");
    this.current = null;
  }

  select(id) {
    if (this.current === id) return;
    this.current = id;
    [...this.el.children].forEach((slot,i) => slot.classList.toggle("active",this.slots[i] === id));
  }
}

export class PauseMenu {
  constructor(input, resume) {
    this.input = input;
    this.el = byId("pause");
    this.open = false;
    byId("resume").onclick = resume;
    byId("restore").onclick = () => {
      input.defaults();
      input.save();
      this.listen(null);
    };
    this.updateLabels();
  }

  updateLabels() {
    for (const label of document.querySelectorAll("[data-bind]"))
      label.textContent = this.input.label(label.dataset.bind);
  }

  show() {
    this.open = true;
    this.el.classList.remove("hidden");
    this.listen(null);
    byId("resume").focus();
  }

  close() {
    this.open = false;
    this.el.classList.add("hidden");
    this.updateLabels();
  }

  listen(action) {
    this.pending = action;
    byId("binding-hint").textContent = action
      ? "Press a letter, arrow, Tab, Space, Ctrl or Shift. Esc cancels."
      : "Select a key to change it. Assigned keys swap places.";
    const list = byId("bindings");
    list.replaceChildren();
    for (const [id,[name]] of Object.entries(bindings)) {
      const button = document.createElement("button");
      button.classList.toggle("pending",id === action);
      button.innerHTML = `<span>${name}</span><kbd>${id === action ? "…" : this.input.label(id)}</kbd>`;
      button.dataset.action = id;
      button.onclick = () => this.listen(action === id ? null : id);
      list.append(button);
    }
  }

  capture(code) {
    if (!this.pending) return false;
    if (code === "Escape" || this.input.assign(this.pending,code)) this.listen(null);
    return true;
  }
}
