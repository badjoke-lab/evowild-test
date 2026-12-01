import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {launch} from '../../race-integration/browser.mjs';
const browser=await launch(),rows=[],errors=[];
try{
 for(const [width,height] of [[1440,1000],[390,844]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v4/index.html');
  await page.waitForFunction(()=>window.sculptLab,null,{timeout:90000});
  assert.match(await page.locator('h1').innerText(),/R1 \/ R2 \/ R3 \/ R4/);
  for(const method of ['surface','stack','stack64']){
   await page.selectOption('#method',method);
   const result=await page.evaluate(async()=>{await sculptLab.ready();sculptLab.draw();return {idle:sculptLab.state.idle,layers:sculptLab.state.layers,errors:sculptLab.renderers.map(r=>r.gl.getError()),versions:sculptLab.renderers.map(r=>r.version)};});
   assert.equal(result.idle,true);assert.deepEqual(result.errors,[0,0,0,0]);assert.deepEqual(result.versions,['reference-v1','reference-v2','reference-v3','reference-v4']);
   if(method==='stack64')assert.equal(result.layers,64);rows.push({width,method,...result});
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('#play,#pose,[data-view]').count(),0);
  await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v4/evidence/review.html');
  await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0),null,{timeout:60000});
  assert.equal(await page.locator('img').count(),7);assert.equal(await page.locator('video').count(),0);
  await page.close();
 }
 assert.deepEqual(errors,[]);
 await fs.writeFile('public/s-pixel-lab/reference-v4/evidence/review-check.json',JSON.stringify({rows,brokenImages:0,errors,staticOnly:true},null,2)+'\n');
 console.log('PASS: static surface/128/64 controls and all review images at desktop/mobile widths');
}finally{await browser.close();}
