import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../worker/index.js';
const sqlite=new DatabaseSync(':memory:');
for(const file of ['0000_demo.sql','0001_demo_actor.sql','0002_failed_contact.sql','0003_demo_scenario.sql','0004_demo_desk.sql']) sqlite.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
const env={DB:{prepare(q){return {bind(...args){const s=sqlite.prepare(q);return {first:async()=>s.get(...args)??null,run:async()=>({meta:s.run(...args)})};}};}}};
const original=Date.now;
let now=Date.now();
Date.now=()=>now;
let pending=0;
const call=async(path,{who='test',device='patient-browser',method='GET',origin='https://demo.invalid',body}={})=>{
 const r=await worker.fetch(new Request('https://demo.invalid'+path,{method,headers:{'User-Agent':device,...(who?{'oai-authenticated-user-id':who}:{}),...(method==='POST'?{'Origin':origin,'Content-Type':'application/json'}:{})},body:method==='POST'?JSON.stringify(body??{}):undefined}),env);
 return {status:r.status,payload:(r.headers.get('content-type').includes('json')?await r.json():await r.text())};
};
let page=await call('/');assert.equal(page.status,200);new vm.Script(page.payload.match(/<script>([\s\S]*?)<\/script>/)[1]);
assert.equal((await call('/api/state',{who:null})).status,401);
assert.equal((await call('/api/demo/fhir',{who:null})).status,401);
assert.deepEqual((await call('/api/demo/fhir',{who:'unseen'})).payload.entry,[]);
assert.match(page.payload,/id="scanner"/);
assert.equal((page.payload.match(/class="radial-bar"/g)||[]).length,24);
assert.match(page.payload,/id="flowGraph"/);
assert.match(page.payload,/id="goDelivery"/);
assert.match(page.payload,/id="sampleClock"/);
assert.match(page.payload,/prefers-reduced-motion:reduce/);
assert.equal((await call('/api/state')).payload.phase,'idle');
assert.equal((await call('/api/start',{method:'POST',origin:'https://other.invalid'})).status,403);
const start=(await call('/api/start',{method:'POST'})).payload;
const post=(a,run=start.run,role='A')=>call('/api/'+a,{method:'POST',device:'caregiver-browser',body:{run,role}});
assert.equal(start.phase,'monitoring');
assert.equal((await post('accept')).status,409);
assert.equal(start.sampleMs,400);
assert.deepEqual(start.samples,[109]);
now+=399;
assert.deepEqual((await call('/api/state')).payload.samples,[109]);
now+=1;
assert.deepEqual((await call('/api/state')).payload.samples,[109,108]);
now+=6000;
const caregiver=(await call('/api/state',{device:'caregiver-browser'})).payload;
assert.equal(caregiver.phase,'alert');assert.equal(caregiver.samples.at(-1),59);
assert.equal(caregiver.received,now);
assert.equal(caregiver.target,'A');
assert.equal(caregiver.secondsLeft,10);
assert.equal((await post('accept',start.run,'B')).status,409);
const fhir=(await call('/api/demo/fhir')).payload;
assert.equal(fhir.resourceType,'Bundle');assert.equal(fhir.type,'collection');
assert.equal(fhir.entry.length,17);
assert.equal(fhir.entry[16].resource.valueQuantity.value,59);
assert.equal(fhir.entry[16].resource.effectiveDateTime,new Date(now).toISOString());
assert.equal(Date.parse(fhir.entry[16].resource.effectiveDateTime)-Date.parse(fhir.entry[15].resource.effectiveDateTime),400);
assert.equal(fhir.entry[16].resource.meta.tag[0].code,'synthetic');
assert.equal('subject' in fhir.entry[16].resource,false);
assert.equal((await post('contact')).status,409);
now+=1250;
const results=await Promise.all([post('accept'),post('accept')]);
assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
const patient=(await call('/api/state')).payload;
assert.equal(patient.phase,'accepted');assert.equal(patient.contacted,null);
assert.equal(patient.acceptedBy,'A');assert.equal((await post('contact',start.run,'B')).status,409);
assert.equal((await call('/api/state',{who:'other'})).payload.phase,'idle');
now+=360;
assert.equal((await post('contact')).status,200);
assert.equal((await call('/api/state')).payload.phase,'contacted');
const next=(await call('/api/start',{method:'POST'})).payload;
assert.notEqual(next.run,start.run);assert.equal((await post('contact')).status,409);
assert.equal((await call('/api/state')).payload.phase,'monitoring');
now+=6400;
const beginning=(await call('/api/state')).payload;
now+=9999;
assert.equal((await call('/api/state')).payload.target,'A');
now+=1;
let backup=(await call('/api/state')).payload;
assert.equal(backup.phase,'backup');assert.equal(backup.target,'B');
assert.equal(backup.backupAt,beginning.received+10000);
assert.equal((await post('accept',next.run,'A')).status,409);
assert.equal((await post('accept',next.run,'B')).payload.acceptedBy,'B');
assert.equal((await post('contact',next.run,'A')).status,409);
assert.equal((await post('contact',next.run,'B')).payload.phase,'contacted');
const unanswered=(await call('/api/start',{method:'POST'})).payload;
now+=6400;await call('/api/state');now+=20000;
const expired=(await call('/api/state')).payload;
assert.equal(expired.phase,'unclaimed');assert.equal(expired.target,null);
assert.equal(expired.accepted,null);assert.equal(expired.contacted,null);
assert.equal((await post('accept',unanswered.run,'B')).status,409);
assert.equal((await post('accept',unanswered.run,'A')).status,409);
console.log('PASS: escalation boundary, A blocked, B accepted, contact by B only, no response terminal');
const fellThrough=(await call('/api/start',{method:'POST'})).payload;
now+=6400;const anchor=(await call('/api/state')).payload;
now+=500;
const gotA=(await post('accept',fellThrough.run,'A')).payload;
assert.equal(gotA.phase,'accepted');
assert.equal((await post('failed-contact',fellThrough.run,'B')).status,409);
now+=500;
const failedA=(await post('failed-contact',fellThrough.run,'A')).payload;
assert.equal(failedA.phase,'backup');assert.equal(failedA.target,'B');
assert.equal(failedA.backupAt,now);assert.equal(failedA.secondsLeft,10);
assert.equal(failedA.firstAccepted,gotA.accepted);assert.equal(failedA.failedA,now);
assert.equal(failedA.contacted,null);assert.ok(now<anchor.received+10000);
assert.equal((await post('accept',fellThrough.run,'A')).status,409);
assert.equal((await post('contact',fellThrough.run,'A')).status,409);
const gotB=(await post('accept',fellThrough.run,'B')).payload;
assert.equal(gotB.acceptedBy,'B');assert.equal(gotB.firstAccepted,gotA.accepted);
now+=500;
const failedB=(await post('failed-contact',fellThrough.run,'B')).payload;
assert.equal(failedB.phase,'no_contact');assert.equal(failedB.failedB,now);
assert.equal(failedB.contacted,null);assert.equal(failedB.target,null);
assert.equal((await post('contact',fellThrough.run,'B')).status,409);
const timedOut=(await call('/api/start',{method:'POST'})).payload;
now+=6400;await call('/api/state');
await post('accept',timedOut.run,'A');await post('failed-contact',timedOut.run,'A');
now+=10000;
assert.equal((await call('/api/state')).payload.phase,'no_contact');
assert.equal((await post('accept',timedOut.run,'B')).status,409);
const successfulBackup=(await call('/api/start',{method:'POST'})).payload;
now+=6400;await call('/api/state');
await post('accept',successfulBackup.run,'A');await post('failed-contact',successfulBackup.run,'A');
await post('accept',successfulBackup.run,'B');
assert.equal((await post('contact',successfulBackup.run,'B')).payload.phase,'contacted');
console.log('PASS: failed contact transfers immediately, auditable, wrong role blocked, B contact or timeout');
const preset=async scenario=>(await call('/api/start',{method:'POST',body:{scenario}})).payload;
const state=async(device='patient-browser')=>(await call('/api/state',{device})).payload;
assert.equal((await call('/api/start',{method:'POST',body:{scenario:'toString'}})).status,400);
const delivery=await preset('delivery');
now+=6400;
assert.equal((await state()).deliveryA,'pending');
now+=1300;
let trace=await state();
assert.equal(trace.phase,'backup');assert.equal(trace.deliveryA,'failed');
assert.equal(trace.backupAt,now);assert.equal(trace.acceptedBy,null);
now+=2600;
assert.equal((await state('caregiver-B')).acceptedBy,'B');
now+=2500;
const reconnected=await state('caregiver-A');
assert.equal(reconnected.lateA,true);assert.equal(reconnected.acceptedBy,'B');
assert.equal(reconnected.contacted,null);
assert.equal((await post('accept',delivery.run,'A')).status,409);
assert.equal((await state()).acceptedBy,'B');
now+=2600;
assert.equal((await state()).phase,'contacted');
assert.equal((await state()).scenarioComplete,true);
await preset('unknown');now+=9500;trace=await state();
assert.equal(trace.deliveryA,'unknown');assert.notEqual(trace.deliveryA,'failed');
assert.match(trace.timeline.at(-1).label,/Nie potwierdzono/);
await preset('sensor_loss');now+=2800;
const lastFresh=await state();
now+=60000;
const stale=await state();
assert.equal(stale.phase,'sensor_stale');assert.equal(stale.sensorStale,true);
assert.equal(stale.sampleObservedAt,lastFresh.sampleObservedAt);assert.equal(stale.samples.length,8);
assert.deepEqual(stale.samples,lastFresh.samples);assert.equal(stale.received,null);
assert.equal((await call('/api/demo/fhir')).payload.entry.length,8);
await preset('quick');now+=8900;trace=await state();
assert.equal(trace.acceptedBy,'A');assert.equal(trace.contacted,null);
now+=2400;assert.equal((await state()).phase,'contacted');
await preset('no_contact');now+=16100;trace=await state();
assert.equal(trace.phase,'no_contact');assert.equal(trace.contacted,null);
assert.deepEqual(trace.timeline.filter(x=>x.actor!=='System').map(x=>x.actor),['Opiekun A','Opiekun A','Opiekun B','Opiekun B']);
console.log('PASS: scripted cases, failed vs unknown delivery, late A is read-only, stale chart + FHIR, ordered timeline');
const manualRun=async()=>{
 const started=(await call('/api/start',{method:'POST'})).payload;
 now+=6400; await state();
 return started.run;
};
const toDesk=async()=>{const r=await manualRun();now+=20000;assert.equal((await state()).deskPhase,'waiting');return r;};
const deskRun=await toDesk();
assert.equal((await post('desk-accept',deskRun,'A')).status,403);
assert.equal((await post('desk-confirm',deskRun,'D')).status,409);
const deskClaims=await Promise.all([post('desk-accept',deskRun,'D'),post('desk-accept',deskRun,'D')]);
assert.deepEqual(deskClaims.map(r=>r.status).sort(),[200,409]);
assert.equal((await state()).deskPhase,'owned');
assert.equal((await post('desk-confirm',deskRun,'D')).status,409);
assert.equal((await post('desk-attempt',deskRun,'D')).payload.deskPhase,'attempted');
assert.equal((await state()).deskEnded,null);
const done=await post('desk-confirm',deskRun,'D');
assert.equal(done.payload.deskPhase,'confirmed');
assert.equal(done.payload.contacted,null);assert.notEqual(done.payload.deskEnded,null);
assert.equal((await post('desk-fail',deskRun,'D')).status,409);
const drift=await manualRun();
await post('accept',drift,'A');now+=12000;
let current=await state();
assert.equal(current.target,'B');assert.equal(current.timedA,now);assert.equal(current.failedA,null);
assert.equal((await post('contact',drift,'A')).status,409);
await post('accept',drift,'B');now+=12000;
current=await state();assert.equal(current.deskPhase,'waiting');assert.equal(current.timedB,now);
await post('desk-accept',drift,'D');await post('desk-attempt',drift,'D');
assert.equal((await post('desk-fail',drift,'D')).payload.deskPhase,'unresolved');
assert.equal((await post('contact',drift,'B')).status,409);
await toDesk();now+=20000;assert.equal((await state()).deskPhase,'unattended');
const noResult=await toDesk();
await post('desk-accept',noResult,'D');now+=20000;
assert.equal((await state()).deskPhase,'no_result');
assert.equal((await post('desk-attempt',noResult,'D')).status,409);
console.log('PASS: desk routing, takeover vs attempt vs outcome, A/B abandoned after takeover, unattended desk and missing outcome');
const steps=await toDesk();
now+=19000;await post('desk-accept',steps,'D');
now+=19999;assert.equal((await state()).deskPhase,'owned');
assert.equal((await post('desk-attempt',steps,'D')).payload.deskSeconds,20);
now+=19999;assert.equal((await state()).deskPhase,'attempted');
now+=1;assert.equal((await state()).deskPhase,'no_result');
assert.equal((await post('desk-confirm',steps,'D')).status,409);
const edge=await manualRun();now+=19999;
current=await state();assert.equal(current.deskPhase,null);assert.equal(current.target,'B');
assert.equal((await post('desk-accept',edge,'D')).status,409);
now+=1;current=await state();assert.equal(current.deskPhase,'waiting');assert.equal(current.target,null);
assert.equal(current.deskStart,now);assert.equal(current.deskSeconds,20);
assert.equal((await post('accept',edge,'B')).status,409);
now+=19999;assert.equal((await state()).deskPhase,'waiting');
now+=1;assert.equal((await state()).deskPhase,'unattended');
assert.equal((await post('desk-accept',edge,'D')).status,409);
const reached=await manualRun();
await post('accept',reached,'A');await post('contact',reached,'A');
now+=100000;current=await state();
assert.equal(current.phase,'contacted');assert.equal(current.deskPhase,null);assert.equal(current.deskStart,null);
const cleared=await toDesk();
await post('desk-accept',cleared,'D');await post('desk-attempt',cleared,'D');await post('desk-confirm',cleared,'D');
await call('/api/start',{method:'POST'});
assert.deepEqual({...sqlite.prepare("SELECT desk_taken,desk_attempt,desk_result,desk_ended FROM demo WHERE owner='test'").get()},
 {desk_taken:null,desk_attempt:null,desk_result:null,desk_ended:null});
