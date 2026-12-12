import * as THREE from "three";

const ingot="M1 15 4 8 12 4 19 6 22 13 13 18Z M4 8 12 10 19 6 M12 10 13 18";
const rock="M2 14 6 5 14 2 21 10 18 18 9 21Z M6 5 12 10 9 21 M12 10 21 10";
const drop="M12 1 Q5 10 5 14 A7 7 0 1 0 19 14 Q19 10 12 1Z M8 14Q8 18 12 18";
const gas="M9 5a4 4 0 1 0 .01 0 M16 11a5 5 0 1 0 .01 0 M4 15a2 2 0 1 0 .01 0";
const crystal="M2 8 7 3H17L22 8 12 21Z M2 8H22 M7 3 12 21 17 3";
const symbols={
  regolith:[rock,"ffc064"],ore:[rock,"eca46f"],carbon:[rock,"9db0c8"],ilmenite:[rock,"ce91ff"],
  iron:[ingot,"ed9663"],steel:[ingot,"9ebeee"],aluminum:[ingot,"d8edff"],ceramic:[ingot,"ffcca5"],
  silicon:[crystal,"bca8ff"],ice:[crystal,"75eeff"],glass:[crystal,"80ffda"],
  water:[drop,"64bbff"],fuel:[drop,"ffb749"],coolant:[drop,"86ffc6"],
  hydrogen:[gas,"f7a6df"],oxygen:[gas,"76c9ff"],helium:[gas,"ecc072"],
  money:["M12 2a10 10 0 1 0 .01 0 M16 8 C6 2 6 22 16 16","ffcf69"],
  science:["M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z","75f9df"],
  processor:["M5 5H19V19H5Z M9 9H15V15H9Z M9 1V5 M15 1V5 M9 19V23 M15 19V23 M1 9H5 M1 15H5 M19 9H23 M19 15H23","74f6ff"],
  components:["M2 12 7 3H17L22 12 17 21H7Z M12 8a4 4 0 1 0 .01 0","fac483"],
  shielding:["M3 4 12 1 21 4V12Q20 18 12 23Q4 18 3 12Z M12 1V23","afa5ff"],
  cargo:["M2 6 12 1 22 6V17L12 22 2 17Z M2 6 12 11 22 6 M12 11V22","71dffa"]
};
export function icon(key) {
  const [path,color]=symbols[key]||symbols.cargo;
  return `<svg aria-hidden="true" width="16" height="16" style="vertical-align:-3px;margin-right:6px" viewBox="0 0 24 24" stroke="#${color}" stroke-linejoin="round" stroke-width="1.9" fill="#${color}" fill-opacity=".2"><path d="${path}"/></svg>`;
}

// One live display drives both the emissive rear panel and the cockpit repeater.
export function holdDisplay(player,c) {
  const panel=document.createElement("canvas");
  panel.id="hold-meter";
  panel.width=420;
  panel.height=112;
  panel.style.cssText="position:absolute;left:50%;bottom:16%;transform:translateX(-50%);width:min(132px,25vw);border:1px solid #448293;border-radius:6px;pointer-events:none";
  document.getElementById("hud").append(panel);
  const map=new THREE.CanvasTexture(panel);
  map.colorSpace=THREE.SRGBColorSpace;
  const frame=new THREE.Mesh(new THREE.BoxGeometry(.98,.3,.16),new THREE.MeshStandardMaterial({color:0x263342,metalness:.46}));
  frame.scale.set(.51,.51,.36);
  frame.position.set(0,.395,.46);
  frame.rotation.x=-.48;
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(.91,.245),new THREE.MeshBasicMaterial({map,toneMapped:false}));
  screen.position.z=.082;
  frame.add(screen);
  player.motion.body.add(frame);
  const g=panel.getContext("2d");
  let last;
  return visible=>{
    panel.hidden=!visible;
    const keys=Object.keys(c.state.inventory);
    const key=keys[Math.floor(performance.now()/2400)%keys.length]||"cargo";
    const pct=Math.min(100,Math.floor(100*c.carried/c.holdLimit+.00001));
    const token=key+pct;
    if(last===token) return;
    last=token;
    const [path,col]=symbols[key]||symbols.cargo;
    const color=pct>=95?"#ffac57":"#66edff";
    g.fillStyle="#03151e";
    g.fillRect(0,0,420,112);
    g.save();
    g.translate(14,21);
    g.scale(3,3);
    g.strokeStyle="#"+col;
    g.lineWidth=1.8;
    g.stroke(new Path2D(path));
    g.restore();
    g.fillStyle=color;
    g.font="bold 36px monospace";
    g.fillText(key.toUpperCase(),100,48,184);
    g.font="bold 45px monospace";
    g.fillText(pct+"%",301,50);
    for(let i=0;i<20;i++) {
      g.fillStyle=i*5<pct?color:"#174051";
      g.fillRect(100+i*15.5,66,12,27);
    }
    map.needsUpdate=true;
  };
}
