const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
 try {
  const shots=process.env.MOON_SHOTS;
  const page=await browser.newPage({viewport:{width:1120,height:700},deviceScaleFactor:shots?.75:.45});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on("pageerror",e=>{console.error(e);errors.push(e.message)});
  page.on("console",m=>{if(m.type()==="error"){console.error(m.text());errors.push(m.text())}});
  const ready=()=>page.waitForFunction(()=>window.__OF__?.player.arm);
  const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const shot=async name=>{
    if(!shots)return;
    await frame();
    await page.screenshot({path:process.env.TEMP+"/luna-"+name+".png"});
    console.log(name);
  };
  await page.goto(process.env.TEST_URL);
  await page.locator("#changes[open] button").click();
  await page.locator('[data-start="creative"]').click();
  await page.locator('[name="site"]').selectOption("2");
  await page.locator('[data-start="begin"]').click();
  await ready();
  await page.evaluate(()=>{
    const {build,player,camera,mission}=__OF__;
    camera.position.set(8,0,0);camera.lookAt(12,0,0);camera.updateMatrixWorld();
    player.group.position.copy(camera.position);
    build.select("lander");build.update();
    const bay=build.commit();build.clear();
    if(!bay) throw Error("No bay");
    player.group.position.set(bay.position.x-2,-.44,0);
    mission.show("Landing");
    mission.order("dispatch","base");
  });
  await page.waitForFunction(()=>__OF__.mission.lunar.bay);
  const skip=async t=>{
    await page.evaluate(t=>{
      const s=__OF__.campaign.state;
      if(t<7 && s.job) s.job.left=7-t;
      else {
        if(s.job)__OF__.campaign.complete(s.job);
        s.flight.elapsed=t-7;
      }
    },t);
    await frame();
  };
  await skip(2.4);await shot("mount");
  const clearance=()=>page.evaluate(()=>{
    const l=__OF__.mission.lunar;
    const y=l.bot.position.y+l.floor.position.y;
    return {height:y-l.ship.position.y,top:y+.6,bottom:l.ship.position.y+.36};
  });
  const dock=await clearance();
  assert.ok(dock.height>2.8 && dock.top<3.6,"KIT stows above the engines under the ceiling");
  await skip(5.5);await shot("lock");
  const lock=await clearance();
  assert.ok(lock.top< -1.77 && lock.bottom> -5.38,"Both pressure doors clear the loaded lander");
  await skip(8.4);await shot("release");
  await skip(11);await shot("drop");
  await skip(17.5);await shot("burn");
  assert.ok(Math.abs((await clearance()).height-dock.height)<.001);
  await skip(22);await page.waitForFunction(()=>__OF__.mission.lunar.landed);
  const stagePose=()=>page.evaluate(()=>{
    const l=__OF__.mission.lunar;
    const leg=l.ship.getObjectByName("Folding leg");
    return [l.ship.position.y-l.floor.position.y,leg.scale.y,l.camera.fov];
  });
  const landedPose=await stagePose();
  assert.ok(Math.abs(landedPose[0]-.83)<.001 && landedPose[1]<.8);
  await shot("surface");
  if(shots){
    await page.evaluate(()=>__OF__.mission.lunar.pose.pitch=.52);
    await shot("sky");
    await page.evaluate(()=>__OF__.mission.lunar.pose.pitch=-.13);
  }
  await page.keyboard.press("Tab");
  assert.ok(await page.evaluate(()=>__OF__.pause.open));
  await page.keyboard.press("Tab");
  const pose=async (x,z,yaw=0,pitch=-.26)=>{
    await page.evaluate(args=>{
      const l=__OF__.mission.lunar;
      Object.assign(l.pose,args);l.velocity.setScalar(0);
    },{x,z,yaw,pitch,y:1.8});await frame();
  };
  await pose(7,9);
  await page.keyboard.press("q");
  await frame();
  await shot("preview");
  await page.keyboard.press("e");
  assert.ok(await page.evaluate(()=>__OF__.campaign.state.flags.lunar),"field lab");
  await pose(-10,9);
  await page.keyboard.press("2");await frame();await page.keyboard.press("e");
  assert.equal(await page.evaluate(()=>__OF__.campaign.state.moon.buildings.length),2);
  await pose(2,15,0,-.15);
  if(shots) await page.waitForFunction(()=>!__OF__.mission.lunar.weld.active);
  await shot("base");
  await pose(-12,-9);
  await page.keyboard.press("e");
  assert.equal(await page.evaluate(()=>__OF__.campaign.state.flight.cargo.ilmenite),10);
  await page.evaluate(()=>__OF__.checkpoint());
  await page.reload();
  await page.locator('[data-start="continue"]').click();
  await ready();
  await page.waitForFunction(()=>__OF__.mission.lunar.landed);
  assert.equal(await page.evaluate(()=>__OF__.mission.lunar.stand.children.length),2);
  assert.deepEqual(await stagePose(),landedPose,"Restored lander height, leg stroke and lens");
  await pose(0,4);
  await page.keyboard.press("e");
  await page.waitForFunction(()=>__OF__.campaign.state.flight.phase==="return");
  await page.evaluate(()=>__OF__.campaign.state.flight.elapsed=16);
  await page.waitForFunction(()=>!__OF__.campaign.state.flight);
  assert.ok(await page.evaluate(()=>__OF__.campaign.state.flags.sample && __OF__.player.motion.body.parent===__OF__.player.group));
  assert.equal(await page.evaluate(()=>__OF__.camera.fov),70);
  assert.deepEqual(errors,[]);
  console.log("Passed launch, descent, manual field lab and solar placement, sampling, reload and orbital return.");
 } finally {await browser.close()}
})();
