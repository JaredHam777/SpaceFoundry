const {chromium} = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const page = await browser.newPage({deviceScaleFactor:.5,viewport:{width:1100,height:700}});
    const errors = [];
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
    page.on("console",m=>{if (m.type()==="error") { errors.push(m.text()); console.error(m.text()); }});
    await page.goto((process.env.TEST_URL || "http://127.0.0.1:5173/")+"?selftest=1");
    await page.waitForFunction(()=>window.__OF__?.player.drive,null,{timeout:60000});
    const key = code=>page.keyboard.press(code);
    assert.equal(await page.locator("#hotbar div").count(),10);
    await key("Tab");
    const time = await page.evaluate(()=>__OF__.orbit.t);
    await page.locator('[data-action="edit"]').click();
    await key("g");
    assert.equal(await page.evaluate(()=>__OF__.input.map.edit),"KeyG");
    assert.equal(await page.evaluate(()=>__OF__.orbit.t),time);
    if (process.env.UI_SHOTS) await page.screenshot({path:"previews/pause.png"});
    await key("Tab");
    await key("q");
    await page.locator('.build-card[data-id="smelter"]').hover();
    await key("1");
    assert.equal(await page.evaluate(()=>__OF__.hotbar.slots[0]),"smelter");
    await key("q");
    await key("1");
    assert.equal(await page.evaluate(()=>__OF__.build.currentId),"smelter");
    await key("g");
    await page.waitForFunction(()=>document.pointerLockElement && __OF__.build.editing);
    await page.evaluate(()=>{
      const {flightView,camera,player,build}=__OF__;
      camera.position.copy(player.group.position);
      camera.position.y+=.35;
      camera.lookAt(build.built[0].position);
      camera.rotation.reorder("YXZ");
      flightView.setHeading(camera.rotation.y);
      flightView.pitch=camera.rotation.x;
    });
    await page.waitForFunction(()=>__OF__.build.editTarget?.userData.defId==="drill");
    await page.mouse.down(); await page.mouse.up();
    assert.equal(await page.evaluate(()=>__OF__.build.built.length),1);
    await key("g");
    await key("1");
    await page.waitForFunction(()=>__OF__.build.result.valid);
    const before = await page.evaluate(()=>__OF__.player.group.position.toArray());
    await page.mouse.down(); await page.mouse.up();
    await page.waitForFunction(()=>__OF__.construction.welding,null,{timeout:60000});
    assert.notDeepEqual(await page.evaluate(()=>__OF__.player.group.position.toArray()),before);
    assert.ok(await page.evaluate(()=>__OF__.player.arm.barrel.position.z > .07 &&
      __OF__.player.arm.lens.emissiveIntensity > 7));
    if (process.env.UI_SHOTS) await page.screenshot({path:"previews/weld.png"});
    await page.waitForFunction(()=>!__OF__.construction.active && !__OF__.build.active,null,{timeout:90000});
    // Moving the pointer under pointer lock changes the inspection target.
    await page.mouse.down({button:"right"});
    await page.mouse.up({button:"right"});
    await page.waitForSelector("#hud-prompt:not(.hidden)");
    assert.equal(await page.textContent("#hud-prompt kbd"),"E");
    if (process.env.UI_SHOTS) await page.screenshot({path:"previews/hotbar.png"});
    assert.deepEqual(errors,[]);
    console.log("Passed pause, rebinding, hotbar, single-click removal, welding, reveal and projected prompt.");
  } finally { await browser.close(); }
})();
