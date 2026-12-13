import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const base = 'public/s-pixel-lab/reference-v4-gait-ik';
const out=path.resolve(process.env.IK_CAPTURE_OUT || base+'/evidence');
const address='http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v4-gait-ik/index.html';
const old=JSON.parse(await fs.readFile('public/s-pixel-lab/reference-v4-gait/evidence/capture-settings.json'));
const sha=data=>createHash('sha256').update(data).digest('hex');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',headless:true,
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const rows=[],errors=[];
try {
  await fs.mkdir(path.join(out,'frames'),{recursive:true});
  const page=await browser.newPage({viewport:{width:1440,height:950},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400 || /\.glb|\/ridge|\/angles-/.test(r.url())) errors.push(r.url());});
  await page.goto(address);
  await page.waitForFunction(()=>window.ikLab || document.getElementById('status').textContent.includes('Error'),null,{timeout:60000});
  await page.screenshot({path:path.join(out,'demo.png'),fullPage:true});
  await page.evaluate(()=>{
    for(const r of Object.values(ikLab.models))r.fixedRaster={width:640,height:400};
    Object.assign(ikLab.state,{mask:true,magnification:1,heroAA:0});
  });
  const indexHashes={};
  for(const version of ['reference-v1','reference-v4-gait','reference-v4-gait-ik'])
    indexHashes[version]=sha(await fs.readFile('public/s-pixel-lab/'+version+'/assets/voxels/index.json'));
  for(const view of ['side','front','rear','quarter']) {
    for(let f=0;f<24;f++){
      const rowsAt=await page.evaluate(async({view,f})=>{
        const {state,models,seek,cameras}=ikLab;
        [state.yaw,state.tilt]=cameras[view];
        await seek(f);
        return Object.entries(models).map(([id,r])=>{
          r.draw(state);
          return {id,version:r.version,camera:[state.yaw,state.tilt],actual:r.actual,gl:r.gl.getError(),
            asset:new URL(r.surface.constructor.index).pathname,source:r.surface.info.sourceIndexSHA256,
            png:r.canvas.toDataURL().split(',')[1]};
        });
      },{view,f});
      for(const {png,...row} of rowsAt) {
        assert.deepEqual(row.actual,[f+1]);
        assert.equal(row.gl,0);
        assert.equal(row.source,indexHashes[row.version]);
        assert.ok(row.asset.endsWith('/'+row.version+'/assets/runtime/index.json'));
        const data=Buffer.from(png,'base64');
        const file='frames/'+row.id+'-'+view+'-'+String(f).padStart(2,'0')+'.png';
        const hash=sha(data);
        const prior=old.rows.find(r=>r.file.endsWith('/'+row.version+'-surface-'+view+'-'+String(f).padStart(2,'0')+'.png'));
        if(row.id!=='ik')assert.equal(hash,prior.sha256,'previous capture mismatch '+file);
        // Preserve the base images in the previous experiment, avoiding copies.
        if(row.id==='ik')await fs.writeFile(path.join(out,file),data);
        rows.push({...row,frame:f,view,sha256:hash,file:prior?'../../reference-v4-gait/evidence/'+prior.file:file});
      }
    }
    console.log(view,'24 x 3');
  }
  assert.deepEqual(errors,[]);
  assert.equal(rows.length,288);
  await fs.writeFile(path.join(out,'capture.json'),JSON.stringify({rows,raster:[640,400],period:.72,heroAA:0,
    method:'v4.1 fine surface',baselineImagesReproduced:192},null,2)+'\n');
}finally{await browser.close();}
