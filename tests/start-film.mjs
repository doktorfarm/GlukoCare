// The film on Start (2026-12-25; 2026-12-26 sharper files and the band moved above the opening, owner: "jak jest w innych przypadkach w podobnym produkcie gdzie taki film jest
// umieszczony na stronie?" → plan approved: a silent looping clip without a frame under the opening, and "Obejrzyj film"
// opening the full version with sound in a window). Checked here:
//  - the files: small enough for the repository and Pages, MP4 with the index first (Safari starts before the end
//    arrives), the loop without sound, the full version with it;
//  - the page: the loop is muted, inline on iPhone, loads nothing up front and never takes focus; the full version is
//    not loaded until asked for; the page's own policy lets the films and the poster in, nothing else;
//  - the worker: three named files only, after sign-in, a Range request passed on; without assets it says so;
//  - local.mjs answers Range requests like Cloudflare (Safari plays video only with them);
//  - in a browser: the loop starts only on screen and never with reduced motion; the window plays the film with sound,
//    pauses the loop while open, and on Esc or ×  stops the film and gives the loop back.
// Usage: node tests/start-film.mjs                    (Chromium)
//        BROWSERS=chromium,webkit node tests/start-film.mjs
// Fictional film only; nothing leaves this machine.
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {LANDING_PAGE} from '../lib/landing.mjs';
import worker from '../worker/index.js';

const root=new URL('../',import.meta.url);
const file=n=>new URL('media/'+n,root);

// 1. The files.
const MB=1024*1024;
// 2026-12-26 ("film bardzo nieostry"): the first files were 1280×544 at 0.5 Mb/s and 1080p at 1.3 Mb/s, too soft for
// this film's fine type and particles. Now full width and enough bits, still small enough for Pages and a phone.
assert.ok(statSync(file('start-film-petla.mp4')).size<5*MB,'loop under 5 MB');
assert.ok(statSync(file('start-film.mp4')).size<10*MB,'full film under 10 MB');
// Picture size from the video track header (tkhd: 16.16 width and height in its last 8 bytes).
const size=(/** @type {string} */ n)=>{const b=readFileSync(file(n));let t=b.indexOf('tkhd');const out=[];
  while(t>0){const at=t+(b[t+4]===1?92:80);const w=b.readUInt32BE(at)>>>16,h=b.readUInt32BE(at+4)>>>16;if(w)out.push([w,h]);t=b.indexOf('tkhd',t+4);}
  return out[0];};
assert.deepEqual(size('start-film-petla.mp4'),[1920,816],'the loop is full width (the film without its black bars)');
assert.deepEqual(size('start-film.mp4'),[1920,816],'the full film is full width too');
const kbps=(/** @type {string} */ n)=>statSync(file(n)).size*8/28.37/1000;
assert.ok(kbps('start-film-petla.mp4')>800,'the loop has enough bits to stay sharp (not the 0.5 Mb/s of the first try)');
assert.ok(kbps('start-film.mp4')>1800,'the full film has enough bits to stay sharp');
assert.ok(statSync(file('start-film-plakat.jpg')).size<150*1024,'poster under 150 KB');
for(const n of ['start-film-petla.mp4','start-film.mp4']){
  const b=readFileSync(file(n)),moov=b.indexOf('moov'),mdat=b.indexOf('mdat');
  assert.ok(moov>0&&mdat>0&&moov<mdat,n+': index (moov) before the data, so playback starts while loading');
}
assert.equal(readFileSync(file('start-film-petla.mp4')).indexOf('soun'),-1,'the loop has no sound track');
assert.ok(readFileSync(file('start-film.mp4')).indexOf('soun')>0,'the full film has sound');

