import {RaceRenderer} from '../../v4.1/race-renderer.js';
import {course} from '../../renderer.js';
const views={side:[0,0],front:[-90,0],quarter:[-45,13]};
const qs=new URLSearchParams(location.search), captureMode=qs.has('capture');
const models=new Map();
const status=document.querySelector('#status');
const names={side:'側面',front:'正面',quarter:'斜め45°'};
class Single extends RaceRenderer{
 drawFloor(s,frame,use){
  if(s.fixedCamera&&!this.anchor){const [x,z]=course(3690+this.meta.stride);this.anchor=[x,frame.aim[1],z]}
  return super.drawFloor(s,frame,this.wrap(s,use));
 }
 wrap(s,use){
  return p=>{use(p);if(s.fixedCamera&&p.u.uTarget&&this.anchor)this.gl.uniform3fv(p.u.uTarget,this.anchor)};
 }
 draw(s){
  // The inherited shadow pass has no override hook; pin its view too.
  if(!s.fixedCamera)return super.draw(s);
  const gl=this.gl, fn=gl.uniform3fv;
  gl.uniform3fv=(loc,value,...args)=>fn.call(gl,loc,loc===this.shadow.u.uTarget&&this.anchor?this.anchor:value,...args);
  try{return super.draw(s)}finally{gl.uniform3fv=fn}
 }
 drawActors(s,frame,use){
  this.actual=[...frame.groups.keys()];this.world=[...frame.groups.values()][0]?.slice(0,2);
  return super.drawActors(s,frame,this.wrap(s,use));
 }
}
async function model(id,url){
 const root=new URL(url,import.meta.url);
 const res=await fetch(new URL('assets/manifest.json',root));
 if(!res.ok)throw Error('manifest: '+res.status);
 const info=await res.json();
 if(info.frames!==24)throw Error('予期しない姿勢数 '+info.frames);
 const r=new Single(document.getElementById(id),info,{directions:48,angles:[]},()=>{});
 r.fixedRaster={width:448,height:320};r.stackRoot=root;r.loaded=new Map();
 models.set(id,r);return r;
}
async function load(r,pose){
 if(!r.loaded.has(pose))r.loaded.set(pose,new Promise((ok,fail)=>{
  const w=new Worker(new URL('sections.js',r.stackRoot));
  w.onerror=e=>{w.terminate();fail(Error(e.message))};
  w.onmessage=({data})=>{w.terminate();if(data.error)fail(Error(data.error));else{r.add(data);ok()}};
  w.postMessage({count:128,pose,meta:r.meta});
 }));
 return r.loaded.get(pose);
}
let view='side', playing=true, slow=false, phaseT=0, prev=null;
const g3=await model('new','./');
if(captureMode){
 await model('old','../../reference-v4-gait-ik2/');
 await model('second','../../dot002/b-horse-gait/');
}
async function draw(r,t,name,course,png=false){
 const p=((Math.floor(t/r.meta.period*24+1e-6)%24)+24)%24+1;
 await load(r,p);
 const [yaw,stageTilt]=views[name],tilt=course?Math.max(11,stageTilt):stageTilt;
 const fixedCamera=course;
 const state={yaw,tilt,number:1,layers:128,samples:24,course,idle:false,time:t,zoom:course?1.80:1,
   fixedCamera,mask:false,method:'stack',magnification:1,heroAA:0};
 const triangles=r.draw(state);
 return {pose:p,world:r.world,anchor:r.anchor,actual:r.actual,triangles,gl:r.gl.getError(),
   ...(png?{png:r.canvas.toDataURL().split(',')[1]}:{})};
}
window.gallopDemo={
 async frame(f,name){return Promise.all(['old','second','new'].map(id=>draw(models.get(id),(f+.01)*.72/24,name,false,true)))},
 async progress(t,name='side'){return draw(g3,t,name,true,true)},
};
if(!captureMode){
 // Preload run keys so the clock and phases never wait on asset loads during playback.
 for(let k=1;k<=24;k+=4)await Promise.all([k,k+1,k+2,k+3].map(v=>load(g3,v)));
 const range=1.44;
 for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>view=b.dataset.view;
 document.querySelector('#pause').onclick=e=>{playing=!playing;prev=null;e.target.textContent=playing?'一時停止':'再開'};
 document.querySelector('#pace').onclick=e=>{slow=!slow;e.target.textContent=slow?'設計速度へ':'スロー';prev=null};
 document.querySelector('#reset').onclick=()=>{phaseT=0;prev=null};
 const loop=async now=>{
  if(playing&&prev!==null)phaseT=(phaseT+Math.min(.06,(now-prev)/1000)*(slow?.4:1))%range;
  prev=now;
  const d=await draw(g3,phaseT,view,true);
  status.textContent=`${names[view]}　${phaseT.toFixed(2)} 秒　移動 ${(phaseT*g3.meta.stride/g3.meta.period).toFixed(0)} rig units`;
  requestAnimationFrame(loop);
 };
 requestAnimationFrame(loop);
}
