// Vite / Playwright only. Draw the same live S and course repeatedly without
// advancing the engine clock. The observer hooks are absent from the game.
import * as THREE from 'three';

export function install(){
  let renderer,scene,camera,draw,runner;
  const hook=THREE.Scene.prototype.onAfterRender;
  THREE.Scene.prototype.onAfterRender=function(r,s,c){
    hook.apply(this,arguments);
    if(r.domElement.id==='game'){
      renderer=r;scene=s;camera=c;
    }
  };
  async function init(){
    const {loadActors}=await import(/* @vite-ignore */ new URL('race-integration/actors.js',location.href).href);
    const obj=scene.children.find(o=>o.userData.legs);
    if(!obj || obj.visible)throw Error('Hidden S root required');
    runner={id:1,morph:'S',obj};
    const url=new URL(location.href);
    const base=url.href;
    const opts={variant:'reference-v4-gait-ik2'};
    draw={old:await loadActors(THREE,renderer,[runner],opts)};
    try{
      url.searchParams.set('ik2Lod','hindleg');
      history.replaceState(null,'',url);
      draw.new=await loadActors(THREE,renderer,[runner],opts);
    }finally{history.replaceState(null,'',base);}
    const gl=renderer.getContext();
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),version:gl.getParameter(gl.VERSION),
      userAgent:navigator.userAgent};
  }
  const now=()=>Performance.prototype.now.call(performance);
  const rgba=new Uint8Array(4);
  async function measure(frame){
    const state=raceSnapshot(),d=state.pixels.draw.details[0];
    if(d.card!==0 || state.runners.length!==1 || runner.obj.visible)throw Error('Unexpected scene');
    const gl=renderer.getContext();
    const travel=new Map([[1,state.pixels.travel[0]]]);
    runner.speed=state.runners[0].speed;
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    const samples=[],proof={};
    // Prime caches and compare pixels outside the timed samples.
    for(const k of ['old','new']){
      renderer.render(scene,camera);
      let submitted=0;
      const native=gl.drawElementsInstanced;
      gl.drawElementsInstanced=function(mode,count,type,offset,n){
        submitted+=count*n/3;
        native.call(this,mode,count,type,offset,n);
      };
      try{draw[k](camera,travel);}finally{delete gl.drawElementsInstanced;}
      proof[k]={submitted,png:renderer.domElement.toDataURL().split(',')[1]};
    }
    for(let i=-2;i<10;i++){
      // Balance the order even within a frame. Restore the original course
      // depth and drain previous work before each timed pixel pass.
      for(const k of ((i+frame)%2?['new','old']:['old','new'])){
        renderer.render(scene,camera);
        sync();
        const t0=now();
        draw[k](camera,travel);
        const t1=now();
        sync();
        const t2=now();
        if(gl.getError()!==0)throw Error('GL error in timed pass');
        if(i>=0)samples.push({key:k,pair:i,submitMs:t1-t0,syncMs:t2-t0});
      }
    }
    return {samples,proof,state};
  }
  window.hindBench={init,measure};
}
