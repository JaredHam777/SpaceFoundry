const { chromium } = require("playwright");

function exerciseCollars() {
  const {build,station,player,camera} = window.__OF__;
  const pos = player.group.position;
  function place(id,from,to) {
    camera.position.set(...from);
    camera.lookAt(...to);
    camera.updateMatrixWorld();
    build.select(id);
    build.update();
    const section = build.commit();
    build.clear();
    if (!section) throw Error("Cannot install "+id+" from "+from);
    return section;
  }

  pos.set(8,0,0);
  place("junction",[8,0,0],[12,0,0]);
  const fly = distance => station.move(pos,pos.clone().set(0,distance,0),1,build.built);
  for (const side of [-1,1]) {
    // Closed plates should seal the entire opening, even away from the axis.
    pos.set(18.8,0,0);
    fly(side*7);
    if (Math.abs(pos.y-side*2.51)>.02) throw Error("Failed to seal "+side);
    pos.set(18.8,0,0);
    const shaft = place("hull_segment",pos.toArray(),[18.8,side*3,0]);
    pos.set(18.8,side*3.4,0);
    if (!station.removalReason(shaft,pos,build.built)) throw Error("Closure could trap player");
    pos.y = side*4.7;
    if (!station.insideHull(pos)) throw Error("Open collar counted as space");
  }

  for (let i=0;i<8;i++) {
    const a = i*Math.PI/4;
    const x = 17+1.85*Math.cos(a), z = 1.85*Math.sin(a);
    pos.set(x,-8,z);
    for (const distance of [16,-16]) {
      fly(distance);
      if (pos.distanceTo(pos.clone().set(x,distance/2,z))>.001)
        throw Error("Collar obstructs offset transit at angle "+a+" and position "+pos.toArray());
    }
  }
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
    await page.evaluate(exerciseCollars);
    console.log("Passed offset collar passage, plugs, inside classification and closure protection.");
  } finally { await browser.close(); }
})();
