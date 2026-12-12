import { inputGroups, setShare, shares } from "../sim/Allocation.js";
import { connected } from "../sim/Pipes.js";
import { icon } from "./Inventory.js";
import { sites, tech, imports, stockKeys, goods, deposits } from "../sim/Campaign.js";
import { getBuildable } from "../build/Buildables.js";
import { surfaceCamera } from "../world/Surface.js";
import { chapters, voiceRecordingsEnabled } from "../sim/Story.js";
import { maneuver, colonyAction } from "../sim/Lumen.js";
import { covertPanel, colonyPanel } from "./Colony.js";
import "./mission.css";

const button=(action,label,disabled=false,active=false)=>`<button data-order="${action}" ${disabled?"disabled":""} class="${active?"chosen":""}">${label}</button>`;
const num=n=>n.toFixed(1);
const art=id=>`<img alt="" src="${import.meta.env.BASE_URL}catalog/${id}.webp">`;
export const panels={dock:'Cargo',console:"Flight",lab:"Research",industry:"Industry",freight:"Imports",lander:"Landing",hangar:"Mining",skimmer:"Skimming",auger:"Rig"};
const titles={Cargo:'Cargo Dock',Flight:"Mission Control",Research:"Research Lab",Industry:"Industry Terminal",Imports:"Earth Freight",Landing:"Lander Bay",Mining:"Mining Hangar",Skimming:"Cloud Skimmer",Surface:"Lander uplink",Rig:"Asteroid Drill"};
// Column and depth only. Lines, visibility and purchase checks use the same prerequisites.
const layout={
  metallurgy:[1,0],boring:[0,1],fabrication:[1,1],chemistry:[2,1],
  logistics:[0,2],descent:[1,2],storage:[2,2],
  sintering:[0,3],telemetry:[1,3],cargo:[2,3],
  transfer:[0,4],relay:[1,4],cryogenics:[0,5],radiation:[0,6],deep:[0,7]
};

