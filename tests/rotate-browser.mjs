// Turning the phone (2026-12-22, "przy zmianach orientacji telefon pokazuje różne ekrany"): an iPhone-sized page turned
// from upright (390×844) to lying (844×390) and back must show the same place and the same state, in a layout that fits.
// Before the fix the scroll offset in pixels stayed while the page rewrapped (and the Start page's pinned scenes shrank
// to a third), so the visitor landed in another section: Start "Każda minuta się liczy" → "Jedna sprawa. Siedem stacji",
// the technical view's sensor card → the narrative panel, the phone app's "Gotowi do testu" → the scenario list.
// Checked here, on each main page: the block under the top bar before the turn is still on screen after it and after
// turning back; the page is not reloaded; the chosen tab, role and step stay; the technical view's panel is the same
// compact one lying as upright; no script errors.
// Usage: node tests/rotate-browser.mjs                    (Chromium)
//        BROWSERS=chromium,webkit node tests/rotate-browser.mjs
// Fictional data only; nothing leaves this machine.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,webkit,devices} from 'playwright';

const root=new URL('../',import.meta.url);
const UP={width:390,height:844},FLAT={width:844,height:390};
const ENGINES={chromium:{type:chromium,device:{viewport:UP,isMobile:true,hasTouch:true}},webkit:{type:webkit,device:devices['iPhone 13']}};
const wanted=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
const server=port=>new Promise((resolve,reject)=>{const child=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
  child.stdout.on('data',d=>{if(String(d).includes('GlukoCare demo'))resolve(child);});child.on('exit',code=>{if(code)reject(new Error('local.mjs: '+code));});});

/** Marks the first real block under the top bar (below any sticky panel) and returns its text, for the check after. */
const markUnderBar=()=>{
  const nav=document.querySelector('.gcn');let y=(nav?nav.getBoundingClientRect().bottom:0)+12;
  for(let n=0;n<4;n++){
    const e=document.elementFromPoint(innerWidth/2,y);let low=0,pick=null;
    for(let a=e;a&&a!==document.body;a=a.parentElement){const p=getComputedStyle(a).position;if(p==='sticky'||p==='fixed'){low=Math.max(low,a.getBoundingClientRect().bottom);pick=null;}
      else if(!pick&&a.getBoundingClientRect().height<innerHeight*.8&&(a.textContent||'').trim())pick=a;}
    if(pick){document.querySelectorAll('[data-rot]').forEach(x=>x.removeAttribute('data-rot'));pick.setAttribute('data-rot','1');window.__rotText=(pick.textContent||'').trim().slice(0,50);return window.__rotText;}
    if(!low||low>innerHeight-30)break;y=low+12;
  }
  return null;
};
/** Is the marked block on screen below the top bar? */
// A page that redraws a list (the technical view's steps) replaces the marked element: then the smallest element with
// the same text stands in for it.
const markOnScreen=()=>{let e=document.querySelector('[data-rot]');if(!e){const t=window.__rotText;e=[...document.querySelectorAll('body *')].filter(x=>(x.textContent||'').trim().startsWith(t)&&x.getBoundingClientRect().height>0).sort((a,b)=>a.getBoundingClientRect().height-b.getBoundingClientRect().height)[0];}if(!e)return 'zgubiony';const r=e.getBoundingClientRect(),nav=document.querySelector('.gcn'),top=nav?nav.getBoundingClientRect().bottom:0;
  return r.bottom>top+4&&r.top<innerHeight-4?'ok':'poza ekranem: '+Math.round(r.top)+'..'+Math.round(r.bottom)+' przy oknie '+innerHeight;};

async function turn(p,size){await p.setViewportSize(size);await p.waitForTimeout(1900);}

