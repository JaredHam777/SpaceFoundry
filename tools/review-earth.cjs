// Inspect the game shader at orbital altitude, without the station blocking the view.
const {chromium}=require("playwright");
const fs=require("node:fs");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
    await page.route("**/earth-review",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
    await page.goto((process.env.TEST_URL||"http://127.0.0.1:5173/")+"earth-review");
    const shots=await page.evaluate(async()=>{
      const THREE=await import("/node_modules/three/build/three.module.js");
      const {createEarth}=await import("/src/world/Earth.js");
      const {OrbitClock}=await import("/src/core/OrbitClock.js");
      const renderer=new THREE.WebGLRenderer({antialias:true});
      renderer.setSize(860,500);
      renderer.toneMapping=THREE.ACESFilmicToneMapping;
      const camera=new THREE.PerspectiveCamera(70,860/500,.1,40000);
      const scene=new THREE.Scene(), orbit=new OrbitClock();
      const earth=createEarth();
      scene.add(earth);
      earth.position.set(.26,-.96,-.12).normalize().multiplyScalar(6831);
      const surface=earth.children[0];
      while (!surface.material.uniforms.land.value.image || !surface.material.uniforms.clouds.value.image ||
        !surface.material.uniforms.cities.value.image) await new Promise(r=>setTimeout(r,50));
      const result={};
      for (const [name,phase,rotation,tilt] of [["nadir",0,0,0],["limb",.12,.035,1.12],["dusk",.24,.5,.58],["night",.5,1.8,.1],["coast",.89,3.3,.32],["ocean",.04,4.45,.1],["urban",.5,.5,.58]]) {
        orbit.t=phase*orbit.period;
        orbit.update(0);
        earth.userData.updateSun(orbit.sunDir,0);
        surface.rotation.y=rotation;
        surface.material.uniforms.drift.value=phase*.0264;
        camera.lookAt(earth.position);
        camera.rotateX(tilt);
        renderer.render(scene,camera);
        result[name]=renderer.domElement.toDataURL("image/png").split(",")[1];
      }
      return result;
    });
    if(errors.length) throw Error(errors.join("\n"));
    fs.mkdirSync("previews",{recursive:true});
    for(const [key,data] of Object.entries(shots))fs.writeFileSync("previews/earth-"+key+".png",Buffer.from(data,"base64"));
    console.log(Object.keys(shots));
  } finally {await browser.close()}
})();
