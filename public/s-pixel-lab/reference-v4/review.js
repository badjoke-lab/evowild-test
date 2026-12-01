import {RaceRenderer as ExistingPixelRenderer} from '../v4.1/race-renderer.js';
import {Surface as R1Surface} from '../reference-v1/surface.js';
import {Surface as R2Surface} from '../reference-v2/surface.js';
import {Surface as R3Surface} from '../reference-v3/surface.js';
import {Surface as R4Surface} from './surface.js';
class R1Renderer extends ExistingPixelRenderer {static Surface=R1Surface;}
class R2Renderer extends ExistingPixelRenderer {static Surface=R2Surface;}
class R3Renderer extends ExistingPixelRenderer {static Surface=R3Surface;}
class R4Renderer extends ExistingPixelRenderer {static Surface=R4Surface;}
const el=id=>document.getElementById(id),renderers=[],stacks=new WeakMap();
const state={yaw:-45,tilt:13,number:1,layers:128,samples:24,course:false,idle:true,spin:false,time:0,zoom:1,mask:false,method:'surface',magnification:1,heroAA:0};
async function json(url){const r=await fetch(url);if(!r.ok)throw Error(`${r.status} ${url}`);return r.json();}
async function stack(r,count){
 let entries=stacks.get(r);if(!entries){entries={};stacks.set(r,entries);}if(entries[count])return entries[count];
 return entries[count]=new Promise((resolve,reject)=>{
  const w=new Worker(new URL(`../${r.version}/sections.js`,import.meta.url));
  w.onerror=e=>{w.terminate();reject(Error(e.message));};
  w.onmessage=({data})=>{w.terminate();if(data.error)reject(Error(data.error));else{r.add(data);resolve();}};
  w.postMessage({count,pose:0,meta:r.meta});
 });
}
async function ready(){if(state.method==='stack')await Promise.all(renderers.map(r=>stack(r,state.layers)));}
function draw(){for(const r of renderers)r.draw(state);}
async function update(){el('loading').textContent='準備中…';await ready();draw();el('loading').textContent='静止1体 · 同じカメラ・倍率・ピクセルシェーダー';}
el('views').onclick=e=>{if(!e.target.dataset.yaw)return;state.yaw=Number(e.target.dataset.yaw);state.tilt=Number(e.target.dataset.tilt);update();};
el('method').onchange=e=>{state.layers=e.target.value==='stack64'?64:128;state.method=e.target.value==='surface'?'surface':'stack';update();};
el('zoom').oninput=e=>{state.magnification=Number(e.target.value);update();};
for(const c of document.querySelectorAll('canvas')){let drag;c.onpointerdown=e=>{drag=[e.clientX,e.clientY,state.yaw,state.tilt];c.setPointerCapture(e.pointerId);};c.onpointermove=e=>{if(!drag)return;state.yaw=drag[2]+(e.clientX-drag[0])*.4;state.tilt=Math.max(0,Math.min(90,drag[3]-(e.clientY-drag[1])*.3));draw();};c.onlostpointercapture=()=>{drag=null;update();};}
async function boot(){
 for(const [version,Type,id] of [['reference-v1',R1Renderer,'r1'],['reference-v2',R2Renderer,'r2'],['reference-v3',R3Renderer,'r3'],['reference-v4',R4Renderer,'r4']]){
  const base=new URL(`../${version}/assets/`,import.meta.url);
  const meta=await json(new URL('manifest.json',base));
  // Static surface/section modes never request or draw a sprite atlas.
  const r=new Type(el(id),meta,{directions:48,angles:[]},draw);r.version=version;
  await r.surface.load();renderers.push(r);
 }
 window.sculptLab={state,renderers,ready,draw};await update();new ResizeObserver(draw).observe(el('r1'));
}
boot().catch(e=>{el('loading').textContent=e.message;console.error(e);});
