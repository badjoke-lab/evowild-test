import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const out=process.env.OUTPUT??'horse-frames';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],checks=[];
try{
 const page=await browser.newPage({viewport:{width:1200,height:760}});
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
 await page.goto('http://127.0.0.1:4198/evowild-test/s-pixel-lab/dot002/b-horse-gait/index.html?capture=1');
 await page.waitForFunction(()=>window.horseLab);
 for(const v of ['side','front','quarter'])for(let f=0;f<24;f++){
  const pair=await page.evaluate(([f,v])=>horseLab.draw(f,v),[f,v]);
  for(const [j,row] of pair.entries()){
   assert.equal(row.gl,0); assert.deepEqual(row.actual,[f+1]); const b=Buffer.from(row.png,'base64');
   const file=v+'-'+j+'-'+String(f).padStart(2,'0')+'.png';
   await fs.writeFile(out+'/'+file,b);
   checks.push({view:v,frame:f,variant:j,file,gl:row.gl,actual:row.actual,sha256:createHash('sha256').update(b).digest('hex')});
  }
 }
 assert.deepEqual(errors,[]);
 await fs.writeFile(out+'/capture.json',JSON.stringify({browser:browser.version(),errors,checks},null,2)+'\n');
}finally{await browser.close();}
