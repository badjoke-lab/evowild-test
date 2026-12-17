import {launch,base,ready,fixedClock} from '../../../race-integration/browser.mjs';
import {setup} from '../../r4-ik2-lod-hindleg/capture.mjs';
import {writeFile,readFile,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';

const out=new URL('../../../../public/s-pixel-lab/dot001/d-perf-assets/chromium158.json',import.meta.url);
const roots={old:'reference-v4-gait-ik2/assets/runtime',new:'r4-ik2-lod-hindleg/runtime'};
const assets={};
for (const [key,dir] of Object.entries(roots)){
 const get=f=>new URL('../../../../public/s-pixel-lab/'+dir+'/'+f,import.meta.url);
 const index=JSON.parse(await readFile(get('index.json'),'utf8'));
 assets[key]={triangles:index.poses.map(p=>Object.fromEntries(['mid','race','fine'].map(k=>[k,p[k].count/3]))),bytes:Object.fromEntries(await Promise.all(['index.json','geometry.gz'].map(async f=>[f,(await stat(get(f))).size])))};
}
const browser=await launch();
try {
 assert.match(browser.version(),/^158\./);
 const frames=[7,20,45,67,90,91,95,96,97,98,102,112,123,133,156], log=[];
 const {page,errors,route}=await setup(browser,'old');
 await page.evaluate(async url=>(await import(url)).install(),base+'scripts/s-pixel/r4-ik2-lod-hindleg/bench.js');
 const device=await page.evaluate(async()=>{for(let i=0;i<90;i++){tickRace();if(raceSnapshot().pixels.draw.atlasPending)await observer.settle();}return hindBench.init();});
 assert.match(device.gpu,/SwiftShader/);
 let prev=-1;
 for(const f of frames){
  if(f===90){await page.evaluate(n=>tickRace(n),89-prev);prev=89;await page.locator('[data-view="follow"]').dispatchEvent('click');}
  const {samples,proof,state}=await page.evaluate(async ([n,f])=>{tickRace(n);return hindBench.measure(f);},[f-prev,f]);prev=f;
  assert.equal(samples.length,20);assert.ok(proof.old.submitted>0&&proof.new.submitted>0);
  log.push({frame:f,lod:state.pixels.draw.details[0].lod,samples,submitted:{old:proof.old.submitted,new:proof.new.submitted}});
 }
 await page.close();assert.deepEqual(errors,[]);
 const loads=[];
 for(let i=0;i<5;i++) for(const key of (i%2?['new','old']:['old','new'])){
  const context=await browser.newContext();
  const p=await context.newPage();
  await p.addInitScript(fixedClock);
  const err=[];p.on('pageerror',e=>err.push(e.message));p.on('response',r=>{if(r.status()>=400)err.push(r.url());});p.on('requestfailed',r=>err.push(r.url()));
  const cdp=await context.newCDPSession(p);
  for(const mode of ['fresh-context','reload']){
   const t=performance.now();
   if(mode==='reload')await p.reload();else await p.goto(base+route+(key==='new'?'&ik2Lod=hindleg':''));
   await ready(p,true);await p.waitForFunction(()=>document.querySelector('#stage').dataset.sAsset==='loaded',null,{polling:100});
   const readyMs=performance.now()-t;
   const heap=await cdp.send('Runtime.getHeapUsage');
   const files=await p.evaluate(()=>performance.getEntriesByType('resource').filter(x=>x.name.includes('/s-pixel-lab/')).map(x=>({path:new URL(x.name).pathname,transferBytes:x.transferSize,encodedBytes:x.encodedBodySize,durationMs:x.duration})));
   loads.push({trial:i,key,mode,readyMs,jsHeapUsedBytes:heap.usedSize,files});
  }
  await context.close();assert.deepEqual(err,[]);
 }
 const quant=(a,p)=>{a=a.toSorted((a,b)=>a-b);return a[Math.ceil(a.length*p)-1]};
 const stats=(a)=>({n:a.length,median:quant(a,.5),p95:quant(a,.95)});
 const draw=Object.fromEntries(['mid','race','fine'].map(l=>[l,Object.fromEntries(['old','new'].map(k=>[k,stats(log.filter(f=>f.lod===l).flatMap(f=>f.samples.filter(s=>s.key===k).map(s=>s.syncMs)))]))]));
 const startup=Object.fromEntries(['old','new'].map(k=>[k,Object.fromEntries(['fresh-context','reload'].map(m=>[m,Object.fromEntries(['readyMs','jsHeapUsedBytes'].map(q=>[q,stats(loads.filter(x=>x.key===k&&x.mode===m).map(x=>x[q]))]))]))]));
 await writeFile(out,JSON.stringify({version:browser.version(),device,drawMethod:'Paired live game S draws; course restored, sync 1px readback; 2 warmup and 10 measured pairs/frame',startupMethod:'Elapsed host clock includes navigation and readiness polling; JS heap via CDP, excludes GPU and native allocations',draw,startup,assets,log,loads},null,2)+'\n');
 console.log({draw,startup,device});
} finally {await browser.close();}

