import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {launch} from '../../race-integration/browser.mjs';
const out=path.resolve('public/s-pixel-lab/reference-v1/evidence'),browser=await launch(),rows=[];
try{
 for(const [profile,width,height] of [['desktop',1440,1000],['mobile-emulated',390,844]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width<600,hasTouch:width<600});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v1/index.html');
  await page.waitForFunction(()=>window.sculptLab,null,{timeout:90000});
  await page.evaluate(()=>sculptLab.manual(true));
  for(const method of ['surface','race','mid','stack','stack64','lod']){
   await page.selectOption('#method',method);
   const data=await page.evaluate(async m=>{
    const l=sculptLab;l.state.magnification=m==='lod'?.12:1;await l.ready();l.draw();
    return l.renderers.map(r=>({mix:r.mix,gl:r.gl.getError(),png:r.canvas.toDataURL(),raster:[r.canvas.width,r.canvas.height]}));
   },method);
   assert.ok(data.every(d=>d.gl===0));assert.equal(data.length,4);assert.equal(new Set(data.map(d=>d.png)).size,4);
   if(method==='lod')assert.ok(data.every(d=>d.mix.sprite===1));
   rows.push({profile,method,raster:data.map(d=>d.raster),mix:data.map(d=>d.mix),differentPixels:true});
  }
  if(profile==='desktop'){
   for(const [i,magnification] of [.85,.5,.36,.26,.226,.18].entries()){
    const images=await page.evaluate(async magnification=>{
     const l=sculptLab;Object.assign(l.state,{magnification,method:'lod',yaw:-45,tilt:13,idle:false,time:.36,mask:true});
     for(const r of l.renderers)r.fixedRaster={width:640,height:400};await l.ready();l.draw();
     return l.renderers.map(r=>({mix:r.mix,span:r.screenSpan,png:r.canvas.toDataURL().split(',')[1]}));
    },magnification);
    for(let j=0;j<4;j++)await fs.writeFile(path.join(out,`lod-${i}-${['v4.1','v5','v5.1','reference-v1'][j]}.png`),Buffer.from(images[j].png,'base64'));
    rows.push({lodStep:i,magnification,mix:images.map(d=>d.mix),span:images.map(d=>d.span)});
   }
  }
  await page.selectOption('#method','surface');
  await page.evaluate(()=>{const l=sculptLab;for(const r of l.renderers)r.fixedRaster=null;Object.assign(l.state,{magnification:1,mask:false,idle:true});l.draw();});
  await page.screenshot({path:path.join(out,`demo-${profile}.png`),fullPage:true});
  await page.click('#play');await page.evaluate(()=>sculptLab.manual(false));
  await page.waitForTimeout(700);assert.ok(await page.evaluate(()=>sculptLab.state.time>0));
  await page.click('#idle');assert.equal(await page.evaluate(()=>sculptLab.state.idle),true);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);await page.close();
 }
 await fs.writeFile(path.join(out,'ui-check.json'),JSON.stringify({browser:'Chromium SwiftShader; mobile layout emulated',rows},null,2)+'\n');
 console.log('PASS: desktop/mobile UI, 128/64 stacks, all surface levels, regenerated far sprites, animation controls');
}finally{await browser.close();}
