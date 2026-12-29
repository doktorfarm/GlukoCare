// One case for every screen (2026-12-29 UX audit, stage 3): the dashboards' case (/api/loop) and the phones' family
// alert (/api/state) are one case. Checked on the worker with an in-memory database:
//  - no family alert before the case's sensor meets the hypo alarm level; then the same account's phones get the alarm,
//    linked by the case id, with the alert time = the arrival of that reading;
//  - the phones show the case's own readings (the dashboards' numbers) and its next step in their own words;
//  - A → B → desk keep the phone's rules: B cannot take the alarm while A holds it, contact is never help, the case
//    stays open without contact; a late answer of the dashboards never moves the owner back;
//  - the dashboards and the mock-up (child's view) show who took the alarm, read-only;
//  - the reading of a linked run is steered on the dashboards, not on the phone (trend, sensor loss refused);
//  - a run started on the phone after the case (the alert test bench) is never overwritten by the case;
//  - a ketoacidosis case raises no family alarm.
// Usage: node tests/one-case.mjs. Fictional data only.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';

const sqlite=new DatabaseSync(':memory:');const dir=new URL('../drizzle/',import.meta.url);
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){return {bind(...a){const s=sqlite.prepare(q);return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const real=Date.now;let now=real();Date.now=()=>now;
const O='https://demo.invalid';
const call=async(path,{view='P',body,who='one'}={})=>{
  const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
    headers:{'oai-authenticated-user-id':who,'X-GlukoCare-View':view,...(body?{'Origin':O,'Content-Type':'application/json'}:{})}}),env);
  return {status:r.status,payload:await r.json()};};
