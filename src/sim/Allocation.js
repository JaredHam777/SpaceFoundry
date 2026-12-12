// Assign shares of the actual feed, with a common rate limited by the
// slowest linked line. No machine can consume another's share mid-tick.
export function inputGroups(lines) {
  const groups={};
  for(const line of lines) {
    const {recipe}=line;
    for(const [key,fraction] of Object.entries(recipe.inputs??{[recipe.in]:1})) {
      if(line.machine.ports && line.machine.ports[key].link!=="wall") continue;
      (groups[key]??=[]).push({...line,demand:recipe.rate*fraction,fraction});
    }
  }
  return groups;
}

export function shares(group,key) {
  const weights=group.map(l=>l.machine.userData.weights?.[key]??l.demand);
  const total=weights.reduce((a,b)=>a+b,0);
  return weights.map(w=>total?w/total:1/group.length);
}

export function setShare(group,key,index,delta) {
  if(group.length<2) return;
  const before=shares(group,key);
  const target=Math.min(1,Math.max(0,Math.round((before[index]+delta)*100)/100));
  group.forEach(({machine},i)=>{
    const other=before[index]>=.999999?1/(group.length-1):before[i]/(1-before[index]);
    (machine.userData.weights??={})[key]=i===index?target:(1-target)*other;
  });
}

export function allocate(lines,stock,reserve,dt) {
  const limits=new Map(lines.map(l=>[l.machine,l.recipe.rate*dt]));
  for(const [key,group] of Object.entries(inputGroups(lines))) {
    const ratio=shares(group,key);
    let pool=Math.max(0,stock[key]-(reserve[key]||0));
    group.forEach(({demand},i)=>{
      if(ratio[i]>0) pool=Math.min(pool,dt*demand/ratio[i]);
    });
    group.forEach(({machine,fraction},i)=>{
      limits.set(machine,Math.min(limits.get(machine),pool*ratio[i]/fraction));
    });
  }
  return limits;
}
