// A recording of the interactive comparison page, using its actual controls.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {launch} from '../../race-integration/browser.mjs';
const out=path.resolve('public/s-pixel-lab/reference-v1/evidence'),cache='/tmp/evowild-r1-operation';
await fs.mkdir(cache,{recursive:true});const browser=await launch();
try{
 const page=await browser.newPage({viewport:{width:1440,height:1450},deviceScaleFactor:1});
 await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v1/index.html');
 await page.waitForFunction(()=>window.sculptLab,null,{timeout:90000});
 await page.evaluate(()=>sculptLab.manual(true));
 const rows=[];let frame=0;
 for(const [view,method,zoom,playing] of [['0','surface','1',false],['-90','surface','1',false],['90','surface','1',false],['-45','stack','1',false],['-45','stack64','1',false],['-45','lod','0.12',false],['-45','surface','1',true]]){
  await page.locator(`#views [data-yaw="${view}"][data-tilt="${view==='-45'?'13':'0'}"]`).click();
  await page.selectOption('#method',method);
  await page.locator('#zoom').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},zoom);
  if(playing)await page.click('#play');else await page.click('#idle');
  await page.evaluate(async()=>{await sculptLab.ready();sculptLab.draw();});
  const versions=await page.evaluate(()=>sculptLab.renderers.map(r=>r.version));assert.deepEqual(versions,['v4.1','v5','v5.1','reference-v1']);
  rows.push({firstFrame:frame,frames:20,view,method,zoom,playing,versions});
  for(let i=0;i<20;i++){
   await page.evaluate(playing=>{if(playing)sculptLab.state.time+=.1;sculptLab.draw();},playing);
   await page.screenshot({path:path.join(cache,`${String(frame++).padStart(3,'0')}.png`)});
  }
 }
 execFileSync('ffmpeg',['-y','-loglevel','error','-framerate','10','-i',path.join(cache,'%03d.png'),'-an','-c:v','libx264','-threads','2','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',path.join(out,'operation-demo.mp4')]);
 await fs.writeFile(path.join(out,'operation-demo.json'),JSON.stringify({capture:'Actual UI, sampled at 10 Hz; not a performance measurement',rows},null,2)+'\n');
 console.log('Operation demo recorded');
}finally{await browser.close();}
