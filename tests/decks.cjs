// Run with Vite serving the project and Playwright Chromium available.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH,
    args: ["--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({deviceScaleFactor:process.env.CAPTURE_PANEL ? 1 : .5, viewport:{width:480,height:320}});
    page.on("pageerror",console.error);
    await page.goto((process.env.TEST_URL || "http://127.0.0.1:5173/") + "?view=machines" );
    await page.waitForFunction(() => window.__OF__?.player.drive,null,{timeout:60000});
    const result = await page.evaluate(() => {
      const {station,build,player,machinePanel,resources,camera} = window.__OF__;
      const g = player.group;
      const v = (...xyz) => g.position.clone().set(...xyz);
      for(const {section} of station.solids) if(section.userData.vertical) {
        const shell=section.getObjectByName("Hull jacket");
        const axis=v(1,0,0).applyQuaternion(shell.quaternion);
        if(axis.distanceTo(v(0,1,0))>1e-6) throw Error("Tilted shaft jacket");
      }
      const machines = build.built.filter(m => m.userData.tag && m.userData.actualDraw > 0);
      for (const m of machines) {
        const socket = station.userData.sockets.find(s => s.center.equals(m.position));
        if (!socket || socket.yaw !== m.rotation.y) throw Error("Misaligned " + m.userData.tag);
        g.position.copy(m.position).setZ(0);
        camera.position.copy(g.position);
        camera.lookAt(m.position);
        window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyE"}));
        window.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyE"}));
        if (machinePanel.machine !== m) throw Error("Wrong panel " + m.userData.tag);
        machinePanel.close();
      }
      // At flight speed check for a solid surface ahead of the core.
      g.position.set(17,0,0);
      const ray = build.raycaster;
      station.updateMatrixWorld(true);
      let frames = 0;
      for (const target of [18,0,-18,0]) {
        const up = Math.sign(target-g.position.y);
        player.velocity.set(0,0,0);
        for (let i=0;i<300 && (target-g.position.y)*up>0;i++) {
          player.update(1/60,{forward:0,up,strafe:0,pitch:0,yaw:0,roll:0});
          frames++;
        }
        if (Math.abs(target-g.position.y)>.2) throw Error("Deck unreachable");
      }
      player.velocity.set(0,0,0);
      for (const side of [-1,1]) {
        ray.set(v(17,0,0),v(0,side,0));
        const hits=ray.intersectObjects(station.solids.map(s=>s.section),true);
        if(hits[0]?.distance<18)throw Error("Blocked bore at " + hits[0].distance);
      }
      const startCount = station.userData.sockets.length;
      function aim(x,y,z,dx,dy,dz) {
        camera.position.set(x,y,z);
        camera.lookAt(dx,dy,dz);
        camera.updateMatrixWorld();

        build.update();
      }
      build.select("hull_segment");
      for (const [y,to] of [[18,21],[27,31]]) {
        aim(17,y,0,17,to,0);
        if (!build.hologram.userData.vertical) throw Error("Wrong preview");
        const placed = build.commit();
        if (!placed?.userData.vertical || placed.position.y !== to+(y===18?6:4))
          throw Error("Vertical stacking failed");
      }
      aim(17,18,0,22,18,0);
      if (build.hologram.userData.vertical || !build.commit()) throw Error("Orientation switch failed");
      build.clear();
      const newSlots = station.userData.sockets.slice(startCount,startCount+4);
      for (const slot of newSlots) {
        build.select("electrolyzer");
        const {x,y,z}=slot.position;
        aim(x,y,0,x,y,z);
        const machine = build.commit();
        if (!machine?.position.equals(slot.center)) throw Error("Vertical slot failed");
        aim(x,y,0,x,y,z);
        if (build.commit()) throw Error("Double placement");
        build.clear();
      }
      build.select("junction");
      aim(17,35,0,17,39,0);
      if (build.commit()?.position.y !== 44) throw Error("Missing landing");
      build.clear();
      ray.set(v(17,18,0),v(0,1,0));
      if(ray.intersectObject(station,true)[0]?.distance<26) throw Error("Blocked join");
      // Probe off-center, clear of the socket hub. The back must reach
      // the actual panel on either wall of a horizontal or vertical tube.
      for(const [id,x,y,side] of [["console",-2,-.35,-1],["dock",-2,-.35,1],
                                  ["freight",17,33,-1],["industry",17,33,1]]) {
        build.select(id);
        aim(x,y,0,x,y,side*3);
        const module=build.commit();
        build.clear();
        if(!module) throw Error("Could not mount "+id);
        const origin=module.localToWorld(v(.93,.32,0));
        const outward=v(0,0,side);
        ray.set(origin,outward);
        const panel=ray.intersectObject(station,true)[0];
        ray.set(origin.clone().addScaledVector(outward,1.3),outward.clone().negate());
        const back=ray.intersectObject(module,true)[0];
        if(!panel || !back || panel.distance+back.distance>1.301) throw Error("Floating "+id);
      }
      return {frames,sockets:station.userData.sockets.length,machines:machines.map(m=>m.userData.tag),
        produced:[resources.hydrogen,resources.oxygen,resources.components].every(n=>n>0)};
    });
    console.log(result);
    assert.equal(result.sockets,48);
    assert.equal(result.machines.length,9);
    assert.equal(result.produced,true);
  } finally { await browser.close(); }
})();