// 2. The page.
const loopTag=/<video[^>]*id="filmLoop"[^>]*>/.exec(LANDING_PAGE)?.[0]||'';
for(const a of ['muted','loop','playsinline','preload="none"','aria-hidden="true"','tabindex="-1"','poster="media/start-film-plakat.jpg"'])assert.ok(loopTag.includes(a),'loop: '+a);
assert.doesNotMatch(loopTag,/autoplay|controls/,'the loop starts from the script (on screen, motion allowed), never by itself');
assert.match(LANDING_PAGE,/<source src="media\/start-film-petla\.mp4" type="video\/mp4">/);
const fullTag=/<video[^>]*id="filmFull"[^>]*>/.exec(LANDING_PAGE)?.[0]||'';
for(const a of ['controls','playsinline','preload="none"'])assert.ok(fullTag.includes(a),'full film: '+a);
assert.doesNotMatch(fullTag,/src=|muted|autoplay/,'the full film loads only when asked for, with sound');
assert.match(LANDING_PAGE,/id="filmOpen" href="media\/start-film\.mp4"/,'the film band has its button');
assert.doesNotMatch(LANDING_PAGE,/id="filmHero"/,'one film button: the band right above the opening has it, no second one');
assert.match(LANDING_PAGE,/Dane i osoby są fikcyjne/,'the film says it is fictional');
// Order (2026-12-26): the film opens the page and ends on the opening's headline, so the opening follows it.
const at=(/** @type {string} */ x)=>LANDING_PAGE.indexOf(x);
assert.ok(at('</nav>')<at('id="film"')&&at('id="film"')<at('id="top"')&&at('id="top"')<at('id="czas"'),'top bar, then the film, then the opening, then the rest');
assert.equal(LANDING_PAGE.slice(at('id="film"'),at('id="top"')).search(/<h[1-6]/),-1,'no heading above the page\'s h1 in the film band');
assert.match(LANDING_PAGE,/<section class="film" id="film" aria-label="Film GlukoCare, 28 sekund">/,'the band is named for screen readers');
assert.match(LANDING_PAGE,/prefers-reduced-motion: reduce/,'the script asks for reduced motion');

// 3. The worker.
const asked=[];
const ASSETS={async fetch(/** @type {Request} */ r){asked.push([new URL(r.url).pathname,r.headers.get('range'),r.method]);return new Response('x',{status:206,headers:{'Content-Type':'video/mp4'}});}};
const call=(path,init={},env={ASSETS})=>worker.fetch(new Request('https://demo.invalid'+path,{...init,headers:{'oai-authenticated-user-id':'film-test',...(init.headers||{})}}),env);
const start=await call('/start');
assert.equal(start.status,200);
const csp=start.headers.get('content-security-policy')||'';
assert.match(csp,/media-src 'self'/);assert.match(csp,/img-src 'self'/);assert.match(csp,/default-src 'none'/);assert.doesNotMatch(csp,/connect-src/,'Start still calls nothing');
let r=await call('/media/start-film.mp4',{headers:{range:'bytes=0-'}});
assert.equal(r.status,206);assert.deepEqual(asked.pop(),['/start-film.mp4','bytes=0-','GET']);
r=await call('/media/start-film-petla.mp4',{method:'HEAD'});assert.equal(r.status,206);assert.deepEqual(asked.pop(),['/start-film-petla.mp4',null,'HEAD']);
r=await call('/media/start-film-plakat.jpg');assert.deepEqual(asked.pop(),['/start-film-plakat.jpg',null,'GET']);
for(const p of ['/media/other.mp4','/media/start-film.mp4.bak','/media/%2e%2e/wrangler.toml','/media/'])
  {await call(p);assert.equal(asked.length,0,p+' is not handed to the assets');}
