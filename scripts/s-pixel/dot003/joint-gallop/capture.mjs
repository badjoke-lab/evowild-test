import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const out=process.env.OUTPUT||'demo-frames';
const base=process.env.DEMO_URL||'http://127.0.0.1:4203/evowild-test/s-pixel-lab/dot003/joint-gallop/';
await fs.mkdir(out,{recursive:true});
const manifest='public/s-pixel-lab/dot003/joint-gallop/assets/manifest.json';
const sha=b=>createHash('sha256').update(b).digest('hex');
const initialManifestHash=sha(await fs.readFile(manifest));
if(process.env.EXPECTED_MANIFEST_SHA256)assert.equal(initialManifestHash,process.env.EXPECTED_MANIFEST_SHA256);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],checks=[],world=[];
const listen=page=>{
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
};
const save=async(file,png)=>{const b=Buffer.from(png,'base64');await fs.writeFile(out+'/'+file,b);return createHash('sha256').update(b).digest('hex')};
try{
 const page=await browser.newPage({viewport:{width:1024,height:720}});
 listen(page);
 await page.goto(base+'?capture=1');await page.waitForFunction(()=>window.gallopDemo);
 for(const v of ['side','front','quarter'])for(let f=0;f<24;f++){
  const row=await page.evaluate(([v,f])=>gallopDemo.frame(f,v),[v,f]);
  for(const [j,{png,gl,actual,triangles}] of row.entries()){
   assert.equal(gl,0);assert.deepEqual(actual,[f+1]);assert.ok(triangles>0);
   const file=v+'-'+j+'-'+String(f).padStart(2,'0')+'.png';
   checks.push({view:v,generation:j,frame:f,file,gl,actual,triangles,sha256:await save(file,png)});
  }
 }
 for(let f=0;f<48;f++){
  const t=f*.72/24;
  const {png,...proof}=await page.evaluate(t=>gallopDemo.progress(t,'side'),t);
  assert.equal(proof.gl,0);assert.ok(proof.triangles>0);
  assert.deepEqual(proof.anchor,world[0]?.anchor??proof.anchor);
  const file='advance-'+String(f).padStart(2,'0')+'.png';
  world.push({t,file,...proof,sha256:await save(file,png)});
 }
 assert.ok(Math.hypot(...world[0].world.map((x,i)=>x-world.at(-1).world[i]))>750,'actual world coordinates did not advance');
 assert.equal(new Set(world.map(x=>x.sha256)).size,world.length);
 await page.close();
 const actual=await browser.newPage();
 listen(actual);
 await actual.goto(base);
 await actual.waitForFunction(()=>document.querySelector('#status').textContent.includes('rig units'),{},{timeout:60000});
 await actual.click('#pause');
 const held=await actual.locator('#status').textContent();
 await actual.waitForTimeout(300);
 assert.equal(await actual.locator('#status').textContent(),held);
 await actual.click('[data-view=quarter]');
 await actual.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('斜め45°'));
 await actual.click('#reset');
 await actual.waitForFunction(()=>document.querySelector('#status').textContent.includes('移動 0 rig units'));
 await actual.click('#pace');await actual.click('#pause');
 assert.equal(await actual.locator('#pace').textContent(),'設計速度へ');
 await actual.close();
 assert.deepEqual(errors,[]);
 assert.equal(sha(await fs.readFile(manifest)),initialManifestHash);
 await fs.writeFile(out+'/capture.json',JSON.stringify({manifestSha256:initialManifestHash,browser:browser.version(),errors,checks,world,
  advanceRigUnits:Math.hypot(...world[0].world.map((x,i)=>x-world.at(-1).world[i])),
  interactiveChecks:['initial render','pause and stable distance','45-degree view','reset','slow selection','resume']},null,2)+'\n');
}finally{await browser.close();}
