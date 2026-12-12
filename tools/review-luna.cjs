const {chromium}=require("playwright");
const {writeFileSync}=require("node:fs");
(async()=>{
  const {createServer}=await import("vite");
  const server=await createServer({cacheDir:"node_modules/.vite-luna",server:{host:"127.0.0.1",port:5279,hmr:false,watch:null}});
  await server.listen();
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on("pageerror",e=>{console.error(e);errors.push(e.message)});
    page.on("console",m=>{if(m.type()==="error"){console.error(m.text());errors.push(m.text())}});
    await page.goto(server.resolvedUrls.local[0]+"?selftest=1");
    await page.waitForFunction(()=>window.__OF__?.player.drive,null,{timeout:90000});
    await page.evaluate(async()=>{
      const {campaign:c,build,player,camera,mission}=__OF__;
      c.state.site=2;c.state.options={creative:true,unlimited:true};
      c.state.learned.descent=true;
      camera.position.set(8,0,0);camera.lookAt(12,0,0);camera.updateMatrixWorld();
      player.group.position.copy(camera.position);
      build.select("lander");build.update();
      const bay=build.commit();build.clear();
      if(!bay)throw Error("Build failed");
      player.group.position.set(bay.position.x-2,-.44,0);
      const trip={id:"base",target:null};
      mission.lunar.prepare(trip);
      c.complete(trip);
      c.state.flight.elapsed=15;
      const {construct}=await import("./src/sim/Moon.js");
      for(const [id,x,z,yaw] of [["lab",8,-1,.23],["solar",15,-4,-.3],["relay",9,-8,.2],["drill",-8,-11,0]]){
        if(!construct(c,id,x,z,yaw)) throw Error("Cannot build "+id);
      }
      if(mission.lunar.stand)mission.lunar.sync();
    });
    await page.waitForFunction(()=>__OF__.mission.lunar.landed);
    for(const [name,x,y,z,yaw,pitch,first] of [
      ["outpost",3,1.22,8.6,-.10,-.045,false],
      ["habitat",12,1.7,5,.57,0,true],
      ["rim",-15,1.28,4,1.2,-.11,true],
      ["sun",-15,1.28,4,1.68,.30,true],
      ["lander",4,1.62,6,.57,0,true],
      ["survey",3,12,15,.03,-.62,false]
    ]){
      const data=await page.evaluate(async pose=>{
        const l=__OF__.mission.lunar;
        Object.assign(l.pose,pose);
        for(let i=0;i<3;i++) await new Promise(requestAnimationFrame);
        return new Promise(r=>requestAnimationFrame(()=>r(document.getElementById("app").toDataURL("image/webp",.96))));
      },{x,y,z,yaw,pitch,first});
      if(errors.length) throw Error("Failed WebGL capture");
      writeFileSync("previews/luna-"+name+".webp",Buffer.from(data.split(",")[1],"base64"));
      console.log(name);
    }
  }finally{await browser.close();await server.close()}
})();
