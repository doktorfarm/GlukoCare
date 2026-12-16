// After glucagon (lib/ebm.mjs zrmCriteria/sorCriteria, lib/care-loop.mjs, worker /api/loop): the crew's findings on the
// scene against the criteria for transport, its decision (transport or the child stays with an adult), the SOR's findings
// after observation against the criteria for admission, the doctor's decision (home or ward), the case after physical
// exercise. The criteria only point: both ways stay open to the person, the log keeps what was met, nothing is dosed.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {EVIDENCE} from '../lib/evidence.mjs';
import {EbmError,HYPO,AVPU,EPISODE_CAUSES,zrmCriteria,sorCriteria,exerciseRecommendation,classifyHypo,classifyDka} from '../lib/ebm.mjs';
import {DEMO_FINDINGS,FINDING_FIELDS,LoopError,newCase,act,settle,progress,nextSteps,sensorState,handoverCard,MILESTONES} from '../lib/care-loop.mjs';

const DOSE=/dawk|\bj\.\s|jednost(ek|ki) insuliny|bolus|\d+\s?(mg\/kg|ml\/kg|j\b)/i;
const known=new Set(EVIDENCE.map(e=>e.id));

// 1. The crew's criteria: each finding on its own, the glucose threshold is the ATTD level-1 one, every source known.
const Z={...DEMO_FINDINGS.zrm,canEat:true,vomiting:false};
let c=zrmCriteria(Z);assert.equal(c.pointsTo,'stay');assert.equal(c.criteria.filter(x=>x.met).length,0);assert.match(c.summary,/można rozważyć pozostawienie/);
assert.equal(c.criteria.length,8);assert.equal(c.causeText,EPISODE_CAUSES.exercise);
for(const [patch,id] of [[{avpu:'V'},'zrm-avpu'],[{glucoseMgdl:HYPO.level1BelowMgdl-1},'zrm-glucose'],[{vomiting:true},'zrm-oral'],[{canEat:false},'zrm-oral'],[{seizure:true},'zrm-seizure'],
 [{injury:true},'zrm-injury'],[{vitalsNormal:false},'zrm-vitals'],[{adultStays:false},'zrm-adult'],[{cause:'unknown'},'zrm-cause']]){
 const r=zrmCriteria({...Z,...patch});assert.equal(r.pointsTo,'transport',id);assert.deepEqual(r.criteria.filter(x=>x.met).map(x=>x.id),[id],id+' alone');}
assert.equal(zrmCriteria({...Z,glucoseMgdl:HYPO.level1BelowMgdl}).pointsTo,'stay','70 mg/dl is not below the level-1 threshold');
assert.equal(zrmCriteria(DEMO_FINDINGS.zrm).pointsTo,'transport','demo: vomiting after glucagon points to transport');
for(const bad of [{glucagonGiven:'tak'},{glucoseMgdl:'96'},{avpu:'X'},{avpu:'toString'},{cause:'pogoda'},{seizure:undefined}])assert.throws(()=>zrmCriteria({...Z,...bad}),EbmError);
assert.match(c.note,/dla dzieci nie ma zwalidowanych kryteriów/);assert.match(c.note,/kierownik zespołu/);assert.match(c.observe.join(' '),/co 15 minut.*36 godzin/s);
assert.deepEqual(Object.keys(AVPU),['A','V','P','U']);
// 2. The SOR's criteria; for ketoacidosis none of the system's own.
const S=DEMO_FINDINGS.sor;c=sorCriteria('hypo',S);assert.equal(c.pointsTo,'discharge');assert.equal(c.criteria.length,5);
for(const [patch,id] of [[{recurrence:true},'sor-recurrence'],[{vomiting:true},'sor-oral'],[{canEat:false},'sor-oral'],[{consciousNormal:false},'sor-conscious'],[{glucoseMgdl:60},'sor-glucose'],[{safeHome:false},'sor-home']]){
 const r=sorCriteria('hypo',{...S,...patch});assert.equal(r.pointsTo,'admit',id);assert.deepEqual(r.criteria.filter(x=>x.met).map(x=>x.id),[id]);}
