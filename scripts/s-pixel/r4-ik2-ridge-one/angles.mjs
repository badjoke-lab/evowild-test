// Replay the same timestamps with a separate observer. The primary film uses
// only the native Race and Follow passes and never imports these views.
import {launch,base,root,ready,fixedClock} from '../../race-integration/browser.mjs';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const out=path.join(root,'public/s-pixel-lab/r4-ik2-ridge-one/evidence');
const cache=process.env.RIDGE_ONE_CACHE||'/tmp/evowild-ik-ridge-one';
const game=JSON.parse(await fs.readFile(path.join(out,'game.json')));
const shots=[];
const lodTest=process.argv.includes('--lod');
const first=game.samples.findIndex(s=>s.frame>=115 && s.pose===16);
assert.ok(first>=115);
const end=game.samples.findIndex(s=>s.frame>first && s.pose===20);
assert.ok(end>first);
const targets=lodTest?[7,9,13,19,20,67,90,91,95,96,97,98,101,102,112,133,156].map(i=>game.samples[i])
  :game.samples.slice(first,end+1);
if(!lodTest)assert.deepEqual([...new Set(targets.map(s=>s.pose))],[16,17,18,19,20]);
const browser=await launch();
try{
  for(const {key,route,viewport,seed} of game.versions){
    const p=await browser.newPage({viewport,deviceScaleFactor:1});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await p.addInitScript(fixedClock);
    await p.addInitScript(seed=>{
      let state=seed>>>0;
      Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
    },seed);
    await p.goto(base+route);
    await ready(p,true);
    await p.waitForFunction(()=>document.querySelector('#stage').dataset.sAsset==='loaded',null,{polling:100});
    await p.evaluate(async url=>(await import(url)).observe(),base+'scripts/s-pixel/r4-ik2-ridge-one/observe.js');
    await p.evaluate(async()=>{
      for(let i=0;i<90;i++){
        tickRace();
        if(raceSnapshot().pixels.draw.atlasPending)await observer.settle();
      }
    });
    let prev=-1;
    for(const row of targets){
      if(prev<90 && row.frame>=90){
        await p.evaluate(n=>tickRace(n),89-prev);
        prev=89;
        await p.locator('[data-view="follow"]').dispatchEvent('click');
      }
      const {before,after,images}=await p.evaluate(async ([n,lod])=>{
        tickRace(n);
        const before=raceSnapshot(),images=lod?await observer.detailTest():await observer.angles();
        return {before,after:raceSnapshot(),images};
      },[row.frame-prev,lodTest]);
      prev=row.frame;
      const {pixels,...state}=before;
      assert.deepEqual(before,after);
      assert.deepEqual(state,row.state);
      assert.equal(pixels.travel[0],row.travel);
      if(lodTest){
        assert.equal(pixels.draw.details[0].poseSHA256,row[key].poseSHA256);
        for(const {pass,gl,png,mask,area} of images){
          assert.equal(gl,0);
          const data=Buffer.from(png,'base64'),alpha=Buffer.from(mask,'base64');
          const sha256=createHash('sha256').update(data).digest('hex');
          const maskSHA256=createHash('sha256').update(alpha).digest('hex');
          if(pass==='native'){
            assert.equal(sha256,row[key].pngSHA256);
            assert.equal(maskSHA256,row[key].maskSHA256);
          }
          const file=path.join(cache,key,'test-'+row.frame+'-'+pass);
          await fs.writeFile(file+'.png',data);
          await fs.writeFile(file+'-mask.png',alpha);
          shots.push({key,frame:row.frame,pose:row.pose,level:row.draw.level,pass,area,gl,sha256,maskSHA256});
        }
        continue;
      }
      for(const {png,angle,detail,eye,gl} of images){
        assert.equal(gl,0);
        assert.equal(detail.pose-1,row.pose);
        assert.equal(detail.fraction,row.draw.fraction);
        assert.equal(detail.poseSHA256,row[key].poseSHA256);
        assert.deepEqual(detail.base,row.draw.base);
        const data=Buffer.from(png,'base64');
        const file='observer-'+row.frame+'-'+angle+'.png';
        await fs.writeFile(path.join(cache,key,file),data);
        shots.push({key,frame:row.frame,game_ms:state.elapsed_ms,pose:row.pose,angle,eye,detail,gl,
          sha256:createHash('sha256').update(data).digest('hex')});
      }
    }
    assert.deepEqual(errors,[]);
    await p.close();
    console.log(key,targets.length);
  }
}finally{await browser.close();}
if(lodTest){
  await fs.writeFile(path.join(out,'detail-test.json'),JSON.stringify(shots,null,1)+'\n');
  process.exit(0);
}
for(const a of shots.filter(s=>s.key==='ik1')){
  const b=shots.find(s=>s.key==='ik2' && s.frame===a.frame && s.angle===a.angle);
  assert.deepEqual(a.detail.vp,b.detail.vp);
  assert.deepEqual(a.eye,b.eye);
}
await fs.writeFile(path.join(out,'observer.json'),JSON.stringify({first,end,anglesFromNose:[0,45,90],shots},null,1)+'\n');
