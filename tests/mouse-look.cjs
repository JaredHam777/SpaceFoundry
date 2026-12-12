const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({executablePath: process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const p = await b.newPage({deviceScaleFactor:process.env.CAPTURE_PANEL ? 1 : .5, viewport:{width:640,height:400}});
    p.on("pageerror",console.error);
    p.on("console",m=>console.log(m.text().slice(0,160)));
    await p.goto((process.env.TEST_URL || "http://127.0.0.1:5173/") + "?selftest=1" );
    await p.waitForFunction(()=>window.__OF__?.player.drive,null,{timeout:50000});
    const lock = async expected => p.waitForFunction(flag => !!document.pointerLockElement===flag,expected,{timeout:20000});
    const pose = () => p.evaluate(()=>[__OF__.flightView.yaw,__OF__.flightView.pitch]);
    await p.evaluate(()=>{for(const n of ["pointerlockchange","pointerlockerror","fullscreenchange"])document.addEventListener(n,()=>console.log(n+" "+!!document.pointerLockElement+" "+!!document.fullscreenElement))});
    await p.locator('#play-fullscreen').click();
    await lock(true);
    await p.waitForFunction(()=>document.fullscreenElement!==null);
    const initial=await pose();
    await p.mouse.move(400,202);
    assert.notDeepEqual(await pose(),initial);
    await p.evaluate(()=>{__OF__.flightView.setHeading(-Math.PI/2);__OF__.flightView.pitch=0});
    await p.keyboard.press("q");await lock(false);
    const fixed=await pose();
    await p.mouse.move(252,108);
    assert.deepEqual(await pose(),fixed);
    for (const tab of await p.locator(".build-tab").all()) {
      await tab.click();
      const cards=p.locator(".build-card img");
      assert.equal(await cards.count(),Number(await tab.locator("small").textContent()));
      await cards.evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    }
    await p.locator('[data-category="Structure"]').click();
    await p.locator(".build-card",{hasText:"Hull Segment"}).click();
    await lock(true);
    await p.waitForFunction(()=>__OF__.build.result.valid && __OF__.build.hologram?.userData.snappedPos?.x===16);
    const preview=await p.evaluate(()=>__OF__.build.hologram.position.toArray());
    await p.mouse.down();await p.mouse.up();
    assert.deepEqual(await p.evaluate(()=>__OF__.build.built.at(-1).position.toArray()),preview);
    await p.mouse.down({button:"right"});await p.mouse.up({button:"right"});await lock(true);
    assert.equal(await p.evaluate(()=>__OF__.build.active),false);
    // The assisted flight can already have carried us away from the machines.
    await p.keyboard.press("r");
    await p.keyboard.press("e");await lock(false);
    assert.ok(await p.locator("#machine-panel").isVisible());
    await p.locator('#machine-panel-close').click();await lock(true);
    await p.keyboard.press("Escape");
    await lock(false);
    await p.waitForSelector("#pause");
    await p.evaluate(()=>__OF__.pause.open && document.getElementById("resume").click());
    if (await p.evaluate(()=>!!document.pointerLockElement)) await p.evaluate(()=>document.exitPointerLock());
    await p.waitForSelector("#flight-start");
    await p.evaluate(()=>document.fullscreenElement && document.exitFullscreen());
    await p.locator('#play-windowed').click();
    await lock(true);
    assert.equal(await p.evaluate(()=>document.fullscreenElement),null);
    console.log("Passed fullscreen, mouse look, catalog previews, reticle placement, inspection, release and windowed play.");
  } finally {await b.close();}
})();
