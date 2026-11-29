import {RaceRenderer as OldRenderer} from '../v4.1/race-renderer.js';
import {Surface} from './surface.js';
class CandidateRenderer extends OldRenderer {static Surface=Surface;}
const el=id=>document.getElementById(id), renderers=[];
const state={yaw:-45,tilt:13,number:1,layers:128,samples:24,course:false,idle:true,spin:false,playing:false,time:0,zoom:1,mask:false,method:'surface',magnification:1,heroAA:0};
let manual=false,last=0;
const stacks=new WeakMap();
async function json(url){const r=await fetch(url);if(!r.ok)throw Error(`${r.status} ${url}`);return r.json();}
async function stack(r,count){
 let entries=stacks.get(r);if(!entries){entries={};stacks.set(r,entries);}if(entries[count])return entries[count];
 return entries[count]=new Promise((resolve,reject)=>{
  const w=new Worker(new URL(r.candidate?'./sections.js':'../v3/sections.js',import.meta.url));let i=0;
  w.onerror=e=>{w.terminate();reject(Error(e.message));};
  w.onmessage=({data})=>{if(data.error){w.terminate();reject(Error(data.error));return;}r.add(data);if(++i<r.meta.poses.length)w.postMessage({count,pose:i});else{w.terminate();resolve();}};
  w.postMessage({count,pose:0,meta:r.meta});
 });
}
async function ready(){await Promise.all(renderers.map(async r=>{
 if(state.method==='stack')await stack(r,state.layers);
 if(state.method==='lod')await r.sprites.load(Math.round(state.tilt/10));
}));}
function draw(){for(const r of renderers)r.draw(state);el('phase').value=state.idle?'静止':`${Math.floor(state.time/.72*24+1e-6)%24+1} / 24`;}
async function update(){el('loading').textContent='準備中…';await ready();draw();el('loading').textContent='同条件比較 · 旧版の原本と資産は保持';}
el('views').onclick=e=>{if(!e.target.dataset.yaw)return;state.yaw=Number(e.target.dataset.yaw);state.tilt=Number(e.target.dataset.tilt);update();};
el('method').onchange=e=>{const m=e.target.value;state.layers=m==='stack64'?64:128;state.method=m==='stack64'?'stack':['race','mid'].includes(m)?'surface':m;state.level=['race','mid'].includes(m)?m:undefined;update();};
el('zoom').oninput=e=>{state.magnification=Number(e.target.value);update();};
el('idle').onclick=()=>{state.idle=true;state.playing=false;state.time=0;el('play').textContent='走行を再生';draw();};
el('play').onclick=()=>{state.idle=false;state.playing=!state.playing;el('play').textContent=state.playing?'一時停止':'走行を再生';};
el('pose').oninput=e=>{state.idle=false;state.playing=false;state.time=Number(e.target.value)*.72/24;draw();};
for(const c of document.querySelectorAll('canvas')){let drag;c.onpointerdown=e=>{drag=[e.clientX,e.clientY,state.yaw,state.tilt];c.setPointerCapture(e.pointerId);};c.onpointermove=e=>{if(!drag)return;state.yaw=drag[2]+(e.clientX-drag[0])*.4;state.tilt=Math.max(0,Math.min(90,drag[3]-(e.clientY-drag[1])*.3));draw();};c.onlostpointercapture=()=>{drag=null;update();};}
async function boot(){
 for(const candidate of [false,true]){
  const base=new URL(candidate?'./assets/':'../v3/assets/',import.meta.url);
  const meta=await json(new URL('manifest.json',base));
  const descriptor=await json(new URL('directions.json',base));
  const indexURL=new URL(descriptor.index,base),atlas=await json(indexURL);
  for(const a of atlas.angles)for(const f of a.files)for(const k of [0,3])f[k]=new URL(f[k],indexURL).href;
  const r=new (candidate?CandidateRenderer:OldRenderer)(el(candidate?'candidate':'old'),meta,atlas,()=>draw());r.candidate=candidate;
  await r.surface.load();renderers.push(r);
 }
 window.sculptLab={state,renderers,ready,draw,stack,manual:v=>{manual=v;last=0;}};
 await update();new ResizeObserver(()=>draw()).observe(el('old'));
 function tick(now){if(!manual&&state.playing&&renderers[1].meta.poses.length===25){if(last)state.time+=(now-last)/1000;draw();}last=now;requestAnimationFrame(tick);}requestAnimationFrame(tick);
}
boot().catch(e=>{el('loading').textContent=e.message;console.error(e);});
