export const sites = ["Earth", "Kestrel • asteroid", "Luna", "Jupiter", "Europa"];
export const imports = {
  processor:[1,500], shielding:[1,950], steel:[50,650], aluminum:[40,500],
  iron:[30,300], water:[200,200], fuel:[50,850], carbon:[10,100]
};
export const payload = 40;
export const kit = {components:4, processor:1, aluminum:10};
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
export const requirements = Object.fromEntries(Object.entries(tech).flatMap(([key,t])=>t[4].map(id=>[id,key])));
export const goods = obj => Object.entries(obj).map(([k,v])=>v+" "+k).join(" · ");
export const stockKeys = "steel iron aluminum ore carbon silicon water hydrogen oxygen fuel glass components processor shielding ilmenite ceramic helium coolant ice".split(" ");

export class Campaign {
  constructor(stock,built) {
    this.r = stock;
    this.built = built;
    this.state = {site:0, flags:{}, learned:{}, data:0, rp:0, bases:{}, flight:null, job:null, loads:0};
    this.rate = this.stream = 0;
  }
  count(id) { return this.built.filter(m=>m.userData.defId===id && !m.userData.paused).length; }
  missing(cost) {
    const need = Object.entries(cost).filter(([k,v])=>this.r[k]+1e-8<v)
      .map(([k,v])=>Math.ceil(v-this.r[k])+" "+k);
    return need.length ? "Need "+need.join(", ") : "";
  }
  adjust(cost,sign=1) {
    for(const [k,v] of Object.entries(cost)) this.r[k]=Math.max(0,this.r[k]+sign*v);
  }
  locked(id) {
    const key=requirements[id];
    return key && !this.state.learned[key] ? "Research "+tech[key][0] : "";
  }
  buildReason(def) { return this.locked(def.id) || this.missing(def.cost); }
  removal(id) {
    const {flight,job}=this.state;
    if ((flight && id==="lander" || job?.device===id) && this.count(id)<=1) return "Mission in progress";
    return "";
  }
  researchReason(id) {
    const [,price,parents,flags]=tech[id], s=this.state;
    return s.learned[id] ? "Researched" : parents.filter(k=>!s.learned[k]).map(k=>tech[k][0]).join(" + ")
      || flags.filter(k=>!s.flags[k]).map(k=>evidence[k]).join(" + ")
      || (!this.count("lab") ? "Install Research Lab" : s.rp<price ? "Gather "+Math.ceil(price-s.rp)+" RP" : "");
  }
  research(id) {
    if(this.researchReason(id)) return false;
    this.state.rp-=tech[id][1];
    this.state.learned[id]=true;
    return true;
  }
  buy(id) {
    const [qty,price]=imports[id];
    if(this.r.money<price) return false;
    this.r.money-=price;
    this.r[id]+=qty;
    return true;
  }
  // Re-evaluate prerequisites on dispatch, including the inventory reservation.
  missions() {
    const {site,flags,learned,flight,job,bases}=this.state;
    const list=[];
    const add=(id,title,device,seconds,cost,gate="",target=null)=>{
      const reason=job ? "In progress" : flight ? "Recall lander first" : gate ||
        (device && !this.count(device) ? "Install "+({drive:"Transfer Drive",lander:"Lander Bay",skimmer:"Cloud Skimmer"}[device]) : this.missing(cost));
      list.push({id,title,device,seconds,cost,reason,target});
    };
    const gate=k=>learned[k] ? "" : "Research "+tech[k][0];
    if(!site) add("travel","Rendezvous with Kestrel","drive",15,{fuel:40},"",1);
    if(site===1 || flags.mined) add("mine",site===1?"Cut a new asteroid seam":"Recall a Kestrel ore tug",null,25,{});
    if(site===1) add("travel","Transfer to Luna","drive",25,{fuel:65},gate("descent"),2);
    if(site===2) add("travel","Slingshot to Jupiter","drive",45,{fuel:180,ceramic:12,shielding:1},gate("transfer"),3);
    if(site===3) {
      add("skim","Lower balloon into the cloud tops","skimmer",30,{fuel:8},gate("telemetry"));
      add("travel","Cross to Europa","drive",25,{fuel:65,coolant:12,shielding:1},gate("radiation"),4);
    }
    if(site>1) add("back","Return to "+sites[site-1],"drive",20,{fuel:25},"",site-1);
    if(deposits[site]) {
      if(bases[site]===undefined) add("base","Land with field lab • 15 kg","lander",12,{fuel:20,...kit},gate("descent"));
      add("land","Land with empty hold","lander",12,{fuel:20},gate("descent"));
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
  complete(m) {
    const s=this.state;
    s.job=null;
    if(m.target!==null) { s.site=m.target; s.data+=12; }
    if(m.id==="mine") {
      this.adjust({ore:320,carbon:12,silicon:25,water:100,money:800});
      s.flags.mined=true;
      s.loads++;
    }
    if(m.id==="skim") {
      this.adjust({helium:24,hydrogen:12});
      s.flags.jovian=true;
      s.data+=35;
    }
    if(["base","land"].includes(m.id)) s.flight={kit:m.id==="base",sector:0,cargo:{}};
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
  free() {
    const f=this.state.flight;
    return payload-(f.kit?15:0)-Object.values(f.cargo).reduce((a,b)=>a+b,0);
  }
  update(dt,power) {
    const s=this.state;
    if(s.job && (s.job.left-=dt)<=0) this.complete(s.job);
    this.stream=power*this.count("survey")*(.5+s.site*.25)+Object.values(s.bases).reduce((sum,i)=>sum+(i===1?2:1),0);
    s.data+=dt*this.stream;
    this.rate=power*this.count("lab")*Math.min(6,Math.sqrt(s.data/40));
    s.rp+=dt*this.rate;
    if(this.count("observatory")) s.flags.complete=true;
  }
  objective() {
    const s=this.state;
    if(s.flags.complete) return "Campaign complete • Europa observatory online";
    if(s.flight) return "Surface link active • deploy, sample and return";
    if(s.job) return s.job.title+" • "+Math.ceil(s.job.left)+" s";
    if(!s.site) return this.count("drive")?"Dispatch the station to Kestrel":"Build Transfer Drive at an end window";
    if(!s.flags.mined) return "Mine Kestrel for ore and carbon";
    if(!this.count("survey")) return "Install an Orbital Survey bay";
    if(!this.count("lab")) return "Import a processor and build a Research Lab";
    if(!s.learned.descent) return "Research Powered descent • make components and fuel";
    if(!s.flags.lunar || !s.flags.sample) return "Deploy a field lab on Luna and return ilmenite";
    if(!s.flags.jovian) return "Sinter ceramic, reach Jupiter and skim helium";
    if(!s.flags.europa || !s.flags.ice) return "Chill helium, reach Europa and return ice with a lab deployed";
    return "Research and build the Ice Observatory";
  }
}