export class MissionControl {
  constructor(campaign,renderer,onClose) {
    this.renderer=renderer;
    this.feed=document.createElement("canvas");
    this.feed.className="landing-feed";
    this.c=campaign;
    this.onClose=onClose;
    this.open=false;
    this.tab="Flight";
    this.plan="solar";
    this.el=document.createElement("div");
    this.el.id="mission";
    this.el.className="hidden";
    this.el.innerHTML=`<section role="dialog" aria-label="Mission control">
      <header><strong>MISSION CONTROL</strong><span></span>${button("close","Esc ×")}</header>
      <main></main><footer></footer></section>`;
    document.body.append(this.el);
    this.main=this.el.querySelector("main");
    this.el.onpointerdown=()=>{ this.pressed=true; };
    window.addEventListener("pointerup",()=>{this.pressed=false;});
    window.addEventListener("pointercancel",()=>{this.pressed=false;});
    this.el.onclick=e=>{
      const b=e.target.closest("button");
      if(b && !b.disabled) this.order(...b.dataset.order.split("/"));
    };
  }
  show(tab="Flight") {
    this.tab=tab==="Landing" && this.c.state.flight?"Surface":tab;
    if(tab==="Research") this.selected=null;
    this.open=true;
    this.pending=null;
    this.receipt="";
    this.message="";
    this.main.scrollTop=0;
    this.el.classList.remove("hidden");
    this.render();
  }
  order(action,key,index) {
    const c=this.c;
    if(action==="close") return this.close();
    if(action==="replay") return this.radio.show(key,true);
    if(action==="land" && c.state.site===5) {
      this.land();
      return this.close();
    }
    if(voiceRecordingsEnabled && action==="voice") c.state.story.muted=!c.state.story.muted;
    if(action==="move") {
      maneuver(c,Number(key));
      if(c.state.story.carry) return this.close();
    }
    if(action==="plan") {
      this.plan=key;
      this.message="";
    }
    if(["plot","supply"].includes(action)) {
      const ok=colonyAction(c,action==="plot"?"place":action,this.plan,Number(key));
      this.message=ok?"":c.state.job?"Wait for the current flight":this.plan==="remove"?
        "Keep occupied services online":this.plan==="pump"?"Choose an empty riverbank plot with 3 kits":"Check available kits and choose an empty plot";
      if(ok && c.state.story.log.slice(c.state.story.read).some(id=>!id.startsWith("field_"))) return this.close();
    }
    this.sound?.play("select");
    if(action==="unload") c.unload();
    if(action==="take") c.withdraw(key);
    if(action==="auto" && c.state.learned.logistics) c.state.auto=!c.state.auto;
    if(action==="rig" && c.count("auger") && c.state.site===1 && !c.state.job) c.state.drilling=!c.state.drilling;
    if(action==="node") this.selected=key;
    if(action==="research" && c.research(key)) this.sound?.play("build");
    if(action==="choose") { this.pending=key;this.receipt=""; }
    if(action==="cancel") this.pending=null;
    if(action==="buy" && this.pending===key && c.buy(key)) {
      this.pending=null;
      this.receipt="✓ Delivered "+imports[key][0]+" kg "+key+"   ·   −"+imports[key][1]+" cr";
      this.sound?.play("build");
    }
    if(action==="dispatch" && c.dispatch(key)) {
      this.sound?.play("build");
      if(c.state.site===2 && ["land","base"].includes(key)) {
        this.lunar.prepare(c.state.job);
        return this.close();
      }
      if(c.state.job.target!=null || ["recover","shelter","ring"].includes(key)) return this.close();
    }
    if(action==="more" || action==="less") {
      setShare(this.groups()[key],key,Number(index),action==="more"?.1:-.1);
    }
    if(action==="resetShares") for(const {machine} of this.groups()[key]) delete machine.userData.weights?.[key];
    if(action==="protect" || action==="release") {
      c.r.reserve[key]=Math.max(0,(c.r.reserve[key]||0)+(action==="protect"?1:-1)*(key==="processor"?1:5));
    }
    if(action==="pause") {
      const u=c.built[Number(key)].userData;
      u.paused=!u.paused;
    }
    if(action==="surface") {
      c.surface(key);
      if(!c.state.flight) this.tab="Landing";
    }
    if(action==="sector") c.surface("move",Number(key));
    this.render();
  }
  close() {
    this.open=false;
    this.el.classList.add("hidden");
    this.onClose();
  }
  update() {
    if(!this.open || this.pressed || performance.now()<this.next) return;
    if(this.tab==="Landing" && this.c.state.flight) this.tab="Surface";
    this.render();
  }
  render() {
    this.next=performance.now()+300;
    const c=this.c,s=c.state,r=c.r;
    const salvage=this.tab==="Imports" && ["escaped","colony"].includes(s.story?.stage);
    this.el.querySelector("header strong").textContent=salvage?"SALVAGE EXCHANGE":titles[this.tab].toUpperCase();
    this.el.querySelector("header span").textContent=this.tab==="Imports"?r.money.toLocaleString()+" credits":
      this.tab==="Research"?Math.floor(s.science)+" / "+(c.bank||250)+" Science":sites[s.site];
    this.el.classList.toggle("on-surface",this.tab==="Surface");
    const content=this[this.tab]();
    // Preserve focus, held clicks and scrolling during live telemetry refreshes.
    if(this.content!==content) {
      const active=document.activeElement?.dataset.order;
      const scroll=this.main.scrollTop;
      this.main.innerHTML=content;
      this.content=content;
      if(this.tab==="Surface") {
        const sector=s.flight.sector;
        const here=s.bases[s.site]===sector;
        const view=[s.site,sector,here].join();
        if(this.view!==view) surfaceCamera(this.renderer,this.feed,s.site,sector,here);
        this.view=view;
        this.main.querySelector(".terrain").before(this.feed);
      }
      this.main.scrollTop=scroll;
      if(active) this.main.querySelector(`[data-order="${active}"]`)?.focus({preventScroll:true});
    }
    const footer=this.el.querySelector("footer");
    footer.textContent=this.tab==="Research"?
      num(s.data)+" data   •   +"+num(c.stream)+" data/s   •   +"+c.rate.toFixed(2)+" Science/s":
      this.tab==="Imports"?this.receipt||"Select a shipment to review its price.":
      this.tab==="Industry"?"Paused lines leave the split. Reserves stay available for building and missions.":s.job?c.objective():"Station link active";
  }
  orders(device) {
    const c=this.c,s=c.state;
    return (s.job?`<progress value="${s.job.seconds-s.job.left}" max="${s.job.seconds}"></progress>`:"")+
      '<div class="orders">'+c.missions().filter(m=>m.device===device).map(m=>{
        if(m.target!=null && !this.known(m.target)) return '<div class="unknown">? &nbsp; Uncharted destination</div>';
        const duration=s.site===2 && ["land","base"].includes(m.id)?"22s":m.seconds+"s";
        return button("dispatch/"+m.id,`<b>${m.title}</b><small>${duration} · ${goods(m.cost)||"Solar powered"}</small>${m.reason?`<em>${m.reason}</em>`:""}`,!!m.reason);
      }).join("")+"</div>";
  }
  known(i) {
    const s=this.c.state;
    if(i===5) return !!s.story?.ring;
    return i<=Math.max(1,s.site+1,s.farthest||0) || !!s.learned[[null,null,"descent","transfer","radiation"][i]];
  }
  departurePlan() {
    const c=this.c,s=c.state;
    const flight=c.missions().find(m=>m.id==="travel");
    if(!flight || s.job) return "";
    const checks=c.departureChecks(flight.target,flight.cost);
    const groups=[...new Set(checks.map(check=>check.type))];
    const landing=deposits[flight.target] && !c.count("lander");
    return `<div class="flight-checks">${groups.map(group=>{
      const rows=checks.filter(check=>check.type===group);
      return `<div><h3>${group} · ${rows.filter(row=>row.done).length}/${rows.length}</h3>
        ${rows.map(({done,label})=>`<div class="${done?"ready":"needed"}"><span aria-label="${done?"Ready":"Required"}">${done?"✓":"○"}</span>${label}</div>`).join("")}</div>`;
    }).join("")}</div>${landing?`<p>After arrival, build a Lander Bay for surface missions. You can depart without it.</p>`:""}`;
  }
  Flight() {
    const c=this.c,s=c.state;
    const t=s.story;
    const special=s.site===5 ? colonyPanel(c,this.plan,this.message,button):
      !s.site && t?.stage==="escaped" ? covertPanel(t,button):"";
    return (special || `<div class="route">${sites.slice(0,Math.min(t?.ring?6:5,Math.max(2,s.site+2,(s.farthest||0)+2))).map((name,i)=>`<div class="${i===s.site?"here":this.known(i)?"":"dark"}"><i></i>${this.known(i)?name:"?"}</div>`).join("")}</div>`)+`
    <h2>${c.objective()}</h2>
    <p>${num(c.r.fuel)} kg fuel   ·   ${c.count("drive")?"Drive online":"Drive missing"}   ·   ${c.count("thruster")} thruster pods</p>
    ${this.orders("drive")}
    ${this.departurePlan()}
    ${s.story?`<h3>Transmission log</h3>
      ${voiceRecordingsEnabled?button("voice",s.story.muted?"Enable voices":"Mute voices"):""}
      ${s.story.log.map(id=>button("replay/"+id,"▷ "+chapters[id][0])).join(" ")}`:""}`;
  }
  Landing() {
    if(this.c.state.site===5) return colonyPanel(this.c,this.plan,this.message,button);
    if(!deposits[this.c.state.site]) return "<h2>Awaiting a landing site</h2>";
    const lab=this.c.state.bases[this.c.state.site]===undefined;
    return `<h2>Surface expedition</h2><p>Ascent included • ${this.c.capacity()} kg cargo. Sector 01 has ${this.c.material(0)}.</p>
      ${this.c.state.site===2?"<p>KIT will dock in the lander’s rooftop cradle and descend through the bay. On Luna, fly to flagged deposits, build with station stock and return to the lander to ascend.</p>":""}
      ${lab?`<p>Take a field lab to transmit data. Make components in an Assembler and buy a processor at the Freight Terminal for ${imports.processor[1]} credits.</p>`:""}
      ${this.orders("lander")}`;
  }
  Skimming() {
    return this.c.state.site===3?`<h2>Atmospheric sampling</h2><p>Recover 24 kg helium, 12 kg hydrogen and 35 data with a tethered balloon.</p>${this.orders("skimmer")}`:"<h2>Enter Jupiter orbit to deploy</h2>";
  }
  Mining() {
    const s=this.c.state;
    if(s.site===5) return `<h2>Lumen • Local asteroid belt</h2>${this.orders("hangar")}`;
    return `<h2>Kestrel supply route</h2><p>320 ore · 12 carbon · 25 silicon · 100 water · 800 credits</p>
      ${this.orders("hangar")}<h3>Resupply</h3>${button("auto",s.auto?"Automatic • on":"Automatic • off",false,s.auto)}
      <p>Launch after 60 seconds below 80 kg ore.</p>`;
  }
  Rig() {
    const s=this.c.state;
    return `<article><div><b>Asteroid Drill</b>${s.site!==1?"Out of range":s.drilling?"Extracting • "+Math.floor(s.cut||0)+" / 12 s":s.extension?"Retracting":"Ready at Kestrel"}</div>
      ${button("rig",s.drilling?"Retract":"Deploy",s.site!==1||!!s.job,s.drilling)}</article>`;
  }
  Research() {
    const c=this.c,s=c.state;
    const keys=Object.keys(layout).filter(k=>c.visibleTech(k)||tech[k][2].some(parent=>c.visibleTech(parent)));
    const rows=1+Math.max(...keys.map(k=>layout[k][1]));
    const links=keys.map(k=>tech[k][2].filter(p=>keys.includes(p)).map(p=>{
      const [x,y]=layout[p], [u,v]=layout[k];
      const a=x*100+50,b=u*100+50,mid=v*100;
      return `<path d="M${a} ${y*100+74} V${mid-9} Q${a} ${mid} ${a+Math.sign(b-a)*9} ${mid} H${b-Math.sign(b-a)*9} Q${b} ${mid} ${b} ${mid+9} V${mid+24}" stroke="${s.learned[p]?"#58d8c3":"#40566a"}"/>`;
    }).join("")).join("");
    const target=c.missions().find(m=>m.id==="travel")?.target;
    const next=(s.site===4?["deep"]:c.researchPath(target)).find(k=>!s.learned[k] && c.visibleTech(k));
    const selected=this.selected??next??keys.find(k=>c.visibleTech(k)&&!s.learned[k])??"metallurgy";
    const [name,price,parents,,ids,desc]=tech[selected];
    const reason=c.researchReason(selected);
    return `${next?`<b>${target?"For "+sites[target]:"For the Ice Observatory"} • Next research · ${tech[next][0]}</b>`:""}
      <p>Orbital Survey and field labs send data. Powered research labs turn it into Science. More data speeds up research. Spend Science before the bank fills or add another lab for 50 more capacity.</p>
      <div class="science-layout"><div class="branches" style="height:${rows*104}px">
      <svg viewBox="0 0 300 ${rows*100}" preserveAspectRatio="none" fill="none" stroke-width="1.4">${links}</svg>
      ${keys.map(k=>{
        const [x,y]=layout[k],known=c.visibleTech(k);
        return `<div style="grid-column:${x+1};grid-row:${y+1}" class="${k===selected?"current":""}">${known?
          button("node/"+k,tech[k][0]+"<small>"+(s.learned[k]?"✓ Complete":tech[k][1]+" Science")+"</small>",false,s.learned[k]):
          '<div class="unknown">?</div>'}</div>`;
      }).join("")}</div>
      <aside>${ids.length?art(ids[0]):""}<h2>${name}</h2><p>${desc}</p>
      ${parents.length?"<small>Requires "+parents.map(p=>tech[p][0]).join(" + ")+"</small>":""}
      ${ids.length?"<h3>Unlocks</h3>"+ids.map(id=>getBuildable(id).name).join(" · "):""}
      ${button("research/"+selected,reason||"Research • "+price+" Science",!!reason)}</aside></div>`;
  }
  stocks() {
    return `<div class="stocks">${stockKeys.filter(k=>this.c.discovered(k)).map(k=>`<div><span>${icon(k)}${k}</span> <b>${num(this.c.r[k])}</b></div>`).join("")}</div>`;
  }
  Cargo() {
    const c=this.c;
    const bag=Object.entries(c.state.inventory).map(([k,v])=>icon(k)+num(v)+" kg "+k).join(" · ");
    return `<h2>Drone connected • ${num(c.carried)} / ${c.holdLimit} kg</h2>
      <progress max="${c.holdLimit}" value="${c.carried}"></progress>
      <article><div>${bag||"Hold empty"}</div>${button("unload","Unload all",!c.carried)}</article>
      <p>Regolith separates into ore, carbon and silicon on delivery. Earn 4 credits per kg.</p>
      <h3>Station storage</h3><p>Choose a material to load up to 10 kg.</p>
      <div class="freight">${stockKeys.filter(k=>c.discovered(k)&&c.r[k]>0).map(k=>
        button("take/"+k,`<b>${icon(k)}${k}</b><small>${num(c.r[k])} kg</small>`,c.r[k]<1||c.holdLimit-c.carried<1)).join("")}</div>`;
  }
  groups() {
    return inputGroups(this.c.built.flatMap(machine=>{
      const recipe=getBuildable(machine.userData.defId).process;
      return recipe && connected(machine) && !machine.userData.paused?[{machine,recipe}]:[];
    }));
  }
  allocation() {
    if(this.c.state.options?.unlimited) return "<p>Creative • production has unlimited inputs.</p>";
    const groups=this.groups();
    const keys=Object.keys(groups).filter(k=>groups[k].length>1);
    const rows=keys.map(k=>{
      const group=groups[k],ratio=shares(group,k);
      return '<article class="split"><b>'+icon(k)+k+'</b>'+button("resetShares/"+k,"Auto")+
        group.map(({machine:m},i)=>'<div><span>'+getBuildable(m.userData.defId).name+" · "+m.userData.tag+'</span>'+
          button("less/"+k+"/"+i,"−",ratio[i]<=0)+'<strong>'+Math.round(100*ratio[i])+'%</strong>'+
          button("more/"+k+"/"+i,"+",ratio[i]>=1)+'</div>').join("")+'</article>';
    }).join("");
    const reserve=this.c.r.reserve;
    const inputs=new Set([...Object.keys(groups),...Object.keys(reserve)]);
    return '<h3>Input allocation</h3><p>'+(rows?
      'Adjust the split in 10 percentage point steps. Linked lines slow down to keep the ratio. Auto runs each at its rated speed.':
      'Start two lines using the same input to split their supply.')+'</p>'+rows+
      (inputs.size?'<h3>Protected stock</h3><p>Keep this much in storage before machines can use it. Adjust in 5 kg steps.</p><div class="reserves">'+
        [...inputs].map(k=>'<div><span>'+icon(k)+k+'</span>'+button("release/"+k,"−",!reserve[k])+
          '<strong>'+(reserve[k]||0)+' kg</strong>'+button("protect/"+k,"+")+'</div>').join("")+'</div>':"");
  }
  Industry() {
    return `<h2>Station inventory · kg</h2>${this.stocks()}${this.c.count("auger")?this.Rig():""}
    ${this.allocation()}<h3>Production lines</h3><p>Inspect a machine to route pipes. Wall connections share station stock. Direct pipes bypass storage and stop together when any linked machine stalls.</p>
    ${this.c.built.map(({userData:u},i)=>{
      const d=getBuildable(u.defId),p=d.process;
      return p?`<article>${art(d.id)}<div><b>${d.name} · ${u.tag}</b><small>${goods(p.inputs??{[p.in]:1})} → ${goods(p.outputs??{[p.out]:1})}</small>${u.status} • ${num(u.throughput)} kg/min feed</div>${button("pause/"+i,u.paused?"Resume":"Pause")}</article>`:"";
    }).join("")}`;
  }
  Imports() {
    const c=this.c,k=this.pending;
    return `<h2>Supply shipments</h2><p>Orders deliver directly to station storage. Processors are available only through freight.</p>
      <div class="freight">${Object.entries(imports).filter(([id])=>c.discovered(id)).map(([id,[qty,price]])=>button("choose/"+id,
        `<b>${icon(id)}${id}</b><small>${qty} kg • ${price} cr</small>`,false,id===k)).join("")}</div>
      ${k?`<article><div><b>Import ${imports[k][0]} kg ${k}?</b><small>${num(c.r[k])} kg aboard</small></div>${button("cancel","Cancel")}${button("buy/"+k,c.r.money<imports[k][1]?"Insufficient credits":"Confirm • "+imports[k][1]+" cr",c.r.money<imports[k][1])}</article>`:""}`;
  }
  Surface() {
    const c=this.c,s=c.state,f=s.flight;
    const i=f.sector;
    return `<h2>${sites[s.site]} • lander uplink</h2><p>Select a sector to hop there. Sector 02 doubles field lab transmission. The station stays in orbit.</p>
    <div class="terrain terrain-${s.site}">${deposits[s.site].map((name,j)=>button("sector/"+j,`<small>0${j+1} / ${c.material(j)}</small><b>${name}</b>${j===i?"▲ Lander ":""}${s.bases[s.site]===j?"◉ Lab online":""}`,false,i===j)).join("")}</div>
    <div class="manifest"><b>Payload • ${c.capacity()-c.free()} / ${c.capacity()} kg</b><span>${f.kit?"Field lab (15 kg) · ":""}${goods(f.cargo)||"No samples"}</span></div>
    <div class="orders">${f.kit?button("surface/deploy","Deploy field lab"):""}${button("surface/extract","Collect 10 kg "+c.material(i),c.free()<10)}${button("surface/return","Ascend and unload")}</div>`;
  }
}
