// Auxiliary views for reference only. Never supply a fine override to the
// primary before/after movie or the timing comparison.
import {launch} from '../../race-integration/browser.mjs';
import {setup,cache,out} from './capture.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';

const run=JSON.parse(await fs.readFile(path.join(out,'evidence/run.json')));
const folder=path.join(cache,'fine');
await fs.mkdir(folder,{recursive:true});
const browser=await launch();
const log=[];
try{
  const {page,errors}=await setup(browser,'old');
  await page.evaluate(async()=>{
    for(let i=0;i<90;i++){
      tickRace();
      if(raceSnapshot().pixels.draw.atlasPending)await observer.settle();
    }
  });
  for(let f=0;f<102;f++){
    if(f===90)await page.locator('[data-view="follow"]').dispatchEvent('click');
    const {state,after,images}=await page.evaluate(async()=>{
      tickRace();
      const state=raceSnapshot(),images=await observer.detailTest();
      return {state,images,after:raceSnapshot()};
    });
    assert.deepEqual(state,after);
    const {pixels,...engine}=state;
    const old=run.pair[0].ticks[f+90];
    assert.equal(createHash('sha256').update(JSON.stringify(engine)).digest('hex'),old.engineSHA256);
    for(const {pass,png,mask,gl} of images){
      assert.equal(gl,0);
      const b=Buffer.from(png,'base64'),m=Buffer.from(mask,'base64');
      const pngSHA256=createHash('sha256').update(b).digest('hex');
      const maskSHA256=createHash('sha256').update(m).digest('hex');
      if(pass==='fine'){
        await fs.writeFile(path.join(folder,f+'.png'),b);
        await fs.writeFile(path.join(folder,f+'-mask.png'),m);
        log.push({frame:f,pngSHA256,maskSHA256});
      }else{
        assert.equal(pngSHA256,old.pngSHA256);
        assert.equal(maskSHA256,old.maskSHA256);
      }
    }
    if(f%25===0)console.log(f);
  }
  await page.close();
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
await fs.writeFile(path.join(out,'evidence/diagnostic.json'),JSON.stringify(log,null,1)+'\n');
