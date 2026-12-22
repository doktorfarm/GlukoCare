// Sound, voice and notification on the AI pages in a real browser (Chromium), with the browser's audio, speech,
// notification and vibration replaced by recorders (a test machine has no speakers). Checks: off at load and silent
// while off; one tap turns it on, asks for notification permission once and announces the open alarm with 112;
// "Wycisz" stops it; in the background the confirmed contact becomes a notification that does not call it help; off
// again means silent again; the guide reads answers aloud, an emergency with the alarm sound; no script errors; on a
// phone the controls fit without sideways scroll.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,devices} from 'playwright';

const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['local.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','inherit']});
await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(new Error('server did not start')),15000);
  const tryIt=()=>fetch(origin+'/sfera').then(r=>{if(r.ok){clearTimeout(t);ok();}else setTimeout(tryIt,200);},()=>setTimeout(tryIt,200));tryIt();});

// Recorders in place of the real devices; each page keeps its log in window.__snd.
const fakes=()=>{
  const log=window.__snd={osc:[],said:[],cancel:0,notes:[],asked:0,vib:[]};
  class Osc{constructor(){this.type='sine';this.frequency={value:0};}connect(){}start(){log.osc.push(this.type+':'+this.frequency.value);}stop(){}}
  class Gain{constructor(){this.gain={setValueAtTime(){},exponentialRampToValueAtTime(){}};}connect(){}}
  window.AudioContext=class{constructor(){this.state='running';this.currentTime=0;this.destination={};}createOscillator(){return new Osc();}createGain(){return new Gain();}resume(){}};
  window.SpeechSynthesisUtterance=class{constructor(t){this.text=t;}};
  const synth={speaking:false,getVoices:()=>[{lang:'pl-PL',name:'Polski (test)'}],speak(u){log.said.push(u.text);},cancel(){log.cancel++;},addEventListener(){}};
  Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true});
  let perm='default';
  window.Notification=class{constructor(t,o){log.notes.push(t+' | '+o.body);}static get permission(){return perm;}static requestPermission(){log.asked++;perm='granted';return Promise.resolve(perm);}};
  Object.defineProperty(navigator,'vibrate',{value:(p)=>{log.vib.push(p);return true;},configurable:true});
  let hidden=false;Object.defineProperty(document,'visibilityState',{get:()=>hidden?'hidden':'visible',configurable:true});
  window.__hide=(h)=>{hidden=h;document.dispatchEvent(new Event('visibilitychange'));};
};
const snd=(page)=>page.evaluate(()=>JSON.parse(JSON.stringify(window.__snd)));
const browser=await chromium.launch();
const errors=[];
try{
  // --- Sfera AI, laptop: the whole course of the quick scenario ---
  {const ctx=await browser.newContext({viewport:{width:1280,height:900}});await ctx.addInitScript(fakes);
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push('sfera: '+e.message));
   await page.goto(origin+'/sfera');
   assert.equal(await page.locator('#sndOn').getAttribute('aria-pressed'),'false','off at load');
   assert.ok(await page.locator('#sndMute').isDisabled());
   await page.locator('#scen button[data-s="quick"]').click();
   await page.waitForFunction(()=>document.documentElement.dataset.tone==='alarm',null,{timeout:15000});
   let s=await snd(page);assert.deepEqual([s.osc.length,s.said.length,s.notes.length,s.asked],[0,0,0,0],'silent while off, nothing asked at load');
   await page.click('#sndOn');
   assert.equal(await page.locator('#sndOn').getAttribute('aria-pressed'),'true');
   await page.waitForFunction(()=>window.__snd.said.length>0);
   s=await snd(page);assert.equal(s.asked,1,'permission asked once, after the tap');
   assert.match(s.said[0],/^Uwaga! Potrzebna pomoc.*Przynieś glukagon i dzwoń pod 112/,'the open alarm calls the people around: help, glucagon, 112');assert.ok(s.osc.length>0,'a tone was played');
   assert.match(await page.locator('#sndNote').textContent(),/Głos: polski/);
   await page.click('#sndMute');assert.ok((await snd(page)).cancel>0,'Wycisz stops speech');assert.ok(await page.locator('#sndMute').isDisabled());
   // In the background the confirmed contact becomes a notification that never calls contact help.
   await page.evaluate(()=>window.__hide(true));
   await page.waitForFunction(()=>window.__snd.notes.some(n=>/Kontakt potwierdzony/.test(n)),null,{timeout:15000});
   s=await snd(page);const note=s.notes.find(n=>/Kontakt potwierdzony/.test(n));
   assert.match(note,/To nie jest potwierdzenie udzielenia pomocy/);assert.match(note,/nic nie zostało wysłane/);
   assert.ok(s.said.some(t=>/Przejęcie to nie kontakt/.test(t)),'taken is said as not contact');
   await page.evaluate(()=>window.__hide(false));
   // Test button, then off: a new run is silent again.
   const before=(await snd(page)).said.length;await page.click('#sndTest');
   await page.waitForFunction((n)=>window.__snd.said.length>n,before);assert.match((await snd(page)).said.at(-1),/To nie jest alarm medyczny/);
   await page.click('#sndOn');assert.equal(await page.locator('#sndOn').getAttribute('aria-pressed'),'false');
   const quiet=await snd(page);
   await page.locator('#scen button[data-s="quick"]').click();
   await page.waitForFunction(()=>document.documentElement.dataset.tone==='alarm',null,{timeout:15000});await page.waitForTimeout(600);
   const after=await snd(page);assert.equal(after.said.length,quiet.said.length,'silent after turning off');assert.equal(after.osc.length,quiet.osc.length);
   await ctx.close();}
  // --- The guide on /start (the one communicator), laptop: answers read aloud, emergency with the alarm sound ---
  {const ctx=await browser.newContext({viewport:{width:1280,height:820},reducedMotion:'reduce'});await ctx.addInitScript(fakes);
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push('przewodnik: '+e.message));
   await page.goto(origin+'/start#przewodnik');
   await page.fill('#gQ','Jak działa alarm?');await page.press('#gQ','Enter');
   await page.locator('#gLog li.ai').nth(1).waitFor();
   assert.equal((await snd(page)).said.length,0,'not read aloud while off');
   await page.locator('#gSnd summary').click();await page.click('#sndOn');await page.waitForFunction(()=>window.__snd.said.length>0);
   await page.fill('#gQ','dziecko jest nieprzytomne');await page.press('#gQ','Enter');
   await page.locator('#gLog li.alarm').waitFor();
   await page.waitForFunction(()=>window.__snd.said.some(t=>/112/.test(t)));
   const s=await snd(page);assert.ok(s.osc.some(o=>o.startsWith('square')),'alarm sound for an emergency');assert.ok(s.vib.length>0);
   assert.ok(await page.locator('#sndOn').isVisible(),'the toggle stays reachable while chatting');
   await ctx.close();}
  // --- Both pages on a phone: controls fit, no sideways scroll, toggle works without errors ---
  for(const path of ['/sfera','/start']){
    const ctx=await browser.newContext({...devices['iPhone 13']});await ctx.addInitScript(fakes);
    const page=await ctx.newPage();page.on('pageerror',e=>errors.push('phone '+path+': '+e.message));
    await page.goto(origin+path);if(path==='/start')await page.locator('#gSnd summary').click();await page.locator('#sndOn').scrollIntoViewIfNeeded();await page.locator('#sndOn').tap();
    assert.equal(await page.locator('#sndOn').getAttribute('aria-pressed'),'true',path);
    if(path==='/start'){await page.fill('#gQ','Kto prowadzi sprawę?');await page.press('#gQ','Enter');await page.locator('#gLog li.ai').nth(1).waitFor();}
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    assert.ok(wide<=0,path+': no sideways scroll ('+wide+' px)');
    await ctx.close();}
}finally{await browser.close();server.kill();}
assert.deepEqual(errors,[],'no script errors');
console.log('PASS: alert sound in the browser: off and silent at load, one tap on (permission once), alarm said with 112, Wycisz stops, background contact → notification (not help), off = silent, guide read aloud, phone fits');
