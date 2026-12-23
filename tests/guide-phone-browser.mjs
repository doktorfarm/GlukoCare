// The guide (the one communicator on Start) on a phone, 2026-12-23: "komunikator pokazuje błędy jeśli chodzi o web na
// telefonie". Found on the live page in an iPhone-sized browser:
//  - the next scene's heading "Każda minuta się liczy" stuck out above its pinned scene onto the guide's dashboard
//    (the scene was centred in a screen-tall box that its content overflowed);
//  - once the case started, more commands appeared and pushed the input box below the screen;
//  - the greeting said the dashboard is "po prawej", while on a phone it is under the chat.
// Checked here on two phone sizes: the whole chat, head to input box, fits on one screen before and after "start";
// the scene heading never covers the dashboard and, pinned, sits under the top bar; no sideways scroll; no script errors.
// Usage: node tests/guide-phone-browser.mjs                     (Chromium)
//        BROWSERS=chromium,webkit node tests/guide-phone-browser.mjs
// Fictional data only; nothing leaves this machine.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,webkit,devices} from 'playwright';

const root=new URL('../',import.meta.url);
const ENGINES={chromium,webkit};
const wanted=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
const PHONES=[['iPhone SE',devices['iPhone SE']],['iPhone 13',devices['iPhone 13']]];
const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(new Error('server did not start')),15000);
  const tryIt=()=>fetch(origin+'/start').then(r=>{if(r.ok){clearTimeout(t);ok();}else setTimeout(tryIt,200);},()=>setTimeout(tryIt,200));tryIt();});

/** Chat head brought under the top bar, then where its parts are. */
const chatFit=async page=>{
  await page.evaluate(()=>document.querySelector('#przewodnik .ghead').scrollIntoView({block:'start'}));
  await page.waitForTimeout(400);
  return page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();
    return {vh:innerHeight,head:Math.round(r('#przewodnik .ghead').top),form:Math.round(r('#gForm').bottom),log:Math.round(r('#gLog').height)};});
};
const errors=[];
try{
  for(const name of wanted){
    const browser=await ENGINES[name].launch();
    try{
      for(const [phone,device] of PHONES){
        const tag=name+' '+phone;
        const ctx=await browser.newContext({...device,reducedMotion:'reduce'});const page=await ctx.newPage();
        page.on('pageerror',e=>errors.push(tag+': '+e.message));
        await page.goto(origin+'/start#przewodnik');
        await page.locator('#gLog li.ai').first().waitFor();
        assert.doesNotMatch(await page.locator('#gLog li.ai').first().textContent(),/po prawej/i,tag+': the greeting does not send a phone user to the right');
        let f=await chatFit(page);
        assert.ok(f.head>=0&&f.form<=f.vh,tag+': before start the chat fits on one screen '+JSON.stringify(f));
        await page.fill('#gQ','start');await page.press('#gQ','Enter');
        await page.locator('#gLog li.ai',{hasText:'Uruchamiam'}).waitFor();
        await page.waitForFunction(()=>document.getElementById('gChips').dataset.s!=='idle',null,{timeout:20000});
        f=await chatFit(page);
        assert.ok(f.head>=0&&f.form<=f.vh,tag+': after start (more commands) the input box is still on screen '+JSON.stringify(f));
        assert.ok(f.log>=140,tag+': the conversation keeps room to read '+JSON.stringify(f));
        const chips=await page.evaluate(()=>{const c=document.getElementById('gChips'),r=c.getBoundingClientRect();
          const vis=[...c.children].filter(b=>!b.hidden);return {rows:new Set(vis.map(b=>Math.round(b.getBoundingClientRect().top))).size,h:Math.round(r.height)};});
        assert.equal(chips.rows,1,tag+': commands stay in one row that scrolls sideways');
        // The scene below the guide: its heading starts below the dashboard, also when the scene is pinned.
        const gap=await page.evaluate(()=>{const g=document.querySelector('#przewodnik .gscreen').getBoundingClientRect().bottom+scrollY;
          const h=document.querySelector('#czas h2').getBoundingClientRect().top+scrollY;return Math.round(h-g);});
        assert.ok(gap>=0,tag+': "Każda minuta" heading does not cover the dashboard ('+gap+' px)');
        await page.evaluate(()=>scrollTo(0,document.getElementById('czas').getBoundingClientRect().top+scrollY+innerHeight*.5));
        await page.waitForTimeout(400);
        const pin=await page.evaluate(()=>{const n=document.querySelector('.gcn'),h=document.querySelector('#czas h2').getBoundingClientRect();
          return {bar:Math.round(n?n.getBoundingClientRect().bottom:0),top:Math.round(h.top)};});
        assert.ok(pin.top>=pin.bar,tag+': pinned, the heading sits under the top bar '+JSON.stringify(pin));
        const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert.ok(wide<=0,tag+': no sideways scroll ('+wide+' px)');
        await ctx.close();
      }
    }finally{await browser.close();}
  }
}finally{server.kill();}
assert.deepEqual(errors,[],'no script errors');
console.log('PASS: guide on a phone ('+wanted.join(', ')+'): chat fits one screen before and after start, commands in one row, no "po prawej", "Każda minuta" heading off the dashboard and under the bar, no sideways scroll');
