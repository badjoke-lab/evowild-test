import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const dir='public/s-pixel-lab/dot001/c-ground';
const read=n=>JSON.parse(fs.readFileSync(dir+'/'+n,'utf8'));
const norm=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const old=read('replay.json'), reverse=read('reverse-winding.json');
const samples=[];
for(const {field,pair} of old){
 const [base,back]=pair, rev=reverse.find(x=>x.field===field).pair[0];
 for (const i of base.frames.keys()){
  const [a,b,c]=[base,back,rev].map(q=>q.frames[i]);
  assert.deepEqual(a.state,b.state);assert.deepEqual(a.state,c.state);
  assert.deepEqual([a.gl,b.gl,c.gl],[0,0,0]);assert.equal(a.projection.side,0);assert.equal(b.projection.side,1);assert.equal(c.projection.side,0);
  assert.deepEqual(a.projection.runners,b.projection.runners);assert.deepEqual(a.projection.runners,c.projection.runners);
  const byMorph={};
  for(const [j,{ground,road,soleReference}] of a.projection.runners.entries()){
   const morph=a.state.runners[j].morph; const x=byMorph[morph]??={count:0,pxToGreen:[],pxToRoad:[]};
   x.count++;x.pxToGreen.push(norm(ground,soleReference));x.pxToRoad.push(norm(road,soleReference));
  }
  samples.push({field,frame:a.frame,view:a.state.view,byMorph,drawErrors:[a.gl,b.gl,c.gl],images:[a,b,c].map(x=>({file:x.image,sha256:crypto.createHash('sha256').update(fs.readFileSync(dir+'/'+x.image)).digest('hex')})),errors:[base.errors,back.errors,rev.errors]});
 }
}
console.log(JSON.stringify({browser:'HeadlessChrome 158.0.8127.0 + ANGLE SwiftShader',base:'134a7307dcd13c1f159c050a718193b6da6cbcfa',method:'Nominal sole-vs-plane projections at runner world X/Z, not segmented real foot gaps.',samples},null,2));
