// "Szkoła, rodzic nieosiągalny": the school cannot reach the parents, the crew brings the child to the SOR, and the SOR
// admits it because nobody can take it home. Before this test the dashboards then discharged the child "home" from the ward
// and closed the loop, while the step-by-step pathway said "wypis niemożliwy, sprawa otwarta". Now, as on the pathway:
// - with nobody safe at home (SOR finding safeHome:false) the hospital records a contact with the family before discharge;
// - "none" keeps the child on the ward and the case open, the ward leads, nothing goes to the clinic;
// - "ok" (a parent calls back) allows the discharge, and a contact is never proof that help was given;
// - a late "none" cannot undo an "ok", and the stale version is refused like every step.
// The dashboard's sensor tile no longer calls the alarm's value "świeży" once the crew or the SOR measures on the spot.
// Demo on fictional data; no dose, no real contact is made.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {zrmCriteria,sorCriteria,classifyHypo,classifyDka} from '../lib/ebm.mjs';
import {newCase,act,settle,progress,nextSteps,demoFindingsOf,needsGuardian,lastGuardian,VARIANTS,LoopError} from '../lib/care-loop.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';
import {TWO_SYSTEMS_PAGE} from '../lib/two-systems.mjs';

const T=1797000000000,D=1800,TO=5000,SE=700,det=T+11*SE;
const clk=t=>({now:t,delivery:D,timeout:TO,sensorEvery:SE,sensorStale:2500,glucose:{veryLow:54,low:70,high:180,veryHigh:250}});
const assess=(labs,s)=>s==='dka'?classifyDka(labs):classifyHypo(labs);const checkF=(p,f,s)=>p==='zrm'?zrmCriteria(f):sorCriteria(s,f);
let k;const step=(who,s,t,extra={})=>{k=act(k,clk(t),{who,step:s,version:k.version,...extra},assess,undefined,checkF);return k;};
// Up to the SOR's decision, as the autopilot does it for a variant.
const toDecision=(id,variant,result)=>{k=newCase(id,'hypo',T,variant);const z=demoFindingsOf(k,'zrm'),s=demoFindingsOf(k,'sor');
 step('M','scene',det);step('M','zrmAssess',det+10,{findings:z});step('M','zrmDecide',det+20,{result:zrmCriteria(z).pointsTo});
 step('E','arrive',det+30);k=settle(k,clk(det+30+D));step('E','triage',det+30+D);step('E','assess',det+40+D,{labs:{glucoseMgdl:38,neededAssistance:true}});
 step('E','observe',det+50+D,{findings:s});step('E','decide',det+60+D,{result:result??sorCriteria('hypo',k.sor.findings).pointsTo});return det+60+D;};

// 1. The school variant: no one at home, so admission; the hospital still reaches nobody in the demo.
assert.equal(VARIANTS.hypo.school.guardian,'none');assert.equal(VARIANTS.hypo.school.sor.safeHome,false);
let t=toDecision('s1','school');
assert.equal(k.sor.decision,'admit','nobody to hand the child to: the criteria point to the ward');
assert.equal(needsGuardian(k),true);assert.equal(lastGuardian(k),null);
assert.deepEqual(nextSteps(k,clk(t+1),'E'),['guardian'],'the hospital calls the family before any discharge');
assert.throws(()=>step('E','discharge',t+1),/po potwierdzonym kontakcie z rodziną/,'no discharge without someone to take the child');
assert.throws(()=>step('K','guardian',t+1,{result:'ok'}),e=>e.status===403,'only the hospital records it');
assert.throws(()=>step('E','guardian',t+1,{result:'maybe'}),LoopError);
step('E','guardian',t+2,{result:'none'});
assert.match(k.log.at(-1).what,/nie nawiązał kontaktu z rodziną\. Dziecko zostaje w szpitalu: wypis niemożliwy, sprawa otwarta/);
let pr=progress(k,clk(t+3));assert.equal(pr.noGuardian,true);assert.equal(pr.open,true);assert.equal(k.owner,'E','the hospital keeps the lead');
assert.equal(pr.milestones.find(m=>m.id==='handback').done,false,'nothing reaches the clinic');
assert.deepEqual(nextSteps(k,clk(t+3),'E'),['guardian'],'the hospital may try again');assert.deepEqual(nextSteps(k,clk(t+3),'K'),[],'the clinic has nothing to take over');
assert.throws(()=>step('E','discharge',t+3),/kontakcie z rodziną/);
// A parent calls back later: then, and only then, the discharge.
step('E','guardian',t+4,{result:'ok'});assert.match(k.log.at(-1).what,/jest komu przekazać dziecko.*nie jest dowodem udzielenia pomocy/);
assert.equal(progress(k,clk(t+5)).noGuardian,false);assert.deepEqual(nextSteps(k,clk(t+5),'E'),['discharge']);
assert.throws(()=>step('E','guardian',t+5,{result:'none'}),/Kontakt z rodziną przed wypisem/,'a late "none" does not undo the contact');
const old=k.version;step('E','discharge',t+6);assert.match(k.log.at(-1).what,/po leczeniu na oddziale/);
assert.throws(()=>{k=act({...k,version:old},clk(t+7),{who:'E',step:'guardian',version:old-1,result:'none'},assess,undefined,checkF);},LoopError,'a stale step is refused');

