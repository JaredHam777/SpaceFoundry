const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage({viewport:{width:1120,height:720},deviceScaleFactor:process.env.PIPE_SHOTS?1:.5});
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    const shot=async name=>{if(process.env.PIPE_SHOTS) await page.screenshot({path:process.env.TEMP+"/pipe-"+name+".png"})};
    await page.goto(process.env.TEST_URL);
    await page.locator("#changes[open] button").click();
    await page.locator('[data-start="new"]').click();
    await page.locator('[name="guide"]').uncheck();
    await page.locator('[data-start="begin"]').click();
    await page.waitForFunction(()=>window.__OF__?.player.drive);
    await page.evaluate(()=>{
      const {campaign:c,build:b,resources:r,orbit,station,player,flightView:view,machinePanel:panel,mission}=__OF__;
      if(mission.radio.id) mission.radio.finish();
      c.state.story.read=c.state.story.log.length;
      function rack(id,x,z) {
        const socket=station.userData.sockets.find(s=>s.center.x===x && s.center.z*z>0);
        const def=b.select(id);
        b.clear();
        return b.install(def,socket.center,socket.yaw);
      }
      const smelter=rack("smelter",2,-1),alloy=rack("alloy_furnace",2,1),assembler=rack("assembler",6,1);
      Object.assign(r,{ore:500,carbon:50,glass:70});
      r.update(1,orbit,b.built);
      if(r.ore!==500 || r.iron!==100 || b.built.some(m=>m.userData.actualDraw)) throw Error("Unconnected rack drew stock or power");
      player.group.position.set(-3.2,0,0);
      view.setHeading(-Math.PI/2);
      view.pitch=.18;
      panel.show(smelter);
    });
    await page.locator("#route-iron").selectOption({index:2});
    await page.locator("#pipe-all").click();
    await page.locator(".pipe-reserve input").fill("50");
    assert.equal(await page.evaluate(()=>__OF__.resources.reserve.ore),50);
    await page.keyboard.press("Escape");
    await page.evaluate(()=>__OF__.machinePanel.show(__OF__.build.built[1]));
    await page.locator("#route-steel").selectOption({index:2});
    await page.locator("#pipe-all").click();
    await shot("panel");
    await page.keyboard.press("Escape");
    await page.evaluate(()=>__OF__.machinePanel.show(__OF__.build.built[2]));
    await page.locator("#pipe-all").click();
    await page.keyboard.press("Escape");
    await page.waitForFunction(()=>__OF__.resources.components>0);
    await shot("station");
    await page.evaluate(()=>{
      const {build:b,resources:r,orbit,checkpoint}=__OF__;
      const [smelter,alloy,assembler]=b.built;
      if(r.iron!==100 || r.steel!==395) throw Error("Direct flow leaked into stock");
      const ore=r.ore,carbon=r.carbon;
      assembler.userData.paused=true;
      r.update(1,orbit,b.built);
      if(r.ore!==ore || r.carbon!==carbon || smelter.userData.actualDraw) throw Error("Blocked chain consumed feed");
      assembler.userData.paused=false;
      if(!checkpoint()) throw Error("Could not save");
    });
    await page.reload();
    await page.locator('[data-start="continue"]').click();
    await page.waitForFunction(()=>window.__OF__?.build.built.length===3);
    assert.ok(await page.evaluate(()=>{
      const [s,f,a]=__OF__.build.built;
      return s.ports.iron.link===f && f.ports.iron.link===s && f.ports.steel.link===a && a.ports.glass.link==="wall" &&
        __OF__.resources.reserve.ore===50;
    }));
    await page.evaluate(()=>__OF__.machinePanel.show(__OF__.build.built[1]));
    await page.locator("#route-iron").selectOption("");
    assert.ok(await page.evaluate(()=>__OF__.build.built[0].ports.iron.link===null));
    await page.locator(".pipe-row:has(#route-iron) button").click();
    await page.evaluate(()=>{
      const {player,flightView:v,camera,build}=__OF__;
      const target=build.built[0].localToWorld(player.group.position.clone().set(.41,1.31,.1));
      camera.position.copy(player.group.position);
      camera.lookAt(target);
      camera.rotation.reorder("YXZ");
      v.setHeading(camera.rotation.y);
      v.pitch=camera.rotation.x;
    });
    await page.waitForFunction(()=>document.getElementById("build-hint").innerText.includes("SMELTER"));
    assert.equal(await page.locator("#hold-meter").isVisible(),false);
    await shot("placement");
    await page.keyboard.press("e");
    assert.ok(await page.evaluate(()=>__OF__.build.built[0].ports.iron.link===__OF__.build.built[1]));
    assert.deepEqual(errors,[]);
    console.log("Passed manual wall, adjacent and overhead pipe placement, isolated stock, backpressure, disconnect and save restoration.");
  } finally {await browser.close()}
})();
