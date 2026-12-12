const {chromium}=require("playwright");
const assert=require("node:assert/strict");

function play() {
  const {campaign:c,resources:r,build:b,orbit,station,player,camera,checkpoint,mission,expedition}=window.__OF__;
  const check=(ok,msg)=>{if(!ok)throw Error(msg+" "+JSON.stringify(r));};
  const wait=seconds=>{
    for(let i=0;i<seconds*4;i++) {
      orbit.update(.25);
      for(const m of b.built) if(m.userData.defId==="auger") m.userData.enabled=c.state.drilling;
      r.update(.25,orbit,b.built);
      c.update(.25,r.throttle);
    }
  };
  const until=(condition,msg)=>{
    for(let i=0;i<2400 && !condition();i++)wait(1);
    check(condition(),msg);
  };
  const research=id=>{
    until(()=>!c.researchReason(id),id);
    check(c.research(id),id);
    check(!c.research(id),"duplicate unlock");
  };
  const dispatch=id=>{
    check(c.dispatch(id),id+" "+JSON.stringify(c.missions()));
    check(!c.dispatch(id),"duplicate launch");
    wait(c.state.job.seconds);
  };
  let x=12;
  let socket=0;
  function place(id,rack=false) {
    const s=station.userData.sockets[socket];
    camera.position.set(rack?s.center.x:x-4,0,0);
    player.group.position.copy(camera.position);
    if(rack) camera.lookAt(s.position);
    else camera.lookAt(x,0,0);
    camera.updateMatrixWorld();
    b.select(id);
    b.update();
    const mesh=b.commit();
    check(mesh,id+" "+b.result.reason);
    b.clear();
    if(mesh.ports) {
      __OF__.machinePanel.show(mesh);
      document.getElementById("pipe-all").click();
      __OF__.machinePanel.close();
    }
    if(rack) socket++; else x+=8;
  }
  check(!c.dispatch("travel"),"No engine");
  place("console",true);
  b.select("lander"); b.update();
  check(!b.commit() && b.result.reason.includes("Research"),"locked"); b.clear();
  place("junction"); x+=2;
  place("drive");
  check(r.steel===295,"construction debit");
  check(!c.dispatch("travel"),"no thruster");
  function attach(id,from,to) {
    camera.position.set(...from);player.group.position.copy(camera.position);
    camera.lookAt(...to);camera.updateMatrixWorld();
    b.select(id);b.update();check(b.commit(),id+" "+b.result.reason);b.clear();
  }
  attach("airlock",[-8,0,0],[-12,0,0]);
  attach("thruster",[17,0,-16],[17,0,-5]);
  player.group.position.set(0,0,0);expedition.update(.05,b.built);
  dispatch("travel");
  check(!c.dispatch("travel")&&!c.dispatch("mine"),"skip manual mining");
  expedition.update(.05,b.built);
  const rock=expedition.rock;
  camera.position.copy(rock.position);camera.position.x+=18;
  camera.lookAt(rock.position);camera.updateMatrixWorld();
  expedition.ray.setFromCamera({x:0,y:0},camera);
  const point=expedition.ray.intersectObject(rock,true)[0].point;
  camera.position.copy(point);camera.position.x+=2;
  player.group.position.copy(camera.position);camera.updateMatrixWorld();
  expedition.update(.05,b.built);
  const before=expedition.contact(camera);
  expedition.sample(camera,true,.25);
  const after=expedition.contact(camera);
  check(before.distanceTo(after)>.1,"surface unchanged");
  for(let i=0;i<30 && c.carried<60;i++) {
    camera.position.copy(after);camera.position.x+=1;
    player.group.position.copy(camera.position);camera.updateMatrixWorld();
    expedition.sample(camera,true,.25);
    after.copy(expedition.hit);
  }
  check(c.carried===60 && r.ore===0,"isolated drone cargo");
  expedition.sample(camera,false,.1);
  player.group.position.set(0,0,0);expedition.update(.05,b.built);
  check(c.carried===60 && r.ore===0,"premature unload");
  place("dock",true);
  mission.show("Cargo");mission.order("unload");
  check(!c.carried && r.ore===51,"unloaded");
  mission.order("take","iron"); check(c.carried===10 && r.iron===90,"withdraw");
  mission.order("unload");mission.close();
  check(!c.carried && r.iron===100 && c.state.loads===1,"double payout");
  place("freight",true);
  c.buy("steel"); c.buy("aluminum");
  place("survey");
  check(r.processor===1,"starter processor"); place("lab");
  place("smelter",true); place("drill",true);
  research("metallurgy");
  research("boring");
  attach("auger",[2,0,19],[2,0,4]);
  c.state.drilling=true;
  wait(65);c.state.drilling=false;wait(4);
  place("alloy_furnace",true); place("kiln",true);
  mission.show("Industry");
  mission.order("more","ore","1");
  mission.order("protect","ore");
  check(r.reserve.ore===5 && b.built.find(m=>m.userData.defId==="drill").userData.weights.ore>0,"ore allocation");
  mission.order("resetShares","ore");
  mission.order("release","ore");
  mission.close();
  research("fabrication"); place("assembler",true);
  research("chemistry"); place("electrolyzer",true); place("fuel_plant");
  research("logistics");
  until(()=>r.components>=4 && r.steel>=30,"hangar cost");
  place("hangar");dispatch("mine");
  research("descent");
  c.buy("processor");
  until(()=>r.components>=12 && r.steel>=45 && r.aluminum>=35,"lander stock");
  place("lander");
  dispatch("travel");
  check(!c.research("sintering"),"skip samples");
  c.buy("processor");
  dispatch("base");
  mission.show("Landing");
  check(mission.el.querySelector("canvas.landing-feed")?.width,"landing view");
  mission.close();
  check(!c.dispatch("back") && c.removal("lander"),"abandon lander");
  check(c.surface("extract") && c.surface("extract") && !c.surface("extract"),"kit mass");
  c.surface("move",1); c.surface("deploy"); c.surface("move",0);
  check(c.surface("extract") && c.surface("extract") && !c.surface("extract"),"hold");
  check(!r.ilmenite,"early unload");
  c.surface("return");
  check(r.ilmenite===40 && c.state.site===2,"landing");
  research("sintering"); research("telemetry"); research("transfer");
  dispatch("mine");
  until(()=>r.steel>=30 && r.components>=6,"ceramic inputs");
  place("sinter");
  until(()=>r.steel>=35 && r.ceramic>=20 && r.components>=8 && r.fuel>=180,"Jupiter");
  place("skimmer");
  check(!c.dispatch("travel"),"missing shield"); c.buy("shielding");
  dispatch("travel");
  check(!c.research("cryogenics"),"skip gas");
  dispatch("skim");
  research("cryogenics"); if(r.steel<30) check(c.buy("steel"),"restock");
  until(()=>r.steel>=30 && r.components>=8,"cryo");
  place("cryo"); research("radiation");
  c.buy("shielding");
  until(()=>r.coolant>=17 && r.fuel>=85,"Europa");
  dispatch("travel");
  c.buy("processor");
  until(()=>r.components>=4,"kit");
  dispatch("base");
  c.surface("deploy");
  mission.show("Landing");
  check(mission.feed.height>0,"Europa camera");
  mission.close();
  for(let i=0;i<3;i++) c.surface("extract");
  c.surface("return");
  research("deep");
  c.buy("processor"); c.buy("processor");
  until(()=>r.components>=12,"observatory");
  place("observatory");wait(1);
  check(c.state.flags.complete,"campaign end");
  if(r.fuel<100) dispatch("mine");
  until(()=>r.fuel>=100,"return fuel");
  for(const id of ["storage","cargo","relay"]) research(id);
  check(c.capacity()===60 && r.batteryCapacity===15000000 && c.count('hangar'),"upgrades");
  mission.show("Industry");
  mission.order("protect","ore");
  mission.order("more","ore","0");
  mission.close();
  checkpoint();
  return {count:b.built.length,credits:r.money,archive:c.state.data};
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage({viewport:{width:1080,height:720},deviceScaleFactor:.4});
    const errors=[],recordings=[];
    page.on("request",req=>{
      if(/\/story\/.*\.mp3$/i.test(new URL(req.url()).pathname)) recordings.push(req.url());
    });
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.stack);});

    await page.goto(process.env.TEST_URL||"http://127.0.0.1:5198/SpaceFoundry/");
    await page.locator("#changes[open] button").click({timeout:90000});
    await page.locator('[data-start="new"]').click({timeout:90000});
    await page.locator('[name="guide"]').uncheck();
    await page.locator('[data-start="begin"]').click();
    await page.waitForFunction(()=>window.__OF__,null,{timeout:60000});
    await page.locator("#radio .transmission p").waitFor();
    assert.deepEqual(recordings,[]);
    if(process.env.UI_SHOTS) await page.screenshot({path:"previews/story-intro.png"});
    const result=await page.evaluate(play);
    console.log("Campaign completed",result);

    await page.waitForLoadState('networkidle');
    await page.reload();
    await page.locator('[data-start="continue"]').click({timeout:90000});
    await page.waitForFunction(()=>window.__OF__,null,{timeout:60000});
    assert.deepEqual(await page.evaluate(()=>[__OF__.campaign.state.flags.complete,__OF__.build.built.length,__OF__.campaign.state.site]),[true,result.count,4]);
    assert.equal(await page.evaluate(()=>__OF__.resources.reserve.ore),5);
    assert.ok(await page.evaluate(()=>__OF__.build.built.some(m=>m.userData.weights?.ore>0)));
    await page.keyboard.press("t");
    assert.equal(await page.locator("#mission nav").count(),0);
    await page.evaluate(()=>__OF__.mission.show("Research"));
    assert.equal(await page.locator(".branches button.chosen").count(),15);
    await page.evaluate(()=>{
      const {mission,campaign}=__OF__;
      mission.close();
      const story=campaign.state.story;
      // The simulation above ran synchronously without rendering dialogue frames.
      story.read=story.log.length;
      story.line=0;
      if(mission.radio.id) {
        mission.radio.replay=true;
        mission.radio.finish();
      }
      mission.show("Landing");
    });
    const dispatch=async id=>{
      await page.locator('[data-order="dispatch/'+id+'"]').click({timeout:15000});
      if(id==="warp") {
        await page.evaluate(()=>{__OF__.campaign.state.job.left=9});
        await page.waitForFunction(()=>__OF__.expedition.warp?.visible);
        if(process.env.UI_SHOTS) await page.screenshot({path:"previews/story-warp.png"});
      }
      await page.evaluate(()=>{__OF__.campaign.state.job.left=.01});
    };
    const chapter=async id=>page.waitForFunction(id=>__OF__.mission.radio.id===id,id);
    await dispatch("recover");
    await chapter("pod");
    await page.keyboard.press("Escape");
    await page.keyboard.press("t");
    await dispatch("home");
    await chapter("gate");
    assert.equal(await page.locator('[data-radio="voice"],[data-radio="repeat"]').count(),0);
    await page.evaluate(()=>{
      const radio=__OF__.mission.radio;
      while(radio.index<2) radio.next();
    });
    await page.getByRole("button",{name:/Read receipt/}).click();
    await page.locator(".receipt").waitFor();
    await page.evaluate(()=>__OF__.checkpoint());
    if(process.env.UI_SHOTS) await page.screenshot({path:"previews/story-gate.png"});
    await page.reload();
    await page.locator('[data-start="continue"]').click({timeout:90000});
    await page.waitForFunction(()=>window.__OF__,null,{timeout:60000});
    await chapter("gate");
    assert.equal(await page.evaluate(()=>__OF__.mission.radio.index),3);
    await page.evaluate(()=>{
      const radio=__OF__.mission.radio;
      while(radio.index+1<radio.lines.length) radio.next();
    });
    await page.getByRole("button",{name:/Cut the Hive link/}).click();
    await chapter("local");
    await page.keyboard.press("Escape");
    await page.keyboard.press("t");
    await dispatch("escape");
    await chapter("escape");
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(()=>__OF__.campaign.state.story.stage),"escaped");
    const skip=async id=>{
      await chapter(id);
      await page.keyboard.press("Escape");
    };
    const control=()=>page.keyboard.press("t");
    const click=key=>page.locator('[data-order="'+key+'"]').click({timeout:15000});
    await skip("awake");
    await page.evaluate(()=>{
      Object.assign(__OF__.resources,{fuel:220,steel:200,glass:28,components:26,water:400});
      __OF__.mission.show("Mining");
    });
    await dispatch("shelter");
    await skip("letter");
    for(const [id,code] of [["address",[1,0,2]],["plans",[2,0,1]],["heart",[2,1,0,0]]]) {
      await control();
      await dispatch("covert");
      await page.waitForFunction(()=>__OF__.campaign.state.site===0);
      if(id==="heart") await skip("stoneCall");
      await control();
      if(id==="heart" && process.env.UI_SHOTS) await page.screenshot({path:"previews/story-tug.png"});
      for(const key of code) await click("move/"+key);
      await skip(id);
      await control();
      await dispatch("withdraw");
      await page.waitForFunction(()=>__OF__.campaign.state.site===1);
    }
    await control();
    await dispatch("ring");
    await skip("ready");
    await control();
    await dispatch("warp");
    await skip("river");
    await control();
    for(let i=0;i<6;i++) await click("supply");
    const place=async(id,...plots)=>{
      await click("plan/"+id);
      for(const index of plots) await click("plot/"+index);
    };
    await place("solar",0,1,2);
    await place("pump",18,19);
    await place("farm",6);
    await skip("rain");
    await control();
    await place("farm",7,8);
    await place("home",9,10,11);
    await place("clinic",12);
    await place("nursery",13);
    await place("school",14);
    await place("hall",15);
    if(process.env.UI_SHOTS) await page.screenshot({path:"previews/story-colony.png"});
    await click("land");
    for(const [id,plots] of [["births",[0,18,6,12,13]],["lamp",[9,14]],["switches",[15]],["end",[18]]]) {
      for(const i of plots) {
        await page.evaluate(i=>{
          const {walk}=__OF__;
          Object.assign(walk.pos,{x:(i%6-2.5)*12,z:(Math.floor(i/6)-1.5)*12+(i===0?4.4:-1),yaw:0});
        },i);
        await page.keyboard.press("e");
        if(i===0) {
          await chapter("field_solar");
          assert.ok(await page.locator("#radio:not(.cinema)").isVisible());
        }
      }
      await skip(id);
    }
    await control();
    await page.getByText(/Alma and the council/).waitFor();
    await page.reload();
    await page.locator('[data-start="continue"]').click({timeout:90000});
    await page.waitForFunction(()=>window.__OF__?.campaign.state.story.base.free,null,{timeout:60000});
    assert.ok(await page.evaluate(()=>__OF__.walk.active && __OF__.walk.console(18)));
    await control();
    assert.equal(await page.locator(".plots svg").count(),15);
    assert.deepEqual(recordings,[]);
    assert.deepEqual(errors,[]);
    console.log("Restored station, inventory and completed tech tree.");
  } finally {await browser.close();}
})();
