// Explanations stay on screen long enough to read (2026-12-22), checked in Chromium on the real pages:
// - /przychodnia-sor, "Odtwórz cały przebieg" in real time: no step is sent before the stage explanation now on screen
//   has been there for readMs of its text;
// - /start, the case line: each station's sentence stays readMs of its text before the next one.
// The windows on /pulpit are checked in tests/desk-popups.mjs. Usage: node tests/read-time-browser.mjs. Fictional data only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {readMs} from '../lib/read-time.mjs';

const root=new URL('../',import.meta.url),SLACK=400;// timers and the 500 ms check of the show

/** @param {number} port */
function server(port){
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
    child.stdout.on('data',d=>{if(String(d).includes('GlukoCare demo'))resolve(child);});
    child.on('exit',code=>{if(code)reject(new Error('local.mjs: '+code));});
  });
}

const browser=await chromium.launch();
const child=await server(8871);
try{
  // The live show on the technical view.
  {
    const ctx=await browser.newContext({viewport:{width:1440,height:900}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{window.__seen=[];const tick=()=>{const t=document.getElementById('nTitle'),x=document.getElementById('nText');
      if(t){const l=window.__seen[window.__seen.length-1];if(!l||l.t!==t.textContent)window.__seen.push({t:t.textContent,x:x.textContent,at:performance.now()});else l.x=x.textContent;}
      requestAnimationFrame(tick);};requestAnimationFrame(tick);
      window.__steps=[];const f=window.fetch;window.fetch=function(u,o){if(String(u).includes('/api/loop/step'))window.__steps.push({at:performance.now(),body:o&&o.body});return f.apply(this,arguments);};});
    await p.goto('http://127.0.0.1:8871/przychodnia-sor?start=1');
    await p.waitForFunction(()=>window.__steps.length>=6,null,{timeout:120000});
    const {seen,steps}=await p.evaluate(()=>({seen:window.__seen,steps:window.__steps}));
    let checked=0;
    for(const s of steps){
      const shown=seen.filter(x=>x.at<=s.at).pop();if(!shown)continue;
      const need=readMs(shown.t+' '+shown.x),had=s.at-shown.at;
      assert.ok(had>=need-SLACK,'step '+s.body+' sent '+Math.round(had)+' ms after "'+shown.t+'" appeared; reading it needs '+need+' ms');checked++;
    }
    assert.ok(checked>=5,'steps checked: '+checked);
    const titles=[...new Set(seen.map(x=>x.t))];assert.ok(titles.length>=3,'the explanation changed during the show: '+titles.join(' | '));
    assert.deepEqual(errors,[],'script errors on /przychodnia-sor');
    console.log('PASS live show waits for the explanation: '+checked+' steps, '+titles.length+' explanations ('+titles.slice(0,4).join(' | ')+' …)');
    await ctx.close();
  }
  // The case line on the landing page.
  {
    const ctx=await browser.newContext({viewport:{width:1440,height:900}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{window.__now=[];const tick=()=>{const n=document.getElementById('now');if(n&&n.textContent){const l=window.__now[window.__now.length-1];if(!l||l.t!==n.textContent)window.__now.push({t:n.textContent,at:performance.now()});}requestAnimationFrame(tick);};requestAnimationFrame(tick);});
    await p.goto('http://127.0.0.1:8871/start');
    await p.waitForFunction(()=>window.__now.length>=4,null,{timeout:90000});
    const now=await p.evaluate(()=>window.__now);
    // The first sentence may have been on screen before the recorder saw it; the 2nd and 3rd are whole.
    for(let i=1;i<3;i++){const need=readMs(now[i].t.replace(/^\d+\.\s*/,'')),had=now[i+1].at-now[i].at;
      assert.ok(had>=need-SLACK,'/start: "'+now[i].t.slice(0,40)+'…" stayed '+Math.round(had)+' ms; reading needs '+need+' ms');}
    assert.deepEqual(errors,[],'script errors on /start');
    console.log('PASS /start case line: '+now.slice(1,3).map(x=>Math.round(readMs(x.t)/100)/10+' s').join(', ')+' per station');
    await ctx.close();
  }
}finally{child.kill();await browser.close();}
