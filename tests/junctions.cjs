// Run against npm run dev with Playwright and Chromium available.
// CHROME_PATH optionally selects an existing browser executable.
const assert = require("node:assert/strict");
const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({deviceScaleFactor:process.env.CAPTURE_PANEL ? 1 : .5, viewport:{width:510,height:360}});
p.on('console',m=>{if(m.type()==="error")console.log(m.text())});p.on('pageerror',console.error);
await p.goto((process.env.TEST_URL || "http://127.0.0.1:5173/") + "?view=branches" );
await p.waitForFunction(()=>window.__OF__?.player.drive, null,{timeout:60000});
const layout = await p.evaluate(()=>{
 const {build,station,camera,player}=__OF__;
 function place(id,from,to,success=true){
  build.select(id);camera.position.set(...from);camera.lookAt(...to);camera.updateMatrixWorld();
  build.update(); const preview=build.hologram.position.clone(); const m=build.commit();build.clear();
  if(!!m!==success || (m&&!preview.equals(m.position)))throw Error('bad placement '+id+' '+to);
 }
 place('solar_panel',[28,0,0],[28,0,4],false);
 for(const z of [0,18])place('junction',[26,0,z],[30,0,z]);
 place('hull_segment',[35,0,0],[35,0,5]);
 if(station.ends.some(a=>a.position.x===35&&a.position.z>0&&a.position.z<18))throw Error('window remains');
 place('hull_segment',[17,0,-9],[17,0,-13]);
 player.group.position.set(36,0,-15);
 place('solar_panel',[36,0,-15],[21,0,-15]);
 const g=player.group;g.position.set(17,-.45,0);g.rotation.set(0,-Math.PI/2,0);
 return [station.ends.length,station.userData.sockets.length,build.built.at(-1).userData.defId];
});
assert.deepEqual(layout,[8,40,'solar_panel']);
await p.mouse.move(42,163);await p.mouse.down({button:'middle'});await p.mouse.move(435,163);await p.mouse.up({button:'middle'});
const heading = await p.evaluate(()=>{
 const {player,build}=__OF__,g=player.group;
 const q=g.quaternion.clone();
 const f=g.position.clone().set(0,0,-1).applyQuaternion(q);
 if(f.z<.995)throw Error('MMB wrong direction '+f.toArray());
 for(let i=0;i<180;i++)player.update(1/60,{forward:1,up:0,strafe:0,pitch:0,yaw:0});
 player.velocity.set(0,0,0);
 if(g.position.z<13||Math.abs(g.position.x-17)>.25)throw Error('flight did not turn');
 return q.toArray();
});
await p.locator('#play-windowed').click();
await p.waitForFunction(()=>document.pointerLockElement !== null);
await p.keyboard.press('v');
await p.mouse.move(205,188);
await p.waitForFunction(()=>__OF__.player.group.visible);
await p.waitForFunction(()=>Math.abs(__OF__.camera.rotation.x)>.001);
const [after, rotation] = await p.evaluate(()=>[
  __OF__.player.group.quaternion.toArray(), __OF__.build.rotationSteps
]);
assert.deepEqual(after,heading);
assert.notDeepEqual(await p.evaluate(()=>__OF__.camera.quaternion.toArray()),heading);
assert.equal(rotation,0);
console.log("Passed branch clearance, loop closure, flight and button-free orbit.");
} finally { await b.close(); }
})();

