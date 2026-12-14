// Capture the original Ridge Oval loop. The only simulation inputs are the
// clock, the trial URL and the same Follow click at measurement frame 90.
import {launch,base,root,ready,fixedClock} from '../../race-integration/browser.mjs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const study='s-pixel-lab/r4-ik2-ridge-one';
const evidence=path.join(root,'public',study,'evidence');
const cache=process.env.RIDGE_ONE_CACHE||'/tmp/evowild-ik-ridge-one';
const sources=JSON.parse(await fs.readFile(path.join(evidence,'sources.json')));
const seed=20261214, viewport={width:1100,height:745};
const sha=data=>createHash('sha256').update(data).digest('hex');
const hash=o=>sha(JSON.stringify(o));
const tag=f=>String(f+90).padStart(3,'0');
const json=(p,obj)=>fs.writeFile(p,JSON.stringify(obj,null,1)+'\n');

function seeded(seed){
  let state=seed>>>0;
  Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}

function split(snapshot){
  const {pixels,...engine}=snapshot;
  const {camera_position,camera_quaternion,projection,view,rank,order,runners}=engine;
  const hashes={
    engine:hash(engine),camera:hash({camera_position,camera_quaternion,projection,view}),
    ranking:hash({rank,order}),speed:hash(runners.map(r=>r.speed)),
    position:hash(runners.map(r=>[r.position,r.yaw,r.distance,r.lane,r.laneF])),
    travel:hash(pixels.travel)
  };
  return {hashes,engine,pixels};
}