assert.throws(()=>sorCriteria('hypo',null),EbmError);assert.throws(()=>sorCriteria('hypo',{...S,recurrence:1}),EbmError);
const dk=sorCriteria('dka',null);assert.deepEqual(dk.criteria,[]);assert.equal(dk.pointsTo,null);assert.match(dk.summary,/lekarz/);
// 3. Sources and doses: every criterion cites known entries; no criterion, note or recommendation carries a dose.
const ex=exerciseRecommendation();assert.deepEqual(ex.evidence,['isped-2024-exercise']);assert.match(ex.consider,/7–12 godzin po wysiłku/);
for(const r of [zrmCriteria(DEMO_FINDINGS.zrm),sorCriteria('hypo',S),dk,ex]){for(const id of r.evidence)assert.ok(known.has(id),id);assert.doesNotMatch(JSON.stringify(r),DOSE);}
for(const x of [...zrmCriteria(Z).criteria,...sorCriteria('hypo',S).criteria])assert.ok(x.evidence.length>0,x.id+' has a source');

// 4. The case: the crew comes only after the alarm, records its findings, decides; the child left at the scene never
// reaches the SOR and the clinic takes the case back with the crew's card; milestones that do not apply are marked so.
const T=1797000000000,D=1800,TO=5000,SE=700;
const clk=t=>({now:t,delivery:D,timeout:TO,sensorEvery:SE,sensorStale:2500,glucose:{veryLow:54,low:70,high:180,veryHigh:250}});
const assess=(labs,s)=>s==='dka'?classifyDka(labs):classifyHypo(labs);const checkF=(p,f,s)=>p==='zrm'?zrmCriteria(f):sorCriteria(s,f);
let k=newCase('z1','hypo',T);assert.deepEqual(k.zrm,{arrived:null,assessed:null,findings:null,decision:null,decided:null});assert.equal(newCase('d1','dka',T).zrm,null,'no crew in the home case');
const step=(who,s,t,extra={})=>{k=act(k,clk(t),{who,step:s,version:k.version,...extra},assess,undefined,checkF);return k;};
assert.deepEqual(nextSteps(k,clk(T),'M'),[],'nothing for the crew before the alarm');
assert.throws(()=>step('M','scene',T),/alarmu jeszcze nie ma/);
const det=T+11*SE;assert.ok(sensorState(k,clk(det)).detected,'the level-2 low is in by now');
assert.deepEqual(nextSteps(k,clk(det),'M'),['scene']);assert.deepEqual(nextSteps(k,clk(det),'E'),[],'the SOR waits for the crew');
assert.throws(()=>step('E','scene',det),e=>e.status===403,'only the crew records its arrival');
step('M','scene',det);assert.equal(k.owner,'M','the crew leads on the scene');assert.match(k.log.at(-1).what,/Glukagon podał wcześniej opiekun/);
assert.throws(()=>step('M','scene',det+1),/już na miejscu/);
assert.throws(()=>step('M','zrmDecide',det+10,{result:'stay'}),/po ocenie/,'no decision before the findings');
assert.throws(()=>step('M','zrmAssess',det+10,{findings:{...Z,avpu:'Q'}}),EbmError);
step('M','zrmAssess',det+20,{findings:{...Z,extra:'dropped'}});assert.deepEqual(Object.keys(k.zrm.findings).sort(),[...FINDING_FIELDS.zrm].sort(),'only the known fields');
assert.match(k.log.at(-1).what,/Żadne kryterium/);assert.deepEqual(nextSteps(k,clk(det+20),'M'),['zrmDecide']);
assert.throws(()=>step('M','zrmDecide',det+30,{result:'home'}),LoopError);
step('M','zrmDecide',det+40,{result:'stay'});assert.equal(k.zrm.decision,'stay');assert.equal(k.owner,'M','the crew leads until the clinic takes its card');
const card=handoverCard(k);assert.equal(card.kind,'zrm');assert.equal(card.from,'M');assert.equal(card.to,'K');
assert.throws(()=>step('E','arrive',det+50),/nie trafia na SOR/,'a child left at the scene is not admitted');assert.deepEqual(nextSteps(k,clk(det+50),'E'),[]);
let pr=progress(k,clk(det+50));const ms=Object.fromEntries(pr.milestones.map(m=>[m.id,m]));
assert.equal(ms.zrm.done,true);assert.equal(ms.zrm.skipped,false);assert.equal(ms.arrived.skipped,true);assert.equal(ms.decided.skipped,true);assert.equal(ms.handback.done,false);
assert.equal(pr.milestones.length,MILESTONES.length);assert.equal(MILESTONES.length,7,'seven stages, as on every page');
assert.throws(()=>step('K','read',det+50),/jeszcze nie dotarła/);
step('K','read',det+50+D);assert.match(k.log.at(-1).what,/kartę z wyjazdu ZRM/);step('K','accept',det+60+D);assert.equal(k.owner,'K','only the explicit acceptance moves the lead back');
assert.ok(nextSteps(k,clk(det+70+D),'K').includes('dispatch'));
// The other way: transport; the SOR admits the child, observes, decides admission; discharge only after the decision.
k=newCase('z2','hypo',T);step('M','scene',det);step('M','zrmAssess',det+10,{findings:DEMO_FINDINGS.zrm});assert.match(k.log.at(-1).what,/Spełnione kryteria w chwili decyzji: Nie może bezpiecznie jeść i pić albo wymiotuje/);
step('M','zrmDecide',det+20,{result:'transport'});assert.deepEqual(nextSteps(k,clk(det+20),'E'),['arrive']);
step('E','arrive',det+30);assert.equal(k.owner,'E');assert.throws(()=>step('M','zrmAssess',det+40,{findings:Z}),/przed decyzją/);
k=settle(k,clk(det+30+D));step('E','triage',det+30+D);step('E','assess',det+40+D,{labs:{glucoseMgdl:38,neededAssistance:true}});
assert.deepEqual(nextSteps(k,clk(det+50+D),'E'),['observe']);assert.throws(()=>step('E','discharge',det+50+D),/po decyzji lekarza/);
step('E','observe',det+60+D,{findings:{...S,recurrence:true}});assert.match(k.log.at(-1).what,/Nawrót hipoglikemii/);
step('E','decide',det+70+D,{result:'admit'});assert.equal(k.sor.decision,'admit');step('E','discharge',det+80+D);assert.match(k.log.at(-1).what,/po leczeniu na oddziale/);
pr=progress(k,clk(det+80+D));assert.ok(pr.milestones.slice(0,4).every(m=>m.done&&!m.skipped),'crew and SOR stages done, none skipped');
// Ketoacidosis: no observation step; the doctor decides on the classification.
k=newCase('d2','dka',T);step('E','arrive',T);k=settle(k,clk(T+D));step('E','triage',T+D);step('E','assess',T+D+1,{labs:{glucoseMgdl:420,ph:7.18,bicarbonate:9,ketonesMmol:4.8}});
assert.deepEqual(nextSteps(k,clk(T+D+2),'E'),['decide']);assert.throws(()=>step('E','observe',T+D+2,{findings:S}),/klasyfikacji/);
step('E','decide',T+D+3,{result:'admit'});assert.match(k.log.at(-1).what,/klasyfikacja wyników/);assert.equal(progress(k,clk(T+D+3)).milestones.find(m=>m.id==='zrm').skipped,true,'no crew in the home case');
// A case stored before this stage (no zrm field) still works: the crew stage counts as not applying.
k=newCase('o1','hypo',T);delete k.zrm;assert.deepEqual(nextSteps(k,clk(det),'M'),[]);assert.deepEqual(nextSteps(k,clk(det),'E'),['arrive']);
assert.equal(progress(k,clk(det)).milestones.find(m=>m.id==='zrm').skipped,true);

