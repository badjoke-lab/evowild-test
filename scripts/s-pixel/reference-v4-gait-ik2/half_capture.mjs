// The diagnostic surface is served to this isolated test page only.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const tmp=process.argv[2];
const source=createHash('sha256').update(await fs.readFile(path.join(tmp,'index.json'))).digest('hex');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:950}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/reference-v4-gait-ik2/assets/runtime/*',async route=>{
    const name=path.basename(route.request().url());
    assert.ok(['index.json','geometry.gz','paint.gz'].includes(name));
    await route.fulfill({path:path.join(tmp,'runtime',name)});
  });
  await page.goto('http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v4-gait-ik2/index.html');
  await page.waitForFunction(()=>window.ikLab);
  for(const view of ['side','front','rear','quarter']){
    for(let i=0;i<24;i++){
      const data=await page.evaluate(({i,view})=>{
        const {state,models:{ik},cameras}=ikLab;
        ik.fixedRaster={width:640,height:400};
        [state.yaw,state.tilt]=cameras[view];
        Object.assign(state,{time:(i+.01)*.72/24,mask:true,magnification:1,heroAA:0});
        ik.draw(state);
        return {actual:ik.actual,source:ik.surface.info.sourceIndexSHA256,gl:ik.gl.getError(),
          png:ik.canvas.toDataURL().split(',')[1]};
      },{i,view});
      assert.equal(data.source,source);
      assert.equal(data.gl,0);
      assert.deepEqual(data.actual,[i+1]);
      await fs.writeFile(path.join(tmp,view+'-'+i+'.png'),Buffer.from(data.png,'base64'));
    }
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
