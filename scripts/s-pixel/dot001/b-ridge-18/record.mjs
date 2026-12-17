import {launch,ready,fixedClock,base} from '../../../race-integration/browser.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const out=process.env.EVO_B_OUT||'/tmp/evo-b-proof';
const smoke=process.argv.includes('--smoke');
const timingOnly=process.argv.includes('--timing-only');
const startedAt=new Date().toISOString();
const seed=20261214;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const browser=await launch();
try{
console.log(await browser.version());
const logs={};
for(const variant of smoke?['old']:['old','fixed']){
 const page=await browser.newPage({viewport:{width:1100,height:745},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 page.on('requestfailed',r=>errors.push(r.url()));
 await page.addInitScript(fixedClock);
 await page.addInitScript(seed=>{let x=seed;Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)},seed);
 await page.goto(base+'?raceTrial=1&pixelStudy=1&pixelRevision=r4-ik2&verify=1&look=pixel-ik2'+(smoke?'&field=s&count=1':'&dot001Ridge18=1&field=mixed&count=18')+(variant==='fixed'?'&ik2Lod=hindleg':''));
 await ready(page,true);
 await page.waitForFunction(()=>document.querySelector('#stage').dataset.sAsset==='loaded',null,{polling:100});
 let ticks=[];
 await fs.mkdir(path.join(out,variant),{recursive:true});
 for(let f=smoke?0:-90;f<(smoke?2:180);f++){
  if(f===90)await page.locator('[data-view="follow"]').dispatchEvent('click');
  const {engine,pixels,png,webgl,real_ms}=await page.evaluate(capture=>{
   const c=document.querySelector('#game'),gl=c.getContext('webgl2');
   const t=Performance.prototype.now.call(performance);tickRace();const sample=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
   const real_ms=Performance.prototype.now.call(performance)-t;
   const {pixels,...engine}=raceSnapshot(), ext=gl.getExtension('WEBGL_debug_renderer_info');
   return {engine,pixels,png:capture?c.toDataURL().split(',')[1]:null,real_ms,webgl:{width:c.width,height:c.height,error:gl.getError(),lost:gl.isContextLost(),renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)}};
  },f>=0&&!timingOnly);
  assert.equal(engine.runners.length,smoke?1:18);
  assert.equal(webgl.error,0);assert.equal(webgl.lost,false);
  assert.ok(pixels.ready&&!pixels.error&&pixels.draw&&pixels.draw.atlasErrors.length===0);
  assert.ok(webgl.renderer.includes('SwiftShader'));
  assert.ok(Object.values(pixels.draw.mix).reduce((a,b)=>a+b,0)===engine.runners.filter(r=>r.morph==='S').length);
  if(f<0)continue;
  if (!timingOnly) await fs.writeFile(path.join(out,variant,String(f).padStart(3,'0')+'.png'),Buffer.from(png,'base64'));
  ticks.push({frame:f,view:engine.view,ms:real_ms,state:hash(engine),engine,draw:pixels.draw,webgl});
  if(f%30===0)console.log(variant,f,webgl.renderer,engine.view,pixels.draw.mix);
 }
 const histogram={};for(const r of ticks[0].engine.runners)histogram[r.morph]=(histogram[r.morph]||0)+1;
 const metrics={};for(const view of ['race','follow']){const s=ticks.filter(x=>x.view===view).map(x=>x.ms).sort((a,b)=>a-b);
 if(s.length)metrics[view]={samples:s.length,median:s[Math.ceil(.5*s.length)-1],p95:s[Math.ceil(.95*s.length)-1]};}
 logs[variant]={histogram,metrics,errors,ticks};
 await page.close();
}
const matches=smoke?null:logs.old.ticks.filter((x,i)=>x.state===logs.fixed.ticks[i].state).length;
await fs.writeFile(path.join(out,'run.json'),JSON.stringify({startedAt,endedAt:new Date().toISOString(),browser:await browser.version(),timing:'whole frame tick plus one-pixel synchronous readback; excludes PNG encoding; fixed 30 Hz simulation is not FPS',seed,matches,logs},null,1)+'\n');
console.log({matches,legs:Object.fromEntries(Object.entries(logs).map(([k,v])=>[k,{histogram:v.histogram,metrics:v.metrics,errors:v.errors}]))});
if(!smoke)assert.equal(matches,180);
for(const row of Object.values(logs))assert.deepEqual(row.errors,[]);
} finally {await browser.close();}
