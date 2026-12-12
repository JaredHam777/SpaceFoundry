// Run against npm run dev with Playwright Chromium.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH,
    args:["--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({deviceScaleFactor:process.env.CAPTURE_PANEL ? 1 : .5, viewport:{width:480,height:320}});
    page.on("pageerror",console.error);
    await page.goto((process.env.TEST_URL || "http://127.0.0.1:5173/") + "" );
    await page.locator("#changes[open] button").click({timeout:90000});
    await page.locator('[data-start="new"]').click({timeout:90000});
    await page.locator('[name="guide"]').uncheck();
    await page.locator('[data-start="begin"]').click();
    await page.waitForFunction(() => window.__OF__?.station,null,{timeout:60000});
    const result = await page.evaluate(() => {
      const {station,build,camera,player} = window.__OF__;
      const pos = player.group.position;
      const velocity = player.velocity;
      const check = (ok,message) => { if (!ok) throw Error(message+" at "+pos.toArray()); };
      const fly = (x,y=0,z=0) => {
        velocity.set(x,y,z);
        station.move(pos,velocity,1,build.built);
      };
      function place(id,from,to) {
        camera.position.set(...from);
        camera.lookAt(...to);
        camera.updateMatrixWorld();
        build.select(id);
        build.update();
        const m = build.commit();
        build.clear();
        check(m,"Could not build "+id);
        return m;
      }

      pos.set(-8,0,0);
      fly(40);
      check(pos.x>12.75 && pos.x<13 && velocity.x<0 && velocity.x>=-1,"Window tunneling");
      pos.set(20,0,0);
      fly(-20);
      check(pos.x>14 && pos.x<14.2,"Window failed from outside");
      pos.set(0,0,0);
      fly(0,-10);
      check(pos.y<-2.8 && pos.y>-3.5,"Walkway or shell");
      pos.set(0,0,8);
      fly(0,0,-10);
      check(pos.z>4 && pos.z<5.5,"Exterior shell");
      pos.set(2,0,0);
      place("smelter",[2,0,0],[2,-.35,-3]);
      fly(0,0,-1.6);
      check(pos.z>-.95 && pos.z<-.2,"Machine passthrough");

      pos.set(9,0,0);
      const lock = place("airlock",[9,0,0],[12,0,0]);
      check(station.ends.length===1,"Old window remained");
      const wait = seconds => {
        for (let i=0;i<seconds*60;i++) {
          station.updateAirlocks(1/60,pos);
          check(lock.gates.filter(g=>g.open>0).length<=1,"Both hatches open");
        }
      };
      const press = name => {
        check(station.airlockPrompt(pos)?.includes("OPEN "+name),"Missing prompt "+name);
        window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyE"}));
        window.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyE"}));
        wait(1.5);
      };
      fly(10);
      check(pos.x>11.5 && pos.x<12,"Closed inner hatch");
      press("STATION");
      fly(12.46-pos.x);
      wait(8);
      check(lock.gates[0].open===1,"Hatch closed on player");
      fly(10);
      check(pos.x>18.5 && pos.x<19,"Closed outer hatch");
      press("EVA");
      fly(4);
      check(pos.x>22,"Could not exit");
      wait(8);
      press("EVA");
      fly(-6.75);
      check(Math.abs(pos.x-16)<.5,"Could not re-enter");
      press("STATION");
      fly(-8);
      check(pos.x<9,"Could not return to station");
      const firstCycle = lock.gates.map(g=>g.open);

      // A rotated lock on a negative-Z branch must face outwards too.
      pos.set(-8,0,0);
      place("junction",[-8,0,0],[-12,0,0]);
      pos.set(-17,0,0);
      const side = place("airlock",[-17,0,0],[-17,0,-5]);
      check(side.outside===-1,"Wrong outer door");
      fly(0,0,-4);
      press("STATION");
      fly(0,0,-3);
      wait(.2);
      fly(0,0,-2);
      press("EVA");
      fly(0,0,-7);
      check(pos.z<-15,"Could not exit rotated airlock");
      return firstCycle;
    });
    assert.deepEqual(result,[1,0]);
    console.log("Passed shell, window, machinery, automatic interlock, EVA and re-entry.");
  } finally { await browser.close(); }
})();
