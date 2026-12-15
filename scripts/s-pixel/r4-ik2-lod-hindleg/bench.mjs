import {launch,base} from '../../race-integration/browser.mjs';
import {setup,out} from './capture.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';

const run=JSON.parse(await fs.readFile(path.join(out,'evidence/run.json')));
const frames=[7,20,45,67,90,91,95,96,97,98,102,112,123,133,156];
const browser=await launch();
try{
  const {page,errors}=await setup(browser,'old');
  await page.evaluate(async url=>(await import(url)).install(),base+'scripts/s-pixel/r4-ik2-lod-hindleg/bench.js');
  const device=await page.evaluate(async()=>{
    for(let i=0;i<90;i++){
      tickRace();
      if(raceSnapshot().pixels.draw.atlasPending)await observer.settle();
    }
    return hindBench.init();
  });
  const log=[];
  let prev=-1;
  for(const f of frames){
    if(f===90){
      await page.evaluate(n=>tickRace(n),89-prev);
      prev=89;
      await page.locator('[data-view="follow"]').dispatchEvent('click');
    }
    const {samples,proof,state}=await page.evaluate(async ([n,f])=>{
      tickRace(n);
      return hindBench.measure(f);
    },[f-prev,f]);
    prev=f;
    const {pixels,...engine}=state;
    const submitted={};
    for(const {key,ticks} of run.pair){
      assert.equal(createHash('sha256').update(JSON.stringify(engine)).digest('hex'),ticks[90+f].engineSHA256);
      const hash=createHash('sha256').update(Buffer.from(proof[key].png,'base64')).digest('hex');
      assert.equal(hash,ticks[90+f].pngSHA256);
      submitted[key]=proof[key].submitted;
      assert.ok(submitted[key]>0);
    }
    const d=pixels.draw.details[0];
    log.push({frame:f,lod:d.lod,pose:d.pose-1,submitted,samples});
    console.log(f,d.lod,submitted);
  }
  await page.close();
  assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(out,'evidence/timing.json'),JSON.stringify({device,
    method:'Interleaved warm pixel pass + 1x1 readback, native performance clock, course restored before each pass',
    warmupPairs:2,measuredPairsPerFrame:10,log},null,1)+'\n');
}finally{await browser.close();}
