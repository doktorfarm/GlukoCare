// "Zapytaj AI" on the dashboards in a real browser (Chromium), 2026-12-25: the help answers in place on the clinic, SOR
// and ZRM screens instead of a communicator on Start. Checks: the clinic button opens the help under the header with its
// own question answered; a suggestion and a typed question are answered; an emergency is marked as alarm and says 112;
// a dose question is refused; closing hides it; an old link /komunikator?pytanie=… opens the clinic with that question
// answered; Start and the menu have no communicator; on a phone nothing scrolls sideways; no script errors.
// Usage: node tests/assistant-browser.mjs   (BROWSERS=chromium,webkit for both). Fictional data only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,webkit,devices} from 'playwright';

const ENGINES={chromium,webkit};
const wanted=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['local.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(new Error('server did not start')),15000);
  const tryIt=()=>fetch(origin+'/start').then(r=>{if(r.ok){clearTimeout(t);ok();}else setTimeout(tryIt,200);},()=>setTimeout(tryIt,200));tryIt();});
const errors=[];
try{
  for(const engine of wanted){const browser=await ENGINES[engine].launch();
  try{
    for(const [name,opts] of [['laptop',{viewport:{width:1280,height:820}}],['phone',{...devices['iPhone 13']}]]){
      const tag=engine+' '+name;
      const ctx=await browser.newContext({...opts,reducedMotion:'reduce'});const page=await ctx.newPage();
      page.on('pageerror',e=>errors.push(tag+': '+e.message));
      await page.goto(origin+'/pulpit?rola=poradnia');
      const btn=page.locator('#dK button.aiq');await btn.waitFor();
      assert.equal(await page.locator('#aiK').count(),0,tag+': nothing open before a tap');
      await btn.click();
      const box=page.locator('#aiK');await box.waitFor();
      assert.equal(await btn.getAttribute('aria-expanded'),'true',tag+': button says open');
      assert.equal(await page.locator('#aiK .ailog li.me').first().textContent(),'Kto prowadzi sprawę?',tag+': its own question');
      assert.match(await page.locator('#aiK .ailog li[data-id]').first().textContent(),/nie może zmienić właściciela/,tag+': answered in place');
      // Placed right under the header of the clinic screen, on screen.
      const at=await page.evaluate(()=>{const b=document.getElementById('aiK'),h=b.previousElementSibling;return {head:h.classList.contains('dhead'),top:Math.round(b.getBoundingClientRect().top),vh:innerHeight};});
      assert.ok(at.head,tag+': under the header');
      await page.locator('#aiK .aichips button',{hasText:'Czym różni się odbiór od kontaktu?'}).click();
      assert.match(await page.locator('#aiK .ailog li[data-id]').last().textContent(),/Kontakt nie jest dowodem/,tag+': suggestion answered');
      const inp=page.locator('#aiK .aiform input');
      await inp.fill('dziecko jest nieprzytomne');await inp.press('Enter');
      const alarm=page.locator('#aiK .ailog li[data-tone="alarm"]').last();await alarm.waitFor();
      assert.match(await alarm.textContent(),/112/,tag+': emergency says 112');
      await inp.fill('Ile insuliny podać?');await inp.press('Enter');
      assert.match(await page.locator('#aiK .ailog li[data-tone="refuse"]').last().textContent(),/Nie podaję dawek/,tag+': dose refused');
      const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
      assert.ok(wide<=0,tag+': no sideways scroll ('+wide+' px)');
      await page.locator('#aiK .aix').click();
      assert.equal(await box.isHidden(),true,tag+': closed');assert.equal(await btn.getAttribute('aria-expanded'),'false');
      // The SOR screen has its own help with its own question.
      await page.goto(origin+'/pulpit?rola=sor');await page.locator('#dE button.aiq').click();
      assert.match(await page.locator('#aiE .ailog li[data-id]').first().textContent(),/kartę przekazania/,tag+': SOR question answered');
      assert.equal(await page.locator('#dC .aiq').count(),0,tag+': the patient screen has no AI button');
      // An old link brings its question to the clinic.
      await page.goto(origin+'/komunikator?pytanie='+encodeURIComponent('Dlaczego ZRM nie jedzie?'));
      assert.match(page.url(),/\/pulpit\?rola=poradnia&pytanie=/,tag+': old address leads to the clinic');
      await page.locator('#aiK .ailog li.me',{hasText:'Dlaczego ZRM nie jedzie?'}).waitFor();
      assert.match(await page.locator('#aiK .ailog li[data-id]').first().textContent(),/ZRM jedzie/,tag+': old question answered');
      // Start and the menu: no communicator.
      await page.goto(origin+'/start');
      assert.equal(await page.locator('#przewodnik, #gDock, #toGuide, #navAi').count(),0,tag+': no guide on Start or in the menu');
      await ctx.close();
    }
  }finally{await browser.close();}}
}finally{server.kill();}
assert.deepEqual(errors,[],'no script errors');
console.log('PASS: Zapytaj AI in the browser ('+wanted.join(', ')+'): clinic and SOR answer in place, suggestion and typed question, emergency → 112, dose refused, closes, old /komunikator link → clinic with its question, none on Start or in the menu, phone without sideways scroll');