assert.equal((await call('/media/start-film.mp4',{method:'POST'})).status,405);
r=await call('/media/start-film.mp4',{},{});assert.equal(r.status,404);assert.match(await r.text(),/Film nie jest dostępny/);
r=await worker.fetch(new Request('https://demo.invalid/media/start-film.mp4'),{ASSETS});
assert.equal(r.status,401,'no film without sign-in');assert.equal(asked.length,0);
const toml=readFileSync(new URL('wrangler.toml',root),'utf8');
assert.match(toml,/^\[assets\]\ndirectory = "\.\/media"\nbinding = "ASSETS"\nrun_worker_first = true$/m,'assets only through the worker');
assert.match(readFileSync(new URL('hosted/build.mjs',root),'utf8'),/copyFileSync\(new URL\("media\/" \+ f, root\)/,'Pages gets the media folder');
console.log('PASS: Start film files, page markup and policy, worker route behind sign-in');

// 4. local.mjs: Range answers like Cloudflare, then the browser.
const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const child=await new Promise((resolve,reject)=>{const c=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
  c.stdout.on('data',d=>{if(String(d).includes('GlukoCare demo'))resolve(c);});c.on('exit',code=>{if(code)reject(new Error('local.mjs: '+code));});});
try{
  const size=statSync(file('start-film.mp4')).size;
  r=await fetch(origin+'/media/start-film.mp4',{headers:{range:'bytes=0-99'}});
  assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes 0-99/'+size);assert.equal((await r.arrayBuffer()).byteLength,100);
  r=await fetch(origin+'/media/start-film.mp4',{headers:{range:'bytes=-10'}});
  assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),`bytes ${size-10}-${size-1}/${size}`);
  r=await fetch(origin+'/media/start-film.mp4',{headers:{range:'bytes='+size+'-'}});assert.equal(r.status,416);
  r=await fetch(origin+'/media/start-film-plakat.jpg');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');assert.equal(r.headers.get('accept-ranges'),'bytes');
  console.log('PASS: local server answers Range requests for the film');

  const {chromium,webkit,devices}=await import('playwright');
  const ENGINES={chromium:{type:chromium,device:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}},webkit:{type:webkit,device:devices['iPhone 13']}};
  // Counts play() per video without needing the codec (Playwright's Chromium has no H.264).
  const spy=()=>{window.__plays={};const orig=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.__plays[this.id]=(window.__plays[this.id]||0)+1;return orig.call(this);};};
  for(const name of (process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean)){
    const e=/** @type {any} */ (ENGINES)[name];if(!e)throw new Error('unknown browser '+name);
    const browser=await e.type.launch();
    try{
      for(const motion of ['reduce','no-preference']){
        const ctx=await browser.newContext({...e.device,reducedMotion:motion});const page=await ctx.newPage();
        const errors=[];page.on('pageerror',x=>errors.push(String(x)));
        await page.addInitScript(spy);
        // Off screen first: open further down (the band is now at the top), then come back up to it.
        await page.goto(origin+'/start#czas',{waitUntil:'load'});
        await page.waitForTimeout(400);
        assert.equal(await page.evaluate(()=>window.__plays.filmLoop||0),0,name+'/'+motion+': the loop does not start off screen');
        await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(600);
        const band=await page.locator('#filmLoop').boundingBox();
        assert.ok(band&&band.y<120&&band.y+band.height<=844,name+': the film is the first thing on the phone screen, whole');
        const plays=await page.evaluate(()=>window.__plays.filmLoop||0);
        if(motion==='reduce')assert.equal(plays,0,name+': no loop with reduced motion, the poster stays');
        else assert.ok(plays>=1,name+': the loop starts on screen');
        assert.equal(await page.evaluate(()=>/** @type {HTMLVideoElement} */(document.getElementById('filmLoop')).muted),true);
        // The window: film with sound, loop paused, Esc stops it.
        await page.locator('#filmOpen').click();
        assert.equal(await page.evaluate(()=>/** @type {HTMLDialogElement} */(document.getElementById('filmDlg')).open),true,name+': window open');
        const full=await page.evaluate(()=>{const v=/** @type {HTMLVideoElement} */(document.getElementById('filmFull'));return {src:v.getAttribute('src'),muted:v.muted,plays:window.__plays.filmFull||0,loop:/** @type {HTMLVideoElement} */(document.getElementById('filmLoop')).paused};});
        assert.deepEqual(full,{src:'media/start-film.mp4',muted:false,plays:1,loop:true},name+'/'+motion+': film with sound, loop paused');
        assert.equal(page.url(),origin+'/start#czas','the button opens the window, not the file');
        await page.keyboard.press('Escape');await page.waitForTimeout(200);
        assert.deepEqual(await page.evaluate(()=>({open:/** @type {HTMLDialogElement} */(document.getElementById('filmDlg')).open,paused:/** @type {HTMLVideoElement} */(document.getElementById('filmFull')).paused})),{open:false,paused:true},name+': Esc closes and stops the film');
        // Again, then the × close button.
        await page.locator('#filmOpen').click();
        assert.equal(await page.evaluate(()=>/** @type {HTMLDialogElement} */(document.getElementById('filmDlg')).open),true,name+': the window opens again');
        const box=await page.locator('#filmFull').boundingBox(),vp=page.viewportSize();
        assert.ok(box&&vp&&box.x>=-1&&box.x+box.width<=vp.width+1,name+': the film fits the phone width');
        await page.locator('#filmClose').click();
        assert.equal(await page.evaluate(()=>/** @type {HTMLDialogElement} */(document.getElementById('filmDlg')).open),false,name+': × closes');
        assert.deepEqual(errors,[],name+': no script errors');
        await ctx.close();
      }
    }finally{await browser.close();}
    console.log('PASS: Start film in '+name+' (phone): loop only on screen and without reduced motion, window with sound, Esc and × stop it');
  }
}finally{child.kill();}
