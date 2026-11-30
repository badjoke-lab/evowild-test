// Capture the actual Ridge Oval engine at identical fixed timestamps. No race
// state, camera matrices, actor positions, or poses are overridden by the test.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {launch,fixedClock,ready} from '../../race-integration/browser.mjs';
const base=process.env.TRIAL_URL||'http://127.0.0.1:3000/evowild-test/';
const out=path.resolve('public/s-pixel-lab/reference-v1/evidence');
const cache=path.resolve(process.env.R1_RIDGE_CACHE||'/tmp/evowild-r1-ridge');
await fs.mkdir(cache,{recursive:true});
const browser=await launch();
const only=Number(process.env.R1_COUNT||0);
const recapture=process.env.R1_RECAPTURE;
assert.ok(!recapture||['v5.1','reference-v1'].includes(recapture));
const prior=recapture?JSON.parse(await fs.readFile(path.join(out,'ridge-validation.json'),'utf8')):[];
const results=only?JSON.parse(await fs.readFile(path.join(out,'ridge-validation.json'),'utf8')).filter(r=>r.count!==only):[];
const sha=s=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
try{
 for(const [count,field] of [[1,'s'],[18,'mixed'],[50,'s']]){
  if(only&&count!==only)continue;
  const rows=[];
  for(const mode of ['pixel-v5.1','pixel-reference-v1']){
   const name=mode==='pixel-v5.1'?'v5.1':'reference-v1',dir=path.join(cache,`${count}-${name}`);await fs.mkdir(dir,{recursive:true});
   if(recapture&&name!==recapture){
    const previous=prior.find(r=>r.count===count)?.versions.find(v=>v.version===name);
    assert.ok(previous&&previous.samples.length===180);
    for(let frame=0;frame<180;frame++)await fs.access(path.join(dir,`${String(frame).padStart(3,'0')}.png`));
    rows.push({...previous,reusedUnchangedVersion:true});console.log(count,name,'unchanged capture reused');continue;
   }
   const page=await browser.newPage({viewport:{width:1100,height:745},deviceScaleFactor:1});
   const errors=[],requested=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requested.push(r.url()));
   await page.addInitScript(fixedClock);
   await page.goto(base+`?raceTrial=1&pixelStudy=1&pixelRevision=reference-v1&verify=1&field=${field}&count=${count}&look=${mode}`);
   await ready(page,true);
   const assetRoot=`/s-pixel-lab/${name}/assets/${name==='v4.1'?'':'runtime/'}`;
   for(const file of ['index.json','geometry.gz',...(name==='v4.1'?[]:['paint.gz'])])
    assert.ok(requested.some(u=>u.includes(assetRoot+file)),`Expected ${name} ${file}`);
   const loadedAssetURLs=[...new Set(requested.filter(u=>u.includes(assetRoot)).map(u=>new URL(u).pathname))];
   assert.deepEqual(await page.locator('#trial-mode option').evaluateAll(o=>o.map(e=>e.value)),['pixel','pixel-v5','pixel-v5.1','pixel-reference-v1']);
   await page.evaluate(()=>tickRace(90));
   await page.waitForTimeout(400);
   const samples=[];
   for(let frame=0;frame<180;frame++){
    if(frame===90)await page.locator('[data-view="follow"]').dispatchEvent('click');
    const data=await page.evaluate(()=>{
     tickRace();const s=raceSnapshot(),{pixels,...state}=s;
     const c=document.querySelector('#game');
     return {state,pixels,gl:c.getContext('webgl2').getError(),width:c.width,height:c.height,png:c.toDataURL().split(',')[1]};
    });
    assert.equal(data.gl,0);assert.equal(data.pixels.mode,mode);assert.equal(data.pixels.ready,true);
    assert.equal(data.pixels.draw.atlasErrors.length,0);
    assert.equal(Object.values(data.pixels.draw.mix).reduce((a,b)=>a+b,0),data.state.runners.filter(r=>r.morph==='S').length);
    // Ignore render visibility; compare every engine and camera field.
    const state={...data.state,runners:data.state.runners.map(({visible,...r})=>r)};
    samples.push({frame,engineSHA256:sha(state),game_ms:state.elapsed_ms,view:state.view,
      mix:data.pixels.draw.mix,pending:data.pixels.draw.atlasPending,details:frame%30===0?data.pixels.draw.details:undefined});
    await fs.writeFile(path.join(dir,`${String(frame).padStart(3,'0')}.png`),Buffer.from(data.png,'base64'));
    if(data.pixels.draw.atlasPending)await page.waitForTimeout(80);
   }
   // Exercise the live switch while paused: engine state must stay fixed.
   await page.locator('#pause').dispatchEvent('click');await page.evaluate(()=>tickRace());
   const at=await page.evaluate(()=>raceSnapshot().elapsed_ms);
   assert.equal(await page.locator('#trial-mode').inputValue(),mode);
   assert.equal(await page.evaluate(()=>raceSnapshot().pixels.mode),mode);
   await page.screenshot({path:path.join(out,`ridge-${count}-${name}-controls.png`),fullPage:true});
   const other=mode==='pixel-v5.1'?'pixel-reference-v1':'pixel-v5.1';await page.selectOption('#trial-mode',other);
   await page.waitForFunction(m=>raceSnapshot().pixels.ready&&raceSnapshot().pixels.mode===m,other,{polling:100,timeout:60000});
   await page.evaluate(()=>tickRace());assert.equal(await page.evaluate(()=>raceSnapshot().elapsed_ms),at);
   assert.equal(await page.evaluate(()=>raceSnapshot().pixels.error),null);
   assert.ok(!requested.some(u=>u.includes('/s-form/')||u.endsWith('.glb')), 'No GLB or s-form asset requests');
   assert.deepEqual(errors,[]);
   rows.push({version:name,mode,loadedAssetURLs,controlScreenshotSelectedMode:mode,samples,switchWhilePaused:true,noGLBRequests:true});
   await page.close();console.log(count,name,'captured');
  }
  for(const row of rows.slice(1))assert.deepEqual(rows[0].samples.map(r=>r.engineSHA256),row.samples.map(r=>r.engineSHA256));
  const output=path.join(out,`ridge-${count}-comparison.mp4`);
  const versions=['v5.1','reference-v1'];
  const inputs=versions.flatMap(v=>['-framerate','30','-i',path.join(cache,`${count}-${v}/%03d.png`)]);
  const labels=versions.map((v,i)=>`[${i}:v]pad=iw:ih+40:0:40:color=0x17242c,drawtext=text='${v}':x=16:y=10:fontcolor=white:fontsize=21[v${i}]`).join(';');
  execFileSync('ffmpeg',['-y','-loglevel','error',...inputs,'-filter_complex',labels+';[v0][v1]hstack=inputs=2,pad=ceil(iw/2)*2:ceil(ih/2)*2',
   '-an','-c:v','libx264','-threads','2','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',output]);
  results.push({count,field,frames:180,fps:30,simulationSeconds:6,cameras:['race','follow'],
    identicalEngineAndCameraStates:true,rendering:'Actual game loop, fixed 30 Hz timestamps; encoded playback, not FPS measurement',versions:rows});
  await fs.writeFile(path.join(out,'ridge-validation.json'),JSON.stringify(results,null,1)+'\n');
 }
}finally{await browser.close();}