async function record(browser,key){
  const folder=path.join(cache,key);
  await fs.mkdir(folder,{recursive:true});
  const source=sources[key],mode='pixel-'+key,other=key==='ik1'?'pixel-ik2':'pixel-ik1';
  const route='?raceTrial=1&pixelStudy=1&pixelRevision=r4-ik2&verify=1&field=s&count=1&look='+mode;
  const page=await browser.newPage({viewport,deviceScaleFactor:1});
  const errors=[],requests=[],responses=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('request',r=>requests.push(new URL(r.url()).pathname));
  page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText));
  page.on('response',r=>{
    if(r.status()>=400)errors.push(r.status()+' '+r.url());
    const file=new URL(r.url()).pathname.slice(new URL(base).pathname.length);
    if(file.startsWith('s-pixel-lab/') && /\.(?:json|png|gz)$/.test(file))responses.push({file,r});
  });
  await page.addInitScript(fixedClock);
  await page.addInitScript(seeded,seed);
  // Hash a clone of each actual fetch in the page. The decompressed paint
  // volume can exceed Chromium's response inspector cache even on first read.
  await page.addInitScript(()=>{
    const request=window.fetch;
    window.receipts=[];
    window.fetch=async function(...args){
      const response=await request.apply(this,args);
      if(/\/s-pixel-lab\/.*\.(json|png|gz)$/.test(response.url)){
        const data=response.clone().arrayBuffer();
        receipts.push(data.then(async b=>({url:response.url,hash:Array.from(
          new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')})));
      }
      return response;
    };
  });
  await page.goto(base+route);
  await ready(page,true);
  await page.waitForFunction(()=>document.querySelector('#stage').dataset.sAsset==='loaded',null,{polling:100});
  await page.evaluate(async url=>(await import(url)).observe(),base+'scripts/s-pixel/r4-ik2-ridge-one/observe.js');
  const initial=split(await page.evaluate(()=>raceSnapshot()));
  assert.equal(initial.engine.elapsed_ms,0);
  assert.deepEqual(initial.engine.runners.map(r=>r.morph),['S']);
  assert.deepEqual(await page.locator('#trial-mode option').evaluateAll(options=>options.map(o=>o.value)),['pixel-ik1','pixel-ik2']);
  const samples=[];
  for(let frame=-90;frame<180;frame++){
    if(frame===90)await page.locator('[data-view="follow"]').dispatchEvent('click');
    const shot=await page.evaluate(()=>{
      tickRace();
      const state=raceSnapshot();
      const c=document.getElementById('game'),gl=c.getContext('webgl2');
      const png=c.toDataURL().split(',')[1];
      return {state,png,width:c.width,height:c.height,...observer.mask(),gl:gl.getError(),lost:gl.isContextLost()};
    });
    const {hashes,engine,pixels}=split(shot.state);
    assert.equal(engine.view,frame<90?'race':'follow');
    assert.ok(Math.abs(engine.elapsed_ms-(frame+91)*1000/30)<1e-6);
    assert.equal(engine.runners[0].visible,false);
    assert.ok(shot.area>0 && !shot.lost && !shot.gl && pixels.ready && !pixels.error);
    assert.equal(pixels.mode,mode);
    const {mix,details,atlasPending,atlasErrors}=pixels.draw;
    assert.deepEqual(atlasErrors,[]);
    assert.equal(details.length,1);
    const d=details[0];
    assert.equal(d.variant,source.revision);
    assert.equal(d.source,source.sourceSHA256['voxels/index.json']);
    assert.equal(d.poseSHA256,source.sourcePoseSHA256[d.pose]);
    assert.equal(d.pose,1+d.step%24);
    assert.equal(mix[d.lod],1);
    const bytes=Buffer.from(shot.png,'base64'),mask=Buffer.from(shot.mask,'base64');
    await fs.writeFile(path.join(folder,tag(frame)+'.png'),bytes);
    await fs.writeFile(path.join(folder,tag(frame)+'-mask.png'),mask);
    samples.push({frame,engine,hashes,travel:pixels.travel[0],draw:d,area:shot.area,
      pngSHA256:sha(bytes),maskSHA256:sha(mask),gl:shot.gl,contextLost:shot.lost,atlasErrors,atlasPending});
    // Complete the real async request in wall time without advancing game time.
    if(atlasPending)await page.evaluate(()=>observer.settle());
    if(frame===-90)await json(path.join(folder,'road.json'),await page.evaluate(()=>observer.road()));
    if(frame%45===0)console.log(key,frame,engine.elapsed_ms.toFixed(2),d.lod,shot.area);
  }
  const assets=[];
  const receipts=await page.evaluate(()=>Promise.all(window.receipts));
  for(const {file,r} of responses){
    const fromDisk=await fs.readFile(path.join(root,'public',file));
    const digest=receipts.find(x=>x.url===r.url())?.hash;
    assert.ok(digest===sha(fromDisk) || (file.endsWith('.gz') && digest===sha(gunzipSync(fromDisk))),file);
    assert.ok(file.startsWith(study+'/'+key+'/') || file.startsWith('s-pixel-lab/'+source.revision+'/assets/'),file);
    assets.push({file,http:r.status(),sha256:sha(fromDisk),responseSHA256:digest});
  }
  for(const f of ['manifest.json','runtime/index.json','runtime/paint.gz','runtime/geometry.gz'])
    assert.ok(assets.some(a=>a.sha256===source.sourceSHA256[f]));
  assert.ok(assets.some(a=>a.sha256===source.directionsSHA256));
  const descriptor=JSON.parse(await fs.readFile(path.join(root,'public',study,key,'directions.json')));
  assert.ok(assets.some(a=>a.sha256===descriptor.indexSHA256));
  for(const bank of new Set(samples.filter(s=>s.draw.card>0).map(s=>s.draw.bank))){
    const files=Object.entries(descriptor.pageSHA256).filter(([f])=>f.startsWith('e'+bank*10+'-'));
    assert.ok(files.length>=2 && files.every(([,h])=>assets.some(a=>a.sha256===h)));
  }
  const labOnly=requests.filter(s=>/\.(obj|mtl)$/.test(s));
  await page.locator('#pause').dispatchEvent('click');
  await page.evaluate(()=>tickRace());
  const before=await page.evaluate(()=>raceSnapshot());
  assert.equal(await page.locator('#trial-mode').inputValue(),mode);
  await page.screenshot({path:path.join(folder,'controls.png'),fullPage:true});
  await page.selectOption('#trial-mode',other);
  await page.waitForFunction(m=>raceSnapshot().pixels.ready && raceSnapshot().pixels.mode===m,other,{polling:100,timeout:60000});
  const after=await page.evaluate(()=>{tickRace();return raceSnapshot();});
  assert.equal(before.elapsed_ms,after.elapsed_ms);
  assert.equal(after.pixels.error,null);
  assert.equal(after.pixels.draw.details[0].variant,sources[other.slice(6)].revision);
  assert.deepEqual(before.runners,after.runners);
  assert.ok(!requests.some(r=>r.includes('/s-form/') || r.endsWith('.glb')));
  assert.deepEqual(errors,[]);
  const raster=await page.evaluate(()=>{const c=document.querySelector('#game');return [c.width,c.height];});
  await page.close();
  const record={key,route,seed,viewport,raster,initial:initial.engine,initialHashes:initial.hashes,
    assets,labOnly,glbRequests:0,errors,pausedSwitch:other,samples};
  await json(path.join(folder,'capture.json'),record);
  return record;
}

const browser=await launch(), pair=[];
try{
  for(const key of ['ik1','ik2']){
    const log=await record(browser,key);
    pair.push(log);
  }
}finally{await browser.close();}
const [a,b]=pair;
assert.deepEqual(a.initial,b.initial);
assert.deepEqual(a.raster,b.raster);
const rows=a.samples.map((s,i)=>{
  const t=b.samples[i];
  assert.deepEqual(s.hashes,t.hashes);
  assert.deepEqual(s.engine,t.engine);
  assert.equal(s.travel,t.travel);
  const {variant,source,poseSHA256,...draw}=s.draw;
  const {variant:v,source:h,poseSHA256:p,...match}=t.draw;
  assert.deepEqual(draw,match);
  assert.equal(s.atlasPending,t.atlasPending);
  const encode=x=>({hashes:x.hashes,poseSHA256:x.draw.poseSHA256,area:x.area,pngSHA256:x.pngSHA256,
    maskSHA256:x.maskSHA256,gl:x.gl,contextLost:x.contextLost,atlasPending:x.atlasPending,atlasErrors:x.atlasErrors});
  return {frame:s.frame,pose:draw.pose-1,travel:s.travel,state:s.engine,draw,ik1:encode(s),ik2:encode(t)};
});
for(const [key,log] of [['ik1',a],['ik2',b]]){
  await fs.copyFile(path.join(cache,key,'controls.png'),path.join(evidence,key+'-controls.png'));
}
const roads=await Promise.all(['ik1','ik2'].map(k=>fs.readFile(path.join(cache,k,'road.json'))));
assert.ok(roads[0].equals(roads[1]));
await fs.writeFile(path.join(evidence,'road.json'),roads[0]);
await json(path.join(evidence,'game.json'),{baseCommit:'5d2d2ab297d26ababc84fd6785c188d66376e64c',
  course:'Ridge Oval',field:'one S',fixedHz:30,seconds:6,frames:180,identical:180,approachIdentical:90,
  versions:pair.map(({samples,...v})=>v),approach:rows.slice(0,90),samples:rows.slice(90)});
console.log('Identical state and LOD selection at all 270 timestamps');