for(const engine of wanted){
  const {type,device}=ENGINES[engine];
  const port=8600+Math.floor(Math.random()*300);
  const child=await server(port),base='http://127.0.0.1:'+port;
  const browser=await type.launch(),errors=[];
  const ctx=await browser.newContext({...device,reducedMotion:'reduce'});
  // The role tabs sit in the demo panel, opened on request since 2026-12-29 (second UX audit): open it for this test.
  await ctx.addInitScript(()=>{try{localStorage.setItem('glukocare-demo','1');}catch{}});
  /** @param {string} path */
  const open=async path=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(engine+' '+path+': '+e.message));
    let loads=0;p.on('load',()=>loads++);await p.goto(base+path);await p.waitForTimeout(900);return {p,loads:()=>loads};};
  try{
    // 1. The place on the page: each long page, at several depths, upright → lying → upright.
    for(const path of ['/start','/przychodnia-sor','/','/glukagon','/sciezka']){
      const {p,loads}=await open(path);
      for(const f of [0.2,0.45,0.7]){
        await turn(p,UP);
        await p.evaluate(f=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f),f);await p.waitForTimeout(400);
        const what=await p.evaluate(markUnderBar);
        if(!what)continue;
        // On a miss, also what the page's place keeper last did (lib/site-nav.mjs), to see why from the CI log.
        const why=()=>p.evaluate(()=>JSON.stringify({mark:(e=>e?e.tagName+'.'+e.className+' '+getComputedStyle(e).display+' '+Math.round(e.getBoundingClientRect().top)+'..'+Math.round(e.getBoundingClientRect().bottom):null)(document.querySelector('[data-rot]')),last:window.__gckLast,stop:window.__gckStop,y:Math.round(scrollY),h:document.documentElement.scrollHeight,vw:innerWidth,vh:innerHeight}));
        await turn(p,FLAT);assert.equal(await p.evaluate(markOnScreen),'ok',engine+' '+path+' '+f+': lying, still "'+what+'" '+await why());
        await turn(p,UP);assert.equal(await p.evaluate(markOnScreen),'ok',engine+' '+path+' '+f+': upright again, still "'+what+'" '+await why());
      }
      assert.equal(loads(),1,engine+' '+path+': turning does not reload the page');
      await p.close();
    }
    // 2. Start's pinned scene keeps its progress: the "Każda minuta się liczy" scene stays on screen after the turn.
    {const {p}=await open('/start');
      const y=await p.evaluate(()=>{const h=[...document.querySelectorAll('h2')].find(h=>/Każda minuta/.test(h.textContent||''));const s=h&&h.closest('section');return s?s.getBoundingClientRect().top+scrollY+s.offsetHeight*.4:null;});
      assert.ok(y,'the minute scene exists');await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(500);
      const vis=()=>p.evaluate(()=>{const h=[...document.querySelectorAll('h2')].find(h=>/Każda minuta/.test(h.textContent||''));const s=h.closest('section').getBoundingClientRect();return s.top<innerHeight*.5&&s.bottom>innerHeight*.5;});
      assert.ok(await vis(),'upright: in the minute scene');await turn(p,FLAT);assert.ok(await vis(),engine+': lying, still in the minute scene');
      await turn(p,UP);assert.ok(await vis(),engine+': upright again, still in the minute scene');
      // 2026-12-29 (WebKit CI, sideways): near the end of the minute scene the next heading ("Jedna sprawa. Siedem stacji.")
      // shows under the pinned scene; keeping only the scene's fraction put that heading just below the window lying.
      const y2=await p.evaluate(()=>{const h=[...document.querySelectorAll('h2')].find(h=>/Jedna sprawa/.test(h.textContent||''));return h.getBoundingClientRect().top+scrollY-innerHeight+70;});
      await p.evaluate(y=>scrollTo(0,y),y2);await p.waitForTimeout(500);
      await p.evaluate(()=>{document.querySelectorAll('[data-rot]').forEach(x=>x.removeAttribute('data-rot'));const h=[...document.querySelectorAll('h2')].find(h=>/Jedna sprawa/.test(h.textContent||''));h.setAttribute('data-rot','1');window.__rotText='Jedna sprawa';});
      assert.equal(await p.evaluate(markOnScreen),'ok','upright: the next heading under the scene');
      await turn(p,FLAT);assert.equal(await p.evaluate(markOnScreen),'ok',engine+': lying, the heading after the scene stays in view');
      await turn(p,UP);assert.equal(await p.evaluate(markOnScreen),'ok',engine+': upright again, the heading after the scene stays in view');await p.close();}
    // 3. The show (/pulpit): the SOR tab, the scenario and the running case stay after turning.
    {const {p,loads}=await open('/pulpit');
      await p.locator('.tabs button',{hasText:'SOR'}).first().click();await p.getByText('Noc po treningu').first().click();const before=loads();
      const state=()=>p.evaluate(()=>({q:location.search,on:[...document.querySelectorAll('[aria-selected=true],[aria-pressed=true]')].map(e=>(e.textContent||'').trim()).join('|')}));
      const a=await state();assert.match(a.on,/SOR/);assert.match(a.on,/Noc po treningu/);
      await turn(p,FLAT);assert.deepEqual(await state(),a,engine+' /pulpit: same tab and scenario lying');
      await turn(p,UP);assert.deepEqual(await state(),a,engine+' /pulpit: same tab and scenario upright');
      assert.equal(loads(),before,engine+' /pulpit: not reloaded by turning');await p.close();}
    // 4. The phone app: the chosen role stays.
    {const {p,loads}=await open('/');
      await p.getByText('Opiekun A',{exact:true}).first().click();await p.waitForTimeout(400);
      const role=()=>p.evaluate(()=>location.search+'|'+[...document.querySelectorAll('[aria-pressed=true],[aria-selected=true],main [aria-current]')].map(e=>(e.textContent||'').trim()).filter(t=>/Pacjent|Opiekun|Dyżur|Badacz/.test(t)).join(','));
      const a=await role(),before=loads();assert.match(a,/Opiekun A/);
      await turn(p,FLAT);assert.equal(await role(),a,engine+' /: same role lying');await turn(p,UP);assert.equal(await role(),a,engine+' /: same role upright');
      assert.equal(loads(),before,engine+' /: not reloaded by turning');await p.close();}
    // 5. The technical view's narrative panel: the same compact panel lying as upright (it was the full laptop panel
    //    lying, covering two thirds of the screen), and it sits below the top bar, not under it.
    {const {p}=await open('/przychodnia-sor');
      const panel=()=>p.evaluate(()=>{const n=document.getElementById('narr'),lat=n.querySelector('.lat'),nav=document.querySelector('.gcn');
        return {lat:lat?getComputedStyle(lat).display:'none',top:getComputedStyle(n).top,belowBar:Math.round(n.getBoundingClientRect().top)>=Math.round(nav.getBoundingClientRect().bottom)-2||scrollY<1};});
      const up=await panel();await turn(p,FLAT);const flat=await panel();
      assert.equal(flat.lat,up.lat,engine+': same panel content lying as upright');
      await p.evaluate(()=>scrollTo(0,900));await p.waitForTimeout(400);
      // Lying, the screen is too short to keep the panel pinned: it scrolls away with the page instead of covering it.
      const cover=await p.evaluate(()=>{const r=document.getElementById('narr').getBoundingClientRect();return Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0));});
      assert.ok(cover<FLAT.height*.4,engine+': lying, the panel does not cover the screen ('+Math.round(cover)+' of '+FLAT.height+')');
      await turn(p,UP);await p.evaluate(()=>scrollTo(0,900));await p.waitForTimeout(400);assert.ok((await panel()).belowBar,engine+': upright, the pinned panel sits below the top bar');await p.close();}
    // 6. Every main page: no sideways scroll lying, and no script errors from turning.
    for(const path of ['/start','/pulpit','/','/przychodnia-sor','/sfera','/logowanie','/razem']){
      const {p}=await open(path);await turn(p,FLAT);
      const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(over<=2,engine+' '+path+': no sideways scroll lying ('+over+' px)');await turn(p,UP);await p.close();
    }
    assert.deepEqual(errors,[],'no script errors');
    console.log('PASS: '+engine+': turning the phone keeps the place, the tab, the role and the step; compact panel lying');
  }finally{await browser.close();child.kill();}
}
