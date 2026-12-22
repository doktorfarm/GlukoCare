// "Przewodnik AI na żywo" in a real browser (Chromium), on the worker (local.mjs) and on the Pages copy (hosted/dist):
// the guide starts a fictional case on the demo server shown in the frame, pauses it (the case stops moving), switches
// to the SOR, goes one step at a time, says 112 for an emergency without touching the case, and on resume plays the
// case to the closed loop, each window of the case becoming a line of the conversation. Opened on its own, /pulpit with
// ?wbudowany=1 stays a normal page. On a phone the section has no sideways scroll.
// Usage: node tests/guide-browser.mjs   (Chromium; needs the dev package playwright). Fictional data only.
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {chromium,devices} from 'playwright';

const root=new URL('../',import.meta.url);
const server=port=>new Promise((resolve,reject)=>{const child=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
  child.stdout.on('data',d=>{if(String(d).includes('GlukoCare demo'))resolve(child);});child.on('exit',code=>{if(code)reject(new Error('local.mjs: '+code));});});
function pages(port){execFileSync(process.execPath,['hosted/build.mjs'],{cwd:root,stdio:'ignore'});
  const srv=createServer((req,res)=>{let f=new URL(req.url,'http://x').pathname.slice(1)||'index.html';if(!/^[\w-]+\.(html|js)$/.test(f)){res.writeHead(404).end();return;}
    try{res.writeHead(200,{'Content-Type':f.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8'}).end(readFileSync(new URL('hosted/dist/'+f,root)));}catch{res.writeHead(404).end();}});
  srv.listen(port,'127.0.0.1');return srv;}

const browser=await chromium.launch(),errors=[];
const st=p=>p.evaluate(()=>window.__guide.state());
const ask=(p,t)=>p.evaluate(t=>window.__guide.ask(t),t);
const chips=p=>p.locator('#gChips button:visible').allTextContents();
async function flow(base,name,full){
  const p=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage();
  p.on('pageerror',e=>errors.push(name+': '+e.message));
  await p.goto(base);
  assert.equal(await p.getAttribute('#gFrame','src'),null,name+': nothing loads before the visitor starts');
  // Only the commands that fit the moment: before the case "Start", no "Pauza"/"Wznów"/"Dalej".
  assert.deepEqual(await chips(p),['Start','Co się dzieje?','Glukagon w mieście'],name+': before the start only Start');
  await p.click('#toGuide');await p.click('#gGo');
  await p.waitForFunction(()=>{const d=window.__guide.state().desk;return d&&d.kase&&d.kase.open&&d.auto;},null,{timeout:30000});
  await p.waitForFunction(()=>document.getElementById('gChips').dataset.s==='play',null,{timeout:10000});
  {const c=await chips(p);assert.ok(c.includes('Pauza')&&!c.includes('Wznów')&&!c.includes('Start'),name+': playing: Pauza, no Wznów/Start: '+c);}
  assert.match(await p.getAttribute('#gFrame','src'),/wbudowany=1/);
  assert.equal(await p.frameLocator('#gFrame').locator('.gcn').isVisible(),false,name+': no top bar inside the frame');
  await ask(p,'pauza');await p.waitForFunction(()=>!window.__guide.state().desk.auto,null,{timeout:10000});
  await p.waitForFunction(()=>document.getElementById('gChips').dataset.s==='pause',null,{timeout:10000});
  {const c=await chips(p);assert.ok(c.includes('Wznów')&&!c.includes('Pauza'),name+': paused: Wznów, no Pauza: '+c);}
  const v1=(await st(p)).desk.kase.at;await p.waitForTimeout(3000);assert.equal((await st(p)).desk.kase.at,v1,name+': paused case does not move');
  await ask(p,'pokaż SOR');await p.waitForFunction(()=>window.__guide.state().desk.role==='E',null,{timeout:5000});
  assert.equal(await p.frameLocator('#gFrame').locator('#tE').getAttribute('aria-selected'),'true');
  await ask(p,'dziecko nie oddycha');assert.equal(await p.locator('#gLog li.alarm').count(),1,name+': emergency line');
  assert.match(await p.locator('#gLog li.alarm').textContent(),/112/);assert.equal(await p.getAttribute('#gOrb','data-state'),'alarm');
  assert.equal((await st(p)).desk.auto,false,name+': an emergency question does not move the case');
  await ask(p,'krok');await p.waitForFunction(()=>{const d=window.__guide.state().desk;return d.step&&d.auto;},null,{timeout:10000});
  await ask(p,'Co się dzieje?');assert.match(await p.locator('#gLog li.ai').last().textContent(),/Prowadzi: /);
  if(full){await ask(p,'wznów');
    await p.waitForFunction(()=>{const d=window.__guide.state().desk;return d.kase&&!d.kase.open;},null,{timeout:150000});
    const evs=await p.locator('#gLog li.ev b').allTextContents();
    assert.ok(evs.some(t=>/ZRM/.test(t))&&evs.some(t=>/SOR/.test(t))&&evs.some(t=>/Pętla zamknięta/.test(t)),name+': windows of the case told in the conversation: '+evs.join(' | '));
    assert.equal(await p.locator('#gTour button[aria-current="step"]').textContent(),'6. Koniec');}
  // The city programme: the guide takes the visitor there; the buttons switch 10/30/60 kits.
  await ask(p,'glukagon w mieście');await p.waitForTimeout(800);
  assert.ok(await p.locator('#miasto h2').isVisible());await p.click('.cnum button[data-n="60"]');
  assert.equal(await p.locator('.cfig[data-n="60"]').isVisible(),true);assert.equal(await p.locator('.cfig[data-n="30"]').isVisible(),false);
  assert.equal(await p.locator('#cityMap .kits[data-n="60"] circle').count(),60);
  await p.context().close();
}
const child=await server(8795),hostedSrv=pages(8796);
try{
  await flow('http://127.0.0.1:8795/start','worker',true);
  await flow('http://127.0.0.1:8796/','pages',false);
  // Opened on its own, the dashboards ignore ?wbudowany=1: the bar stays, no bridge.
  const q=await (await browser.newContext()).newPage();await q.goto('http://127.0.0.1:8795/pulpit?wbudowany=1');
  assert.equal(await q.evaluate(()=>document.documentElement.classList.contains('emb')),false);assert.ok(await q.locator('.gcn').isVisible());
  // Phone: the section stacks, no sideways scroll.
  const m=await (await browser.newContext({...devices['iPhone 13']})).newPage();m.on('pageerror',e=>errors.push('phone: '+e.message));
  await m.goto('http://127.0.0.1:8795/start#przewodnik');await m.click('#gGo');await m.waitForFunction(()=>{const d=window.__guide.state().desk;return d&&d.kase;},null,{timeout:30000});
  const wide=await m.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert.ok(wide<=0,'phone: no sideways scroll ('+wide+' px)');
}finally{await browser.close();child.kill();hostedSrv.close();}
assert.deepEqual(errors,[],'no script errors');
console.log('PASS: live guide in Chromium (worker and Pages): only the commands that fit the moment, start, pause holds the case, SOR, step mode, 112 without touching the case, resume to the closed loop, city programme, phone width');
