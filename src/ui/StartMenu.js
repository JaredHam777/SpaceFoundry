import { changelog } from "./Changelog.js";
import {listSaves, newSlot} from "../sim/Save.js";
import {sites} from "../sim/Campaign.js";
import "./start.css";

export function chooseGame() {
  const el=document.createElement("div");
  el.id="launch";
  document.body.append(el);
  document.getElementById("hud").hidden=true;
  const showLog=changelog();
  let saves=[],offline=false;
  try {saves=listSaves()} catch {offline=true}
  const buttons=(id,label)=>`<button type="button" data-start="${id}">${label}</button>`;
  return new Promise(resolve=>{
    const play=slot=>{
      el.remove();
      document.getElementById("hud").hidden=false;
      resolve(slot);
    };
    const render=(screen="home")=>{
      const creative=screen==="creative";
      el.innerHTML=`<section>
        <div class="launch-brand"><svg viewBox="0 0 48 48" width="47" fill="none" stroke="currentColor" stroke-width="2"><path d="M24 2 35 8v13L24 27 13 21V8ZM13 21 2 27v12l11 6 11-6V27m11-6 11 6v12l-11 6-11-6"/></svg> SPACE FOUNDRY</div>
        <div id="launch-body"></div>
        <small>${offline?"Browser storage is unavailable. Progress cannot be saved.":"Local saves • this browser and site only"}</small></section>`;
      const body=el.querySelector("#launch-body");
      if(screen==="home") {
        body.innerHTML=(saves.length?buttons("continue","Continue"):"")+buttons("new","New game")+
          (saves.length?buttons("load","Load game"):"")+buttons("creative","Creative")+buttons("changes","Changelog");
        if(saves.length) body.querySelector("button").append(document.createElement("small"));
        if(saves.length) body.querySelector("button small").textContent=saves[0].name;
      } else if(screen==="load") {
        body.innerHTML="<h2>Load game</h2>";
        for(const slot of saves) {
          const row=document.createElement("div");
          row.className="save-row";
          row.innerHTML='<button><b></b><small></small></button><button aria-label="Delete save">×</button>';
          const button=row.firstElementChild;
          button.querySelector("b").textContent=slot.name;
          button.querySelector("small").textContent=[slot.creative?"Creative":"Campaign",sites[slot.site],slot.time?new Date(slot.time).toLocaleString():"Local save"].join("  ·  ");
          button.onclick=()=>play(slot);
          row.lastElementChild.onclick=()=>{
            if(!confirm("Delete the local save “"+slot.name+"”?")) return;
            localStorage.removeItem(slot.key);
            saves=saves.filter(s=>s.key!==slot.key);
            render(saves.length?"load":"home");
          };
          body.append(row);
        }
        body.insertAdjacentHTML("beforeend",buttons("home","Back"));
      } else {
        body.innerHTML=`<h2>${creative?"Creative":"New campaign"}</h2>
          <form><label>Station name<input name="title" maxlength="42" autocomplete="off" value="Station ${String(saves.length+1).padStart(2,"0")}"></label>
          ${creative?`<label>Start at<select name="site">${sites.slice(0,5).map((n,i)=>`<option value="${i}">${n}</option>`).join("")}</select></label>
            <label><input type="checkbox" name="unlimited" checked> Unlimited materials and fuel</label>
            <label><input type="checkbox" name="technology" checked> Unlock all technology</label>
            <label><input type="checkbox" name="power" checked> Unlimited power</label>
            <label><input type="checkbox" name="instant"> Instant construction</label>`:""}
          <label><input name="guide" type="checkbox" ${creative?"":"checked"}> First production tutorial</label>
          <button type="submit" data-start="begin">Start game</button>${buttons("home","Back")}</form>`;
        const form=body.querySelector("form");
        if(creative) form.elements.technology.onchange=()=>{
          const {site,technology}=form.elements;
          for(const o of site.options) o.disabled=!technology.checked && o.index>1;
          if(site.selectedOptions[0].disabled) site.value="0";
        };
        form.onsubmit=e=>{
          e.preventDefault();
          const data=new FormData(form);
          const options={creative};
          for(const name of ["guide","technology","power","unlimited","instant"]) options[name]=data.has(name);
          play({...newSlot(data.get("title").trim()||"Station"),fresh:true,options,site:Number(data.get("site")||0)});
        };
      }
      for(const b of el.querySelectorAll("button[type=button]")) b.onclick=()=>{
        const action=b.dataset.start;
        if(action==="changes") return showLog();
        if(action==="continue") play(saves[0]); else render(action);
      };
    };
    render();
  });
}
