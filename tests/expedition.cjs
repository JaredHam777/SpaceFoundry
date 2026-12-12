const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage({viewport:{width:1100,height:720},deviceScaleFactor:process.env.UI_SHOTS?1:.45});
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.stack);});
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
    const shot=async name=>{if(process.env.UI_SHOTS) await page.screenshot({path:"previews/"+name+".png"})};
    await page.goto(process.env.TEST_URL||"http://127.0.0.1:5198/SpaceFoundry/");
    await page.locator("#changes[open] button").click({timeout:90000});
    await page.locator('[data-start="new"]').click({timeout:90000});
    await page.locator('[name="guide"]').uncheck();
    await page.locator('[data-start="begin"]').click();
    await page.waitForFunction(()=>window.__OF__,null,{timeout:60000});
    await page.evaluate(()=>{
      const feedback=__OF__.campaign.feedback;
      __OF__.campaign.feedback=null;
      const {station,build,player,camera,campaign,resources}=__OF__;
      const check=(ok,msg)=>{if(!ok)throw Error(msg)};
      function aim(from,to) {
        camera.position.set(...from);player.group.position.copy(camera.position);
        camera.lookAt(...to);camera.updateMatrixWorld();build.update();
      }
      function place(id,from,to) {
        build.select(id);aim(from,to);
        check(build.commit(),id+" "+build.result.reason);build.clear();
      }
      place("console",[2,0,0],[2,-.35,-3]);
      build.setEditing(true);aim([-2,0,0],[-2,-.35,3]);
      check(!build.convert(),"occupied bay converted");build.clear();
      const before=station.userData.sockets.length;
      build.setEditing(true);aim([8,0,0],[8,0,3]);
      check(build.convert(),"seed tube failed "+build.conversionReason());
      check(station.userData.sockets.length===before-4,"stale machine slots");
      check(resources.steel===375,"incorrect conversion debit");
      place("hull_segment",[8,0,0],[8,0,5]);
      build.setEditing(true);aim([8,0,9],[5,0,9]);
      check(build.convert(),"branch tube failed "+build.conversionReason());
      place("lab",[8,0,0],[12,0,0]);
      place("drive",[16,0,0],[20,0,0]);
      place("freight",[-2,0,0],[-2,-.35,3]);
      build.select("thruster");aim([2,0,-22],[2,0,-4]);
      check(!build.commit(),"side thruster accepted");build.clear();
      place("thruster",[8,0,-16],[8,0,-5]);
      place("airlock",[-8,0,0],[-12,0,0]);
      player.reset();
      __OF__.campaign.feedback=feedback;
      __OF__.buildMenu.show();
    });
    const lab=page.locator('[data-id="lab"]');
    await lab.hover({timeout:75000});
    assert.ok(await lab.isDisabled());
    assert.match(await page.locator(".catalog-material.missing").innerText(),/processor/i);
    assert.match(await page.locator(".catalog-source").innerText(),/Freight Terminal.*500/);
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll(".build-card span")].every(s=>s.getBoundingClientRect().bottom<=s.parentElement.getBoundingClientRect().bottom+1)));
    await shot("assembly-menu");
    await page.locator('[data-category="Production"]').click();
    await page.locator('[data-id="smelter"]').hover();
    const recipe=await page.locator(".catalog-recipe").innerText();
    assert.match(recipe,/ore\s+60 kg/i);
    assert.match(recipe,/iron\s+42 kg/i);
    await page.evaluate(()=>{__OF__.buildMenu.close();__OF__.mission.show("Imports")});
    assert.equal(await page.locator("[data-order='choose/shielding']").count(),0);
    await page.locator("[data-order='choose/processor']").click();
    assert.equal(await page.evaluate(()=>__OF__.resources.money),5000);
    await shot("freight-review");
    await page.locator("[data-order='buy/processor']").click();
    assert.equal(await page.evaluate(()=>__OF__.resources.processor),1);
    await page.evaluate(()=>__OF__.mission.show("Research"));
    assert.equal(await page.locator(".branches .unknown").count(),3);
    await page.evaluate(()=>{
      const {campaign:c,mission}=__OF__;
      c.state.learned={metallurgy:true,chemistry:true,fabrication:true,boring:true};
      c.state.science=76;mission.render();
    });
    if(process.env.UI_SHOTS) await page.waitForTimeout(1700);
    await shot("science-tree");
    await page.evaluate(()=>{
      const {campaign:c,mission}=__OF__;
      c.state.learned={};c.state.science=0;mission.show("Flight");
    });
    await page.locator("[data-order='dispatch/travel']").click();
    await page.waitForSelector("#transit:not([hidden])");
    await shot("transfer-burn");
    await page.evaluate(()=>{__OF__.campaign.state.job.left=.02});
    await page.waitForFunction(()=>__OF__.campaign.state.site===1);
    await page.evaluate(()=>__OF__.checkpoint());
    await page.reload();
    await page.locator('[data-start="continue"]').click({timeout:90000});
    await page.waitForFunction(()=>window.__OF__,null,{timeout:60000});
    assert.equal(await page.evaluate(()=>__OF__.station.solids.filter(o=>o.section.userData.retrofit).length),2);
    await page.evaluate(()=>__OF__.mission.show("Flight"));
    const plan=await page.locator(".flight-checks").innerText();
    assert.match(plan,/Powered descent/);
    assert.match(plan,/Autonomous mining/);
    assert.match(plan,/Mining Hangar/);
    assert.match(plan,/65 fuel/);
    await shot("luna-checklist");
    await page.evaluate(()=>__OF__.mission.close());
    await page.evaluate(()=>{
      const {campaign:c,player,mission}=__OF__;
      if(c.state.story.log.includes("flare")) throw Error("Storm on first arrival");
      if(mission.radio.id) mission.radio.finish();
      c.record("stone");
      c.state.story.read=c.state.story.log.length;
      player.group.position.set(0,14,0);
    });
    await page.waitForFunction(()=>__OF__.mission.radio.id==="flare");
    assert.ok(await page.evaluate(()=>!__OF__.mission.radio.modal &&
      __OF__.campaign.state.story.flareLeft>0 && !document.querySelector("#radio").style.backgroundImage));
    await shot("solar-storm");
    assert.deepEqual(errors,[]);
    console.log("Passed retrofits, locked costs, concealed tech, freight confirmation, external burn and reload.");
  } finally { await browser.close(); }
})();
