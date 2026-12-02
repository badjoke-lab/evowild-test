import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const out=path.resolve(process.env.GAIT_CAPTURE_OUT||'public/s-pixel-lab/reference-v4-gait/evidence');
await fs.mkdir(path.join(out,'frames'),{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],requests=[],rows=[];
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v4-gait/index.html');
 await page.waitForFunction(()=>window.gaitLab,null,{timeout:90000});
 await page.evaluate(()=>{const l=gaitLab;l.manual(true);for(const r of l.renderers){r.fixedRaster={width:640,height:400};const draw=r.drawActors;r.drawActors=function(s,f,u){this.capturedPoses=[...f.groups.keys()];return draw.call(this,s,f,u);};}Object.assign(l.state,{mask:true,magnification:1,heroAA:0,playing:false});});
 for(const [view,yaw,tilt] of [['side',0,0],['front',-90,0],['rear',90,0],['quarter',-45,13]]) {
  for(let frame=-1;frame<24;frame++) {
   const methods=(frame===0||frame===8||frame===12||frame===18)?['surface','stack']:['surface'];
   for(const method of methods){
    const images=await page.evaluate(async({yaw,tilt,method,frame})=>{const l=gaitLab;Object.assign(l.state,{yaw,tilt,method,layers:128,idle:frame<0,time:frame<0?0:(frame+.01)*.72/24});await l.ready();l.draw();return l.renderers.map(r=>({version:r.version,png:r.canvas.toDataURL().split(',')[1],gl:r.gl.getError(),actualPoseIndices:r.capturedPoses,assetURL:r.surface.constructor.index.href,sourceIndexSHA256:r.surface.info.sourceIndexSHA256}));},{yaw,tilt,method,frame});
    assert.deepEqual(images.map(im=>im.version),['reference-v1','reference-v4-gait']);
    for(const im of images){assert.equal(im.gl,0);assert.deepEqual(im.actualPoseIndices,[frame+1]);assert.ok(im.assetURL.includes(`/s-pixel-lab/${im.version}/assets/`));const file=`frames/${im.version}-${method}-${view}-${frame<0?'idle':String(frame).padStart(2,'0')}.png`,data=Buffer.from(im.png,'base64');await fs.writeFile(path.join(out,file),data);rows.push({file,version:im.version,frame,actualPoseIndices:im.actualPoseIndices,assetPath:new URL(im.assetURL).pathname,sourceIndexSHA256:im.sourceIndexSHA256,yaw,tilt,method,raster:[640,400],magnification:1,heroAA:0,sha256:createHash('sha256').update(data).digest('hex')});}
   }
  }
  console.log('captured',view);
 }
 await page.evaluate(()=>{const l=gaitLab;for(const r of l.renderers)r.fixedRaster=null;Object.assign(l.state,{yaw:-45,tilt:13,method:'surface',mask:false,time:8.01*.72/24});l.draw();});
 await page.screenshot({path:path.join(out,'operation-demo.png'),fullPage:true});
 assert.ok(!requests.some(u=>u.endsWith('.glb')||u.includes('/angles-')||u.includes('/ridge')));
 assert.deepEqual(errors,[]);
 await fs.writeFile(path.join(out,'capture-settings.json'),JSON.stringify({scope:'R1 / R4 same 24-pose cycle; independent experiment',renderer:'unchanged v4.1 pixel surface and shader',cycleSeconds:.72,poseOrdering:'idle = index 0; run-00..23 = index 1..24',rows,noGLBOrFarOrRidgeRequests:true},null,2)+'\n');
 console.log(`Captured ${rows.length} matched source images; actual pose indices checked`);
} finally {await browser.close();}
