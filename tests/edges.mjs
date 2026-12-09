// Worker paths that no other test reached (found with V8 coverage over tests/*.mjs): the patient cannot take a caregiver
// step, a row from before accepted_by is owned by A, a missing or failing database answers 503 without detail, the D1
// session is used for every query, and a chat change that keeps losing its race gives 409 instead of overwriting.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';

const dir=new URL('../drizzle/',import.meta.url);
const sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const seen=[];
// D1-shaped adapter; hooks.run may answer a statement itself (to lose a race), and every query is recorded.
const hooks={run:null};
const d1={prepare(q){seen.push(q);const s=sqlite.prepare(q);return {bind(...a){return {
  first:async()=>s.get(...a)??null,
  run:async()=>hooks.run?.(q,a)??{meta:s.run(...a)}};}};}};
let env={DB:d1};
const real=Date.now;let now=real();Date.now=()=>now;
const O='https://demo.invalid';
const call=async(path,{view='P',body,who='edges'}={})=>{
  const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
    headers:{'oai-authenticated-user-id':who,'X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);
  const text=await r.text();
  return {status:r.status,payload:r.headers.get('content-type')?.includes('json')?JSON.parse(text):text};
};
const state=async()=>(await call('/api/state')).payload;
try{
  // 1. The patient's view cannot accept the alert or record a contact for a caregiver: refused, nothing changes.
  const {run}=(await call('/api/start',{body:{}})).payload;
  now+=6400;
  assert.equal((await state()).target,'A');
  for(const action of ['accept','contact','failed-contact']){
    const r=await call('/api/'+action,{body:{run}});
    assert.equal(r.status,400,action);assert.equal(r.payload.error,'Wybierz widok opiekuna A lub B.');
  }
  {const s=await state();assert.equal(s.accepted,null);assert.equal(s.contacted,null);assert.equal(s.phase,'alert');}

  // 2. A row accepted before accepted_by existed belongs to A: B cannot record its contact, and when A's window ends
  // without contact the alert passes to B (it is not left closed and not reset to a fresh alert).
  assert.equal((await call('/api/accept',{view:'A',body:{run,role:'A'}})).status,200);
  sqlite.prepare("UPDATE demo SET accepted_by=NULL WHERE owner='edges'").run();
  {const s=await state();assert.equal(s.acceptedBy,'A');assert.equal(s.phase,'accepted');assert.equal(s.target,null);}
  assert.equal((await call('/api/contact',{view:'B',body:{run,role:'B'}})).status,409);
  assert.equal((await call('/api/accept',{view:'B',body:{run,role:'B'}})).status,409);
  now+=12000;
  {const s=await state();assert.equal(s.acceptedBy,null);assert.ok(s.timedA!==null);assert.equal(s.contacted,null);
   assert.equal(s.target,'B');assert.equal(s.phase,'backup');assert.ok(s.firstAccepted!==null);}

  // 3. A chat change that keeps losing its race (the row changes under it every time) ends in 409; nothing is written.
  // A change that changes nothing (a read marker already there) writes nothing either.
  hooks.run=q=>q.startsWith('UPDATE chat')?{meta:{changes:0}}:undefined;
  {const r=await call('/api/chat/rodzina/send',{body:{text:'Dzień dobry'}});
   assert.equal(r.status,409);assert.equal(r.payload.error,'Nie udało się zapisać zmiany. Spróbuj ponownie.');}
  hooks.run=null;
  assert.deepEqual(JSON.parse(sqlite.prepare("SELECT state FROM chat WHERE owner='edges'").get().state).messages,[]);
  seen.length=0;
  assert.equal((await call('/api/chat/rodzina/read',{body:{upTo:0}})).status,200);
  assert.equal(seen.filter(q=>q.startsWith('UPDATE chat')).length,0);

  // 4. With D1 sessions available, every query goes through the "first-primary" session (read after own write).
  const asked=[];let plain=0;
  env={DB:{withSession(c){asked.push(c);return d1;},prepare(){plain++;throw new Error('plain DB used');}}};
  assert.equal((await call('/api/state')).status,200);
  assert.equal((await call('/api/chat')).status,200);
  assert.deepEqual([...new Set(asked)],['first-primary']);assert.equal(plain,0);

  // 5. No database: live addresses answer 503 "Baza demo niedostępna."; calculators and the evidence register still work.
  env={};
  {const r=await call('/api/state');assert.equal(r.status,503);assert.equal(r.payload.error,'Baza demo niedostępna.');}
  assert.equal((await call('/api/evidence')).status,200);
  assert.equal((await call('/api/calc/bmi',{body:{weightKg:70,heightCm:175}})).status,200);

  // 6. A failing database (an exception, not a refusal): 503 with the general message, no internal detail in the body.
  env={DB:{prepare(){throw new Error('SQLITE_IOERR /var/db/secret.sqlite');}}};
  for(const [path,body] of [['/api/state'],['/api/chat'],['/api/zrm'],['/api/start',{}]]){
    const r=await call(path,{body});
    assert.equal(r.status,503,path);assert.equal(r.payload.error,'Serwer demo jest chwilowo niedostępny.');
    assert.doesNotMatch(JSON.stringify(r.payload),/SQLITE|secret|Error/,path);
  }
}finally{Date.now=real;}
console.log('PASS: worker edges: patient cannot act for a caregiver, legacy acceptance owned by A, chat race 409 and no-op write, D1 session for every query, no or failing database 503 without detail');
