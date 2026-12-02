import {RaceRenderer as Existing} from '../v4.1/race-renderer.js';
import {Surface as R1Surface} from '../reference-v1/surface.js';
import {Surface as R4Surface} from './surface.js';
class R1Renderer extends Existing {static Surface=R1Surface;}
class R4Renderer extends Existing {static Surface=R4Surface;}
const el=id=>document.getElementById(id),renderers=[],stacks=new WeakMap();
const state={yaw:-45,tilt:13,number:1,layers:128,samples:24,course:false,idle:true,playing:false,time:0,zoom:1,mask:false,method:'surface',magnification:1,heroAA:0};
let manual=false,last=0,busy=false;
const pose=()=>state.idle?0:1+Math.floor(state.time/.72*24+1e-6)%24;
async function stack(r,count,p){
 let entries=stacks.get(r);if(!entries){entries={};stacks.set(r,entries);}const key=count+'/'+p;if(entries[key])return entries[key];
 return entries[key]=new Promise((resolve,reject)=>{
  const w=new Worker(new URL(`../${r.version}/sections.js`,import.meta.url));
  w.onerror=e=>{w.terminate();reject(Error(e.message));};w.onmessage=({data})=>{w.terminate();if(data.error)reject(Error(data.error));else{r.add(data);resolve();}};
  w.postMessage({count,pose:p,meta:r.meta});
 });
}
async function ready(){if(state.method==='stack')await Promise.all(renderers.map(r=>stack(r,state.layers,pose())));}
function draw(){for(const r of renderers)r.draw(state);el('phase').value=state.idle?'静止':`${String(pose()-1).padStart(2,'0')} / 23`;el('pose').value=Math.max(0,pose()-1);}
async function update(){el('loading').textContent='準備中…';await ready();draw();el('loading').textContent='24姿勢 · 周期0.72秒 · 同じカメラ・倍率・ピクセル描画';}
function pause(){state.playing=false;el('play').textContent='走行を再生';}
el('views').onclick=e=>{if(!e.target.dataset.yaw)return;state.yaw=Number(e.target.dataset.yaw);state.tilt=Number(e.target.dataset.tilt);update();};
el('method').onchange=e=>{pause();state.layers=e.target.value==='stack64'?64:128;state.method=e.target.value==='surface'?'surface':'stack';update();};
el('zoom').oninput=e=>{state.magnification=Number(e.target.value);update();};
el('play').onclick=()=>{state.idle=false;state.playing=!state.playing;el('play').textContent=state.playing?'一時停止':'走行を再生';last=0;update();};
el('idle').onclick=()=>{pause();state.idle=true;state.time=0;update();};
el('pose').oninput=e=>{pause();state.idle=false;state.time=(Number(e.target.value)+.01)*.72/24;update();};
for(const c of document.querySelectorAll('canvas')){let drag;c.onpointerdown=e=>{drag=[e.clientX,e.clientY,state.yaw,state.tilt];c.setPointerCapture(e.pointerId);};c.onpointermove=e=>{if(!drag)return;state.yaw=drag[2]+(e.clientX-drag[0])*.4;state.tilt=Math.max(0,Math.min(90,drag[3]-(e.clientY-drag[1])*.3));draw();};c.onlostpointercapture=()=>{drag=null;update();};}
async function boot(){
 for(const [version,Type,id] of [['reference-v1',R1Renderer,'r1'],['reference-v4-gait',R4Renderer,'r4']]){
  const req=await fetch(new URL(`../${version}/assets/manifest.json`,import.meta.url));if(!req.ok)throw Error(`manifest ${req.status}`);
  const meta=await req.json();if(meta.frames!==24||meta.poses.length!==25)throw Error('24走行姿勢が必要です');
  const r=new Type(el(id),meta,{directions:48,angles:[]},draw);r.version=version;await r.surface.load();renderers.push(r);
 }
 window.gaitLab={state,renderers,ready,draw,pose,manual:v=>{manual=v;last=0;}};await update();new ResizeObserver(draw).observe(el('r1'));
 async function tick(now){
  if(!manual&&state.playing&&!busy){busy=true;if(last)state.time=(state.time+(now-last)/1000*Number(el('speed').value))%.72;last=now;await ready();draw();busy=false;}else if(!state.playing)last=0;
  requestAnimationFrame(tick);
 }requestAnimationFrame(tick);
}
boot().catch(e=>{el('loading').textContent=e.message;console.error(e);});
