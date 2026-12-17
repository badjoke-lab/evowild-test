import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const url=process.env.DEMO_URL||'http://127.0.0.1:4203/evowild-test/s-pixel-lab/dot003/joint-gallop/';
const out=process.env.DEMO_PROBE_OUTPUT;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1024,height:768}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 await page.goto(url);await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('rig units'),{},{timeout:60000});
 await page.click('#pause');
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const samples=[];
 for(const t of [0,.48,.96,1.41]){
  const {png,...data}=await page.evaluate(t=>gallopDemo.progress(t,'side'),t);
  assert.equal(data.gl,0);assert.ok(data.triangles>0);
  if(out)await fs.writeFile(out+'-'+samples.length+'.png',Buffer.from(png,'base64'));
  samples.push({t,...data});
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(samples[0].anchor,samples.at(-1).anchor);
 assert.ok(Math.hypot(...samples[0].world.map((v,i)=>v-samples.at(-1).world[i]))>750);
 console.log(JSON.stringify({browser:browser.version(),samples},null,2));
}finally{await browser.close();}
