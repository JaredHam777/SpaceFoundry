import { laterComplete, laterGoal, laterMissions } from "./Lumen.js";
import { updateMoon } from "./Moon.js";

export const sites = ["Earth", "Kestrel • asteroid", "Luna", "Jupiter", "Europa", "Lumen"];
export const imports = {
  processor:[1,500], shielding:[1,950], steel:[50,650], aluminum:[40,500],
  iron:[30,300], water:[200,200], fuel:[50,850], carbon:[10,100]
};
export const payload = 40;
export const kit = {components:4, processor:1, aluminum:10};
export const drillYield = {ore:90,carbon:4,silicon:8,water:25,money:200};
export const drillSeconds = 12;
export const deposits = {
  2:["Shackleton rim","Polar basin","Basalt shelf","South ridge"],
  4:["Conamara Chaos","Blue fracture","Salt flats","Ice raft"]
};
export const evidence = {
  mined:"Mine Kestrel", lunar:"Transmit from a lunar field lab", sample:"Return lunar ilmenite",
  jovian:"Sample Jupiter’s clouds", europa:"Transmit from Europa", ice:"Return Europan ice"
};
// Each branch names its parents, expedition evidence and new hardware.
export const tech = {
  metallurgy:["Carbon metallurgy",20,[],["mined"],["alloy_furnace","kiln"],"Smelt steel and fire glass."],
  fabrication:["Precision assembly",35,["metallurgy"],[],["assembler"],"Make components for flight hardware."],
  chemistry:["Closed-cycle propulsion",35,["metallurgy"],[],["electrolyzer","fuel_plant"],"Split water and condense propellant."],
  descent:["Powered descent",55,["fabrication","chemistry"],[],["lander"],"Transfer to Luna and deploy surface labs."],
  sintering:["Vacuum sintering",70,["descent"],["sample"],["sinter"],"Turn ilmenite into heat-resistant ceramic."],
  telemetry:["Deep-space telemetry",70,["descent"],["lunar"],["skimmer"],"Recover helium with a tethered aerostat."],
  transfer:["Gravity assist",110,["sintering","telemetry"],[],[],"Fit a ceramic shield and transfer to Jupiter."],
  cryogenics:["Helium refrigeration",130,["transfer"],["jovian"],["cryo"],"Produce coolant for the Europa crossing."],
  radiation:["Radiation hardening",155,["cryogenics"],[],[],"Cross the radiation belts to Europa."],
  deep:["Subglacial observatory",220,["radiation"],["europa","ice"],["observatory"],"Install a permanent orbital ice observatory."]
};
export const upgrades = {
  storage:["Flywheel storage",45,["chemistry"],[],[],"Triple battery capacity from 5 MJ to 15 MJ for eclipse operations."],
  boring:["Rotary extraction",30,["metallurgy"],[],["auger"],"Fit a powered drill to a side mount at Kestrel."],
  logistics:["Autonomous mining",80,["fabrication","boring"],[],["hangar"],"Launch a mining ship from its hangar, even after leaving Kestrel."],
  cargo:["Folding cargo frame",100,["descent"],["sample"],[],"Increase lander capacity from 40 to 60 kg for follow-up missions."],
  relay:["Signal compression",120,["telemetry"],[],[],"Double data sent by every surface field lab."]
};
Object.assign(tech,upgrades);
const transferTech = {2:["descent","logistics"],3:["transfer"],4:["radiation"]};
const flightHardware = {
  console:"Mission Control", airlock:"Airlock", thruster:"Thruster Pod", drive:"Transfer Drive", hangar:"Mining Hangar"
};
const sources = {shielding:"Freight Terminal", ceramic:"Ceramic Foundry", coolant:"Cryogenic Plant",
  fuel:"Propellant Works or Freight Terminal", aluminum:"Ore Separator or Freight Terminal"};