// 2. Variants where someone is at home: no extra step, the discharge comes right after the decision.
t=toDecision('s2','wf');assert.equal(needsGuardian(k),false);assert.ok(nextSteps(k,clk(t+1),'E').includes('discharge'));
assert.throws(()=>step('E','guardian',t+1,{result:'ok'}),/gdy nie ma komu przekazać/);
// The older person living alone (nobody to care at home) also needs the family reached; the demo reaches them.
t=toDecision('s3','senior');assert.equal(needsGuardian(k),true);assert.equal(VARIANTS.hypo.senior.guardian??'ok','ok');
step('E','guardian',t+1,{result:'ok'});assert.match(k.log.at(-1).what,/jest komu przekazać pacjenta/);step('E','discharge',t+2);
// A doctor who decides "home" against the criteria still cannot send the child to nobody.
t=toDecision('s4','school','discharge');assert.deepEqual(nextSteps(k,clk(t+1),'E'),['guardian']);
// Cases stored before this step have no guardian list: still readable.
k=newCase('s5','hypo',T,'school');delete k.sor.guardian;assert.equal(lastGuardian(k),null);

// 3. The API: what the SOR and the child see.
const dir=new URL('../drizzle/',import.meta.url),sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const real=Date.now;let now=T;Date.now=()=>now;const O='https://demo.invalid';
const call=async(path,{view='K',body}={})=>{const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
 headers:{'oai-authenticated-user-id':'sg','X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);return {status:r.status,j:await r.json()};};
try{
 let r=await call('/api/loop/start',{body:{scenario:'hypo',variant:'school',role:'K'}});assert.equal(r.status,200);
 // Put the stored case at the SOR's decision (the steps before are covered above and in after-glucagon.mjs).
 const st=JSON.parse(sqlite.prepare('SELECT state FROM loop WHERE owner=?').get('sg').state);assert.equal(st.variant,'school');
 now=T+60000;
 const kk={...st,owner:'E',zrm:{arrived:now-9000,assessed:now-8000,findings:demoFindingsOf(st,'zrm'),decision:'transport',decided:now-7000},
  sor:{...st.sor,arrived:now-6000,triaged:now-5000,triageWithClinicData:true,assessed:now-4000,labs:{glucoseMgdl:38,neededAssistance:true},findings:demoFindingsOf(st,'sor'),decision:'admit',decided:now-3000},version:st.version+1};
 sqlite.prepare('UPDATE loop SET state=? WHERE owner=?').run(JSON.stringify(kk),'sg');
 let e=(await call('/api/loop',{view:'E'})).j;assert.deepEqual(e.case.next,['guardian']);assert.deepEqual(e.case.sor.guardian,{needed:true,last:null});assert.equal(e.demoGuardian,'none');
 assert.equal((await call('/api/loop',{view:'C'})).j.case.stageText,'Zostajesz w szpitalu na obserwacji i leczeniu. Poradnia dostanie kartę ze szpitala.');
 r=await call('/api/loop/step',{view:'E',body:{step:'guardian',version:e.case.version,role:'E',result:'none'}});assert.equal(r.status,200);
 e=(await call('/api/loop',{view:'E'})).j;assert.equal(e.case.sor.guardian.last.result,'none');assert.equal(e.case.progress.noGuardian,true);
 assert.equal((await call('/api/loop/step',{view:'E',body:{step:'discharge',version:e.case.version,role:'E'}})).status,409,'the API refuses the discharge');
 const c=(await call('/api/loop',{view:'C'})).j.case;assert.equal(c.stage,'hospital');assert.match(c.stageText,/Szpital szuka kontaktu z Twoją rodziną; nie zostaniesz sam/);
 assert.equal((await call('/api/loop/step',{view:'E',body:{step:'guardian',version:e.case.version-1,role:'E',result:'ok'}})).status,409,'a step on an old version is refused');
}finally{Date.now=real;}

// 4. The dashboard: the buttons, the stop of the autopilot, the words, and the sensor tile after the alarm.
const html=DESK_PAGE;
assert.match(html,/guardian:"Kontakt z rodziną: jest komu przekazać"/);assert.match(html,/guardian:\["none","Brak kontaktu z rodziną"\]/);
assert.match(html,/if\(en\[0\]==="guardian"\)\{if\(k\.sor&&k\.sor\.guardian&&k\.sor\.guardian\.last\)\{auto=false/,'the autopilot calls once and stops with the case open');
assert.match(html,/Wypis niemożliwy, sprawa otwarta\./);assert.match(html,/"Oddział szpitala"/,'on the ward the lead is not called "SOR"');
assert.match(html,/z alarmu; mierzy /);assert.match(html,/odczyt z chwili alarmu, nie bieżący/);
// The technical view (clinic ⇄ SOR) drives the same steps: its buttons, autopilot and narrator know the contact too.
const ts=TWO_SYSTEMS_PAGE;
assert.match(ts,/guardian:"Kontakt z rodziną: jest komu przekazać"/);assert.match(ts,/data-step":"guardian-none"/);
assert.match(ts,/if\(en\[0\]==="guardian"\)\{if\(k\.sor\.guardian&&k\.sor\.guardian\.last\)\{auto=false/);assert.match(ts,/Na oddziale: brak kontaktu z rodziną, wypis niemożliwy/);
assert.match(ts,/sprawa otwarta: brak kontaktu z rodziną/);
console.log('PASS: school, parent unreachable: admission, the hospital records the family contact before discharge, "none" keeps the child and the case open (ward leads), "ok" allows discharge, late and stale steps refused, child and SOR views, dashboard buttons and words, alarm value not shown as fresh');