// 5. API: the crew writes only its own steps and never starts a case; the child only reads; what each one sees.
const dir=new URL('../drizzle/',import.meta.url),sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const real=Date.now;let now=T;Date.now=()=>now;const O='https://demo.invalid';
const call=async(path,{view='K',body}={})=>{const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
 headers:{'oai-authenticated-user-id':'ag','X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);return {status:r.status,j:await r.json()};};
try{
 assert.equal((await call('/api/loop/start',{view:'M',body:{scenario:'hypo',role:'M'}})).status,403,'the crew does not start a case');
 let r=await call('/api/loop/start',{body:{scenario:'hypo',role:'K'}});assert.equal(r.status,200);
 now=T+12*SE;let m=(await call('/api/loop',{view:'M'})).j.case;assert.deepEqual(m.next,['scene']);assert.deepEqual(m.demoFindings,DEMO_FINDINGS.zrm);assert.equal(m.zrm.criteria,null);
 assert.equal((await call('/api/loop/step',{view:'C',body:{step:'scene',version:m.version,role:'C'}})).status,403,'the child only reads');
 r=await call('/api/loop/step',{view:'M',body:{step:'scene',version:m.version,role:'M'}});assert.equal(r.status,200);assert.equal(r.j.case.zrm.arrived,now);
 assert.equal((await call('/api/loop',{view:'C'})).j.case.stage,'scene');assert.match((await call('/api/loop',{view:'C'})).j.case.stageText,/Ratownicy są przy Tobie/);
 r=await call('/api/loop/step',{view:'M',body:{step:'zrmAssess',version:r.j.case.version,role:'M',findings:DEMO_FINDINGS.zrm}});assert.equal(r.j.case.zrm.criteria.pointsTo,'transport');
 assert.ok(r.j.case.zrm.criteria.criteria.every(x=>x.evidence.every(id=>known.has(id))));
 r=await call('/api/loop/step',{view:'M',body:{step:'zrmDecide',version:r.j.case.version,role:'M',result:'transport'}});assert.equal(r.j.case.zrm.decisionText,'transport na SOR');
 assert.equal((await call('/api/loop',{view:'C'})).j.case.stage,'transport');
 let e=(await call('/api/loop',{view:'E'})).j;assert.deepEqual(e.case.next,['arrive']);assert.equal(e.case.sor.zrm,null,'the crew\'s card comes with the child');
 r=await call('/api/loop/step',{view:'E',body:{step:'arrive',version:e.case.version,role:'E'}});e=(await call('/api/loop',{view:'E'})).j;
 assert.match(e.case.sor.zrm.criteria.summary,/Spełnione kryteria transportu/);assert.ok(e.evidence['nasemso-2017-release'],'its sources travel with it');assert.deepEqual(e.demoFindings,DEMO_FINDINGS.sor);
 const k2=(await call('/api/loop',{view:'K'})).j.case;assert.equal(k2.owner,'E');
 // The clinic's plan after the episode: level 3 and the days with PE, once it has taken the card.
 const st=JSON.parse(sqlite.prepare('SELECT state FROM loop WHERE owner=?').get('ag').state);
 let kk={...st,sor:{...st.sor,triaged:now,assessed:now,labs:{glucoseMgdl:38,neededAssistance:true},findings:DEMO_FINDINGS.sor,decision:'discharge',decided:now,discharged:now},
  msgs:[...st.msgs,{id:'mx',kind:'discharge',from:'E',to:'K',sent:now-D,linkDown:false,read:now,accepted:now,attempt:1}],owner:'K',version:st.version+1};
 sqlite.prepare('UPDATE loop SET state=? WHERE owner=?').run(JSON.stringify(kk),'ag');
 const kv=(await call('/api/loop',{view:'K'})).j;assert.deepEqual(kv.case.clinic.plan.recs.filter(x=>x.isNew).map(x=>x.id),['ep-hypo3','ep-exercise']);assert.ok(kv.evidence['isped-2024-exercise']);
 assert.equal(kv.case.clinic.discharge.decision,'wypis do domu po obserwacji');assert.equal(kv.case.clinic.discharge.from,'SOR');assert.doesNotMatch(JSON.stringify(kv.case.clinic),DOSE);
 const sv=(await call('/api/loop',{view:'E'})).j.case.sor;assert.equal(sv.criteria.pointsTo,'discharge');assert.equal(sv.decisionText,'wypis do domu po obserwacji');
}finally{Date.now=real;}
console.log('PASS: after glucagon: crew criteria one by one (ATTD threshold, sources, no dose), crew decides transport or stay, a child left at the scene skips the SOR and returns with the crew card, SOR observes and decides home or ward, ketoacidosis on the classification, old cases work, crew writes only its steps, PE recommendation');