assert.equal((await state()).deskPhase,null);
console.log('PASS: desk step windows, exact desk boundary, B blocked in desk queue, no late desk takeover, contacted never queued, restart clears desk');
assert.match(page.payload,/id="goDesk"/);
const deskShow=await preset('desk');
assert.equal(deskShow.deskPhase,null);
now+=16099;assert.equal((await state()).deskPhase,null);
now+=1;trace=await state();
assert.equal(trace.phase,'no_contact');assert.equal(trace.deskPhase,'waiting');assert.equal(trace.deskStart,now);
now+=2400;assert.equal((await state()).deskPhase,'owned');
now+=2800;assert.equal((await state()).deskPhase,'attempted');
now+=2799;trace=await state();assert.equal(trace.deskPhase,'attempted');assert.equal(trace.scenarioComplete,false);
now+=1;trace=await state();
assert.equal(trace.deskPhase,'confirmed');assert.equal(trace.contacted,null);assert.equal(trace.scenarioComplete,true);
assert.equal(trace.deskEnded,now);assert.ok(trace.deskStart<trace.deskTaken&&trace.deskTaken<trace.deskAttempt&&trace.deskAttempt<trace.deskEnded);
assert.deepEqual(trace.timeline.filter(x=>x.actor!=='System').map(x=>x.actor),['Opiekun A','Opiekun A','Opiekun B','Opiekun B','Dyżur demo','Dyżur demo','Dyżur demo']);
assert.equal((await post('desk-accept',deskShow.run,'D')).status,409);
console.log('PASS: scripted desk escalation, ordered desk steps, contact is not help, show is read-only');
Date.now=original;
console.log('PASS: JS, login, origin, isolation, two views, atomic acceptance, separate contact, restart, scanner and synthetic FHIR');

