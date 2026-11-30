import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {launch} from '../../race-integration/browser.mjs';
const browser=await launch(),errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v1/evidence/review.html');
 await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0)&&[...document.querySelectorAll('video')].every(v=>v.readyState>=1),null,{timeout:60000});
 const videos=page.locator('video'),rows=[];assert.equal(await videos.count(),5);
 for(let i=0;i<5;i++){
  const video=videos.nth(i);
  await video.scrollIntoViewIfNeeded();
  await video.evaluate(async v=>{v.muted=true;await v.play();});
  await page.waitForFunction(i=>{const v=document.querySelectorAll('video')[i];return v.currentTime>0&&v.readyState>=2;},i,{timeout:20000});
  const row=await video.evaluate(v=>{v.pause();return {file:v.getAttribute('src'),duration:v.duration,raster:[v.videoWidth,v.videoHeight],playedTime:v.currentTime,error:v.error?.message??null};});
  assert.ok(row.playedTime>0&&row.raster[0]>0);assert.equal(row.error,null);rows.push(row);console.log(row.file,'played',row.playedTime);
 }
 assert.deepEqual(errors,[]);
 await fs.writeFile('public/s-pixel-lab/reference-v1/evidence/media-check.json',JSON.stringify({videos:rows,brokenImages:0,httpErrors:errors},null,2)+'\n');
 console.log('PASS: comparison images and all 5 videos load, decode and play');
}finally{await browser.close();}