const state=(view='P',who)=>call('/api/state',{view,who}).then(r=>r.payload);
const loop=(view='K',who)=>call('/api/loop',{view,who}).then(r=>r.payload);
const step=async ms=>{now+=ms;};
try{
  // 1. A hypo case starts on the dashboards: no family alert until the sensor meets the alarm level.
  const started=await call('/api/loop/start',{view:'K',body:{role:'K',scenario:'hypo'}});
  assert.equal(started.status,200);const caseId=started.payload.case.id;
  assert.equal((await state()).phase,'idle','no alarm before the sensor detects');
  assert.equal((await loop()).family,null);
  let detectedAt=null;
  for(let i=0;i<80&&!detectedAt;i++){await step(700);const k=(await loop('M')).case;if(k&&k.detected)detectedAt=k.detected;}
  assert.ok(detectedAt,'the case sensor detected the episode');
  const a1=await state('A');
  assert.equal(a1.run,caseId,'the family alert is the same case');assert.equal(a1.received,detectedAt,'alert time = the detecting reading');
  assert.equal(a1.phase,'alert');assert.equal(a1.target,'A');
  assert.ok(a1.linked&&a1.linked.caseId===caseId);assert.match(a1.linked.text,/dyspozytor 112/,'carers read the family words');
  const p1=await state('P');assert.doesNotMatch(p1.linked.text,/dziecka/,'the patient reads their own words');
  // The phones show the case's readings, the dashboards' numbers.
  const c1=(await loop('C')).case;assert.equal(a1.samples.at(-1),c1.reading.mgdl,'same last reading on the phone and the dashboards');
  assert.equal(a1.steerable,false);
  // The parent's phone (one look in the app and the mock-up) draws the case from the same data the child's view has.
  assert.equal(a1.linked.reading.mgdl,c1.reading.mgdl,'parent phone: the case reading');assert.equal(a1.linked.scenario,'hypo');assert.equal(a1.linked.stage,c1.stage);
  assert.equal(a1.family.text,(await loop('K')).family.text,'parent phone and dashboards: the same words for who reacts');
  const fam1=(await loop('K')).family;assert.equal(fam1.phase,'alert');assert.match(fam1.text,/Nikt go jeszcze nie przejął/);
  assert.match((await loop('C')).family.text,/opiekuna A/,'the mock-up parent sees it too');
  // 2. The reading of a linked run is not steered on the phone.
  assert.equal((await call('/api/trend',{body:{run:caseId,trend:'rise'}})).status,409);
  assert.equal((await call('/api/sensor-loss',{body:{run:caseId}})).status,409);
  // 3. A takes the alarm; B cannot; the dashboards see it; contact is not help.
  assert.equal((await call('/api/accept',{view:'A',body:{run:caseId,role:'A'}})).status,200);
  assert.notEqual((await call('/api/accept',{view:'B',body:{run:caseId,role:'B'}})).status,200,'B cannot take what A holds');
  const fam2=(await loop('E')).family;assert.equal(fam2.acceptedBy,'A');assert.match(fam2.text,/przejął opiekun A/);assert.match(fam2.text,/nie jest jeszcze potwierdzony/);
  // A late answer of the dashboards (the case advancing) never moves the owner back.
  await step(700);await loop('K');assert.equal((await state('A')).acceptedBy,'A','owner kept after later reads');
  assert.equal((await call('/api/contact',{view:'A',body:{run:caseId,role:'A'}})).status,200);
  const fam3=(await loop('M')).family;assert.equal(fam3.tone,'ok');assert.match(fam3.text,/To nie jest potwierdzenie pomocy/);
  // The family contact does not close the dashboards' case.
  assert.equal((await loop('K')).case.progress.open,true,'the case stays open after contact');
  // 4. Later reads do not relink or reset the same case.
  await step(2000);const a2=await state('A');assert.equal(a2.phase,'contacted');assert.equal(a2.run,caseId);
  // 5. The phone's own run after the case (test bench) stays: the case does not overwrite it.
  await step(1000);
  assert.equal((await call('/api/start',{body:{scenario:'quick'}})).status,200);
  const own=await state('P');assert.notEqual(own.run,caseId);assert.equal(own.linked,undefined);
  await step(700);await loop('K');assert.notEqual((await state('P')).run,caseId,'the test bench run is kept');
  assert.equal((await loop('K')).family,null,'the dashboards no longer claim the family alert');
  // 6. Escalation on a fresh linked case: A and B silent → desk, open without contact.
  {const who='one-desk';
   const s=await call('/api/loop/start',{who,view:'K',body:{role:'K',scenario:'hypo'}});const id=s.payload.case.id;
   for(let i=0;i<80;i++){await step(700);const k=(await loop('M',who)).case;if(k.detected)break;}
   assert.equal((await state('A',who)).run,id);
   await step(10500);assert.equal((await state('B',who)).target,'B','after A\'s window the alarm goes to B');
   assert.match((await loop('K',who)).family.text,/Alarm u opiekuna B/);
   await step(10500);const d=await state('D',who);assert.equal(d.deskPhase,'waiting','then the desk');
   assert.match((await loop('K',who)).family.text,/sprawa u dyżuru/);
   await step(21000);const d2=await state('D',who);assert.equal(d2.deskPhase,'unattended');
   assert.match((await loop('K',who)).family.text,/Sprawa zostaje otwarta/,'no contact keeps the case open');}
  // 6b. An adult patient (senior): the first carer is a close person, never a parent (variant pages audit 2026-12-29).
  {const who='one-senior';
   assert.equal((await call('/api/loop/start',{who,view:'K',body:{role:'K',scenario:'hypo',variant:'senior'}})).status,200);
   for(let i=0;i<80;i++){await step(700);if((await loop('M',who)).case.detected)break;}
   const f=(await loop('K',who)).family;assert.ok(f,'the adult case raises the family alarm');assert.match(f.text,/bliska osoba/);assert.doesNotMatch(f.text,/rodzic|dzieck/);
   assert.equal((await call('/api/accept',{who,view:'A',body:{run:(await state('A',who)).run,role:'A'}})).status,200);
   assert.doesNotMatch((await loop('C',who)).family.text,/rodzic|dzieck/);}
  // 7. Ketoacidosis: no family alarm from the case.
  {const who='one-dka';
   assert.equal((await call('/api/loop/start',{who,view:'K',body:{role:'K',scenario:'dka'}})).status,200);
   for(let i=0;i<40;i++){await step(700);await loop('K',who);}
   assert.equal((await state('A',who)).phase,'idle');assert.equal((await loop('K',who)).family,null);}
  console.log('PASS: one case: the family alert starts from the case sensor, same readings on phones and dashboards, A/B/desk rules kept, who reacts shown read-only (no parent for an adult), phone test bench not overwritten, no alarm for ketoacidosis');
}finally{Date.now=real;}