const script=page.payload.match(/<script>([\s\S]*?)<\/script>/)[1];
const elements=new Map();
const get=id=>{
 if(!elements.has(id))elements.set(id,{dataset:{},attributes:{},setAttribute(k,v){this.attributes[k]=v;},replaceChildren(...nodes){this.children=nodes;},getBoundingClientRect(){},classList:{add(){},remove(){},toggle(){}}});
 return elements.get(id);
};
let callback; let reduced=false;
const ctx=vm.createContext({
 document:{hidden:false,getElementById:get,createElementNS(){return {setAttribute(){}};},createElement(){return {setAttribute(){},append(){}};},addEventListener(){}},addEventListener(){},setInterval(){},
 matchMedia:()=>({get matches(){return reduced;}}),performance:{now:()=>0},requestAnimationFrame:c=>{callback=c;return 1;},cancelAnimationFrame:()=>{callback=null;},
 AbortSignal,URL,location:{href:"https://demo.invalid/"},fetch:async()=>Response.json({phase:"idle",samples:[],now:1})
});
vm.runInContext(script,ctx);
await new Promise(setImmediate);
for(const [phase, signal, label] of [
  ["idle","idle","Uruchom symulację"],
  ["monitoring","scan","przekazuje odczyt"],
  ["alert","alert","Alert jest widoczny"],
  ["backup","alert","czeka na opiekuna B"],
  ["unclaimed","unclaimed","Żaden opiekun"],
  ["no_contact","no_contact","Sprawa pozostaje otwarta"],
  ["accepted","ack","Kontakt nie jest jeszcze potwierdzony"],
  ["contacted","ack","Potwierdzenie kontaktu"]
]){
 vm.runInContext(`render({phase:${JSON.stringify(phase)},samples:[],now:2})`,ctx);
 assert.equal(get("scanner").dataset.signal,signal);
 assert.equal(get("flowGraph").dataset.result,phase);
 assert.ok(get("flowText").textContent.includes(label));
}
vm.runInContext("network(false)",ctx);
assert.equal(get("flowGraph").dataset.flow,"lost");
assert.equal(get("scanner").dataset.signal,"lost");
console.log("PASS: scanner and diagram follow the real demo stages and disconnected state");

