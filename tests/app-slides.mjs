// App mock-up slides on Start (2026-12-29, owner: "tak to ma wyglądać … na stronie takie slajdy z makiet"): the screens of
// the iPhone app (child and parent, one app with two roles) as slides in phone frames. Checked here:
//  - the files: nine small WebP pictures in media/, the page asks for each one, the first loads at once, the rest lazily;
//  - the words: fictional data, a mock-up drawn from the app's code (not a screenshot), contact is not help;
//  - the worker: the nine named pictures only, after sign-in, from the assets; local.mjs serves them as image/webp;
//  - in a browser (390 px phone and 1440 px laptop): one slide in the middle is marked, arrows, dots and tabs move it,
//    "Pokaż, jak działa" plays the screens and stops on a second press, a swipe
//    (scroll) marks the slide now in the middle, nothing pushes the page sideways, no script errors.
// Usage: node tests/app-slides.mjs                    (Chromium)
//        BROWSERS=chromium,webkit node tests/app-slides.mjs
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {LANDING_PAGE} from '../lib/landing.mjs';
import worker from '../worker/index.js';

const root=new URL('../',import.meta.url);
const N=9;

// 1. The files and the page.
for(let i=1;i<=N;i++){
  const f=new URL(`media/aplikacja-${i}.webp`,root),b=readFileSync(f);
  assert.equal(b.toString('latin1',0,4)+b.toString('latin1',8,12),'RIFFWEBP',`slide ${i} is a WebP picture`);
  assert.ok(statSync(f).size<120*1024,`slide ${i} under 120 KB`);
  assert.match(LANDING_PAGE,new RegExp(`<img src="media/aplikacja-${i}\\.webp" width="621" height="1302" alt="[^"]{10,}"${i===1?'':' loading="lazy"'} decoding="async">`),`slide ${i}: picture with size and description${i===1?'':', loaded lazily'}`);
}
const sec=LANDING_PAGE.slice(LANDING_PAGE.indexOf('id="aplikacja"'),LANDING_PAGE.indexOf('id="model"'));
assert.equal((sec.match(/<li id="appS\d"/g)||[]).length,N,'nine slides');
assert.equal((sec.match(/<button type="button" aria-label="Slajd \d"/g)||[]).length,N,'one dot per slide');
assert.match(sec,/Dane fikcyjne/);assert.match(sec,/nie zrzut z telefonu/,'says it is a mock-up');
assert.match(sec,/Kontakt nie jest dowodem pomocy/);assert.match(sec,/niczego nie musi potwierdzać/,'the child confirms nothing');
assert.doesNotMatch(sec,/App Store|TestFlight|pobierz/i,'no promise of a released app');
assert.equal((sec.match(/class="sHelp" role="tabpanel"/g)||[]).length,4,'instructions for each tab');
assert.match(sec,/nie klikaj „Przejmij alert”/,'the old demo hint lives in the show panel instructions');
assert.match(sec,/niczego nie musi potwierdzać/);assert.match(sec,/nie oznacza utraty danych z czujnika/,'server loss is not sensor loss');
assert.doesNotMatch(sec,/kalkulator|dawk[ai] (insuliny|glukagonu)/i,'no tools the app does not have, no doses');

// 2. The worker: named pictures only, after sign-in.
const asked=[];
const ASSETS={async fetch(/** @type {Request} */ r){asked.push(new URL(r.url).pathname);return new Response('x',{headers:{'Content-Type':'image/webp'}});}};
const call=(path,env={ASSETS})=>worker.fetch(new Request('https://demo.invalid'+path,{headers:{'oai-authenticated-user-id':'slides-test'}}),env);
for(let i=1;i<=N;i++){await call(`/media/aplikacja-${i}.webp`);assert.equal(asked.pop(),`/aplikacja-${i}.webp`);}
for(const p of ['/media/aplikacja-10.webp','/media/aplikacja-0.webp','/media/aplikacja-1.png','/media/other.webp'])
  {await call(p);assert.equal(asked.length,0,p+' is not handed to the assets');}
assert.equal((await worker.fetch(new Request('https://demo.invalid/media/aplikacja-1.webp'),{ASSETS})).status,401,'no pictures without sign-in');
assert.match((await call('/start')).headers.get('content-security-policy')||'',/img-src 'self'/,'Start lets its own pictures in');
console.log('PASS: app slides: nine WebP pictures, page markup, worker route behind sign-in');

// 3. In a browser.
const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const child=await new Promise((resolve,reject)=>{const c=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
  c.stdout.on('data',d=>{if(String(d).includes('GlukoCare demo'))resolve(c);});c.on('exit',code=>{if(code)reject(new Error('local.mjs: '+code));});});
