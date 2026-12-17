import {RaceRenderer} from '../../v4.1/race-renderer.js';
const views={side:[0,0],front:[-90,0],quarter:[-45,13]};
const models=[];
for(const [id,url] of [['old','../../reference-v4-gait-ik2/'],['new','./']]){
 class Single extends RaceRenderer {
  drawActors(s,view,use){this.actual=[...view.groups.keys()];return super.drawActors(s,view,use);}
 }
 const root=new URL(url,import.meta.url);
 const info=await (await fetch(new URL('./assets/manifest.json',root))).json();
 const r=new Single(document.getElementById(id),info,{directions:48,angles:[]},()=>{});
 r.fixedRaster={width:448,height:320}; r.stackRoot=root; r.loaded=new Map(); models.push(r);
}
function load(r,pose){
 if(!r.loaded.has(pose)) r.loaded.set(pose,new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./sections.js',r.stackRoot));
  worker.onerror=e=>{worker.terminate();reject(Error(e.message));};
  worker.onmessage=({data})=>{worker.terminate();if(data.error)reject(Error(data.error));else{r.add(data);resolve();}};
  worker.postMessage({count:128,pose,meta:r.meta});
 }));
 return r.loaded.get(pose);
}
let view='side', phase=0;
async function draw(f,name){
 await Promise.all(models.map(r=>load(r,f+1)));
 const [yaw,tilt]=views[name];
 const state={yaw,tilt,number:1,layers:128,samples:24,course:false,idle:false,
 playing:false,time:(f+.01)*.72/24,zoom:1,mask:false,method:'stack',magnification:1,heroAA:0};
 return models.map(r=>{r.draw(state); return {png:r.canvas.toDataURL().split(',')[1],gl:r.gl.getError(),actual:r.actual};});
}
document.querySelectorAll('button').forEach(b=>b.onclick=()=>view=b.dataset.v);
if(!new URLSearchParams(location.search).has('capture')){
 const start=performance.now();const loop=async(now)=>{const p=Math.floor((now-start)/30)%24;if(p!==phase){phase=p;await draw(p,view);}requestAnimationFrame(loop);};await draw(0,view);requestAnimationFrame(loop);
}
window.horseLab={draw};
