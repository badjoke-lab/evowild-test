import {RaceRenderer} from '../v4.1/race-renderer.js';
import {Surface as R1} from '../reference-v1/surface.js';
import {Surface as Previous} from '../reference-v4-gait/surface.js';
import {Surface as Candidate} from './surface.js';

const el = id => document.getElementById(id);
const cameras = {side:[0,0],front:[-90,0],rear:[90,0],quarter:[-45,13]};
const state = {yaw:0,tilt:0,number:1,layers:128,samples:24,course:false,idle:false,
  playing:false,time:0,zoom:1,mask:false,method:'surface',magnification:1,heroAA:0};
const models = {};
let report, frame = 8, revision = 0, last = 0, elapsed = 0;
const visible = () => [models[el('base').value],models.ik];
const tag = f => String(f).padStart(2,'0');

async function load(id,version,Surface,canvas) {
  class Single extends RaceRenderer {
    static Surface = Surface;
    drawActors(s,view,use) {
      this.actual = [...view.groups.keys()];
      return super.drawActors(s,view,use);
    }
  }
  const res = await fetch(new URL('../'+version+'/assets/manifest.json',import.meta.url));
  if(!res.ok) throw Error(version+' '+res.status);
  const meta = await res.json();
  if(meta.frames!==24 || meta.period!==.72 || meta.poses.length!==25) throw Error('姿勢索引が一致しません');
  const r = new Single(canvas,meta,{directions:48,angles:[]},()=>{});
  r.version=version;
  r.loaded=new Map();
  await r.surface.load();
  models[id]=r;
}
function stack(r,count,pose) {
  const key = count+'/'+pose;
  if (!r.loaded.has(key)) r.loaded.set(key,new Promise((resolve,reject)=>{
    const w=new Worker(new URL('../'+r.version+'/sections.js',import.meta.url));
    w.onerror=e=>{w.terminate();reject(Error(e.message));};
    w.onmessage=({data})=>{w.terminate();if(data.error)reject(Error(data.error));else{r.add(data);resolve();}};
    w.postMessage({count,pose,meta:r.meta});
  }));
  return r.loaded.get(key);
}
async function show(f) {
  const seq=++revision;
  frame=(f+24)%24;
  const pair=visible();
  if(state.method==='stack') {
    el('status').textContent='断面を読み込んでいます…';
    await Promise.all(pair.map(r=>stack(r,state.layers,frame+1)));
    if(seq!==revision)return;
  }
  state.time=(frame+.01)*.72/24;
  for(const r of pair)r.draw(state);
  el('pose').value=frame;
  el('phase').value=tag(frame)+' / 23';
  const row=report.poses[frame];
  el('facts').textContent='最大骨長比　'+row.beforeMax.toFixed(3)+'倍 → '+row.afterMax.toFixed(3)+'倍　　接地指定と足裏の不一致　'+row.beforeMismatch+'件 → '+row.afterMismatch+'件';
  el('status').textContent='周期 0.72秒　·　ドラッグで両方の視点を変更　·　独立実験';
  for(const b of document.querySelectorAll('[data-f]')) b.classList.toggle('active',Number(b.dataset.f)===frame);
  for(const b of document.querySelectorAll('[data-view]')) {
    const [yaw,tilt]=cameras[b.dataset.view];
    b.classList.toggle('active',yaw===state.yaw && tilt===state.tilt);
  }
}
function pause() {
  state.playing=false;
  el('play').textContent='再生';
  last=elapsed=0;
}
function seek(f) {pause();return show(f);}
async function tick(now) {
  if(state.playing) {
    if(last)elapsed+=(now-last)*Number(el('speed').value);
    last=now;
    const steps=Math.floor(elapsed/30);
    if(steps) {
      elapsed-=steps*30;
      await show(frame+(state.method==='stack'?1:steps));
    }
  }
  requestAnimationFrame(tick);
}
function switchBase() {
  const left=visible()[0];
  el('baseline').textContent=left===models.prev?'R4　前回':'R1　既存24姿勢';
  for(const r of [models.r1,models.prev])r.canvas.hidden=r!==left;
  return show(frame);
}
async function init() {
  const extra=document.createElement('canvas');
  extra.id='r1';extra.hidden=true;
  el('a').after(extra);
  report=await (await fetch('./evidence/validation.json')).json();
  await Promise.all([load('prev','reference-v4-gait',Previous,el('a')),
    load('r1','reference-v1',R1,extra),load('ik','reference-v4-gait-ik',Candidate,el('b'))]);
  el('base').onchange=switchBase;
  el('views').onclick=e=>{
    const cam=cameras[e.target.dataset.view];
    if(cam){[state.yaw,state.tilt]=cam;show(frame);}
  };
  el('pose').oninput=e=>seek(Number(e.target.value));
  el('jump').onclick=e=>{if(e.target.dataset.f!==undefined)seek(Number(e.target.dataset.f));};
  el('prev').onclick=()=>seek(frame-1);
  el('next').onclick=()=>seek(frame+1);
  el('play').onclick=()=>{
    if(state.playing)pause();
    else{state.playing=true;el('play').textContent='一時停止';}
  };
  el('method').onchange=e=>{
    pause();
    state.method=e.target.value==='surface'?'surface':'stack';
    state.layers=e.target.value==='64'?64:128;
    show(frame);
  };
  for(const c of document.querySelectorAll('canvas')){
    let drag;
    c.onpointerdown=e=>{drag=[e.clientX,e.clientY,state.yaw,state.tilt];c.setPointerCapture(e.pointerId);};
    c.onpointermove=e=>{
      if(!drag)return;
      state.yaw=drag[2]+(e.clientX-drag[0])*.4;
      state.tilt=Math.max(0,Math.min(90,drag[3]-(e.clientY-drag[1])*.3));
      show(frame);
    };
    c.onlostpointercapture=()=>{drag=null;};
  }
  const initial = Number(new URLSearchParams(location.search).get('pose') ?? 8);
  await show(Number.isInteger(initial) && initial>=0 && initial<24 ? initial : 8);
  window.ikLab={models,state,seek,visible,switchBase,cameras};
  new ResizeObserver(()=>show(frame)).observe(el('b'));
  requestAnimationFrame(tick);
}
init().catch(e=>{el('status').textContent=e.message;console.error(e);});
