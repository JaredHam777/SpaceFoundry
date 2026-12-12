import {buildings,runs,services,population,nextShift} from "../sim/Lumen.js";
import "./colony.css";

function instrument(run,step) {
  if(run.id==="address") {
    const colors=["#81cafa","#ffc46e","#efffff"];
    return run.code.map((key,i)=>`<span style="--lamp:${colors[key]}" class="car ${i<step?"matched":""}">${i<step?"✓":i+1}</span>`).join("");
  }
  if(run.id==="plans") {
    return `<svg viewBox="0 0 140 100">${[45,33,21].map((r,i)=>
      `<ellipse cx="${55+14*i}" cy="50" rx="${r*.74}" ry="${r}" fill="none" stroke-width="3" stroke="${i===step?"#ffce81":i<step?"#67ead3":"#637f90"}"/>`).join("")}</svg>`;
  }
  return `<div class="lanes">${run.code.map((lane,i)=>run.keys.map((_,j)=>
    `<span class="${j===lane?"shadow":"lit"} ${i===step?"now":""}">${i<step && j===lane?"◆":""}</span>`).join("")).reverse().join("")}</div>`;
}

export function covertPanel(t,button) {
  const run=runs[t.run||0];
  if(t.carry) return `<h3>${run.cargo} aboard • Return burn reserved</h3>`;
  const step=t.step||0;
  return `<div class="night-train">
    <div class="gauge" aria-hidden="true">${instrument(run,step)}</div>
    <h3>Freight cover  /  ${(t.run||0)+1} of 3</h3>
    <h2>${run.name}</h2>
    <p>${run.prompt}</p>
    <progress value="${step}" max="${run.code.length}"></progress>
    <h3>${step+1} / ${run.code.length} &nbsp; ${run.clues[step]}</h3>
    ${run.keys.map((k,i)=>button("move/"+i,k)).join(" ")}
    ${t.missed?"<em>Missed the opening. Circle around and start again.</em>":""}
  </div>`;
}

// Miniature orthographic models share a sun direction and foundation.
function model(id) {
  const dome=(x,y,r,color)=>`<ellipse cx="${x}" cy="${y+4}" rx="${r}" ry="${r*.51}" fill="#263c4b"/>
    <path d="M${x-r} ${y} a${r} ${r} 0 0 1 ${r*2} 0 a${r} ${r*.5} 0 0 1 -${r*2} 0" fill="${color}"/>
    <path d="M${x-2} ${y-r}q${r} ${r*.4} 0 ${r*1.5}q${r*2} -3 0 -${r*1.5}" fill="#40637c" opacity=".45"/>
    <rect x="${x-7}" y="${y}" width="13" height="4" rx="2" fill="#266986"/>`;
  const tower='<path d="M21 41V15L39 8L64 16V42L44 51Z" fill="#698ca0"/><path d="M21 15L39 8L64 16L44 25Z" fill="#fff2d8"/><path d="M21 15L44 25V51L21 41Z" fill="#c4dbd9"/><path d="M47 30L61 24M47 38L61 32" stroke="#183b53" stroke-width="4"/>';
  const shapes={
    home:dome(31,34,20,"#fff3db")+dome(56,38,13,"#cbe5ef"),
    nursery:dome(41,34,24,"#ffe8a2")+'<circle cx="35" cy="23" r="5" fill="#ef9025"/>',
    pump:dome(34,31,16,"#92d6ed")+'<path d="M44 38H57V59" stroke="#bfdced" stroke-width="7" fill="none"/>',
    school:tower+dome(57,42,12,"#ffb77d"),
    clinic:tower+'<path d="M27 31l12 5M33 26v15" stroke="#d24c39" stroke-width="4"/>',
    hall:dome(40,36,22,"#e8ffff")+'<path d="M38 19V1M38 3h13" stroke="#ffe36a" stroke-width="3"/>',
    solar:[0,1].map(j=>`<g transform="translate(${17+j*18} ${7+j*16}) skewX(-18)" stroke="#94d7ec"><rect width="43" height="19" fill="#215596"/><path d="M0 9H43M11 0V19M22 0V19M33 0V19"/></g>`).join(""),
    farm:[0,1,2].map(j=>`<g transform="translate(${10+j*18} ${18-j*3})"><rect width="16" height="30" rx="7" fill="#90ddae" stroke="#e5ffff" stroke-width="2"/><path d="M1 10H15M1 20H15M8 2V28" stroke="#3c9969"/></g>`).join("")
  };
  return `<svg viewBox="0 0 80 60" aria-hidden="true"><ellipse cx="44" cy="42" rx="31" ry="12" fill="#102b33" opacity=".46"/>${shapes[id]}</svg>`;
}

export function colonyPanel(c,selected,message,button) {
  const b=c.state.story.base;
  const {power,water,food,beds,target,needs}=services(b);
  const task=nextShift(b);
  const destination=task?b.plots.indexOf(task[0]):-1;
  const pos=b.walk;
  const heading=pos && !b.orbit?`<div class="walker" title="Kit" style="left:${Math.max(1,Math.min(99,50+pos.x*100/72))}%;top:${Math.max(1,Math.min(99,50+pos.z*100/48))}%;transform:translate(-50%,-50%) rotate(${-pos.yaw}rad)">▲</div>`:"";
  const stat=(key,n,min)=>`<span class="${n<min?"low":""}">${key} <strong>${n}</strong></span>`;
  const tile=b.plots.map((id,i)=>{
    const zone=i<6?"Ridge":i>=18?"Riverbank":"Valley";
    const name=id?buildings[id][0]:zone;
    return `<button data-order="plot/${i}" aria-label="${zone} ${i+1} • ${name}" title="Plot ${i+1} • ${name}" class="${zone} ${i===destination?"destination":""}">
      ${id?model(id):'<span>＋</span>'}</button>`;
  }).join("");
  return `<div class="settlement">
    <h3>The Thread &nbsp; / &nbsp; Year ${b.year} &nbsp; / &nbsp; ${population[b.year]} residents</h3>
    <div class="metrics">${stat("Kits",b.kits,1)}${stat("Power",power,0)}${stat("Water",water,target)}${stat("Food",food,target)}${stat("Beds",beds,target)}</div>
    <div class="district">
      <div><small>Ridge • solar bonus +3</small><div class="plots">${tile}${heading}</div><small>Riverbank • pump sites • doors face the river</small></div>
      <div><small>Choose a structure, then a plot</small>
        <div class="palette">${Object.entries(buildings).map(([id,[name,kits,load]])=>button("plan/"+id,`${name}<small>${kits} kits · ${load<0?"+":""}${-load} power</small>`,b.kits<kits || b.year>0 && load>power,selected===id)).join("")}
        ${button("plan/remove","Reclaim",false,selected==="remove")}
        ${button("supply","6 kits · 10 steel",!!c.state.job || !c.count("lander") || !!c.missing({steel:10}))}</div>
        <small>${message || (!c.count("lander")?"Install Lander Bay":c.r.steel<10?"Use salvage or smelt local ore for steel":"Pumps serve 24 • farms and habitats serve 12")}</small>
      </div>
    </div>
    <article>${button("land",b.orbit?"Land on Lumen":"Walk the settlement")}<div>${b.free?"Local control • Alma and the council govern Lumen":task[1]+" • "+buildings[task[0]][0]+"<br>Target "+target+" residents · "+(needs.length?"Need "+needs.join(", "):"Ready")}</div></article>
  </div>`;
}
