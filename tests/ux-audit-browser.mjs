// The phone app and the mock-up page in a browser after the UX audit (2026-12-29). Checked:
//  - widths 320, 375, 390, 430, 768, 1024 and 1440 px: no sideways scroll on the phone app (patient, A, B, desk) and the
//    mock-up page; on a phone the alert card and the reading come before the demo panel on screen;
//  - the reading's state line follows the case: an open alarm, contact confirmed (never told as help), no new sensor
//    data, and a lost server on one device (told as a lost server, not as lost sensor data);
//  - the timeline shows the clock time, who and what as separate pieces;
//  - the menu's places on the phone scroll without changing the address (#hash is the view on Pages);
//  - the mock-up page on a phone draws no device frame and no scale(); on a laptop the frames stay;
//  - no script errors.
// Usage: node tests/ux-audit-browser.mjs   (Chromium; BROWSERS=chromium,webkit for both). Fictional data only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,webkit} from 'playwright';

const root=new URL('../',import.meta.url);
const ENGINES={chromium,webkit};
const wanted=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(new Error('server did not start')),15000);
  const tryIt=()=>fetch(origin+'/').then(r=>{if(r.status<500){clearTimeout(t);ok();}else setTimeout(tryIt,200);},()=>setTimeout(tryIt,200));tryIt();});
