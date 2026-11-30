import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=process.cwd(),out=path.join(root,'public/s-pixel-lab/reference-v1/evidence');
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1800,height:1000},deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v1/index.html');
 await page.waitForFunction(()=>window.sculptLab,null,{timeout:120000});
 await page.evaluate(()=>{const l=sculptLab;l.manual(true);for(const r of l.renderers){r.fixedRaster={width:640,height:400};}Object.assign(l.state,{mask:true,magnification:1,heroAA:0});});
 const rows=[];
 for(const [view,yaw,tilt] of [['side',0,0],['front',-90,0],['rear',90,0],['quarter',-45,13],['top',0,90]]){
  for(const method of ['surface','stack']){
   const images=await page.evaluate(async({yaw,tilt,method})=>{const l=sculptLab;Object.assign(l.state,{yaw,tilt,method,idle:true});await l.ready();l.draw();return l.renderers.map(r=>({version:r.version,data:r.canvas.toDataURL().split(',')[1],span:r.screenSpan}));},{yaw,tilt,method});
   for(const im of images){const file=`${im.version}-${method}-${view}.png`;await fs.writeFile(path.join(out,file),Buffer.from(im.data,'base64'));rows.push({file,yaw,tilt,method,span:im.span,raster:[640,400]});}
  }
 }
 await fs.writeFile(path.join(out,'capture-settings.json'),JSON.stringify(rows,null,2)+'\n');
 if(process.env.GAIT==='1'){
  const dir=path.join(out,'gait');await fs.mkdir(dir,{recursive:true});
  for(let pose=0;pose<24;pose++)for(const [view,yaw,tilt] of [['side',0,0],['front',-90,0],['rear',90,0],['quarter',-45,13]]){
   const images=await page.evaluate(({pose,yaw,tilt})=>{const l=sculptLab;Object.assign(l.state,{yaw,tilt,method:'surface',idle:false,time:(pose+.01)*.72/24});l.draw();return l.renderers.map(r=>r.canvas.toDataURL().split(',')[1]);},{pose,yaw,tilt});
   for(let i=0;i<4;i++)await fs.writeFile(path.join(dir,`${['v4.1','v5','v5.1','reference-v1'][i]}-${view}-${String(pose).padStart(2,'0')}.png`),Buffer.from(images[i],'base64'));
  }
 }
 await page.evaluate(()=>{Object.assign(sculptLab.state,{yaw:-45,tilt:13,method:'surface',mask:false,idle:true});sculptLab.draw();});
 await page.screenshot({path:path.join(out,'operation-demo.png'),fullPage:true});
 if(errors.length)throw Error(errors.join('\n'));
 console.log('Captured matched views',rows.length);
}finally{await browser.close();}
