// The windows on /pulpit that show what happens and why, without clicking (2026-12-19). Each event of a case opens one
// centred window that closes by itself after readMs of its text (lib/read-time.mjs, 2026-12-22: before, 6 s for every
// window was too short to read); the autopilot waits while it is open;
// ZRM and SOR decisions carry a "Dlaczego" sentence; on a phone the window fits the screen and the page has no sideways
// scroll. Variants: school on a phone (whole path, ends on the ward with the case open), wf on a desktop (ZRM decision),
// dka:sick on a desktop (first window says why no ambulance goes). Each variant gets its own local.mjs.
// Usage: node tests/desk-popups.mjs   (Chromium; needs the dev package playwright). Fictional data only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,devices} from 'playwright';
import {readMs} from '../lib/read-time.mjs';

const root=new URL('../',import.meta.url);

/** @param {number} port */
function server(port){
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
    child.stdout.on('data',d=>{if(String(d).includes('GlukoCare demo'))resolve(child);});
    child.on('exit',code=>{if(code)reject(new Error('local.mjs: '+code));});
  });
}

/** Runs one variant with the autopilot and records every window. @param {import('playwright').Browser} browser @param {string} variant @param {number} port @param {boolean} phone @param {(pops:any[])=>boolean} done */
async function run(browser,variant,port,phone,done){
  const child=await server(port),errors=[],pops=[];
  const ctx=phone?await browser.newContext({...devices['iPhone 13']}):await browser.newContext({viewport:{width:1440,height:900}});
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.goto('http://127.0.0.1:'+port+'/pulpit');
    await p.waitForFunction(()=>document.querySelectorAll('#variant option').length>5,null,{timeout:15000});
    await p.evaluate(()=>{document.getElementById('opts').open=true;});await p.selectOption('#variant',variant);await p.click('#newVariant');await p.waitForTimeout(400);await p.click('#auto');
    const t0=Date.now();let last=null;
    while(Date.now()-t0<300000){
      await p.waitForTimeout(250);
      const s=await p.evaluate(()=>{const pop=document.getElementById('pop');if(pop.hidden)return null;const r=document.querySelector('.popc').getBoundingClientRect();
        const g=id=>document.getElementById(id);
        return {ms:+g('pop').getAttribute('data-ms'),text:[g('popW').textContent,g('popT').textContent,g('popX').textContent,g('popY').hidden?'':'Dlaczego: '+g('popYs').textContent,g('popD').hidden?'':g('popD').textContent].join(' '),w:document.getElementById('popW').textContent,t:document.getElementById('popT').textContent,y:document.getElementById('popY').hidden?'':document.getElementById('popYs').textContent,
          box:[r.left,r.top,r.right,r.bottom],vw:innerWidth,vh:innerHeight,sw:document.documentElement.scrollWidth,lead:document.getElementById('lead').textContent};});
      if(s&&s.t!==last){last=s.t;pops.push({...s,at:Date.now()});}
      if(!s)last=null;
      if(done(pops)&&!s)break;
    }
    return {pops,errors};
  }finally{await ctx.close();child.kill();}
}

const browser=await chromium.launch();
try{
  const [school,wf,dka]=await Promise.all([
    run(browser,'hypo:school',8861,true,ps=>ps.some(x=>/Brak kontaktu z rodziną/.test(x.t))),
    run(browser,'hypo:wf',8862,false,ps=>ps.some(x=>/^Krok 2 · decyzja ZRM/.test(x.w))),
    run(browser,'dka:sick',8863,false,ps=>ps.length>=1),
  ]);

  // School on a phone: the whole path, in order, and the window fits the screen.
  const titles=school.pops.map(x=>x.t);
  const order=[/^Wczesny alarm: glukoza spada szybko/,/^Alarm: bardzo niska glikemia/,/^Ratownicy na miejscu/,/^ZRM /,/^SOR przyjmuje/,/^Przyjęcie na oddział/,/^Brak kontaktu z rodziną: wypis niemożliwy/];
  let at=-1;for(const re of order){const i=titles.findIndex((t,j)=>j>at&&re.test(t));assert.ok(i>at,'school: window '+re+' after '+titles.slice(0,at+1).join(' | ')+' (got '+titles.join(' | ')+')');at=i;}
  assert.ok(!titles.some(t=>/Pętla zamknięta|Wypis do domu/.test(t)),'school: no discharge and no closed loop: '+titles.join(' | '));
  for(const x of school.pops){
    const [l,tp,r,b]=x.box;
    assert.ok(l>=0&&r<=x.vw+1&&tp>=0&&b<=x.vh+1,'school phone: window inside the screen '+JSON.stringify(x.box)+' '+x.vw+'x'+x.vh+' ('+x.t+')');
    assert.ok(x.sw<=x.vw,'school phone: page has no sideways scroll ('+x.sw+' > '+x.vw+')');
  }
  for(const re of [/^ZRM /,/^Przyjęcie na oddział/,/^Brak kontaktu/]){const x=school.pops.find(p=>re.test(p.t));assert.ok(x.y.length>20,'school: "Dlaczego" for '+x.t);}
  // Each window stays as long as its text needs (readMs), and the show waits: the next window comes no sooner.
  for(const x of [...school.pops,...wf.pops,...dka.pops])assert.equal(x.ms,readMs(x.text),'window time from its whole text: '+x.t);
  for(let i=1;i<school.pops.length;i++)assert.ok(school.pops[i].at-school.pops[i-1].at>=school.pops[i-1].ms-400,'school: windows '+school.pops[i-1].t+' → '+school.pops[i].t+' only '+(school.pops[i].at-school.pops[i-1].at)+' ms apart');

  // WF on a desktop: the ZRM decision says why.
  const z=wf.pops.find(x=>/^Krok 2 · decyzja ZRM/.test(x.w));
  assert.ok(z,'wf: ZRM decision window: '+wf.pops.map(x=>x.t).join(' | '));
  assert.ok(z.y.length>20,'wf: ZRM decision has "Dlaczego": '+z.t);
  if(/zostaje na miejscu/.test(z.t))assert.match(z.y,/żadne kryterium transportu/);

  // DKA: no ambulance, and the window says why.
  assert.match(dka.pops[0]?.t||'',/^ZRM nie jedzie/,'dka: first window: '+dka.pops.map(x=>x.t).join(' | '));
  assert.match(dka.pops[0].y,/nikt nie wzywa karetki/);
  assert.doesNotMatch(dka.pops[0].t+dka.pops[0].y,/rodzic/i,'dka: no parents assumed');

  for(const [n,r] of Object.entries({school,wf,dka}))assert.deepEqual(r.errors,[],n+': script errors');
  console.log('PASS desk-popups: school '+titles.length+' windows, wf ZRM "'+z.t+'", dka "'+dka.pops[0].t+'"');
}finally{await browser.close();}
