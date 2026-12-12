const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const p=await browser.newPage({viewport:{width:1280,height:760},deviceScaleFactor:process.env.UI_SHOTS?.73:.45});
    const errors=[];
    p.on("pageerror",e=>{errors.push(e.message);console.error(e.stack)});
    p.on("console",m=>{if(m.type()==="error")console.log(m.text())});
    await p.goto(process.env.TEST_URL||"http://127.0.0.1:5173/SpaceFoundry/");
    await p.locator("#changes[open] button").click({timeout:90000});
    await p.locator('[data-start="new"]').click();
    await p.locator('[name="guide"]').uncheck();
    await p.locator('[data-start="begin"]').click();
    await p.waitForFunction(()=>window.__OF__,null,{timeout:60000});
    await p.evaluate(()=>{
      const {campaign:c,mission}=__OF__;
      if(mission.radio.id)mission.radio.finish();
      c.state.site=5;
      c.state.story={log:["earth"],read:1,stage:"colony",base:{plots:Array(24).fill(null),year:0,kits:120}};
    });
    await p.waitForFunction(()=>__OF__.walk.scene);
    const place=async (x,z,yaw=0,pitch=0)=>p.evaluate(args=>Object.assign(__OF__.walk.pos,args),{x,z,yaw,pitch});
    const shot=async name=>{
      if(!process.env.UI_SHOTS)return;
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      await p.screenshot({path:"previews/walk-"+name+".png"});
    };
    await p.waitForFunction(()=>__OF__.walk.scene.children.find(m=>m.renderOrder===-1)?.material.map.image?.width>0);
    await shot("start");
    await place(-37,-5,Math.PI/2);
    await p.keyboard.down("w");
    await p.waitForFunction(()=>__OF__.walk.pos.x< -42);
    await p.keyboard.up("w");
    await p.keyboard.press("r");
    await place(-6,0);
    await p.keyboard.press("6");
    await p.keyboard.press("e");
    assert.equal(await p.evaluate(()=>__OF__.walk.base.plots[8]),"nursery");
    await p.evaluate(()=>{
      const b=__OF__.walk.base;
      b.plots=["solar","solar","solar","home",null,null,"home","farm","nursery","home","clinic",null,"school","hall","farm","farm","home",null,"pump","pump",null,null,null,null];
      b.year=24;
    });
    await place(-11,2,-.32);
    await shot("village");
    await place(-6,-2);
    await shot("door");
    await place(-6,-5.6,0,-.14);
    await shot("inside");
    await place(-12,23,3.14);
    await shot("river");
    await place(-6,0);
    await p.keyboard.down("w");
    await p.waitForFunction(()=>__OF__.walk.pos.z< -4);
    await p.keyboard.up("w");
    assert.ok(await p.evaluate(()=>__OF__.walk.pos.z>=-8.16));
    await p.keyboard.press("v");
    await p.waitForFunction(()=>!__OF__.walk.active);
    await p.evaluate(()=>__OF__.mission.show("Flight"));
    await p.locator('[data-order="land"]').click();
    await p.waitForFunction(()=>__OF__.walk.active);
    assert.deepEqual(errors,[]);
    console.log("Passed construction, walking through the nursery, orbit and landing.");
  }finally{await browser.close()}
})();
