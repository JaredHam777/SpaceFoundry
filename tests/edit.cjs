const { chromium } = require("playwright");

function exerciseEditing() {
  const {build,station,player,camera}=window.__OF__;
  const check=(ok,message)=>{if(!ok)throw Error(message)};
  const aim=(from,to)=>{
    camera.position.set(...from);
    camera.lookAt(...to);
    camera.updateMatrixWorld();
    build.update();
  };
  function place(id,from,to) {
    build.select(id);
    aim(from,to);
    const mesh=build.commit();
    check(mesh,"Placement failed: "+id);
    build.clear();
    return mesh;
  }
  function edit(mesh,from,to,blocked=false) {
    build.setEditing(true);
    aim(from,to);
    check(build.editTarget===mesh,"Wrong target: "+mesh.userData.tag);
    check(build.highlight.size,"Missing edit highlight");
    check(!!build.editReason===blocked,"Unexpected restriction on "+mesh.userData.tag+" "+build.editReason);
    const result=build.dismantle();
    check(blocked ? !result && mesh.parent : result===mesh && !mesh.parent,"Wrong removal result");
    build.clear();
  }

  const left=[8,0,0],end=[12,0,0],bay=[16,0,0],far=[20,0,0];
  const sockets=station.userData.sockets;
  const snapshot=()=>[station.solids.length,station.joins.length,station.ends.length,
    station.verticalEnds.length,sockets.length,station.lampSites.length,station.mounts.length,
    station.airlocks.length,station.userData.bounds.max.x,build.built.length].join();
  const seed=snapshot();
  player.group.position.set(...left);
  build.setEditing(true);
  aim(left,end);
  check(!build.editTarget && !build.dismantle(),"Removed a seed window");
  const hull=place("hull_segment",left,end);
  player.group.position.set(...bay);
  edit(hull,left,far,true);
  player.group.position.set(...left);
  const machine=place("smelter",[14,0,0],[14,-.35,-3]);
  edit(hull,left,far,true);
  edit(machine,[14,0,0],[14,-.35,-3]);
  const replacement=place("smelter",[14,0,0],[14,-.35,-3]);
  check(machine.userData.tag!==replacement.userData.tag,"Reused machine identifier");
  edit(replacement,[14,0,0],[14,-.35,-3]);

  player.group.position.set(18,0,-19);
  const array=place("solar_panel",[18,0,-19],[18,0,-4]);
  player.group.position.set(...left);
  edit(hull,left,far,true);
  edit(array,[18,0,0],[18,0,-4]);
  check(station.anchors("solar_panel").some(m=>m.center.equals(array.position)),"Missing solar mount");
  const junction=place("junction",bay,far);
  edit(hull,bay,[16,3,0],true);
  const shaft=place("hull_segment",[25,0,0],[25,3,0]);
  player.group.position.set(25,3,0);
  edit(shaft,[25,0,0],[25,10,0],true);
  player.group.position.set(...left);
  edit(shaft,[25,0,0],[25,10,0]);
  check(station.verticalEnds.some(p=>p.throat && p.dir.y===1 && p.frame.parent===station),"Missing plug");
  edit(junction,bay,[30,0,0]);
  edit(hull,left,far);
  check(snapshot()===seed,"Station did not return to seed layout");
  const lock=place("airlock",left,end);
  player.group.position.set(24,0,0);
  edit(lock,[24,0,0],bay,true);
  player.group.position.set(...left);
  edit(lock,left,end);
  check(snapshot()===seed,"Airlock deletion changed seed layout");
  check(station.ends.some(p=>p.position.x===12 && p.frame.parent===station),"Missing restored window");

  // Supply the structural stock for this independent four-junction fixture.
  Object.assign(window.__OF__.resources,{steel:400,aluminum:200});
  // Complete a square and remove a link with a second route back to the seed.
  place("junction",left,end);
  const bridge=place("hull_segment",[17,0,0],[22,0,0]);
  place("junction",[26,0,0],[30,0,0]);
  for (const x of [17,35]) {
    place("hull_segment",[x,0,0],[x,0,5]);
    place("junction",[x,0,9],[x,0,13]);
  }
  place("hull_segment",[17,0,18],[22,0,18]);
  edit(bridge,[17,0,0],[26,0,3.4]);
  for (const x of [22,30]) {
    check(station.ends.some(p=>p.position.x===x && p.position.z===0 && p.frame.parent===station),
      "Missing window where loop reopened");
  }
  place("hull_segment",[17,0,0],[22,0,0]);
  check(!station.ends.some(p=>[22,30].includes(p.position.x) && p.position.z===0),"Loop would not rejoin");
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage({viewport:{width:480,height:320}});
    await page.goto(process.env.TEST_URL || "http://127.0.0.1:5173/");
    await page.locator("#changes[open] button").click({timeout:90000});
    await page.locator('[data-start="new"]').click({timeout:90000});
    await page.locator('[name="guide"]').uncheck();
    await page.locator('[data-start="begin"]').click();
    await page.waitForFunction(()=>window.__OF__?.build,null,{timeout:60000});
    await page.waitForFunction(()=>window.__OF__.player.arm);
    await page.evaluate(async () => {
      const {build,flightView,player,camera} = window.__OF__;
      const frame = () => new Promise(resolve=>requestAnimationFrame(resolve));
      flightView.toggle();
      await frame();
      const eye = camera.position.clone();
      const shell = new Map();
      player.motion.body.traverse(mesh=>{
        if (mesh.material?.isMeshStandardMaterial && !mesh.material.transparent)
          shell.set(mesh,mesh.material);
      });
      if (!shell.size) throw Error("No opaque chassis");
      async function verify(mode) {
        await frame();
        if (!player.group.visible || !player.motion.jets.visible || camera.position.distanceTo(eye)>.001)
          throw Error("Drone or camera changed in " + mode);
        for (const [mesh,mat] of shell)
          if (mesh.material!==mat || mat.opacity!==1 || mat.transparent)
            throw Error("Chassis faded in " + mode);
      }
      build.select("hull_segment");
      await verify("placement");
      build.setEditing(true);
      await verify("edit");
      build.clear();
      await verify("normal flight");
      flightView.toggle();
      await frame();
    });
    await page.evaluate(exerciseEditing);
    console.log("Passed edit targeting, protected branches, restored ports, solar arrays and airlocks.");
  } finally {await browser.close()}
})();

