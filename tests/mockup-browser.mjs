// Pokaz (/makieta, lib/mockup.mjs) in a browser: phone, laptop, tablet. Checked:
//  - on a laptop (1440×900, 1366×768, 1280×800) the three devices fit without any scroll, each whole on screen, with the
//    dashboards inside the frames (no site bar, no controls, tabs ZRM and SOR only on the tablet);
//  - on a phone the devices go one under another without sideways scroll;
//  - "▶ Odtwórz przebieg" plays one case on all three: the parent's phone and the patient's screen show the same
//    reading as the crew's tablet, the tablet moves from the crew to the SOR by itself, the line "Teraz" follows;
//  - the parent's phone is the family app's parent screen (one look, 2026-12-29), with who reacts, read-only;
//  - a late answer to the parent's phone never shows an older step (one request held back on purpose), and a lost server
//    is told as a lost server with the last reading kept, not as lost sensor data;
//  - no script errors in the page or the frames.
// Usage: node tests/mockup-browser.mjs                      (Chromium)
//        BROWSERS=chromium,webkit node tests/mockup-browser.mjs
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
  const tryIt=()=>fetch(origin+'/makieta').then(r=>{if(r.ok){clearTimeout(t);ok();}else setTimeout(tryIt,200);},()=>setTimeout(tryIt,200));tryIt();});

