// Pause holds the case even when it is pressed while the dashboard is still reading the views from the server.
// Found on CI, 2026-12-23 (PR 78): the guide said "pauza", yet the case moved one step on (guide-browser "paused case
// does not move", 2 !== 1). The autopilot read the views, and if the pause came during that read it still sent the
// next step. Here every read of the views is slowed down, the pause is pressed while a read is under way, and no step
// may be sent after it. Usage: node tests/desk-pause-browser.mjs   (BROWSERS=chromium,webkit for both). Fictional data.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,webkit} from 'playwright';

const root=new URL('../',import.meta.url),ENGINES={chromium,webkit};
const wanted=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(new Error('server did not start')),15000);
  const tryIt=()=>fetch(origin+'/pulpit').then(r=>{if(r.ok){clearTimeout(t);ok();}else setTimeout(tryIt,200);},()=>setTimeout(tryIt,200));tryIt();});
try{
  for(const name of wanted){const browser=await ENGINES[name].launch();
    try{
      const ctx=await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'});const p=await ctx.newPage();
      let slow=false,reading=0,stepsAfter=0,paused=false,steps=0;
      await p.route('**/api/**',async r=>{const req=r.request();
        if(req.method()==='POST'&&/\/api\/loop\/step/.test(req.url())){steps++;if(paused)stepsAfter++;}
        if(slow&&req.method()==='GET'){reading++;await new Promise(z=>setTimeout(z,1500));reading--;}
        await r.continue().catch(()=>{});});
      await p.goto(origin+'/pulpit?start=1');await p.click('#showGo');
      // Let the show run (closing each step window) until it has sent a few steps.
      const t0=Date.now();
      while(steps<3&&Date.now()-t0<120000){await p.evaluate(()=>{const o=document.getElementById('popOk');if(o&&!document.getElementById('pop').hidden)o.click();});await p.waitForTimeout(200);}
      assert.ok(steps>=3,name+': the show sent steps ('+steps+')');
      // Eight times: play, wait until a read of the views is under way, pause, then watch for 3 s.
      const pop=()=>p.evaluate(()=>{const o=document.getElementById('popOk');if(o&&!document.getElementById('pop').hidden)o.click();});
      slow=true;let tried=0;
      for(let i=0;i<8;i++){
        if(await p.evaluate(()=>document.getElementById('auto').dataset.on)!=='1'){paused=false;await p.evaluate(()=>document.getElementById('auto').click());}
        paused=false;const t1=Date.now();while(!reading&&Date.now()-t1<20000){await pop();await p.waitForTimeout(30);}
        if(!reading)continue;
        if(await p.evaluate(()=>document.getElementById('auto').dataset.on)!=='1')continue;
        await p.evaluate(()=>document.getElementById('auto').click());paused=true;tried++;
        const t2=Date.now();while(Date.now()-t2<3000){await pop();await p.waitForTimeout(100);}
        assert.equal(await p.evaluate(()=>document.getElementById('auto').dataset.on),'0',name+': the show stays paused');
        if(await p.evaluate(()=>document.getElementById('lead').textContent.startsWith('Sprawa:')))break;}
      assert.ok(tried>=3,name+': paused during a read at least 3 times ('+tried+')');
      assert.equal(stepsAfter,0,name+': no step after a pause ('+stepsAfter+' sent)');
      await ctx.close();
    }finally{await browser.close();}}
}finally{server.kill();}
console.log('PASS: pause pressed during a slow read of the views holds the case: no step sent after it ('+wanted.join(', ')+')');
