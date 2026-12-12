const {chromium}=require("playwright");
const {mkdirSync,writeFileSync}=require("node:fs");
const path=require("node:path");

(async()=>{
  const {createServer}=await import("vite");
  const server=await createServer({cacheDir:"node_modules/.vite-orbits",server:{host:"127.0.0.1",port:5274,hmr:false,watch:null}});
  await server.listen();
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const folder=process.env.ORBIT_DIR || "previews/orbits";
    mkdirSync(folder,{recursive:true});
    const width=Number(process.env.ORBIT_WIDTH)||1120;
    const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}});
    const errors=[];
    page.on("pageerror",error=>{errors.push(error.message);console.error(error.message)});
    page.on("console",m=>{if(m.type()==="error"){errors.push(m.text());console.error(m.text())}});
    await page.goto(server.resolvedUrls.local[0]+"?selftest=1");
    await page.waitForFunction(()=>window.__OF__?.player.drive,null,{timeout:90000});
    const scenes=[
      ["earth",0,100,.96],["luna",2,74,.16],["jupiter",3,55,.14],
      ["europa",4,65,.14],["lumen",5,94,.31],["sun",2,210,0]
    ];
    for(const [name,site] of scenes.slice(0,5))
      scenes.push([name+"-meridian",site,55,0,true]);
    for(const [name,site,time,pitch,seam] of scenes) {
      if(process.env.ORBIT_ONLY && !process.env.ORBIT_ONLY.split(",").includes(name))continue;
      await page.evaluate(({name,site,time,pitch,seam})=>{
        const {campaign:c,player,orbit,expedition,flightView:v}=__OF__;
        c.state.site=site;
        orbit.period=180;
        orbit.t=time;
        orbit.update(0);
        const body=expedition.destination.bodies[site];
        player.group.position.copy(body.position).normalize().multiplyScalar(32);
        player.velocity.setScalar(0);
        expedition.update(0,[]);
        const aim=name==="sun"?orbit.sunDir.clone():body.position.clone().sub(player.group.position).normalize();
        v.firstPerson=seam || false;
        v.setHeading(Math.atan2(-aim.x,-aim.z)+(name==="sun"?.49:0));
        v.pitch=Math.asin(aim.y)+pitch;
        if(seam){
          const globe=body.children[0];
          const normal=player.group.position.clone().sub(body.position).normalize();
          globe.quaternion.identity();
          const local=normal.applyQuaternion(body.quaternion.clone().invert());
          globe.rotation.y=Math.atan2(local.z,-local.x);
        }
      },{name,site,time,pitch,seam});
      await page.waitForFunction(()=>{
        const {campaign,expedition}=__OF__;
        const mat=expedition.destination.bodies[campaign.state.site].children[0].material;
        return ["chart","relief","land","clouds","cities"].every(k=>!mat.uniforms[k]?.value || mat.uniforms[k].value.image?.width);
      },null,{timeout:60000});
      // Read the actual gameplay WebGL canvas after the normal render pass,
      // before the back buffer is discarded. The HUD is a separate DOM layer.
      const data=await page.evaluate(async()=>{
        await new Promise(requestAnimationFrame);
        return new Promise(resolve=>requestAnimationFrame(()=>resolve(document.getElementById("app").toDataURL("image/webp",.94))));
      });
      writeFileSync(path.join(folder,name+".webp"),Buffer.from(data.split(",")[1],"base64"));
      console.log("Captured",name,data.length);
      if(errors.length)throw Error(errors.join("\n"));
    }
  }finally{await browser.close();await server.close()}
})();
