// Replay the frozen one-S trial and compare each snapshot with the previous
// recording, including ticks before the 180-frame Race / Follow window.
import {launch,base,root,ready,fixedClock} from '../../../race-integration/browser.mjs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const baseline=path.join(root,'public/s-pixel-lab/r4-ik2-lod-hindleg');
const out=path.join(root,'public/s-pixel-lab/dot001/a-lod-regression');
export const cache=process.env.HIND_CACHE||'/tmp/ik2-hindleg';
const prev=path.join(baseline,'../r4-ik2-ridge-one/evidence');
const game=JSON.parse(await fs.readFile(path.join(prev,'game.json')));
const ik=game.versions.find(v=>v.key==='ik2');
const sha=b=>createHash('sha256').update(b).digest('hex');
const records=game.approach.concat(game.samples);
const json=(file,data)=>fs.writeFile(file,JSON.stringify(data,null,1)+'\n');

export async function setup(browser,key){
  assert.ok(['old','new'].includes(key));
  const page=await browser.newPage({viewport:ik.viewport,deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  page.on('requestfailed',r=>errors.push(r.url()));
  await page.addInitScript(fixedClock);
  await page.addInitScript(seed=>{
    let state=seed>>>0;
    Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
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
  },ik.seed);
  const route=ik.route+(key==='new'?'&ik2Lod=hindleg':'');
  await page.goto(base+route);
  await ready(page,true);
  await page.waitForFunction(()=>document.querySelector('#stage').dataset.sAsset==='loaded',null,{polling:100});
  await page.evaluate(async url=>(await import(url)).observe(),base+'scripts/s-pixel/r4-ik2-ridge-one/observe.js');
  const {pixels,...initial}=await page.evaluate(()=>raceSnapshot());
  assertHistorical(initial,ik.initial,'initial');
  assert.equal(pixels.mode,'pixel-ik2');
  return {page,errors,route};
}

function assertHistorical(actual, expected, label='reference') {
 if(typeof actual==='number' && typeof expected==='number') {
  assert.ok(Math.abs(actual-expected)<=1e-12*Math.max(1,Math.abs(expected)),label);
 } else if(actual && expected && typeof actual==='object' && typeof expected==='object') {
  assert.deepEqual(Object.keys(actual),Object.keys(expected),label);
  for(const k of Object.keys(actual)) assertHistorical(actual[k],expected[k],label+'.'+k);
 } else assert.equal(actual,expected,label);
}
async function record(browser,key){
  const {page,errors,route}=await setup(browser,key);
  const folder=path.join(cache,key);
  await fs.mkdir(folder,{recursive:true});
  const ticks=[];
  for(const ref of records){
    const f=ref.frame;
    if(f===90)await page.locator('[data-view="follow"]').dispatchEvent('click');
    const result=await page.evaluate(()=>{
      tickRace();
      const c=document.getElementById('game'), gl=c.getContext('webgl2');
      return {state:raceSnapshot(),png:c.toDataURL().split(',')[1],...observer.mask(),
        gl:gl.getError(),lost:gl.isContextLost()};
    });
    const {pixels,...engine}=result.state;
    assertHistorical(engine,ref.state,'engine frame '+f);
    assertHistorical(pixels.travel[0],ref.travel,'travel frame '+f);
    assert.ok(!result.lost && !result.gl && !pixels.error && pixels.ready && result.area>0);
    const {details,atlasPending,atlasErrors}=pixels.draw;
    assert.deepEqual(atlasErrors,[]);
    assert.equal(details.length,1);
    const {variant,source,poseSHA256,...draw}=details[0];
    assert.equal(variant,'reference-v4-gait-ik2');
    assert.equal(poseSHA256,ref.ik2.poseSHA256);
    assertHistorical(draw,ref.draw,'draw frame '+f);
    assert.equal(atlasPending,ref.ik2.atlasPending);
    const png=Buffer.from(result.png,'base64'),mask=Buffer.from(result.mask,'base64');
    const pngSHA256=sha(png),maskSHA256=sha(mask);
    // Chromium 156 PNG hashes are not a criterion in Chromium 158.
    await fs.writeFile(path.join(folder,f+'.png'),png);
    await fs.writeFile(path.join(folder,f+'-mask.png'),mask);
    const engineSHA256=sha(JSON.stringify(engine));
    // Same-browser comparison below still requires identical engine SHA.
    ticks.push({frame:f,pose:ref.pose,game_ms:engine.elapsed_ms,view:engine.view,lod:draw.lod,
      engineSHA256,drawSHA256:sha(JSON.stringify(draw)),poseSHA256,area:result.area,pngSHA256,maskSHA256,gl:result.gl});
    if(atlasPending)await page.evaluate(()=>observer.settle());
    if(f%60===0)console.log(key,f,draw.lod);
  }
  const assets=[];
  for(const {url,hash} of await page.evaluate(()=>Promise.all(receipts))){
    const file=new URL(url).pathname.slice(new URL(base).pathname.length);
    const bytes=await fs.readFile(path.join(root,'public',file));
    assert.ok(sha(bytes)===hash || (file.endsWith('.gz')&&sha(gunzipSync(bytes))===hash));
    assets.push({file,sha256:sha(bytes),responseSHA256:hash});
  }
  const files=ik.assets.map(a=>key==='new'?a.file.replace(
    'reference-v4-gait-ik2/assets/runtime/geometry.gz','r4-ik2-lod-hindleg/runtime/geometry.gz').replace(
    'reference-v4-gait-ik2/assets/runtime/index.json','r4-ik2-lod-hindleg/runtime/index.json'):a.file);
  assert.deepEqual(assets.map(a=>a.file).sort(),files.sort());
  assert.deepEqual(errors,[]);
  await page.close();
  await json(path.join(folder,'log.json'),{key,route,assets,errors,ticks});
}

async function run(){
  const browser=await launch();
  try{
    for(const k of (process.argv.length>2?process.argv.slice(2):['old','new']))await record(browser,k);
  }finally{await browser.close();}
  if(process.argv.at(-1)==='old')return;
  const pair=await Promise.all(['old','new'].map(async k=>JSON.parse(await fs.readFile(path.join(cache,k,'log.json')))));
  for(const [i,t] of pair[0].ticks.entries()){
    const b=pair[1].ticks[i];
    for(const key of ['frame','engineSHA256','drawSHA256','poseSHA256'])assert.equal(t[key],b[key]);
  }
  await json(path.join(out,'replay-158.json'),{baseCommit:'134a7307dcd13c1f159c050a718193b6da6cbcfa',historicalReferenceCommit:'6df4dd964556b65a5bd96838d50a0c7804202010',
    referenceSHA256:sha(await fs.readFile(path.join(prev,'game.json'))),seed:ik.seed,raster:ik.raster,
    fixedHz:30,identical:180,identicalApproach:90,pair});
}
if(process.argv[1]===new URL(import.meta.url).pathname)await run();
