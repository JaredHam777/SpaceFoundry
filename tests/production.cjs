const {chromium} = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH,
    args:["--enable-unsafe-swiftshader"]});
  try {
    const page = await browser.newPage({deviceScaleFactor:process.env.CAPTURE_PANEL ? 1 : .5, viewport:process.env.CAPTURE_PANEL ? {width:1100,height:690} : {width:580,height:420}});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type()==="error") errors.push(m.text()); });
    await page.goto((process.env.TEST_URL || "http://127.0.0.1:5173/") + "?selftest=1" );
    await page.waitForFunction(() => window.__OF__?.resources.aluminum > 0, null, {timeout:45000});
    await page.keyboard.press("e");
    await page.waitForSelector("#machine-status.running");
    assert.equal(await page.textContent("#machine-panel-title"),"Ore Separator");
    assert.equal(await page.textContent("#flow-1"), "21.6");
    await page.waitForFunction(()=>__OF__.sound.ctx.state === "running");
    const signal = await page.evaluate(async () => {
      const {sound} = __OF__;
      // Capture peaks on the audio thread. Under software WebGL, a single
      // frame can outlast the entire cue and its analyser history.
      const source = new Blob([`
        class Peak extends AudioWorkletProcessor {
          process(inputs) {
            const samples = inputs[0]?.[0];
            if (samples && samples.some(value => Math.abs(value) > .001)) {
              this.port.postMessage(Math.max(...samples.map(Math.abs)));
              return false;
            }
            return true;
          }
        }
        registerProcessor("peak", Peak);
      `], {type:"text/javascript"});
      const url = URL.createObjectURL(source);
      try { await sound.ctx.audioWorklet.addModule(url); }
      finally { URL.revokeObjectURL(url); }
      const measure = bus => new Promise((resolve,reject) => {
        const meter = new AudioWorkletNode(sound.ctx,"peak");
        const timer = setTimeout(() => reject(Error("No audio from " +
          (bus === sound.score ? "music" : "effects"))), 15000);
        meter.port.onmessage = event => {
          clearTimeout(timer);
          bus.disconnect(meter);
          meter.disconnect();
          resolve(event.data);
        };
        bus.connect(meter).connect(sound.ctx.destination);
      });
      const music = await measure(sound.score);
      const cue = measure(sound.fx);
      sound.play("build");
      const effects = await cue;
      return {music,effects};
    });
    assert.ok(signal.music > .0001 && signal.effects > .001, JSON.stringify(signal));
    if (process.env.CAPTURE_PANEL) await page.screenshot({path:process.env.CAPTURE_PANEL});
    await page.keyboard.press("m");
    await page.keyboard.press("n");
    assert.deepEqual(await page.evaluate(()=>[__OF__.sound.music,__OF__.sound.effects]), [false,false]);
    await page.keyboard.press("Escape");
    await page.keyboard.press("q");
    assert.equal(await page.locator(".build-tab").count(),3);
    assert.equal(await page.locator("img[src*=tube]").count(),0);
    await page.evaluate(() => {
      const {resources:r,build,orbit} = __OF__;
      r.ore = .1;
      const initial = r.aluminum,iron=r.iron;
      r.update(1,orbit,build.built);
      // Auto divides the final 100 g in proportion to the .8 and 1 kg/s lines.
      const separator=(r.aluminum-initial)/.45, smelter=(r.iron-iron)/.7;
      if (r.ore !== 0 || Math.abs(separator+smelter-.1)>1e-6 || Math.abs(separator/smelter-.8)>1e-6)
        throw Error("Final stock was not split at rated demand");
      r.update(1,orbit,build.built);
      if (build.built.some(m => m.userData.actualDraw)) throw Error("Idle machine draw");
    });
    assert.deepEqual(errors,[]);
    console.log("Passed shared stock, inspection, audio controls and shader checks.");
  } finally { await browser.close(); }
})();
