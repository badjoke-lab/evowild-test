import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
const out='public/s-pixel-lab/reference-v4-gait/evidence';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],checks=[];
try {
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
  const page=await browser.newPage({viewport,deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v4-gait/index.html');
  await page.waitForFunction(()=>window.gaitLab,null,{timeout:90000});
  for(const [label,yaw,tilt] of [['側面',0,0],['正面',-90,0],['背面',90,0],['斜め45°',-45,13]]){
   await page.getByRole('button',{name:label,exact:true}).click();
   assert.deepEqual(await page.evaluate(()=>[gaitLab.state.yaw,gaitLab.state.tilt]),[yaw,tilt]);
  }
  await page.locator('#pose').fill('8');await page.locator('#pose').dispatchEvent('input');
  assert.equal(await page.evaluate(()=>gaitLab.pose()),9);
  await page.locator('#play').click();
  await page.waitForFunction(()=>gaitLab.state.time>8.01*.72/24+.06);
  await page.locator('#play').click();
  assert.equal(await page.evaluate(()=>gaitLab.state.playing),false);
  for(const [value,layers] of [['stack',128],['stack64',64],['surface',128]]){
   await page.locator('#method').selectOption(value);
   await page.waitForFunction(()=>document.getElementById('loading').textContent.startsWith('24姿勢'),null,{timeout:90000});
   assert.equal(await page.evaluate(()=>gaitLab.state.layers),layers);
   await page.locator('#pose').fill('18');await page.locator('#pose').dispatchEvent('input');
   await page.waitForFunction(()=>document.getElementById('loading').textContent.startsWith('24姿勢'),null,{timeout:90000});
   assert.equal(await page.evaluate(()=>gaitLab.pose()),19);
   assert.deepEqual(await page.evaluate(()=>gaitLab.renderers.map(r=>r.gl.getError())),[0,0]);
  }
  await page.locator('#idle').click();assert.equal(await page.evaluate(()=>gaitLab.pose()),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:`${out}/ui-${viewport.width}.png`,fullPage:true});
  checks.push({viewport,views:true,playPause:true,pose8And18:true,surface128And64:true,idle:true,noOverflow:true});
  await page.close();
 }
 const page=await browser.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v4-gait/evidence/review.html');
 await page.locator('video').first().evaluate(v=>v.play());
 await page.waitForFunction(()=>document.querySelector('video').currentTime>.2);
 checks.push({comparisonVideoPlayed:true});
 assert.deepEqual(errors,[]);
 await fs.writeFile(`${out}/review-check.json`,JSON.stringify({checks,errors},null,2)+'\n');
 console.log('Desktop/mobile controls and comparison video playback passed');
} finally {await browser.close();}