try{
  const r=await fetch(origin+'/media/aplikacja-1.webp');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/webp');
  const {chromium,webkit,devices}=await import('playwright');
  const ENGINES={chromium:{type:chromium,phone:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}},webkit:{type:webkit,phone:devices['iPhone 13']}};
  for(const name of (process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean)){
    const e=/** @type {any} */ (ENGINES)[name];if(!e)throw new Error('unknown browser '+name);
    const browser=await e.type.launch();
    try{
      for(const [label,device] of [['telefon',e.phone],['laptop',{viewport:{width:1440,height:900}}]]){
        const ctx=await browser.newContext({...device,reducedMotion:'reduce'});const page=await ctx.newPage();
        const errors=[];page.on('pageerror',x=>errors.push(String(x)));
        await page.goto(origin+'/start#aplikacja',{waitUntil:'load'});
        await page.locator('#appSlides').scrollIntoViewIfNeeded();
        await page.waitForFunction(()=>{const i=/** @type {HTMLImageElement} */(document.querySelector('#appS1 img'));return i.complete&&i.naturalWidth===621;},null,{timeout:10000});
        const on=()=>page.evaluate(()=>[...document.querySelectorAll('#appSlides li')].findIndex(li=>li.hasAttribute('data-on')));
        const dot=()=>page.evaluate(()=>[...document.querySelectorAll('#appDots button')].findIndex(b=>b.hasAttribute('aria-current')));
        const settle=async(want)=>page.waitForFunction(w=>[...document.querySelectorAll('#appSlides li')].findIndex(li=>li.hasAttribute('data-on'))===w,want,{timeout:5000});
        assert.equal(await on(),0,`${name}/${label}: the first slide is marked`);assert.equal(await dot(),0);
        if(label==='laptop'){
          assert.equal(await page.isDisabled('#appPrev'),true,'no going back from the first slide');
          await page.click('#appNext');await settle(1);await page.click('#appNext');await settle(2);
          assert.equal(await dot(),2,`${name}: arrows move the slides and the dots follow`);
          await page.click('#appPrev');await settle(1);
          // Tabs (2026-12-29 owner: "dalsze instrukcje … w zakładkach"): a tab jumps to its part, the marked tab follows the slide.
          const tab=()=>page.evaluate(()=>[...document.querySelectorAll('#appTabs button')].findIndex(b=>b.getAttribute('aria-selected')==='true'));
          assert.equal(await tab(),1,'slide 2 is in the child part');
          await page.click('#appTabs button:nth-child(3)');await settle(3);assert.equal(await tab(),2,'Rodzic opens the parent part');
          // Instructions per tab (2026-12-29 owner: "sam napisz instrukcje … te jakie były w menu"): only the tab's own panel shows.
          const help=()=>page.evaluate(()=>[...document.querySelectorAll('.sHelp')].map(h=>!h.hidden));
          assert.deepEqual(await help(),[false,false,true,false],'the parent instructions show with the parent tab');
          assert.match(await page.textContent('#appHelp2'),/Przejęcie to jeszcze nie kontakt, a kontakt nie jest dowodem pomocy/);
          await page.click('#appTabs button:nth-child(4)');await settle(8);assert.equal(await tab(),3);
          // "Pokaż, jak działa": from the first screen, then on by itself; a second press stops it.
          await page.click('#appPlay');await settle(0);assert.equal(await page.getAttribute('#appPlay','aria-pressed'),'true');
          await page.waitForFunction(()=>document.querySelector('#appS2')?.hasAttribute('data-on'),null,{timeout:6000});
          await page.click('#appPlay');assert.equal(await page.getAttribute('#appPlay','aria-pressed'),'false','pressed again: stopped');
          await page.waitForTimeout(4200);assert.equal(await on(),1,'stopped: the slide stays');
        }else{
          assert.equal(await page.isVisible('#appPrev'),false,'on the phone the slides are swiped, no arrows');
          // A swipe is a scroll of the track: the slide that ends in the middle is marked.
          await page.evaluate(()=>{const t=document.getElementById('appSlides'),li=/** @type {HTMLElement} */(t.children[3]);t.scrollLeft=li.offsetLeft+li.offsetWidth/2-t.clientWidth/2;});
          await settle(3);assert.equal(await dot(),3,`${name}: a swipe marks the slide in the middle`);
          await page.waitForTimeout(300);const box=await page.locator('#appS4 img').boundingBox();
          assert.ok(box&&box.x>=0&&box.x+box.width<=390,JSON.stringify(box)+' '+`${name}: the slide in the middle fits the phone`);
        }
        await page.click('#appDots button:nth-child(9)');await settle(8);
        if(label==='laptop')assert.equal(await page.isDisabled('#appNext'),true,'no going on past the last slide');
        await page.focus('#appSlides');await page.keyboard.press('ArrowLeft');await settle(7);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${name}/${label}: no sideways scroll of the page`);
        assert.deepEqual(errors,[],`${name}/${label}: no script errors`);
        await ctx.close();
      }
      console.log(`PASS: app slides in ${name}: phone swipe and laptop arrows, dots and keys, no sideways scroll`);
    }finally{await browser.close();}
  }
}finally{child.kill();}
