// Safety loop (lib/safety-loop.mjs, POST /api/safety-confirm): an open case nobody works on is raised again every
// SAFETY_REPEAT until A, B or the desk confirms contact. Rounds follow from the stored times, so they are counted while
// nobody reads the state; the loop never closes the case by itself; nothing is sent to any outside service; a confirmed
// contact stops the loop but is not proof of help; a new run starts without a loop.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {SAFETY_REPEAT,SAFETY_KEEP,safetyLoop,openSince,safetyLine} from '../lib/safety-loop.mjs';
import {CLIENT_SCRIPT} from '../lib/client-script.mjs';

const dir=new URL('../drizzle/',import.meta.url);
const sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const DB={prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}};
const env={DB};
const T=Date.UTC(2026,11,16,12,0,0);
const realNow=Date.now,realFetch=globalThis.fetch;let now=T;Date.now=()=>now;
globalThis.fetch=async url=>{throw new Error('nothing may be sent: '+url);};
const O='https://demo.invalid';
let who='loop';
const call=async(path,{view='P',body}={})=>{
  const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
    headers:{'oai-authenticated-user-id':who,'X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);
  return {status:r.status,j:await r.json()};
};
const act=(a,run,role)=>call('/api/'+a,{view:role??'P',body:{run,role:role??null}});
const state=async(view='P')=>(await call('/api/state',{view})).j;
const report=async(view='P')=>(await call('/api/demo/report',{view})).j;
const toAlert=async()=>{for(let i=0;i<60&&(await state()).phase!=='alert';i++)now+=400;};

// 1. The module alone: no loop while someone still has a step; rounds from the open moment; first and latest kept.
assert.equal(SAFETY_REPEAT,15000,'demo parameter');
for(const d of [null,'waiting','owned','attempted','confirmed'])assert.equal(safetyLoop({deskPhase:d,deskDeadline:1,deskEnded:1},10),null,d+': no loop');
assert.equal(openSince({deskPhase:'unattended',deskDeadline:500}),500);
assert.equal(openSince({deskPhase:'unresolved',deskEnded:900}),900);
assert.equal(openSince({deskPhase:'unresolved',deskEnded:900,deskMissed:700}),700,'a late "no contact" counts from the deadline');
let s=safetyLoop({deskPhase:'unresolved',deskEnded:1000},1000);
assert.equal(s.count,1);assert.deepEqual(s.rounds[0].to,['Opiekun A','Opiekun B','Dyżur GlukoCare']);assert.equal(s.nextSeconds,15);assert.equal(s.simulated,true);
s=safetyLoop({deskPhase:'unresolved',deskEnded:1000},1000+10*SAFETY_REPEAT+1);
assert.equal(s.count,11);assert.equal(s.rounds.length,SAFETY_KEEP);assert.deepEqual(s.rounds.map(r=>r.n),[1,9,10,11]);
assert.ok(s.rounds[1].to.includes('Nadzór dyżuru GlukoCare'),'from round 2 the fictional supervisor too');
assert.match(safetyLine(s),/^Pętla bezpieczeństwa: runda 11, następna za 15 s\. .*\(symulacja, nic nie jest wysyłane\)\.$/);

// 2. Manual run to "no contact" at the desk: the loop starts at once, with round 1.
let run=(await call('/api/start',{body:{}})).j.run;
await toAlert();
now+=500;await act('accept',run,'A');now+=500;await act('failed-contact',run,'A');
now+=500;await act('accept',run,'B');now+=500;await act('failed-contact',run,'B');
assert.equal((await state()).safety,undefined,'no loop while the desk queue still has time');
assert.equal((await act('safety-confirm',run,'D')).status,409,'no loop, no loop step');
now+=500;await act('desk-accept',run,'D');now+=500;await act('desk-attempt',run,'D');now+=500;
assert.equal((await act('desk-fail',run,'D')).status,200);
const opened=now;
let v=await state();
assert.equal(v.deskPhase,'unresolved');assert.equal(v.safety.since,opened);assert.equal(v.safety.count,1);assert.equal(v.safety.nextSeconds,15);
assert.match(v.safety.text,/^Pętla bezpieczeństwa: runda 1, następna za 15 s\./);

// 3. Nobody reads for 10 minutes (every tab closed): the next read finds every round that passed.
now+=10*60000;
for(const view of ['P','A','B','D']){v=await state(view);assert.equal(v.safety.count,41,view);}
assert.equal(v.deskPhase,'unresolved','never closed by the loop');assert.equal(v.safety.closedAt,null);
let r=await report();
assert.equal(r.state,'open');assert.match(r.status,/Pętla bezpieczeństwa ponawia powiadomienia \(runda 41, symulacja\)\.$/);
const loopRows=r.rows.filter(x=>x.actor==='Pętla bezpieczeństwa');
assert.equal(loopRows.length,SAFETY_KEEP+1);assert.match(loopRows[1].text,/Pominięto w wydruku 37 rund o tej samej treści \(razem 41\)/);
assert.ok(loopRows.filter(x=>/^Runda/.test(x.text)).every(x=>/Symulacja, nic nie wysłano\.$/.test(x.text)));
assert.ok(r.rows.every((x,i)=>i===0||x.at>=r.rows[i-1].at),'rows in time order');

// 4. Guards: the patient view and the researcher do not record contact, an old run is refused.
assert.equal((await act('safety-confirm',run,null)).status,403,'patient view');
assert.equal((await call('/api/safety-confirm',{view:'R',body:{run,role:'R'}})).status,403,'researcher');
assert.equal((await act('safety-confirm','00000000-0000-0000-0000-000000000000','B')).status,409,'old run');

// 5. B confirms: the loop stops, rounds stay as they were, the case history says it is not help.
assert.equal((await act('safety-confirm',run,'B')).status,200);
v=await state('A');
assert.equal(v.safety.closedAt,now);assert.equal(v.safety.closedBy,'Opiekun B');assert.equal(v.safety.nextAt,null);assert.equal(v.safety.count,41);
assert.match(v.safety.text,/zatrzymana: kontakt potwierdził Opiekun B po 41 rundach\. To nie jest potwierdzenie udzielenia pomocy\.$/);
assert.equal((await act('safety-confirm',run,'D')).status,409,'only once');
now+=60000;assert.equal((await state()).safety.count,41,'no more rounds after contact');
r=await report();
assert.equal(r.state,'closed');assert.equal(r.status,'Obieg zakończony: Opiekun B potwierdził kontakt w pętli bezpieczeństwa. To nie jest potwierdzenie udzielenia pomocy.');
assert.equal(r.rows.at(-1).actor,'Opiekun B');assert.match(r.rows.at(-1).text,/To nie jest potwierdzenie udzielenia pomocy\.$/);

// 6. A new run starts with no loop and no stored confirmation.
run=(await call('/api/start',{body:{}})).j.run;v=await state();
assert.equal(v.safety,undefined);assert.equal(v.safetyConfirmed,null);

// 7. Nobody reacts and nobody reads at all (the first read comes 46 s after the start): A, B and the desk time out, then the loop counts from the desk deadline.
who='loop-quiet';run=(await call('/api/start',{body:{}})).j.run;
const start=now;now=start+6400+10000+10000+20000-1;
v=await state();assert.equal(v.deskPhase,'waiting');assert.equal(v.safety,undefined);
assert.equal(v.received,start+6400,'the alert counts from when the server raised it, not from the first read');
assert.equal(v.backupAt,start+6400+10000,'B was due while no tab was open');
now+=1;v=await state();assert.equal(v.deskPhase,'unattended');assert.equal(v.safety.count,1);
now+=SAFETY_REPEAT;v=await state();assert.equal(v.safety.count,2);assert.ok(v.safety.rounds[1].to.includes('Nadzór dyżuru GlukoCare'));
assert.equal((await act('safety-confirm',run,'A')).status,200);assert.equal((await state()).safety.closedBy,'Opiekun A');

// 8. Desk attempt without a result: the loop runs from the deadline; a late desk confirmation stops it and keeps the rounds.
who='loop-late';run=(await call('/api/start',{body:{}})).j.run;
await toAlert();
now+=500;await act('accept',run,'A');now+=500;await act('failed-contact',run,'A');
now+=500;await act('accept',run,'B');now+=500;await act('failed-contact',run,'B');
now+=500;await act('desk-accept',run,'D');now+=500;await act('desk-attempt',run,'D');
now+=20000+2*SAFETY_REPEAT;v=await state('D');
assert.equal(v.deskPhase,'no_result');assert.equal(v.safety.count,3);
assert.equal((await act('desk-confirm',run,'D')).status,200);
v=await state();assert.equal(v.deskPhase,'confirmed');assert.equal(v.safety.count,3);assert.equal(v.safety.closedBy,'Dyżur GlukoCare');assert.equal(v.safety.nextAt,null);

// 9. Scripted "Dyżur bez kontaktu": the loop follows the scenario's last step too.
who='loop-script';await call('/api/start',{body:{scenario:'desk_fail'}});
now+=24100+2*SAFETY_REPEAT;v=await state();
assert.equal(v.deskPhase,'unresolved');assert.equal(v.safety.count,3);

// 10. Client: the card has the loop line and the confirm button label; the page has the element.
assert.ok(CLIENT_SCRIPT.includes('"safety-confirm":"Potwierdzam kontakt (pętla bezpieczeństwa)"'));
assert.ok(CLIENT_SCRIPT.includes('Następna runda pętli bezpieczeństwa za '));
const page=await (await worker.fetch(new Request(O+'/',{headers:{'oai-authenticated-user-id':who}}),env)).text();
assert.ok(page.includes('<p class="owner safety" id="safety" hidden></p>'));

Date.now=realNow;globalThis.fetch=realFetch;
console.log('PASS: safety loop: starts only when nobody works on an open case, rounds counted with no reads, first and latest kept, never closes itself, A/B/desk confirm stops it, not help, nothing sent, new run clean, scripted too');
