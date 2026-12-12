import { icon } from "./Inventory.js";
// Discrete ledger events only. Streaming production bypasses this channel.
export function showChanges(changes,stock) {
  let index=0;
  for(const [key,amount] of Object.entries(changes)) {
    if(!amount) continue;
    let target=document.getElementById("hud-"+key);
    if(!target && stock && key in stock) {
      const row=document.createElement("div");
      row.className="row";
      row.innerHTML=`<span class="k">${icon(key)}${key}</span><span class="v" id="hud-${key}"></span>`;
      document.getElementById("hud-bottom-right").prepend(row);
      target=row.lastElementChild;
      target.temporary=true;
    }
    if(target?.temporary) {
      target.textContent=stock[key].toFixed(1)+" kg";
      clearTimeout(target.expiry);
      target.expiry=setTimeout(()=>target.parentElement?.remove(),2600);
    }
    const rect=target?.getBoundingClientRect();
    const badge=document.createElement("div");
    const label=key==="money"?"credits":key;
    badge.className="ledger "+(amount>0?"gain":"loss");
    badge.textContent=(amount>0?"+":"−")+Number(Math.abs(amount).toFixed(2))+" "+label;
    document.body.append(badge);
    const row=index++;
    const x=rect?.width ? rect.right-badge.offsetWidth : innerWidth-badge.offsetWidth-22;
    const y=rect?.width ? rect.top-25 : innerHeight*.32+row*34;
    badge.style.left=Math.max(6,x)+"px";
    badge.style.top=y+"px";
    const start="translate("+(innerWidth*.5-x-badge.offsetWidth/2)+"px,"+(innerHeight*.38-y+row*34)+"px)";
    const frames=matchMedia("(prefers-reduced-motion: reduce)").matches?
      [{opacity:1},{opacity:0}]:[
        {transform:start+" scale(.75)",opacity:0},
        {transform:start+" scale(1.2)",opacity:1,offset:.12},
        {transform:start,opacity:1,offset:.37},
        {transform:"translateY(0)",opacity:1,offset:.69},
        {transform:"translateY(-18px)",opacity:0}
      ];
    const fx=badge.animate(frames,{duration:1550,delay:row*65,easing:"ease-out",fill:"both"});
    fx.onfinish=()=>badge.remove();
    target?.animate([{color:amount>0?"#6fffb4":"#ff7876",transform:"scale(1.24)"},{transform:"scale(1)"}],{delay:800+row*65,duration:500});
  }
}
