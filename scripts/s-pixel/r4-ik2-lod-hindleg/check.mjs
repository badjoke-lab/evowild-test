import {launch,base} from '../../race-integration/browser.mjs';
import assert from 'node:assert/strict';
const browser=await launch();
try{
  for(const width of [1440,390]){
    const p=await browser.newPage({viewport:{width,height:900}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
    await p.goto(base+'s-pixel-lab/r4-ik2-lod-hindleg/index.html');
    await p.evaluate(async()=>{
      for(const img of document.images){img.loading='eager';await img.decode();}
    });
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    const urls=await p.locator('a').evaluateAll(links=>links.map(a=>a.href));
    for(const url of urls){
      const link=new URL(url);
      if(link.search){
        assert.equal(link.searchParams.get('count'),'1');
        assert.equal(link.searchParams.get('field'),'s');
        continue;
      }
      const res=await p.request.head(url);
      assert.ok(res.ok(),url);
      await res.dispose();
    }
    for(const v of await p.locator('video').all()){
      const w=await v.evaluate(async v=>{await v.play();v.pause();return v.videoWidth;});
      assert.equal(w,1536);
    }
    for(const [selector,n] of [['data-f="95"',95],['data-step="1"',96],['data-step="-1"',95],['data-f="102"',102]]){
      await p.click('['+selector+']');
      await p.waitForFunction(f=>{
        const v=document.querySelector('#run');
        return !v.seeking && v.paused && Math.floor(v.currentTime*30)===f;
      },n);
    }
    await p.evaluate(()=>scrollTo(0,0));
    await p.screenshot({path:'/tmp/ik-hind-page-'+width+'.png'});
    await p.close();
    assert.deepEqual(errors,[]);
    console.log(width,urls.length,'links, 3 videos and frame stepping checked');
  }
}finally{await browser.close();}
