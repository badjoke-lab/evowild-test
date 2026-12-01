import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const out=path.resolve(process.env.R4_CAPTURE_OUT||'public/s-pixel-lab/reference-v4/evidence');
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],requests=[],rows=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v4/index.html');
 await page.waitForFunction(()=>window.sculptLab,null,{timeout:90000});
 await page.evaluate(()=>{const l=sculptLab;for(const r of l.renderers)r.fixedRaster={width:640,height:400};Object.assign(l.state,{mask:true,magnification:1,heroAA:0});});
 for(const [view,yaw,tilt] of [['side',0,0],['front',-90,0],['rear',90,0],['quarter',-45,13],['top',0,90]])for(const method of ['surface','stack']){
  const images=await page.evaluate(async({yaw,tilt,method})=>{const l=sculptLab;Object.assign(l.state,{yaw,tilt,method,layers:128,idle:true});await l.ready();l.draw();return l.renderers.map(r=>({version:r.version,png:r.canvas.toDataURL().split(',')[1],gl:r.gl.getError(),assetURL:r.surface.constructor.index.href,sourceIndexSHA256:r.surface.info.sourceIndexSHA256}));},{yaw,tilt,method});
  assert.deepEqual(images.map(im=>im.version),['reference-v1','reference-v2','reference-v3','reference-v4']);
  for(const im of images){assert.equal(im.gl,0);assert.ok(im.assetURL.includes(`/s-pixel-lab/${im.version}/assets/`));const file=`${im.version}-${method}-${view}.png`,data=Buffer.from(im.png,'base64');await fs.writeFile(path.join(out,file),data);rows.push({file,version:im.version,assetPath:new URL(im.assetURL).pathname,sourceIndexSHA256:im.sourceIndexSHA256,yaw,tilt,method,raster:[640,400],magnification:1,heroAA:0,sha256:createHash('sha256').update(data).digest('hex')});}
 }
 await page.evaluate(()=>{for(const r of sculptLab.renderers)r.fixedRaster=null;Object.assign(sculptLab.state,{yaw:-45,tilt:13,method:'surface',mask:false});sculptLab.draw();});
 await page.screenshot({path:path.join(out,'static-demo.png'),fullPage:true});
 assert.ok(!requests.some(u=>u.endsWith('.glb')||u.includes('/angles-')||u.includes('run-')));
 assert.deepEqual(errors,[]);
 await fs.writeFile(path.join(out,'capture-settings.json'),JSON.stringify({scope:'static idle only',renderer:'unchanged v4.1 pixel surface and shader',rows,noGLBOrRunningOrFarAssetRequests:true},null,2)+'\n');
 console.log('Captured 40 matched static images; no run or far sprite generation');
}finally{await browser.close();}
