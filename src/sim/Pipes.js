// A material has one dedicated port per rack. Peer references live outside
// Three's serializable userData. Only layout indices go into the save file.
export const inputs = recipe => recipe.inputs ?? {[recipe.in]:1};
export const outputs = recipe => recipe.outputs ?? {[recipe.out]:1};

export function addPorts(machine,recipe) {
  machine.ports={};
  for(const [side,materials] of [["in",inputs(recipe)],["out",outputs(recipe)]]) {
    for(const key of Object.keys(materials)) machine.ports[key]={side,link:null};
  }
}
export function connected(machine) {
  return !machine.ports || Object.values(machine.ports).every(port=>port.link);
}
export function routeType(a,b) {
  if(!a.ports || !b.ports || a===b || a.shaftRack!==b.shaftRack) return;
  const d=b.position.clone().sub(a.position).applyQuaternion(a.quaternion.clone().invert());
  const opposite=Math.cos(a.rotation.y-b.rotation.y);
  const along=a.shaftRack?d.y:d.x;
  if(Math.abs(a.shaftRack?d.x:d.y)>.01) return;
  if(opposite>.99 && Math.abs(d.z)<.01 && Math.abs(Math.abs(along)-4)<.01) return "Adjacent";
  if(opposite<-.99 && Math.abs(d.z-4.44)<.01 && Math.abs(along)<.01) return "Opposite";
}
export function targets(machine,key,built) {
  const {side}=machine.ports[key];
  return built.filter(m=>m.ports?.[key] && m.ports[key].side!==side &&
    (!m.ports[key].link || m.ports[key].link==="wall" || m.ports[key].link===machine) && routeType(machine,m));
}
export function connect(machine,key,next) {
  const port=machine.ports[key];
  if(next && next!=="wall" && !targets(machine,key,[next]).length) return false;
  if(port.link && port.link!=="wall") port.link.ports[key].link=null;
  port.link=next;
  if(next && next!=="wall") next.ports[key].link=machine;
  return true;
}
export function wallConnect(machine) {
  for(const [key,p] of Object.entries(machine.ports??{})) if(!p.link) connect(machine,key,"wall");
}
export function serializePorts(machine,built) {
  if(!machine.ports) return;
  return Object.fromEntries(Object.entries(machine.ports).map(([key,{link}])=>
    [key,link && link!=="wall" ? built.indexOf(link) : link]));
}
export function restorePorts(layout,meshes) {
  layout.forEach(({pipes},i)=>{
    const m=meshes[i];
    if(!m.ports) return;
    if(!pipes) return wallConnect(m); // Pre-pipe saves drew from storage.
    for(const [key,p] of Object.entries(m.ports)) {
      const id=pipes[key];
      if(id==="wall") connect(m,key,"wall");
      else if(p.side==="out" && Number.isInteger(id) && layout[id]?.pipes?.[key]===i)
        connect(m,key,meshes[id]);
    }
  });
}

// A closed pipe has no buffer. Match both ends to the slower actual mass
// flow, including downstream restrictions, before deducting any stock.
export function balancePipes(lines,limits) {
  const recipes=new Map(lines.map(l=>[l.machine,l.recipe]));
  const edges=[];
  for(const {machine,recipe} of lines) {
    for(const [key,{side,link}] of Object.entries(machine.ports??{})) {
      if(!link || link==="wall") continue;
      if(!limits.has(link)) limits.set(machine,0);
      else if(side==="out") edges.push([machine,outputs(recipe)[key],link,inputs(recipes.get(link))[key]]);
    }
  }
  for(let pass=0;pass<edges.length;pass++) {
    let changed=false;
    for(const [a,out,b,feed] of edges) {
      const flowA=limits.get(a)*out, flowB=limits.get(b)*feed;
      if(Math.abs(flowA-flowB)<1e-12) continue;
      if(flowA>flowB) limits.set(a,flowB/out);
      else limits.set(b,flowA/feed);
      changed=true;
    }
    if(!changed) break;
  }
  return limits;
}