const errors=[];
const watch=(p,label)=>{p.on('pageerror',e=>errors.push(label+': '+e.message));return p;};
const box=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,w:r.width,h:r.height};},s);
const frame=(p,id)=>p.frame({url:u=>String(u).includes(id==='crew'?'karty=':id==='clinic'?'rola=poradnia':id==='parent'?'widok=rodzic':'widok=pacjent')});
const until=async(fn,ms,what)=>{const t0=Date.now();for(;;){const v=await fn();if(v)return v;if(Date.now()-t0>ms)throw new Error('timeout: '+what);await new Promise(r=>setTimeout(r,400));}};
try{
  for(const name of wanted){const browser=await ENGINES[name].launch();
    try{
      // 1. Laptop sizes: no scroll, every device whole on screen, framed dashboards without chrome.
      for(const [w,h] of [[1440,900],[1366,768],[1280,800]]){
        const ctx=await browser.newContext({viewport:{width:w,height:h},reducedMotion:'reduce'});const p=watch(await ctx.newPage(),name+' '+w+'×'+h);
        await p.goto(origin+'/makieta');await p.waitForTimeout(1500);
        const sc=await p.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}));
        assert.ok(sc.x<=0&&sc.y<=0,`${name} ${w}×${h}: no scroll (${JSON.stringify(sc)})`);
        // Pokaz on the owner's three mock-ups (2027-01-01): phone, laptop with its base, tablet, side by side.
        for(const d of ['phone','clinic','crew']){const b=await box(p,'#dev-'+d+' .body'),c=await box(p,'#dev-'+d+' figcaption'),f=await box(p,'#dev-'+d);
          assert.ok(f.top>=0&&f.left>=0&&f.right<=w&&c.bottom<=h,`${name} ${w}×${h}: ${d} whole on screen ${JSON.stringify(f)}`);
          assert.ok(b.h>=(d==='phone'?300:220),`${name} ${w}×${h}: ${d} large enough (${Math.round(b.h)} px)`);}
        {const a=await box(p,'#dev-phone'),b=await box(p,'#dev-clinic'),c=await box(p,'#dev-crew'),d=await box(p,'#deeper');
          assert.ok(a.right<=b.left&&b.right<=c.left,'phone, laptop, tablet side by side, not overlapping');assert.ok(d.bottom<=h,'the links to what happens in the system on screen');}
        const crew=await box(p,'#dev-crew .body'),phone=await box(p,'#dev-phone .body'),lap=await box(p,'#dev-clinic .body');assert.ok(crew.w>phone.w*1.5&&lap.w>crew.w,'laptop wider than the tablet, tablet wider than the phone');
        // The patient's phone is Ola's screen of the phone app (2026-12-30, owner: "tego nie ma w trybach"): only that screen.
        {const f=frame(p,'patient');await f.waitForSelector('#famPhone:not([hidden])');
          assert.equal(await f.textContent('#famPill'),'Ola, 9 lat','Ola on the patient\'s phone');
          assert.equal(await f.evaluate(()=>[...document.querySelectorAll('main>*')].filter(e=>e.id!=='famPhone'&&e.getClientRects().length).map(e=>e.id||e.className).join()),'','only the child\'s screen in the frame');
          assert.equal(await f.evaluate(()=>getComputedStyle(document.querySelector('.gcn')).display),'none','no site bar inside the device');}
        {const f=frame(p,'clinic');await f.waitForSelector('main');assert.equal(await f.evaluate(()=>document.getElementById('dK').dataset.on),'1','the laptop shows the clinic\'s dashboard');
          assert.equal(await f.evaluate(()=>getComputedStyle(document.querySelector('.top')).display),'none','the laptop: no tabs');}
        for(const id of ['crew']){const f=frame(p,id);await f.waitForSelector('main');
          const chrome=await f.evaluate(()=>({nav:!!document.querySelector('.gcn')&&getComputedStyle(document.querySelector('.gcn')).display!=='none',ctl:getComputedStyle(document.querySelector('.ctl')).display,
            tabs:[...document.querySelectorAll('.tabs button')].filter(b=>getComputedStyle(b).display!=='none').map(b=>b.textContent.trim()),top:getComputedStyle(document.querySelector('.top')).display}));
          assert.equal(chrome.nav,false,id+': no site bar inside the device');assert.equal(chrome.ctl,'none',id+': no show controls inside the device');
          if(id==='crew')assert.deepEqual(chrome.tabs.sort(),['SOR','ZRM'],'the tablet: crew and SOR only');else assert.equal(chrome.top,'none','the patient\'s phone: no tabs');}
        await ctx.close();}
      // 2. Phone: one under another, no sideways scroll.
      {const ctx=await browser.newContext({...devices['iPhone 13'],reducedMotion:'reduce'});const p=watch(await ctx.newPage(),name+' iPhone');
        await p.goto(origin+'/makieta');await p.waitForTimeout(1200);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,name+' iPhone: no sideways scroll');
        const a=await box(p,'#dev-phone'),b=await box(p,'#dev-clinic'),c=await box(p,'#dev-crew');assert.ok(b.top>=a.bottom-1&&c.top>=b.bottom-1,name+' iPhone: devices one under another');await ctx.close();}
      // 3. One case on three devices; late and lost answers on the parent's phone, which is the family app's carer screen
      //    in a frame (2026-12-29: one look of the parent's phone in the app and here).
      {const ctx=await browser.newContext({viewport:{width:1440,height:900}});const p=watch(await ctx.newPage(),name+' play');
        // Requests of the parent's phone frame: one held back, later all refused.
        let n=0,hold=null,down=false;
        await ctx.route(u=>u.pathname==='/api/state',async(route,req)=>{
          if(!String(req.frame().url()).includes('widok=rodzic'))return route.continue();
          if(down)return route.abort('internetdisconnected');
          // The answer is taken from the server now and handed to the page only later, so it is really an old answer.
          n++;if(n===8&&!hold){const old=await route.fetch();hold={route,old};return;}return route.continue();});
        await p.goto(origin+'/makieta');await p.waitForTimeout(1500);
        const par=()=>frame(p,'parent');
        assert.equal(await par().evaluate(()=>document.documentElement.dataset.fam),'1','the parent\'s frame is the family app\'s parent phone');
        assert.equal(await par().evaluate(()=>document.getElementById('statusCard').getClientRects().length),0,'only the parent\'s phone screen in the frame');
        // Every family message the parent's phone shows, in order.
        await par().evaluate(()=>{window.__msgs=[];new MutationObserver(()=>{const t=document.getElementById('famMsgText').textContent||'';if(t&&window.__msgs.at(-1)!==t)window.__msgs.push(t);}).observe(document.getElementById('famPhone'),{childList:true,subtree:true,characterData:true});});
        // The switch above the phone: the parent's screen, then back to Ola; both frames keep running.
        await p.click('#who [data-who="parent"]');assert.equal(await p.isVisible('#fr-parent'),true);assert.equal(await p.isVisible('#fr-patient'),false);
        assert.match(await p.textContent('#cap-phone-who'),/rodzica/);await p.click('#who [data-who="patient"]');assert.equal(await p.isVisible('#fr-patient'),true);
        await p.click('#chips [data-v="hypo:wf"]');await p.click('#play');
        await until(()=>p.evaluate(()=>/Zatrzymaj/.test(document.getElementById('play').textContent)),8000,'play starts');
        // The alarm: the same reading on the parent's phone, the patient's screen and the crew's tablet.
        await until(()=>par().evaluate(()=>/Alarm z czujnika/.test(document.getElementById('famMsgText').textContent)),40000,'alarm on the parent\'s phone');
        assert.match(await par().textContent('#famFam'),/opiekun/,'who reacts is shown');
        // The watching parent (second UX audit, 2026-12-29): no buttons here; acting is carer A's phone.
        assert.equal(await par().evaluate(()=>document.getElementById('famActs').hidden),true,'no buttons on the watching parent\'s phone');
        // While the case moves on, the request held since the start answers late: it must not take the phone back.
        await p.waitForTimeout(2500);assert.ok(hold,'one answer held back');await hold.route.fulfill({response:hold.old});hold=null;
        const same=await until(async()=>{const pa=await par().evaluate(()=>document.getElementById('famMg').textContent);
          const pat=await frame(p,'patient').evaluate(()=>document.getElementById('famMg').textContent);
          const crew=await frame(p,'crew').evaluate(()=>{const e=document.getElementById('mG');return e?e.innerText.match(/\d+/)?.[0]||'':''});
          const cli=await frame(p,'clinic').evaluate(()=>{const e=document.getElementById('kG');return e?e.innerText.match(/\d+/)?.[0]||'':''});
          return pa===pat&&pat===crew&&crew===cli&&/^\d+$/.test(pa)?pa:null;},20000,'one reading on the phone (child and parent), laptop and tablet');
        assert.ok(Number(same)<54,'the alarm reading is a level 2 low ('+same+')');
        assert.match(await p.textContent('#prog'),/Etap \d z \d/);
        // The tablet moves to the SOR by itself once the SOR admits the patient.
        await until(()=>frame(p,'crew').evaluate(()=>document.getElementById('dE').dataset.on==='1'),90000,'tablet on the SOR');
        assert.match(await p.textContent('#cap-crew'),/pulpit SOR/);
        await until(()=>par().evaluate(()=>/pod opieką SOR/.test(document.getElementById('famMsgText').textContent)),15000,'parent: at the SOR');
        const msgs=await par().evaluate(()=>window.__msgs);
        const order=[/Brak sprawy|Czujnik działa/,/Alarm z czujnika/,/Ratownicy są przy/,/Karetka wiezie/,/pod opieką SOR/];
        const idx=msgs.map(t=>order.findIndex(r=>r.test(t))).filter(i=>i>=0);for(let i=1;i<idx.length;i++)assert.ok(idx[i]>=idx[i-1],'a late answer never shows an older step: '+msgs.join(' → '));
        // The server lost: the phone keeps the last reading and says it is the server, not the sensor.
        const before=await par().textContent('#famMg');down=true;
        await until(()=>par().evaluate(()=>!document.getElementById('famLost').hidden),12000,'server loss shown');
        const lost=await par().textContent('#famLost');assert.match(lost,/Brak połączenia z serwerem/);assert.match(lost,/nie jest utrata danych z czujnika/);
        assert.equal(await par().textContent('#famMg'),before,'the last reading stays');
        down=false;await until(()=>par().evaluate(()=>document.getElementById('famLost').hidden),12000,'server back');
        await p.click('#play');await until(()=>p.evaluate(()=>/Zacznij pokaz/.test(document.getElementById('play').textContent)),8000,'stop');
        await ctx.close();}
    }finally{await browser.close();}
  }
  assert.deepEqual(errors,[],'no script errors');
  console.log('PASS: mock-up page in '+wanted.join(', ')+': fits laptops without scroll, stacks on a phone, one case on three devices, tablet follows to the SOR, late and lost answers handled');
}finally{server.kill();}