vm.runInContext('plot({run:"x",samples:[109],totalSamples:23})',ctx);
assert.equal(get("value").textContent,109);
assert.equal(get("sampleMarkers").children.length,1);
vm.runInContext('plot({run:"x",samples:[109,108],totalSamples:23})',ctx);
assert.equal(get("value").textContent,108);
assert.equal(get("sampleMarkers").children.length,2);
assert.match(get("history").attributes.d,/ C/);
callback(110);
assert.equal(get("point").attributes.cx,42);
callback(220);
assert.equal(get("point").attributes.cx,50);
reduced=true;
vm.runInContext('plot({run:"x",samples:[109,108,106],totalSamples:23})',ctx);
assert.equal(get("point").attributes.cx,66);
vm.runInContext('plot({run:"y",samples:[109],totalSamples:23})',ctx);
assert.equal(get("point").attributes.cx,34);
assert.equal(get("sampleMarkers").children.length,1);
console.log("PASS: SVG tweens between confirmed samples only, exact numeric value, reduced motion and reset");
const roleView=vm.createContext({
 document:{hidden:false,getElementById:get,createElementNS(){return {setAttribute(){}};},createElement(){return {setAttribute(){},append(){}};},addEventListener(){}},
 addEventListener(){},setInterval(){},matchMedia:()=>({matches:true}),
 AbortSignal,URL,location:{href:"https://demo.invalid/?widok=opiekun"},
 fetch:async()=>Response.json({phase:"idle",samples:[],now:1})
});
vm.runInContext(script,roleView);
await new Promise(setImmediate);
vm.runInContext('render({phase:"accepted",acceptedBy:"A",samples:[],now:2})',roleView);
assert.equal(get("failedContact").hidden,false);
assert.equal(get("primary").textContent,"Potwierdź kontakt demo");
vm.runInContext('render({phase:"backup",failedA:2,target:"B",samples:[],now:3})',roleView);
assert.equal(get("failedContact").hidden,true);
assert.match(get("detail").textContent,/Opiekun A nie nawiązał kontaktu/);
console.log("PASS: failed-contact button is visible only to the assigned demo role");

