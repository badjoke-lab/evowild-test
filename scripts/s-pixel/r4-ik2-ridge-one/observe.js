// Vite test module, imported only by Playwright. Read the game framebuffer
// immediately before the pixel pass so the visible actor can be isolated.
import * as THREE from 'three';

export async function observe() {
  const {Impostors: RuntimeSprites} = await import(/* @vite-ignore */ new URL('s-pixel-lab/v2/impostors.js',location.href).href);
  const streams=new Set();
  const load=RuntimeSprites.prototype.load;
  RuntimeSprites.prototype.load=function(...args) {
    const job=load.apply(this,args);
    streams.add(job);
    return job;
  };
  const canvas=document.getElementById('game');
  const stage=document.createElement('canvas');
  stage.width=canvas.width;
  stage.height=canvas.height;
  const ctx=stage.getContext('2d',{willReadFrequently:true});
  const original=THREE.Scene.prototype.onAfterRender;
  let renderer,scene,camera,background,diagnostic,runner,extra=false;
  const read=()=>{
    ctx.drawImage(canvas,0,0);
    return ctx.getImageData(0,0,canvas.width,canvas.height);
  };
  THREE.Scene.prototype.onAfterRender=function(r,s,c) {
    original.apply(this,arguments);
    if(r.domElement===canvas && !extra) {
      renderer=r;scene=s;camera=c;
      background=read();
    }
  };
  function mask() {
    if(!background) throw Error('Missing course pass');
    const pixels=read();
    let area=0;
    for(let i=0;i<pixels.data.length;i+=4){
      const a=pixels.data,b=background.data;
      const changed=a[i]!==b[i] || a[i+1]!==b[i+1] || a[i+2]!==b[i+2];
      a[i]=a[i+1]=a[i+2]=changed?255:0;
      area+=Number(changed);
    }
    ctx.putImageData(pixels,0,0);
    return {mask:stage.toDataURL().split(',')[1],area};
  }
  async function setup() {
    const s=raceSnapshot(), d=s.pixels.draw.details[0];
    if(!diagnostic){
      const {loadActors}=await import(/* @vite-ignore */ new URL('race-integration/actors.js',location.href).href);
      const obj=scene.children.find(o=>o.userData.legs && o.position.distanceTo(new THREE.Vector3(...s.runners[0].position))<1e-7);
      if(!obj || obj.visible)throw Error('S root not found or original actor visible');
      runner={id:s.selected,morph:'S',obj};
      diagnostic=await loadActors(THREE,renderer,[runner],{variant:d.variant});
    }
    runner.speed=s.runners[0].speed;
    return {s,d};
  }
  // Diagnostic re-render only. Hold the exact scene and camera fixed, compare
  // full index submission and the original finer LOD. Restore the prototype
  // before any further game tick.
  async function detailTest() {
    const {s,d}=await setup();
    const {Surface}=await import(/* @vite-ignore */ new URL('s-pixel-lab/'+d.variant+'/surface.js',location.href).href);
    const original=Surface.prototype.draw;
    const images=[];
    extra=true;
    try{
      for(const pass of ['native','all','fine']){
        Surface.prototype.draw=function(batches,...args){
          for(const b of batches.values()){
            if(pass==='all') b.direction=null;
            if(pass==='fine') b.level='fine';
          }
          return original.call(this,batches,...args);
        };
        renderer.render(scene,camera);
        background=read();
        diagnostic(camera,new Map([[runner.id,s.pixels.travel[0]]]),true);
        images.push({pass,gl:renderer.getContext().getError(),png:canvas.toDataURL().split(',')[1],...mask()});
      }
    }finally{
      delete Surface.prototype.draw;
      extra=false;
    }
    return images;
  }
  // Separate replay only. Use the actual road, runner object and pixel pass
  // with a cloned observer camera. Never replace the engine's camera.
  async function angles() {
    const {s,d}=await setup();
    const a=new THREE.Vector3(d.direction[0],0,d.direction[1]);
    const b=new THREE.Vector3(a.z,0,-a.x);
    const center=new THREE.Vector3(...d.base);
    center.y+=214*d.unit;
    const images=[];
    extra=true;
    for(const angle of [0,45,90]){
      const cam=camera.clone(),rad=angle*Math.PI/180;
      cam.position.copy(center).addScaledVector(a,7.8*Math.cos(rad)).addScaledVector(b,7.8*Math.sin(rad));
      cam.position.y+=1.25;
      cam.lookAt(center);
      renderer.render(scene,cam);
      const draw=diagnostic(cam,new Map([[runner.id,s.pixels.travel[0]]]),true);
      images.push({angle,eye:cam.position.toArray(),detail:draw.details[0],
        gl:renderer.getContext().getError(),png:canvas.toDataURL().split(',')[1]});
    }
    extra=false;
    return images;
  }
  window.observer={mask,angles,detailTest,settle:async()=>{await Promise.all(streams);streams.clear();},
    road:()=>{
      const road=scene.children.find(o=>o.geometry?.attributes?.position?.count===362 &&
        o.geometry.attributes.position.getY(0)===Math.fround(.03));
      if(!road)throw Error('Ridge Oval road not found');
      const ground=scene.children.find(o=>o.geometry?.type==='PlaneGeometry' && o.position.y===-.03);
      if(!ground || !ground.visible || !road.visible)throw Error('Missing Ridge ground');
      return {terrainY:ground.position.y,frontOnly:road.material.side===THREE.FrontSide,
        position:Array.from(road.geometry.attributes.position.array),
        indices:Array.from(road.geometry.index.array),matrix:road.matrixWorld.toArray()};
    }};
}
