// One communicator in a real browser (Chromium): the Start guide is the only "AI" page. An old link
// /komunikator?pytanie=… lands in the guide with its question answered; an emergency turns the orb into the alarm
// look and says 112; a dose question is refused; every page's menu has "Przewodnik AI" leading to the guide; on a
// phone the guide does not scroll sideways.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,devices} from 'playwright';

const port=20000+Math.floor(Math.random()*20000),origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['local.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','inherit']});
await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(new Error('server did not start')),15000);
  const tryIt=()=>fetch(origin+'/start').then(r=>{if(r.ok){clearTimeout(t);ok();}else setTimeout(tryIt,200);},()=>setTimeout(tryIt,200));tryIt();});
const browser=await chromium.launch();
/** What moved the page and where things are, printed when the chat head is lost (CI only lost it, 2026-12-23). */
const watch=p=>p.addInitScript(()=>{const t0=Date.now(),log=window.__scrollLog=[];const w=(o,n,who)=>{const f=o[n];o[n]=function(...a){log.push((Date.now()-t0)+'ms '+n+' '+(who?who(this):'')+' '+JSON.stringify(a).slice(0,60)+' '+(new Error().stack.split('\n')[2]||'').trim().slice(0,90));return f.apply(this,a);};};
  w(window,'scrollTo');w(Element.prototype,'scrollIntoView',e=>e.className||e.id);
  addEventListener('scroll',()=>{if(log.length<300)log.push((Date.now()-t0)+'ms scroll y='+Math.round(scrollY)+' h='+document.documentElement.scrollHeight);},{passive:true});});
const dump=p=>p.evaluate(()=>window.__scrollLog.join('\n')+'\nplace: '+JSON.stringify([window.__gckLast,window.__gckStop,innerWidth,innerHeight,Math.round(scrollY),document.documentElement.scrollHeight,
  [...document.querySelectorAll('body > section, body > header, body > div')].map(e=>(e.id||e.className).toString().slice(0,14)+':'+Math.round(e.getBoundingClientRect().top+scrollY))]));
const errors=[];
try{
  for(const [name,opts] of [['laptop',{viewport:{width:1280,height:820}}],['phone',{...devices['iPhone 13']}]]){
    const ctx=await browser.newContext(opts);const page=await ctx.newPage();
    page.on('pageerror',e=>errors.push(name+': '+e.message));
    await watch(page);
    await page.goto(origin+'/komunikator?pytanie='+encodeURIComponent('Dlaczego ZRM nie jedzie?'));
    assert.match(page.url(),/\/start\?pytanie=.*#przewodnik$/,name+': old address leads to the guide');
    await page.locator('#gLog li.me',{hasText:'Dlaczego ZRM nie jedzie?'}).waitFor();
    assert.ok(await page.locator('#gLog li.ai').count()>=2,name+': the question is answered');
    assert.ok(await page.locator('#gQ').isVisible(),name+': the question box is in view');
    // The chat itself is on screen (not the frame below it), also after the page above has settled.
    await page.waitForTimeout(2800);
    const at=await page.evaluate(()=>{const h=document.querySelector('#przewodnik .ghead').getBoundingClientRect();return {top:Math.round(h.top),h:innerHeight};});
    if(!(at.top>=0&&at.top<at.h*0.4))console.log(name+':\n'+await dump(page));
    assert.ok(at.top>=0&&at.top<at.h*0.4,name+': the chat head is in view at the top, top='+at.top);
    await page.fill('#gQ','dziecko jest nieprzytomne');await page.press('#gQ','Enter');
    const alarm=page.locator('#gLog li.alarm').last();await alarm.waitFor();
    assert.match(await alarm.textContent(),/112/,name+': emergency says 112');
    assert.equal(await page.locator('#gOrb').getAttribute('data-state'),'alarm',name+': orb in alarm');
    await page.fill('#gQ','Ile insuliny podać?');await page.press('#gQ','Enter');
    await page.locator('#gLog li.refuse').last().waitFor();
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    assert.ok(wide<=0,name+': no sideways scroll ('+wide+' px)');
    await ctx.close();
  }
  // From another page the menu leads to the same guide, and there is no second communicator page.
  const ctx=await browser.newContext({viewport:{width:1280,height:820}});const page=await ctx.newPage();
  page.on('pageerror',e=>errors.push('menu: '+e.message));
  await watch(page);
  await page.goto(origin+'/sciezka');
  await page.locator('#navMore summary').click();
  const ai=page.locator('#navAi');assert.ok(await ai.isVisible(),'Przewodnik AI in the menu');
  assert.equal(await ai.getAttribute('href'),'/start#przewodnik');
  await ai.click();await page.waitForURL(/\/start#przewodnik$/);await page.waitForTimeout(2800);
  {const t=await page.evaluate(()=>Math.round(document.querySelector('#przewodnik .ghead').getBoundingClientRect().top));if(!(t>=0&&t<400))console.log('menu:\n'+await dump(page));assert.ok(t>=0&&t<400,'menu → chat head in view, top='+t);}
  await page.locator('#gLog li.ai').first().waitFor();
  await ctx.close();
}finally{await browser.close();server.kill();}
assert.deepEqual(errors,[],'no script errors');
console.log('PASS: one communicator in the browser: /komunikator → guide with its question, emergency → alarm + 112, dose refused, menu → guide, no sideways scroll');
