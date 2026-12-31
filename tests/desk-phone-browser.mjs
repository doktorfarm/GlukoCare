// The show dashboard (/pulpit) on an iPhone, checked in WebKit (Safari's engine) on 2026-12-23. Found before the fix:
//  - upright, the controls (roles, four scenarios in two rows, play, tempo, Więcej) took 62% of the screen;
//  - sideways (iPhone 13, 844×390), they took the whole screen: the dashboard started below the bottom edge;
//  - sideways, the window of a step covered the site bar with its Menu button;
//  - on an iPhone SE the variant list on the technical view stuck out sideways.
// Checked here: the dashboard starts in the upper half upright and above 60% of the height sideways (before: 91%), play and Więcej stay on
// screen, the step window leaves the site bar free and its button can be pressed, no sideways scroll, no script errors.
// Usage: node tests/desk-phone-browser.mjs                       (Chromium)
//        BROWSERS=chromium,webkit node tests/desk-phone-browser.mjs
// Fictional data only; nothing leaves this machine.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,webkit,devices} from 'playwright';

const root=new URL('../',import.meta.url);
const ENGINES={chromium,webkit};
const wanted=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(new Error('server did not start')),15000);
  const tryIt=()=>fetch(origin+'/pulpit').then(r=>{if(r.ok){clearTimeout(t);ok();}else setTimeout(tryIt,200);},()=>setTimeout(tryIt,200));tryIt();});

const box=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,w:r.width,h:r.height};},s);
const wide=p=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
const errors=[];
try{
  for(const name of wanted){const browser=await ENGINES[name].launch();
    try{
      for(const [dev,share] of [['iPhone 13',0.5],['iPhone 13 landscape',0.6],['iPhone SE',0.55],['iPhone SE landscape',0.6]]){
        const ctx=await browser.newContext({...devices[dev],reducedMotion:'reduce'});const p=await ctx.newPage();
        p.on('pageerror',e=>errors.push(name+' '+dev+': '+e.message));
        await p.goto(origin+'/pulpit');await p.waitForTimeout(800);
        const H=await p.evaluate(()=>innerHeight),W=await p.evaluate(()=>innerWidth);
        const main=await box(p,'main');
        assert.ok(main.top<=H*share,`${name} ${dev}: dashboard starts in the upper part of the screen (top ${Math.round(main.top)} of ${H})`);
        for(const s of ['#auto','#opts>summary','#tS']){const b=await box(p,s);
          assert.ok(b&&b.h>0&&b.top>=0&&b.bottom<=H&&b.left>=0&&b.right<=W+1,`${name} ${dev}: ${s} on screen (${JSON.stringify(b)})`);}
        assert.ok(await wide(p)<=0,`${name} ${dev}: no sideways scroll`);
        // Więcej opens a list that stays on screen and keeps no sideways scroll.
        await p.click('#opts>summary');await p.waitForTimeout(300);
        const m=await box(p,'.optm');assert.ok(m.right<=W+1&&m.left>=-1,`${name} ${dev}: Więcej list on screen (${Math.round(m.left)}..${Math.round(m.right)} of ${W})`);
        assert.ok(await wide(p)<=0,`${name} ${dev}: no sideways scroll with Więcej open`);
        await ctx.close();}
      // The window of a step: sideways it leaves the site bar (Menu) free and its button can be pressed.
      for(const dev of ['iPhone 13 landscape','iPhone 13']){
        const ctx=await browser.newContext({...devices[dev],reducedMotion:'reduce'});const p=await ctx.newPage();
        p.on('pageerror',e=>errors.push(name+' '+dev+' step: '+e.message));
        await p.goto(origin+'/pulpit?start=1');await p.click('#showGo');
        await p.waitForFunction(()=>!document.getElementById('pop').hidden,null,{timeout:60000});await p.waitForTimeout(500);
        const H=await p.evaluate(()=>innerHeight),bar=await box(p,'.gcn'),card=await box(p,'.popc'),ok=await box(p,'#popOk');
        assert.ok(card.top>=bar.bottom-1,`${name} ${dev}: step window below the site bar (card ${Math.round(card.top)}, bar ${Math.round(bar.bottom)})`);
        assert.ok(ok.top>=card.top&&ok.bottom<=Math.min(card.bottom,H)+1,`${name} ${dev}: "Rozumiem" visible without scrolling (${Math.round(ok.top)}..${Math.round(ok.bottom)}, card to ${Math.round(card.bottom)}, screen ${H})`);
        await p.click('#popOk');
        await ctx.close();}
      // Wider system fonts (the CI runner's fallback font is wider than the local one): still no sideways scroll.
      for(const dev of ['iPhone SE','iPhone SE landscape']){const ctx=await browser.newContext({...devices[dev],reducedMotion:'reduce'});const p=await ctx.newPage();
        await p.goto(origin+'/pulpit');await p.addStyleTag({content:'*{font-family:"DejaVu Sans",Verdana,sans-serif!important;letter-spacing:.2em!important}'});await p.waitForTimeout(500);
        assert.ok(await wide(p)<=0,`${name} ${dev}: no sideways scroll with a wide font`);
        {const H=await p.evaluate(()=>innerHeight),m=await box(p,'main');assert.ok(m.top<=H*0.6,`${name} ${dev}: dashboard in the upper part with a wide font (top ${Math.round(m.top)} of ${H})`);}
        {const W=await p.evaluate(()=>innerWidth);for(const q of ['#auto','#opts>summary']){const b=await box(p,q);assert.ok(b.left>=0&&b.right<=W+1,`${name} ${dev}: ${q} on screen with a wide font (${Math.round(b.left)}..${Math.round(b.right)} of ${W})`);}}
        await p.click('#opts>summary');await p.waitForTimeout(300);assert.ok(await wide(p)<=0,`${name} ${dev}: no sideways scroll with a wide font, Więcej open`);
        await ctx.close();}
      // Technical view on the smallest phone: the variant list fits.
      const ctx=await browser.newContext({...devices['iPhone SE'],reducedMotion:'reduce'});const p=await ctx.newPage();
      await p.goto(origin+'/przychodnia-sor');await p.waitForTimeout(800);
      assert.ok(await wide(p)<=0,`${name} iPhone SE: technical view without sideways scroll`);
      await p.addStyleTag({content:'*{font-family:"DejaVu Sans",Verdana,sans-serif!important;letter-spacing:.1em!important}'});await p.waitForTimeout(300);
      assert.ok(await wide(p)<=0,`${name} iPhone SE: technical view without sideways scroll with a wide font (stage dots)`);
      await ctx.close();
    }finally{await browser.close();}}
}finally{server.kill();}
assert.deepEqual(errors,[],'no script errors');
console.log('PASS: show dashboard on iPhone 13/SE upright and sideways ('+wanted.join(', ')+'): dashboard in the upper part, play/Więcej/roles on screen, no sideways scroll, step window leaves the site bar free with its button in view; technical view fits the SE');
