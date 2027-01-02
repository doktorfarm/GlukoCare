// The mock-up page /makieta (lib/mockup.mjs): one case of the dashboards on three drawn devices. Checked here without a
// browser: the page and its rules (same-origin frames and requests only, no outside code, no doses), the static copy
// makieta.html, the menu link, and the family's words the server adds to the child's read-only view (familyText,
// stayed), played through the real API step by step: they follow the recorded steps, never run ahead, never call
// contact help, keep the case open without contact, and say "pacjent" for an adult. The page in a browser:
// tests/mockup-browser.mjs.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import worker from '../worker/index.js';
import {MOCKUP_PAGE,MOCKUP_DEVICES,MOCKUP_SCENARIOS} from '../lib/mockup.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';
import {VARIANTS} from '../lib/care-loop.mjs';

const DOSE=/dawk[aęi](?! nie)|jednost(ek|ki) insuliny|bolus|ml\/kg|mg\/kg|podaj \d/i;
const dir=new URL('../drizzle/',import.meta.url);
const sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const O='https://demo.invalid';
let now=Date.now();const real=Date.now;Date.now=()=>now;
const call=async(path,{view='K',body,who='mock'}={})=>{
  const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
    headers:{'oai-authenticated-user-id':who,'X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);
  return {status:r.status,headers:r.headers,j:r.headers.get('content-type')?.includes('json')?await r.json():await r.text()};
};

try{
  // 1. The page: three devices, frames of this origin, rules of the response.
  const page=await call('/makieta');
  assert.equal(page.status,200);
  const csp=page.headers.get('content-security-policy');
  assert.match(csp,/default-src 'none'/);assert.match(csp,/connect-src 'self'/);assert.match(csp,/frame-src 'self'/);assert.doesNotMatch(csp,/https?:/,'no outside address allowed');
  const html=page.j;
  assert.deepEqual([...html.matchAll(/<iframe src="([^"]+)"/g)].map(m=>m[1]),['/?widok=pacjent&amp;osadzony=1&amp;ekran=1','/?widok=rodzic&amp;osadzony=1','/pulpit?rola=poradnia&amp;osadzony=1','/pulpit?rola=zrm&amp;osadzony=1&amp;karty=M,E'],'Ola and the parent on one phone, the clinic on the laptop, crew/SOR on the tablet');
  // Pokaz is simple (2027-01-01, owner: "pokaz to powinien być prosty… z użyciem załączonych mockupów"): three drawn
  // devices (phone, laptop, tablet), one play button, one "Teraz" line; the parent is a switch on the same phone.
  assert.deepEqual([...html.matchAll(/<figure class="dev (\w+)"/g)].map(m=>m[1]),['phone','laptop','tablet'],'the three mock-ups');
  assert.ok(/<iframe src="\/\?widok=rodzic[^>]*id="fr-parent" hidden>/.test(html),'the parent\'s screen waits behind the switch');
  assert.ok(html.includes('data-who="patient" aria-pressed="true"')&&html.includes('data-who="parent" aria-pressed="false"'));
  assert.ok(!html.includes('id="app-parent"')&&!html.includes('paintParent'),'the parent\'s phone is not drawn by the page');
  assert.deepEqual(MOCKUP_DEVICES.map(d=>d[2]),['Ola, 9 lat','Rodzic','Poradnia diabetologiczna','ZRM / SOR']);
  for(const id of ['dev-phone','dev-clinic','dev-crew','who','play','chips','nowText','deeper'])assert.ok(html.includes('id="'+id+'"'),id);
  assert.equal([...html.replace(/<nav class="gcn"[\s\S]*?<\/nav>/,'').matchAll(/<button /g)].length,7,'seven buttons: four situations, play, Ola / Rodzic');
  // What happens in the system lives on subpages now ("przekierowaniem na podstronie"): links, no stations or counters here.
  assert.deepEqual([...html.matchAll(/class="deep" id="deep-(\w+)" href="([^"]+)"/g)].map(m=>m[1]+' '+m[2]),['flow /pulpit?start=1','sphere /sfera','path /sciezka']);
  assert.doesNotMatch(html,/id="sfCard"|id="pipe|Siedem stacji|Wiadomości poradnia/,'no stations, counters or Sfera thresholds on Pokaz');
  const words=html.replace(/<style>[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<nav class="gcn"[\s\S]*?<\/nav>/g,' ').replace(/<[^>]+>/g,' ').split(/\s+/).filter(Boolean).length;
  assert.ok(words<=170,'few words on Pokaz ('+words+')');
  assert.doesNotMatch(html,/<script[^>]+src=|https?:\/\/(?!www\.w3\.org)/,'no outside code or addresses');
  assert.doesNotMatch(html.replace(/<style>[\s\S]*?<\/style>/g,''),DOSE,'no doses on the page');
  assert.match(html,/nie podaje dawek/);assert.match(html,/kontakt z rodziną nie jest dowodem udzielenia pomocy/);
  assert.match(html,/ev\.origin!==location\.origin\|\|ev\.source!==tablet\(\)/,'only the tablet frame of this origin is listened to');
  // Every offered scenario exists and has a child (a parent's phone makes no sense for an adult living alone).
  for(const [v] of MOCKUP_SCENARIOS){const [sc,id]=v.split(':');assert.ok(VARIANTS[sc][id],v);assert.ok(!VARIANTS[sc][id].adultPatient,v+' has a child');}
  // The dashboards know the framed mode: tabs only for the listed roles, messages only to and from the page around.
  assert.match(DESK_PAGE,/html\[data-embedded\] :is\(\.gcn,\.stick,footer,\.ctl,\.bar \.sp,\.pop\)\{display:none!important\}/);
  assert.match(DESK_PAGE,/ev\.origin!==location\.origin\|\|ev\.source!==window\.parent/);
  assert.match(DESK_PAGE,/postMessage\(msg,location\.origin\)/);
  assert.match(DESK_PAGE,/g!==apGen/,'a new play ends the autopilot loop that ran before');
  // "Pokaz" in the bar of every page leads here; the dashboards are "Pulpity i integracje" in the menu.
  const razem=await call('/razem');assert.ok(razem.j.includes('id="navShow" href="/makieta"'));assert.ok(!razem.j.includes('navMock'),'no second menu item for the same page');
  assert.ok(html.includes('id="navShow" href="/makieta" aria-current="page"'));
  const desk=(await call('/pulpit?start=1')).j;assert.ok(desk.includes('id="navFlow" href="/pulpit?start=1" aria-current="page"')&&desk.includes('<a href="/makieta" id="backShow">'),'the dashboards lead back to Pokaz');
  assert.equal((await call('/makieta',{body:{}})).status,405);

  // 2. The static copy: makieta.html beside pulpit.html, relative frames, the in-browser server for the parent's phone.
  execFileSync(process.execPath,[new URL('../hosted/build.mjs',import.meta.url).pathname],{stdio:'ignore'});
  const file=new URL('../hosted/dist/makieta.html',import.meta.url);assert.ok(existsSync(file));
  const st=readFileSync(file,'utf8');
  assert.deepEqual([...st.matchAll(/<iframe src="([^"]+)"/g)].map(m=>m[1]),['telefon.html?osadzony=1&amp;ekran=1#pacjent','telefon.html?osadzony=1#rodzic','pulpit.html?rola=poradnia&amp;osadzony=1','pulpit.html?rola=zrm&amp;osadzony=1&amp;karty=M,E']);
  assert.ok(st.includes('<script src="worker.js"></script>'),'the page gets the in-browser server');
  assert.ok(!/(src|href)="\//.test(st),'only relative addresses, so it works under a Pages subpath');
  assert.ok(st.includes('id="navShow" href="makieta.html" aria-current="page"'));assert.ok(st.includes('id="deep-flow" href="pulpit.html?start=1"'));
  assert.ok(readFileSync(new URL('../hosted/dist/index.html',import.meta.url),'utf8').includes('id="enter" href="makieta.html"'),'Start leads into Pokaz on Pages too');

  // 3. The family's words, played through the API like the autopilot does.
  const ALT={zrmDecide:'transport',decide:'discharge',guardian:'ok'};
  async function play(variant,{zrm,guardian}={}){
    const who='mock-'+variant;const [sc,v]=variant.split(':');
    const seen=[];const look=async()=>{const c=(await call('/api/loop',{view:'C',who})).j.case;if(c){const last=seen.at(-1);if(!last||last.text!==c.familyText||last.stayed!==c.stayed)seen.push({stage:c.stage,text:c.familyText,stayed:c.stayed,open:c.open});}return c;};
    assert.equal((await call('/api/loop/start',{who,body:{scenario:sc,role:'K',variant:v}})).status,200);
    for(let i=0;i<400;i++){
      now+=1500;await look();
      const V={};for(const r of ['K','E','M','Q','Z','W','N'])V[r]=(await call('/api/loop',{view:r,who})).j;
      const k=V.E.case;if(!k||!k.progress.open)break;
      const nx=r=>V[r]&&V[r].case&&V[r].case.next?V[r].case.next.filter(s=>!['entry','decline','escalate'].includes(s.split(':')[0])):[];
      let pick=null;
      for(const r of ['M','E','K','Q','Z','W','N']){const s=nx(r)[0];if(s){pick=[r,s];break;}}
      // Like the autopilot: the crew and the SOR come a while after the alarm, never in the same moment.
      if(pick&&['scene','arrive'].includes(pick[1])&&seen.at(-1)?.stage!=='onway'&&seen.at(-1)?.stage!=='transport')pick=null;
      if(!pick)continue;
      const [r,s]=pick,[step,task]=s.split(':'),b={step,version:k.version,role:r};if(task)b.task=task;
      if(step==='zrmAssess')b.findings=V.M.case.demoFindings;if(step==='zrmDecide')b.result=zrm??V.M.case.zrm.criteria.pointsTo;
      if(step==='observe')b.findings=V.E.demoFindings;if(step==='assess')b.labs=V.E.demoLabs;if(step==='contact')b.result='ok';
      if(step==='guardian'){b.result=guardian??V.E.demoGuardian??'ok';}
      if(step==='decide')b.result=k.sor.criteria&&k.sor.criteria.pointsTo?k.sor.criteria.pointsTo:k.sor.classification&&k.sor.classification.dka?'admit':ALT.decide;
      const res=await call('/api/loop/step',{view:r,who,body:b});assert.equal(res.status,200,variant+' '+s+': '+JSON.stringify(res.j).slice(0,200));
      if(step==='guardian'&&b.result==='none'){now+=6000;await look();break;}
    }
    await look();return seen;
  }
  const order=['watch','onway','scene','transport','hospital','home','closed'];
  const check=(name,seen)=>{
    for(const s of seen){assert.ok(s.text,name+' '+s.stage+': words for the family');assert.doesNotMatch(s.text,DOSE,name+': no doses');assert.doesNotMatch(s.text,/udzielono pomocy|pomoc udzielona|uratowan/i,name+': contact is never told as help');}
    const idx=seen.map(s=>order.indexOf(s.stage));for(let i=1;i<idx.length;i++)assert.ok(idx[i]>=idx[i-1],name+': the words never go back a step ('+seen.map(s=>s.stage).join('→')+')');
    return seen.map(s=>s.stage);
  };
  // School after PE: alarm, crew, ride, SOR, home, closed; the crew and the SOR are named only once they are there.
  const wf=await play('hypo:wf');
  assert.deepEqual(check('wf',wf),['watch','onway','scene','transport','hospital','home','closed']);
  assert.match(wf[1].text,/Alarm z czujnika: glikemia dziecka bardzo niska/);assert.match(wf[1].text,/dyspozytor 112, poza systemem/);
  assert.match(wf[4].text,/pod opieką SOR/);assert.match(wf.at(-1).text,/Sprawa zamknięta/);assert.equal(wf.at(-1).open,false);
  assert.ok(wf.every(s=>s.stayed===false));
  // Night at home, the crew leaves the child with an adult: no ride and no SOR in the parent's list (stayed).
  const night=await play('hypo:night',{zrm:'stay'});
  const ns=check('night',night);assert.ok(!ns.includes('transport')&&!ns.includes('hospital'),'no ride or SOR after the crew left the child at home: '+ns.join('→'));
  assert.ok(night.some(s=>s.stayed&&/zostawili dziecko na miejscu z dorosłym/.test(s.text)),'the stay is told as it was');
  // School, parents unreachable: the hospital found nobody of the family; the case stays open, nothing is closed.
  const school=await play('hypo:school',{guardian:'none'});
  check('school',school);
  const last=school.at(-1);assert.equal(last.stage,'hospital');assert.equal(last.open,true);assert.match(last.text,/nie nawiązał kontaktu z rodziną/);assert.match(last.text,/sprawa pozostaje otwarta/);
  // Ketoacidosis: the parents drive; no crew in the list.
  const sick=await play('dka:sick');
  const ss=check('sick',sick);assert.ok(!ss.includes('scene')&&!ss.includes('transport'),ss.join('→'));assert.match(sick[1].text,/bardzo wysoka \(hiperglikemia\)/);
  // An adult patient: the family's phone says "pacjent", never "dziecko".
  const senior=await play('hypo:senior');
  for(const s of senior)assert.doesNotMatch(s.text,/dzieck/i,'adult: '+s.text);
  assert.ok(senior.some(s=>/pacjent/i.test(s.text)));
  // The child's own words are still there, unchanged; the family's are an addition.
  const c=(await call('/api/loop',{view:'C',who:'mock-hypo:wf'})).j.case;assert.ok(c.stageText&&c.familyText&&c.stageText!==c.familyText);
  for(const v of ['K','E','M'])assert.equal((await call('/api/loop',{view:v,who:'mock-hypo:wf'})).j.case.familyText,undefined,v+' gets no family words');
  console.log('PASS: mock-up page: three devices, own-origin frames and requests, static copy, menu link; family words follow the case, open without contact, no doses, adult as "pacjent"');
}finally{Date.now=real;}
