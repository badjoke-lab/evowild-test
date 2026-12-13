import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const root='http://127.0.0.1:3000/evowild-test/s-pixel-lab/reference-v4-gait-ik/';
const errors=[], verified=[];
try {
  for(const width of [1440,390]){
    const page=await browser.newPage({viewport:{width,height:width===390?844:950}});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
    await page.goto(root+'index.html?pose=17');
    await page.waitForFunction(()=>window.ikLab);
    const actual=()=>page.evaluate(()=>ikLab.visible().map(r=>[r.version,r.actual[0],r.gl.getError()]));
    assert.deepEqual(await actual(),[['reference-v4-gait',18,0],['reference-v4-gait-ik',18,0]]);
    await page.click('#next');
    await page.selectOption('#base','r1');
    assert.deepEqual(await actual(),[['reference-v1',19,0],['reference-v4-gait-ik',19,0]]);
    assert.equal(await page.locator('canvas:visible').count(),2);
    await page.click('[data-f="0"]');
    await page.click('#prev');
    assert.equal((await actual())[1][1],24);
    await page.click('#next');
    assert.equal((await actual())[1][1],1);
    await page.click('#play');
    await page.waitForFunction(()=>ikLab.visible()[1].actual[0]>2);
    await page.click('#play');
    await page.selectOption('#base','prev');
    await page.click('[data-f="6"]');
    for(const view of ['side','quarter','front','rear']){
      await page.click('[data-view="'+view+'"]');
      assert.deepEqual(await page.evaluate(()=>[ikLab.state.yaw,ikLab.state.tilt]),await page.evaluate(v=>ikLab.cameras[v],view));
    }
    for(const method of ['128','64','surface']){
      await page.selectOption('#method',method);
      await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('周期'));
      assert.deepEqual(await actual(),[['reference-v4-gait',7,0],['reference-v4-gait-ik',7,0]]);
      if(method!=='surface')assert.ok(await page.evaluate(m=>ikLab.visible().every(r=>r.loaded.has(m+'/7')),method));
    }
    await page.click('[data-view="quarter"]');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(width===390)await page.screenshot({path:'public/s-pixel-lab/reference-v4-gait-ik/evidence/mobile.png',fullPage:true});
    await page.goto(root+'evidence/index.html');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const broken=await page.evaluate(async()=>{
      const links=Array.from(document.querySelectorAll('a'),a=>a.href);
      const checks=await Promise.all(links.map(async url=>[url,(await fetch(url,{method:'HEAD'})).ok]));
      return checks.filter(r=>!r[1]);
    });
    assert.deepEqual(broken,[]);
    for(const name of ['r4-vs-ik.mp4','r1-vs-ik.mp4','r4-vs-ik-slow.mp4']){
      await page.locator('video').evaluate(async(v,url)=>{v.src=url;await v.play();},name);
      await page.waitForFunction(()=>document.querySelector('video').currentTime>.3);
    }
    verified.push({width,controls:true,methods:['surface',128,64],videosPlayed:3});
    await page.close();
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile('public/s-pixel-lab/reference-v4-gait-ik/evidence/ui.json',JSON.stringify({verified,errors},null,2)+'\n');
  console.log(verified);
}finally{await browser.close();}