export const requirements = Object.fromEntries(Object.entries(tech).flatMap(([key,t])=>t[4].map(id=>[id,key])));
export const goods = obj => Object.entries(obj).map(([k,v])=>v+" "+k).join(" · ");
export const stockKeys = "steel iron aluminum ore carbon silicon water hydrogen oxygen fuel glass components processor shielding ilmenite ceramic helium coolant ice".split(" ");

export class Campaign {
  constructor(stock,built) {
    this.r = stock;
    this.built = built;
    this.state = {site:0, flags:{}, learned:{}, data:0, science:0,inventory:{},cuts:[],drilling:false, bases:{}, flight:null, job:null, loads:0};
    this.rate = this.stream = 0;
  }
  count(id) { return this.built.filter(m=>m.userData.defId===id && !m.userData.paused).length; }
  startStory() {
    const s=this.state;
    if(s.story?.stage==="escaped") {
      this.record("awake");
      if(s.story.shelter) this.record("letter");
    }
    if(s.story || s.options?.creative) return;
    // Restore the archive for stations that predate the campaign dialogue.
    const reached=Math.max(s.site,s.farthest||0);
    const log=["earth"];
    if(reached>=2) log.push("flare");
    if(s.flags.mined) log.push("stone");
    if(reached>=2) log.push("luna");
    if(reached>=3) log.push("jupiter");
    s.story={log,read:reached?log.length:0,line:0,stage:"outbound"};
  }
  record(id) {
    const log=this.state.story?.log;
    if(log && !log.includes(id)) log.push(id);
  }
  refuse() {
    const story=this.state.story;
    if(story?.stage!=="gate" || this.state.site!==0) return false;
    story.stage="local";
    this.record("local");
    return true;
  }
  missing(cost) {
    if(this.state.options?.unlimited) return '';
    const need = Object.entries(cost).filter(([k,v])=>this.r[k]+1e-8<v)
      .map(([k,v])=>Math.ceil(v-this.r[k])+" "+k);
    return need.length ? "Need "+need.join(", ") : "";
  }
  adjust(cost,sign=1) {
    if(this.state.options?.unlimited && sign<0) return;
    for(const [k,v] of Object.entries(cost)) this.r[k]=Math.max(0,this.r[k]+sign*v);
    this.feedback?.(Object.fromEntries(Object.entries(cost).map(([k,v])=>[k,v*sign])));
  }
  discovered(key) {
    const {flags:f,learned:l}=this.state;
    const gates={carbon:f.mined,glass:l.metallurgy,components:l.fabrication,
      hydrogen:l.chemistry,oxygen:l.chemistry,ilmenite:f.sample,ceramic:l.sintering,
      shielding:l.transfer,helium:f.jovian,coolant:l.cryogenics,ice:f.ice};
    return this.state.options?.technology || !(key in gates) || !!gates[key];
  }
  visibleTech(key) {
    return !!this.state.learned[key] || tech[key][2].every(k=>this.state.learned[k]);
  }
  get holdLimit() { return 60; }
  get carried() { return Object.values(this.state.inventory).reduce((a,b)=>a+b,0); }
  updateFlare(dt) {
    const {site,story,job}=this.state;
    if(!story || site!==1 || story.stage!=="outbound" || job?.target!=null) return 0;
    if(this.away && story.log.includes("stone") && !story.log.includes("flare")) {
      this.record("flare");
      story.flareLeft=16;
    }
    if(!story.flareLeft) return 0;
    story.flareLeft=Math.max(0,story.flareLeft-dt);
    return 16-story.flareLeft;
  }
  mine(dt) {
    const s=this.state;
    if(s.site!==1 || s.job) return 0;
    const mass=Math.max(0,Math.min(this.holdLimit-this.carried,12*dt));
    if(mass) s.inventory.regolith=(s.inventory.regolith||0)+mass;
    return mass;
  }
  withdraw(key) {
    if(!this.count("dock") || this.away || !stockKeys.includes(key) || !this.discovered(key)) return;
    const mass=Math.floor(Math.min(10,this.holdLimit-this.carried,this.r[key]));
    if(mass<1) return;
    const bag=this.state.inventory;
    bag[key]=(bag[key]||0)+mass;
    this.r[key]-=mass;
    this.feedback?.({[key]:-mass});
  }
  unload() {
    if(!this.count("dock") || this.away || !this.carried) return;
    const s=this.state,{regolith=0,...cargo}=s.inventory;
    if(regolith) {
      for(const [k,f] of Object.entries({ore:.85,carbon:.05,silicon:.10,money:4}))
        cargo[k]=(cargo[k]||0)+regolith*f;
      s.flags.mined=true;
      this.record("stone");
      s.loads++;
    }
    this.adjust(cargo);
    s.inventory={};
  }
  locked(id) {
    const key=requirements[id];
    return key && !this.state.learned[key] ? "Research "+tech[key][0] : "";
  }
  buildReason(def) { if(def.id==="auger" && this.count("auger")) return "One drill per seam"; return this.locked(def.id) || this.missing(def.cost); }
  removal(id) {
    const {flight,job}=this.state;
    if(id==="hangar" && this.count(id)<=1 && this.state.site>1) return "Keep a supply route until Kestrel";
    if(id==="auger" && (this.state.drilling || this.state.extension>0)) return "Retract drill first";
    if ((flight && id==="lander" || job?.device===id) && this.count(id)<=1) return "Mission in progress";
    return "";
  }
  researchReason(id) {
    const [,price,parents,flags]=tech[id], s=this.state;
    return s.learned[id] ? "Researched" : parents.filter(k=>!s.learned[k]).map(k=>tech[k][0]).join(" + ")
      || flags.filter(k=>!s.flags[k]).map(k=>evidence[k]).join(" + ")
      || (!this.count("lab") ? "Install Research Lab" : s.science<price ? "Gather "+Math.ceil(price-s.science)+" Science" : "");
  }
  research(id) {
    if(this.researchReason(id)) return false;
    this.state.science-=tech[id][1];
    this.state.learned[id]=true;
    if(id==="storage") this.r.batteryCapacity=15_000_000;
    this.feedback?.({science:-tech[id][1]});
    return true;
  }
  buy(id) {
    const [qty,price]=imports[id];
    if(this.r.money<price) return false;
    if(!this.count("freight") || !this.discovered(id)) return false;
    this.adjust({money:-price,[id]:qty});
    return true;
  }
  // Walk prerequisites in research order. The HUD and dispatch panel both
  // use the first unfinished step, even while its child is still concealed.
  researchPath(target) {
    const path=new Set();
    const visit=key=>{
      if(path.has(key)) return;
      for(const parent of tech[key][2]) {
        if(!this.state.learned[key] || this.state.learned[parent]) visit(parent);
      }
      path.add(key);
    };
    for(const key of transferTech[target]??[]) visit(key);
    return [...path];
  }
  departureChecks(target,cost,order="travel") {
    const s=this.state;
    const checks=(order==="travel"?this.researchPath(target):[]).map(key=>({
      type:"Research", label:tech[key][0], done:!!s.learned[key],
      hint:"Research "+tech[key][0]
    }));
    for(const [id,name] of Object.entries(flightHardware)) {
      if(id==="hangar" && target<=1) continue;
      checks.push({type:"Hardware",label:name,done:!!this.count(id),
        hint:id==="thruster"?"Install Thruster Pod outside":"Build "+name});
    }
    for(const [key,amount] of Object.entries(cost)) {
      const hint=this.missing({[key]:amount});
      checks.push({type:"Supplies",label:amount+" "+key,done:!hint,
        hint:sources[key]?hint+" • "+sources[key]:hint});
    }
    return checks;
  }
  // Re-evaluate prerequisites on dispatch, including the inventory reservation.
  missions() {
    const {site,flags,learned,flight,job,bases}=this.state;
    const list=[];
    const add=(id,title,device,seconds,cost,gate="",target=null)=>{
      const burn=target!==null;
      const systems=burn && (this.away?"Return inside":(this.state.drilling || this.state.extension>0)?"Retract drill first":"");
      const reason=job ? "In progress" : flight ? "Recall lander first" : gate || systems ||
        (burn ? this.departureChecks(target,cost,id).find(check=>!check.done)?.hint??"" :
         device && !this.count(device) ? "Install "+({drive:"Transfer Drive",lander:"Lander Bay",skimmer:"Cloud Skimmer",hangar:"Mining Hangar"}[device]) : this.missing(cost));
      list.push({id,title,device,seconds,cost,reason,target});
    };
    const gate=k=>learned[k] ? "" : "Research "+tech[k][0];
    const story=this.state.story;
    if(laterMissions(this,add) || story?.stage==="gate") return list;
    if(story?.stage==="local") {
      add("escape","Fly backward through the freight lane","drive",12,{},"",1);
      return list;
    }
    if(story?.stage==="pod") {
      add("home","Escort the pod to Earth","drive",20,{fuel:100},"",0);
      return list;
    }
    if(!site) {
      const first=story && !this.state.farthest;
      add("travel",first?"Export aluminum • depart for Kestrel":"Rendezvous with Kestrel","drive",10,first?{fuel:40,aluminum:10}:{fuel:40},"",1);
    }
    if(flags.mined && learned.logistics) add("mine","Dispatch mining ship","hangar",36,{});
    if(site===1 && story?.stage==="escaped" && !story.shelter)
      add("shelter","Cache nursery supplies behind Kestrel","hangar",18,{water:200,glass:10,components:8});
    if(site===1) add("travel","Transfer to Luna","drive",12,{fuel:65},"",2);
    if(site===2) add("travel","Slingshot to Jupiter","drive",16,{fuel:180,ceramic:12,shielding:1},"",3);
    if(site===3) {
      add("skim","Lower balloon into the cloud tops","skimmer",12,{fuel:8},gate("telemetry"));
      add("travel","Cross to Europa","drive",12,{fuel:65,coolant:12,shielding:1},"",4);
    }
    if(site>1 && !(site===3 && story?.stage==="outbound")) add("back","Return to "+sites[site-1],"drive",10,{fuel:25},"",site-1);
    if(site===4 && story?.stage==="outbound" && story.log.includes("jupiter"))
      add("recover","Retrieve embryo pod • Europa orbit","lander",12,{coolant:1},
        !this.count("observatory")?"Install Ice Observatory":this.missing({fuel:100})?"Stock 100 fuel for return":"");
    if(deposits[site]) {
      if(bases[site]===undefined) add("base","Land with field lab • 15 kg","lander",7,{fuel:20,...kit},gate("descent"));
      add("land","Land with empty hold","lander",7,{fuel:20},gate("descent"));
    }
    return list;
  }
  dispatch(id) {
    const m=this.missions().find(m=>m.id===id);
    if(!m || m.reason) return false;
    this.adjust(m.cost,-1);
    this.state.job={...m,left:m.seconds};
    return true;
  }
  shipment() {
    this.adjust({ore:320,carbon:12,silicon:25,water:100,money:800});
    this.state.flags.mined=true;
    this.state.loads++;
  }
  complete(m) {
    const s=this.state;
    s.job=null;
    if(m.target!==null) { s.site=m.target; s.farthest=Math.max(s.site,s.farthest||0); }
    if(s.story) {
      if(m.id==="travel" && (m.target===2 || m.target===3)) this.record(m.target===2?"luna":"jupiter");
      const milestone={recover:["pod","pod"],home:["gate","gate"],escape:["escaped","escape"]}[m.id];
      if(milestone) {
        s.story.stage=milestone[0];
        this.record(milestone[1]);
      }
    }
    if(m.id==="mine") this.shipment();
    if(m.id==="escape") this.record("awake");
    if(s.story) laterComplete(this,m.id);
    if(m.id==="skim") {
      this.adjust({helium:24,hydrogen:12});
      s.flags.jovian=true;
      s.data+=35;
    }
    if(["base","land"].includes(m.id)) {
      s.flight={kit:m.id==="base",sector:0,cargo:{}};
      if(s.site===2 && m.bay) {
        const {bay,origin,heading,side}=m;
        Object.assign(s.flight,{phase:"descent",elapsed:0,bay,origin,heading,side});
      }
    }
  }
  surface(action,sector) {
    const s=this.state, f=s.flight;
    if(!f) return false;
    const luna=s.site===2;
    if(action==="move" && deposits[s.site][sector]) f.sector=sector;
    else if(action==="deploy" && f.kit) {
      f.kit=false;
      s.bases[s.site]=f.sector;
      s.flags[luna?"lunar":"europa"]=true;
      s.data+=45;
    } else if(action==="extract" && this.free()>=10) {
      const k=this.material(f.sector);
      f.cargo[k]=(f.cargo[k]||0)+10;
    } else if(action==="return") {
      if(f.kit) this.adjust(kit);
      this.adjust(f.cargo);
      if(f.cargo.ilmenite) s.flags.sample=true;
      if(f.cargo.ice) s.flags.ice=true;
      s.flight=null;
    } else return false;
    return true;
  }
  material(i) { return (this.state.site===2 ? ["ilmenite","water","iron","ilmenite"] : ["ice","ice","silicon","water"])[i]; }
  capacity() { return this.state.learned.cargo ? 60 : payload; }
  free() {
    const f=this.state.flight;
    return this.capacity()-(f.kit?15:0)-Object.values(f.cargo).reduce((a,b)=>a+b,0);
  }
  update(dt,power) {
    const s=this.state;
    if(s.job && (s.job.left-=dt)<=0) this.complete(s.job);
    if(s.auto && s.learned.logistics && this.count("hangar") && !s.job && !s.flight && this.r.ore<80 && (!s.story || s.story.stage==="outbound" || s.story.stage==="escaped" && s.site!==0)) {
      s.tug=(s.tug??60)-dt;
      if(s.tug<=0) {
        this.dispatch("mine");
        s.tug=60;
      }
    }
    if(s.drilling && s.site===1 && this.count("auger")) {
      s.extension=Math.min(1,(s.extension||0)+dt*power/3);
      if(s.extension===1) {
        s.cut=(s.cut||0)+dt*power;
        if(s.cut>=drillSeconds) {
          s.cut-=drillSeconds;
          this.adjust(drillYield);
          s.loads++;
        }
      }
    } else s.extension=Math.max(0,(s.extension||0)-dt/3);
    const remote=Object.values(s.bases).reduce((sum,i)=>sum+(i===1?2:1),0);
    this.stream=power*this.count("survey")*(.5+s.site*.25)+remote*(s.learned.relay?2:1)+updateMoon(s,dt);
    s.data+=dt*this.stream;
    const labs=this.count("lab");
    this.bank=250+50*Math.max(0,labs-1);
    this.rate=s.science>=this.bank ? 0 : power*Math.sqrt(labs)*Math.min(.75,.055*Math.sqrt(s.data));
    s.science+=Math.min(dt*this.rate,Math.max(0,this.bank-s.science));
    if(s.guide) {
      const line=this.built.find(m=>["drill","smelter"].includes(m.userData.defId));
      if(line?.userData.throughput>0) {
        s.produced=(s.produced||0)+line.userData.throughput*dt/60;
        if(s.produced>=1) s.guide=0;
      }
    }
    if(this.count("observatory")) {
      s.flags.complete=true;
      if(s.site===4) this.record("signal");
    }
  }
  researchGoal(key) {
    if(!this.count("survey") && !this.state.data && !Object.keys(this.state.bases).length)
      return "Build Orbital Survey to collect research data";
    if(!this.count("lab")) return "Build a Research Lab to turn data into Science";
    const [name,price]=tech[key];
    return "Research Lab • "+name+" • "+price+" Science";
  }
  landingGoal() {
    const s=this.state,luna=s.site===2;
    const sample=luna?"ilmenite":"ice";
    const lab=s.flags[luna?"lunar":"europa"];
    if(s.flight) {
      if(s.flight.kit) return "Deploy the field lab";
      if(!s.flags[luna?"sample":"ice"] && !s.flight.cargo[sample] && this.free()>=10)
        return "Collect "+sample+" in sector 01";
      return "Ascend and unload at the station";
    }
    if(!this.count("lander")) return "Build Lander Bay at an end window";
    const order=this.missions().find(m=>m.id===(lab?"land":"base"));
    if(order?.reason) return "Lander Bay • "+order.reason;
    return "Lander Bay • "+(lab?"Land with empty hold":"Land with field lab")+" • return "+sample;
  }
  objective() {
    const s=this.state;
    if(s.flight) return this.landingGoal();
    if(s.job) return s.job.title+" • "+Math.ceil(s.job.left)+" s";
    const stage=s.story?.stage;
    if(stage==="escaped" || stage==="colony") return laterGoal(s);
    if(stage==="local") return "Local control • Launch through the freight lane";
    if(stage==="gate") return "Review the receipt • Refuse the transfer";
    if(stage==="pod") return "12,408 embryos secure • Escort the pod to Earth";
    if(stage && s.site===4 && this.count("observatory")) return "Lander Bay • Retrieve the pod with 1 coolant and 100 fuel in reserve";
    if(!stage && s.flags.complete) return "Europa observatory online";
    if(s.inventory.regolith) return this.away?"Return through the airlock":this.count("dock")?"Connect to Cargo Dock • unload regolith":"Mount a Cargo Dock on an interior wall";
    if(s.options?.creative && s.options.technology) return "Creative • build freely or choose a flight";
    const travel=this.missions().find(m=>m.id==="travel");
    if(!s.site) {
      if(!this.count("airlock")) return "Build an Airlock at an end window";
      if(!this.count("thruster") && !this.count("junction") && !this.station?.solids.some(o=>o.section.userData.retrofit)) return "Add a Junction before capping an end with thrusters";
      if(!this.count("thruster")) return "Exit airlock • mount Thruster Pod on an end window";
      if(!this.count("drive")) return "Build Transfer Drive at an end window";
      return travel.reason || "Mission Control • "+travel.title;
    }
    if(s.site===1 && !s.flags.mined) return "Fly outside to Kestrel • hold Interact to mine";
    if(s.site===1 && s.story?.log.includes("stone") && !s.story.log.includes("flare"))
      return "Head outside for a second mining trip to Kestrel";
    if(s.site===2 && (!s.flags.lunar || !s.flags.sample)) return this.landingGoal();
    if(s.site===3 && !s.flags.jovian) {
      if(!this.count("skimmer")) return "Build Cloud Skimmer to sample Jupiter";
      return "Cloud Skimmer • "+(this.missing({fuel:8}) || "Lower balloon into the cloud tops");
    }
    if(s.site===4) {
      if(!s.flags.europa || !s.flags.ice) return this.landingGoal();
      if(!s.learned.deep) return this.researchGoal("deep");
      return "Build Ice Observatory at an end window";
    }
    if(!travel) return "Mission Control • Review available flights";
    const research=this.researchPath(travel.target).find(key=>!s.learned[key]);
    if(research) return this.researchGoal(research);
    return travel.reason || "Mission Control • "+travel.title;
  }
}