const errors=[];
const watch=(p,label)=>{p.on('pageerror',e=>errors.push(label+': '+e.message));return p;};
const state=p=>p.getAttribute('#readState','data-state');
const until=async(fn,ms,what)=>{const t0=Date.now();for(;;){const v=await fn();if(v)return v;if(Date.now()-t0>ms)throw new Error('timeout: '+what);await new Promise(r=>setTimeout(r,250));}};
try{
  for(const name of wanted){const browser=await ENGINES[name].launch();
    try{
      // 1. Widths: no sideways scroll; on narrow screens the app part is on top.
      for(const w of [320,375,390,430,768,1024,1440]){
        const ctx=await browser.newContext({viewport:{width:w,height:w<600?800:900},reducedMotion:'reduce'});
        for(const u of ['/','/?widok=rodzic','/?widok=opiekun','/?widok=rezerwowy','/?widok=dyzur','/makieta']){
          const p=watch(await ctx.newPage(),name+' '+w+' '+u);await p.goto(origin+u);await p.waitForTimeout(u==='/makieta'?1200:600);
          const sx=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          assert.ok(sx<=0,`${name} ${w}px ${u}: no sideways scroll (${sx})`);
          if(u!=='/makieta'&&w<600){const y=s=>p.evaluate(s=>document.querySelector(s).getBoundingClientRect().top+scrollY,s);
            // The carers' phones (A, B) are the parent's phone of the mock-up (2026-12-29): reading, then who reacts with the buttons.
            // Second UX audit (2026-12-29): the demo panel only on request; the patient's reading right under the header.
            assert.equal(await p.isVisible('#demoPanel'),false,`${name} ${w}px ${u}: no demo panel until asked for`);
            if(/rodzic|opiekun|rezerwowy/.test(u))assert.ok(await y('#famGlu')<await y('#famReact')&&await p.isVisible('#famPhone'),`${name} ${w}px ${u}: parent's phone: reading, then who reacts`);
            else if(u==='/'){assert.ok(await p.isVisible('#famGlu')&&await y('#famGlu')<300,`${name} ${w}px: the reading right under the header (${await y('#famGlu')} px)`);
              assert.equal(await p.isVisible('#statusCard'),false,'no "Gotowi do testu" on the patient\'s screen');assert.equal(await p.isVisible('#primary'),false,'no start button');}
            else assert.ok(await y('#statusCard')<await y('#readingCard'),`${name} ${w}px ${u}: alert, then reading`);}
          if(u==='/makieta'){const flat=await p.evaluate(()=>document.documentElement.dataset.flat==='1');
            assert.equal(flat,w<600,`${name} ${w}px: flat screens only on a phone`);
            if(flat){const tf=await p.evaluate(()=>[...document.querySelectorAll('.screen>*')].map(e=>e.style.transform));
              assert.ok(tf.every(t=>t==='none'),'no scale() on a phone: '+tf);
              assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.dev.phone .body'),'::after').display),'none','no camera island');}}
          await p.close();}
        await ctx.close();}
      // 1b. A phone held sideways (844×390, second UX audit points 4 and 9): the mock-up stays flat, the app has no sideways
      //     scroll and the reading is on the first screen.
      {const ctx=await browser.newContext({viewport:{width:844,height:390},reducedMotion:'reduce',hasTouch:true});
        const mk=watch(await ctx.newPage(),name+' makieta poziomo');await mk.goto(origin+'/makieta');await mk.waitForTimeout(1200);
        assert.equal(await mk.evaluate(()=>document.documentElement.dataset.flat),'1','flat mock-up sideways');
        assert.ok((await mk.evaluate(()=>[...document.querySelectorAll('.screen>*')].map(e=>e.style.transform))).every(t=>t==='none'),'no scale() sideways');
        await mk.setViewportSize({width:390,height:844});await mk.waitForTimeout(400);assert.equal(await mk.evaluate(()=>document.documentElement.dataset.flat),'1','flat after turning upright');
        await mk.setViewportSize({width:844,height:390});await mk.waitForTimeout(400);assert.equal(await mk.evaluate(()=>document.documentElement.dataset.flat),'1','flat after turning back');
        for(const u of ['/','/?widok=rodzic','/?widok=opiekun']){const q=watch(await ctx.newPage(),name+' poziomo '+u);await q.goto(origin+u);await q.waitForTimeout(600);
          assert.ok(await q.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,u+': no sideways scroll at 844×390');
          const top=await q.evaluate(s=>document.querySelector(s).getBoundingClientRect().top,'#famGlu');assert.ok(top<390,u+': the reading starts on the first screen sideways ('+top+')');await q.close();}
        await ctx.close();}
      // 2. The reading's state follows the case, and the timeline reads clock · who · what.
      const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
      const pt=watch(await ctx.newPage(),name+' pacjent');await pt.goto(origin+'/');
      // The demo panel opens on request ("Panel pokazu"), and the choice is kept in this browser.
      await pt.click('.role-line a[href="#demoPanel"]');assert.equal(await pt.isVisible('#demoPanel'),true,'the panel opens on request');
      assert.equal(await pt.evaluate(()=>location.hash),'','no #hash for the panel');await pt.waitForSelector('#goQuick:not([disabled])');
      assert.equal(await state(pt),'none');
      // The patient's phone is the child's screen of the mock-up (2026-12-30, owner's screenshot): no simulator, server,
      // sample or desk words; the reading, one sentence, the alarm's steps, nothing to confirm, no buttons.
      const seen=async()=>(await pt.evaluate(()=>document.querySelector('main').innerText));
      assert.equal(await pt.textContent('#famPill'),'Ola, 9 lat','the fictional patient by name (owner, 2026-12-30)');assert.equal(await pt.isVisible('#famReact'),false,'the child does not react');
      await pt.click('#goQuick');
      await until(async()=>await state(pt)==='alarm',15000,'alarm state');
      await until(async()=>/Niski odczyt\. GlukoCare powiadamia bliskich\. Nie musisz niczego potwierdzać\./.test(await pt.textContent('#famMsgText')),10000,'child: low reading, carers told');
      {const t=(await seen()).split('Panel pokazu')[1].split('Historia zdarzeń')[0];
        for(const bad of [/symulator/i,/Serwer online/,/próbek/,/Dyżur GlukoCare nie przejął/,/Pętla bezpieczeństwa/,/Kropki/])assert.doesNotMatch(t,bad,'child screen: '+bad);
        assert.match(t,/Przebieg alarmu/);assert.match(t,/Nie musisz niczego potwierdzać/);
        assert.equal(await pt.locator('#famPhone button:visible').count(),0,'no button on the child\'s screen');
        assert.equal(await pt.evaluate(()=>document.getElementById('famSpark').hasAttribute('hidden')),false,'the reading\'s line');}
      await until(async()=>await state(pt)==='contact',20000,'contact state');
      assert.match(await pt.textContent('#readState'),/to nie jest potwierdzenie pomocy/);
      const row=await pt.evaluate(()=>{const li=document.querySelector('#timeline li');return li&&{time:li.querySelector('time').textContent,who:li.querySelector('strong').textContent,what:li.querySelector('span').textContent};});
      assert.ok(row,'timeline rows');assert.match(row.time,/^\d{2}:\d{2}:\d{2}$/,'clock time');assert.equal(row.who,'System');assert.ok(row.what.length>3&&!/^\+/.test(row.what));
      await pt.click('#moreScenarios summary');await pt.click('#goSensor');
      await until(async()=>await state(pt)==='sensor',15000,'sensor state');
      // A lost server on the carer's phone only: told as a lost server.
      const a=watch(await ctx.newPage(),name+' opiekun');await a.goto(origin+'/?widok=opiekun');await a.waitForSelector('#serverLoss:not([hidden])',{timeout:15000});
      await a.click('#serverLoss');await until(async()=>await state(a)==='server',12000,'server state');
      assert.match(await a.textContent('#readState'),/Brak połączenia z serwerem/);
      assert.notEqual(await state(pt),'server','the patient phone keeps its server');
      // The menu's own places scroll without changing the address (on Pages the #hash names the view).
      const m=watch(await ctx.newPage(),name+' menu');await m.goto(origin+'/?widok=opiekun');await m.waitForSelector('#famPhone:not([hidden])');
      assert.equal(await m.locator('#navMore .gcn-menu a').count(),6,'six links in the family app\'s menu');
      await m.click('#navMore summary');await m.click('#navOwnHistory');await m.waitForTimeout(400);
      assert.equal(await m.evaluate(()=>location.hash),'','no #hash from the menu');
      assert.equal(await m.textContent('#introTitle'),'Zgłoszenie','still the carer view');
      assert.equal(await m.evaluate(()=>document.getElementById('navMore').open),false,'the menu closes');
      await m.click('#navMore summary');await m.click('#navOwnSettings');await m.waitForTimeout(300);
      await m.click('#settingsCard a[href="#toolsBox"]');await m.waitForTimeout(300);
      assert.equal(await m.evaluate(()=>document.getElementById('toolsBox').open),true,'"Narzędzia" in the settings opens the tools');
      // The watching parent (second UX audit point 5): the case without buttons, and one way to act as carer A.
      const o=watch(await ctx.newPage(),name+' rodzic');await o.goto(origin+'/?widok=rodzic');await o.waitForSelector('#famPhone:not([hidden])');
      assert.equal(await o.isVisible('#famActs'),false,'no buttons for the watching parent');assert.equal(await o.isVisible('#famSwitch'),true,'the parent can act as carer A');
      assert.match(await o.textContent('#famPill'),/podgląd/);await o.click('#famSwitch');await o.waitForURL(/widok=opiekun/);await o.waitForSelector('#famPhone:not([hidden])');
      assert.equal(await o.isVisible('#famSwitch'),false);assert.equal(await o.textContent('#famPill'),'Opiekun A');
      await ctx.close();
      console.log('PASS: UX audit in '+name+': no sideways scroll at 320–1440 px and 844×390, reading first, demo panel on request, six-link menu, watching parent apart from carer A, reading states, readable timeline, flat mock-up upright and sideways');
    }finally{await browser.close();}}
  assert.deepEqual(errors,[],'no script errors');
}finally{server.kill();}