vm.runInContext('render({phase:"accepted",scenario:"delivery",acceptedBy:"B",lateA:true,timeline:[],samples:[],run:"demo",now:2})',roleView);
assert.equal(get("lateA").hidden,false);
assert.equal(get("primary").hidden,true);
vm.runInContext('render({phase:"sensor_stale",scenario:"sensor_loss",sensorStale:true,sampleObservedAt:1796500000000,timeline:[{at:1796500000000,offset:4800,actor:"System",label:"Brak nowych danych"}],samples:[109],totalSamples:23,run:"stale",now:3})',ctx);
assert.equal(get("readingLabel").textContent,"Ostatni dostępny odczyt");
assert.match(get("sampleClock").textContent,/Godzina ostatniej próbki/);
assert.equal(get("sampleInfo").textContent,"Trend zatrzymany");
assert.equal(get("timeline").children.length,1);
console.log("PASS: delayed alert banner, stale annotation and rendered timeline");
const deskView=vm.createContext({
 document:{hidden:false,getElementById:get,createElementNS(){return {setAttribute(){}};},createElement(){return {setAttribute(){},append(){}};},addEventListener(){}},
 addEventListener(){},setInterval(){},matchMedia:()=>({matches:true}),
 AbortSignal,URL,location:{href:"https://demo.invalid/?widok=dyzur"},
 fetch:async()=>Response.json({phase:"idle",samples:[],now:1})
});
vm.runInContext(script,deskView);
await new Promise(setImmediate);
for(const [deskPhase,action] of [["waiting","desk-accept"],["owned","desk-attempt"],["attempted","desk-confirm"],["confirmed",null]]){
 vm.runInContext(`render({phase:"no_contact",deskPhase:${JSON.stringify(deskPhase)},samples:[],now:2})`,deskView);
 assert.equal(get("primary").hidden,!action);
 if(action)assert.equal(get("primary").dataset.action,action);
 assert.equal(get("failedContact").hidden,deskPhase!=="attempted");
}
assert.match(get("headline").textContent,/Kontakt potwierdzony przez dyżur demo/);
assert.equal(get("scanner").dataset.signal,"ack");
assert.match(get("flowText").textContent,/Dyżur demo potwierdził kontakt\. To nie jest potwierdzenie udzielenia pomocy/);
vm.runInContext('render({phase:"no_contact",deskPhase:"unresolved",samples:[],now:3})',deskView);
assert.equal(get("scanner").dataset.signal,"no_contact");
assert.match(get("flowText").textContent,/Sprawa pozostaje otwarta/);
console.log("PASS: desk UI exposes only the next allowed action");
