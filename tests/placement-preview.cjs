const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH,
    args:["--enable-unsafe-swiftshader"]});
  try {
    const page = await browser.newPage({deviceScaleFactor:process.env.CAPTURE_PANEL ? 1 : .5, viewport:{width:750,height:500}});
    const errors = [];
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
    page.on("console",m=>{if(m.type()==="error" && /shader/i.test(m.text())) errors.push(m.text())});
    await page.goto((process.env.TEST_URL || "http://127.0.0.1:5173/") + "" );
    await page.locator("#changes[open] button").click({timeout:90000});
    await page.locator('[data-start="new"]').click({timeout:90000});
    await page.locator('[name="guide"]').uncheck();
    await page.locator('[data-start="begin"]').click();
    await page.waitForFunction(()=>window.__OF__?.build, null,{timeout:60000});
    await page.evaluate(()=>{
      const {build,station,camera,player,flightView}=window.__OF__;
      const check=(value,msg)=>{if (!value) throw Error(msg)};
      function aim(x,y,z,tx,ty,tz) {
        camera.position.set(x,y,z);
        camera.lookAt(tx,ty,tz);
        camera.updateMatrixWorld();
        build.update();
      }
      const end=station.ends.find(a=>a.position.x>0);
      for (const id of ["hull_segment","junction","airlock"]) {
        build.select(id);
        aim(8,0,0,12,0,0);
        check(build.result.valid && !end.frame.visible, "End window obscures " + id);
        aim(8,0,0,8,0,4);
        check(end.frame.visible,"Changed target left window hidden");
        aim(8,0,0,12,0,0);
        aim(12,4.42,10,12,4.42,0);
        check(end.frame.visible && !build.result.valid && !build.commit(),"Empty space snapped to a window");
        aim(8,0,0,12,0,0);
        build.clear();
        check(end.frame.visible,"Cancelled placement left window hidden");
      }
      build.select("junction");
      player.group.position.set(30,0,0);
      aim(30,0,0,12,0,0);
      check(build.result.valid && !end.frame.visible,"Exterior structure preview");
      player.group.position.set(17,0,0);
      aim(8,0,0,12,0,0);
      check(!build.commit() && end.frame.visible,"Cannot build around a drone on EVA");
      player.group.position.set(8,0,0);
      aim(8,0,0,12,0,0);
      check(build.commit(),"Junction placement");
      build.select("hull_segment");
      aim(17,0,0,17,5,0);
      const plug=station.verticalEnds.find(port=>port.dir.y===1).frame;
      check(!plug.visible,"Junction plug obscures vertical segment");
      aim(19,0,0,19,5,0);
      check(build.result.valid && !plug.visible,"Outer edge of inner junction plate");
      player.group.position.set(19,18,0);
      aim(19,18,0,19,5,0);
      check(build.result.valid && !plug.visible,"Outer edge of exterior junction plate");
      build.select("smelter");
      check(plug.visible,"Switching selection left plug hidden");
      player.group.position.set(2,0,-19);
      aim(2,0,0,2,-.35,-3);
      check(!build.commit() && build.result.reason.includes("inside") &&
        !build.snapMarkers.visible && !build.hologram.visible,"Exterior machine build");
      player.group.position.set(2,0,0);
      aim(2,0,0,2,-.35,-3);
      const machine=build.commit();
      check(machine,"Machine placement");
      check(machine.position.clone().setFromMatrixPosition(machine.matrixWorld).equals(machine.position),
        "Machine picking transform is stale after commit");
      const mount=station.mounts.find(a=>a.position.x===2 && a.position.z<0);
      const originals=new Map();
      for (const group of [machine,mount.owner]) group.traverse(o=>{
        if (o.isMesh && !o.material.transparent) originals.set(o,o.material);
      });
      const restored=()=>[...originals].every(([o,m])=>o.material===m);
      build.select("solar_panel");
      aim(2,0,0,2,0,-4);
      check(!build.commit() && !build.result.valid && build.result.reason.includes("outside") &&
        !build.hologram.visible && !build.snapMarkers.visible && restored(),"Interior solar build");
      aim(2,0,-19,2,0,-4);
      check(!build.commit(),"Camera position bypassed the drone location");
      player.group.position.set(2,0,-19);
      aim(2,0,-19,2,0,-4);
      check(build.result.valid && !build.result.reason && build.hologram.userData.anchor===mount &&
        build.snapMarkers.visible && restored(),"Exterior solar aim");
      player.group.position.set(2,0,0);
      check(!build.commit(),"Old solar preview could be placed from inside");
      build.clear();
      player.group.position.set(2,-.35,-19);
      flightView.setHeading(Math.PI);
      build.select("solar_panel");
      window.restored=restored;
    });
    await page.waitForFunction(()=>__OF__.build.result.valid && __OF__.build.hologram?.userData.anchor?.owner);
    await page.evaluate(()=>{
      const { build }=__OF__;
      const placed=build.commit();
      if (!placed || placed.scale.z!==-1 || !window.restored()) throw Error("Commit failed to restore");
      build.clear();
    });
    assert.deepEqual(errors,[]);
    console.log("Passed end caps, interior machines, exterior solar, cancellation and commit.");
  } finally {await browser.close()}
})();


