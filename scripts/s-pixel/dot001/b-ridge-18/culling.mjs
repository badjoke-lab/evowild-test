import {launch,ready,fixedClock,base} from '../../../race-integration/browser.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await launch();
try {
const page=await browser.newPage({viewport:{width:1100,height:745},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('requestfailed',request=>errors.push(request.url()));
page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url());});
await page.addInitScript(fixedClock);
await page.addInitScript(()=>{let x=20261214;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);});
await page.route(/\/src\/main\.js(?:[?]|$)/,async route=>{
 const reply=await route.fetch();
 assert.ok(reply.ok());
 const original=await reply.text();
 assert.ok(!original.includes('window.__dotBCullProbe'));
 await route.fulfill({response:reply,body:original+`
window.__dotBCullProbe = () => {
 const before=camera.quaternion.clone();
 const gl=renderer.getContext();
 const take=(phase)=>{
  camera.updateMatrixWorld(true);
  renderer.render(scene,camera);
  trial.draw(camera,view);
  const pixel=new Uint8Array(4);
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  const {pixels,...engine}=raceSnapshot();
  // Camera fields legitimately differ during the diagnostic turn.
  delete engine.camera_position;delete engine.camera_quaternion;
  return {phase,view,engine,pixels,quaternion:camera.quaternion.toArray(),error:gl.getError(),lost:gl.isContextLost()};
 };
 const start=take('original');
 let outside;
 try {
  camera.rotateY(Math.PI);
  outside=take('camera_yaw_plus_180_deg');
 } finally {
  camera.quaternion.copy(before);
  camera.updateMatrixWorld(true);
 }
 return [start,outside,take('restored')];
};`});
});
await page.goto(base+'?raceTrial=1&pixelStudy=1&pixelRevision=r4-ik2&verify=1&look=pixel-ik2&dot001Ridge18=1&field=mixed&count=18&ik2Lod=hindleg');
await ready(page,true);
await page.waitForFunction(()=>document.querySelector('#stage').dataset.sAsset==='loaded',null,{polling:100});
const result=await page.evaluate(()=>{
 tickRace(3);
 const ext=document.querySelector('#game').getContext('webgl2').getExtension('WEBGL_debug_renderer_info');
 const gl=document.querySelector('#game').getContext('webgl2');
 return {renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),phases:window.__dotBCullProbe()};
});
assert.match(result.renderer,/SwiftShader/);
const [before,outside,restored]=result.phases;
for(const phase of result.phases){assert.ok(phase.pixels.ready&&!phase.pixels.error&&!phase.error&&!phase.lost);assert.deepEqual(phase.pixels.draw.atlasErrors,[]);assert.deepEqual(phase.engine,before.engine);}
assert.deepEqual(errors,[]);
assert.equal(before.engine.runners.length,18);
assert.deepEqual(before.quaternion,restored.quaternion);
assert.equal(before.pixels.draw.details.length,5);
assert.equal(outside.pixels.draw.details.length,0);
assert.equal(outside.pixels.draw.mix.outside,5);
assert.deepEqual(restored.pixels.draw.details,before.pixels.draw.details);
const report={scope:'Forced camera yaw on a frozen snapshot; real main renderer + trial.draw. Not normal gameplay footage, timing, or an occluded anatomy test.',browser:await browser.version(),...result,errors};
await fs.writeFile(process.env.EVO_B_CULL_OUT||'/tmp/evo-b-culling.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({browser:report.browser,renderer:report.renderer,phases:result.phases.map(p=>({phase:p.phase,s:p.pixels.draw.details.length,outside:p.pixels.draw.mix.outside,gl:p.error})),errors}));
} finally {await browser.close();}
