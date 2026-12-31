import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../worker/index.js';
const sqlite=new DatabaseSync(':memory:');
for(const file of ['0000_demo.sql','0001_demo_actor.sql','0002_failed_contact.sql','0003_demo_scenario.sql','0004_demo_desk.sql','0005_demo_sensor.sql','0006_research.sql','0007_chat.sql','0008_zrm.sql','0009_room.sql','0010_loop.sql','0011_safety.sql','0012_patient.sql','0013_demo_loop.sql']) sqlite.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
const env={DB:{prepare(q){return {bind(...args){const s=sqlite.prepare(q);return {first:async()=>s.get(...args)??null,run:async()=>({meta:s.run(...args)})};}};}}};
const original=Date.now;
let now=Date.now();
Date.now=()=>now;
let pending=0;
// The view header defaults to the role in the body (patient when there is none), or to R for research addresses;
// pass view:null to send none.
const call=async(path,{who='test',device='patient-browser',method='GET',origin='https://demo.invalid',body,
  view=path.startsWith('/api/research')?'R':(body&&typeof body==='object'&&body.role!=null?body.role:'P')}={})=>{
 const r=await worker.fetch(new Request('https://demo.invalid'+path,{method,headers:{'User-Agent':device,...(view?{'X-GlukoCare-View':view}:{}),...(who?{'oai-authenticated-user-id':who}:{}),...(method==='POST'?{'Origin':origin,'Content-Type':'application/json'}:{})},body:method==='POST'?JSON.stringify(body??{}):undefined}),env);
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
const IG='http://hl7.org/fhir/uv/cgm/StructureDefinition/';
const byProfile=id=>fhir.entry.map(e=>e.resource).filter(r=>r.meta?.profile?.[0]===IG+id);
const readings=byProfile('cgm-sensor-reading-mass-per-volume');
assert.equal(readings.length,17);
assert.equal(readings[16].valueQuantity.value,59);
assert.equal(readings[16].effectiveDateTime,new Date(now).toISOString());
assert.equal(Date.parse(readings[16].effectiveDateTime)-Date.parse(readings[15].effectiveDateTime),400);
assert.equal(readings[16].code.coding[0].code,'99504-3');
// Every resource is tagged synthetic; the only Patient is fictional, without identifiers, and every observation points to it.
assert.ok(fhir.entry.every(e=>e.resource.meta.tag[0].code==='synthetic'));
const patients=fhir.entry.filter(e=>e.resource.resourceType==='Patient');
assert.equal(patients.length,1);assert.equal('identifier' in patients[0].resource,false);
assert.ok(fhir.entry.filter(e=>e.resource.resourceType==='Observation').every(e=>e.resource.subject.reference==='Patient/'+patients[0].resource.id));
assert.ok(fhir.entry.every(e=>e.fullUrl.endsWith('/'+e.resource.resourceType+'/'+e.resource.id)));
// IG summary: panel with the six required members, each resolvable inside the bundle.
const [panel]=byProfile('cgm-summary');
assert.equal(panel.code.coding[0].code,'107931-8');
const ids=new Set(fhir.entry.map(e=>e.resource.resourceType+'/'+e.resource.id));
assert.equal(panel.hasMember.length,6);assert.ok(panel.hasMember.every(r=>ids.has(r.reference)));
const [tir]=byProfile('cgm-summary-times-in-ranges');
assert.deepEqual(tir.component.map(c=>c.code.coding[0].code),['104642-4','104641-6','97510-2','104640-8','104639-0']);
// 17 readings: 109..70 is 14 in range, 66..59 is 3 in level 1 below.
assert.deepEqual(tir.component.map(c=>c.valueQuantity.value),[0,17.65,82.35,0,0]);
assert.equal(byProfile('cgm-summary-mean-glucose-mass-per-volume')[0].valueQuantity.value,Math.round(values17()*10)/10);
assert.equal(byProfile('cgm-summary-sensor-active-percentage')[0].valueQuantity.value,100);
assert.match(panel.note[0].text,/Dane niewystarczające do oceny: okres .* dni < 14 dni/);
function values17(){const v=[109,108,106,103,100,98,95,92,89,85,82,78,74,70,66,62,59];return v.reduce((a,b)=>a+b)/v.length;}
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
{const b=(await call('/api/demo/fhir')).payload;
 assert.equal(b.entry.filter(e=>e.resource.meta.profile?.[0]?.endsWith('cgm-sensor-reading-mass-per-volume')).length,8);
 // Sensor loss shows as lower sensor activity (8 of 23 expected readings), not as missing time in range.
 assert.equal(b.entry.find(e=>e.resource.code?.coding[0].code==='104637-4').resource.valueQuantity.value,34.78);
 assert.equal(stale.summary.readings,8);assert.equal(stale.summary.expectedReadings,23);}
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
assert.equal((await post('desk-confirm',noResult,'D')).status,409);
assert.equal((await post('desk-fail',noResult,'D')).status,409);
console.log('PASS: desk routing, takeover vs attempt vs outcome, A/B abandoned after takeover, unattended desk and missing outcome');
const steps=await toDesk();
now+=19000;await post('desk-accept',steps,'D');
now+=19999;assert.equal((await state()).deskPhase,'owned');
assert.equal((await post('desk-attempt',steps,'D')).payload.deskSeconds,20);
now+=19999;assert.equal((await state()).deskPhase,'attempted');
now+=1;current=await state();assert.equal(current.deskPhase,'no_result');
assert.equal(current.deskMissed,now);assert.equal(current.deskLate,false);assert.equal(current.deskEnded,null);
const missedAt=now;now+=5000;
const late=(await post('desk-confirm',steps,'D')).payload;
assert.equal(late.deskPhase,'confirmed');assert.equal(late.deskLate,true);
assert.equal(late.deskMissed,missedAt);assert.equal(late.deskEnded,now);assert.equal(late.contacted,null);
assert.equal((await post('desk-fail',steps,'D')).status,409);
const lateFail=await toDesk();
await post('desk-accept',lateFail,'D');await post('desk-attempt',lateFail,'D');now+=19999;
const onTime=(await post('desk-fail',lateFail,'D')).payload;
assert.equal(onTime.deskPhase,'unresolved');assert.equal(onTime.deskLate,false);assert.equal(onTime.deskMissed,null);
const lateFail2=await toDesk();
await post('desk-accept',lateFail2,'D');await post('desk-attempt',lateFail2,'D');now+=20000;
const lateNo=(await post('desk-fail',lateFail2,'D')).payload;
assert.equal(lateNo.deskPhase,'unresolved');assert.equal(lateNo.deskLate,true);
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
assert.match(page.payload,/\.tabs a\{[^}]*min-height:44px/);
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
assert.deepEqual(trace.timeline.filter(x=>x.actor!=='System').map(x=>x.actor),['Opiekun A','Opiekun A','Opiekun B','Opiekun B','Dyżur GlukoCare','Dyżur GlukoCare','Dyżur GlukoCare']);
assert.equal((await post('desk-accept',deskShow.run,'D')).status,409);
console.log('PASS: scripted desk escalation, ordered desk steps, contact is not help, show is read-only');
const lossRun=(await call('/api/start',{method:'POST'})).payload;
assert.equal(lossRun.sensorLost,null);
now+=2000;
assert.equal((await post('sensor-loss',lossRun.run,'A')).status,403);
let loss=(await post('sensor-loss',lossRun.run,null)).payload;
assert.equal(loss.sensorLost,now);assert.equal(loss.phase,'monitoring');assert.equal(loss.sensorStale,false);
assert.equal(loss.samples.length,6);
assert.equal((await post('sensor-loss',lossRun.run,null)).status,409);
now+=1999;loss=await state();
assert.equal(loss.phase,'monitoring');assert.equal(loss.sensorStale,false);assert.equal(loss.samples.length,6);
now+=1;loss=await state();
assert.equal(loss.phase,'sensor_stale');assert.equal(loss.sensorStale,true);
assert.equal(loss.samples.length,6);assert.equal(loss.sampleObservedAt,lossRun.started+5*400);
now+=10000;loss=await state();
assert.equal(loss.phase,'sensor_stale');assert.equal(loss.received,null);assert.equal(loss.alertAt,null);assert.equal(loss.target,null);
{const b=(await call('/api/demo/fhir')).payload;
 assert.equal(b.entry.filter(e=>e.resource.meta.profile?.[0]?.endsWith('cgm-sensor-reading-mass-per-volume')).length,6);
 assert.equal(loss.summary.readings,6);assert.equal(Math.round(loss.summary.activePercent*100)/100,26.09);}
assert.equal((await post('accept',lossRun.run,'A')).status,409);
const lateLoss=(await call('/api/start',{method:'POST'})).payload;
assert.equal((await state()).sensorLost,null);assert.equal((await state()).samples.length,1);
now+=6399;
assert.equal((await post('sensor-loss',lateLoss.run,null)).status,200);
const lateLossRestart=(await call('/api/start',{method:'POST'})).payload;
now+=6400;
assert.equal((await state()).phase,'alert');
assert.equal((await post('sensor-loss',lateLossRestart.run,null)).status,409);
assert.equal((await post('sensor-loss',lateLoss.run,null)).status,409);
const scriptedLoss=await preset('quick');
assert.equal((await post('sensor-loss',scriptedLoss.run,null)).status,409);
console.log('PASS: manual sensor loss, frozen trend, stale after a gap, no alert from stale data, patient-only, before alert only');
Date.now=original;
console.log('PASS: JS, login, origin, isolation, two views, atomic acceptance, separate contact, restart, scanner and synthetic FHIR');

const script=page.payload.match(/<script>([\s\S]*?)<\/script>/)[1];
// Like a browser, the fake element keeps attribute values as text.
const elements=new Map();
const get=id=>{
 if(!elements.has(id))elements.set(id,{dataset:{},attributes:{},setAttribute(k,v){this.attributes[k]=String(v);},replaceChildren(...nodes){this.children=nodes;},getBoundingClientRect(){},classList:{add(){},remove(){},toggle(){}}});
 return elements.get(id);
};
let callback; let reduced=false;
const ctx=vm.createContext({
 document:{hidden:false,getElementById:get,createElementNS(){return {setAttribute(){}};},createElement(){return {dataset:{},setAttribute(){},append(){}};},addEventListener(){}},addEventListener(){},setInterval(){},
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
assert.equal(get("point").attributes.cx,"42");
callback(220);
assert.equal(get("point").attributes.cx,"50");
reduced=true;
vm.runInContext('plot({run:"x",samples:[109,108,106],totalSamples:23})',ctx);
assert.equal(get("point").attributes.cx,"66");
vm.runInContext('plot({run:"y",samples:[109],totalSamples:23})',ctx);
assert.equal(get("point").attributes.cx,"34");
assert.equal(get("sampleMarkers").children.length,1);
console.log("PASS: SVG tweens between confirmed samples only, exact numeric value, reduced motion and reset");
const roleView=vm.createContext({
 document:{hidden:false,getElementById:get,createElementNS(){return {setAttribute(){}};},createElement(){return {dataset:{},setAttribute(){},append(){}};},addEventListener(){}},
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
// Metrics line: hidden without a summary; with too little data it names the reason and leaves out CV and GMI.
assert.equal(get("metrics").hidden,true);
vm.runInContext('render({phase:"monitoring",samples:[100],now:2,summary:{percent:{inRange:82.35,below:17.65,above:0},activePercent:100,sufficient:false,insufficientBecause:["okres 0 dni < 14 dni"],cvPercent:12,gmiPercent:6.1}})',ctx);
assert.equal(get("metrics").hidden,false);
assert.equal(get("metrics").textContent,"Z odczytów demo: w zakresie 70–180 mg/dL 82%, poniżej 70: 18%, powyżej 180: 0%. Aktywność sensora 100%. Za mało danych do oceny (okres 0 dni < 14 dni), więc bez CV i GMI.");
vm.runInContext('render({phase:"monitoring",samples:[100],now:2,summary:{percent:{inRange:75,below:3,above:22},activePercent:93.4,sufficient:true,insufficientBecause:[],cvPercent:33.6,gmiPercent:6.84}})',ctx);
assert.match(get("metrics").textContent,/Aktywność sensora 93%\. CV 34%, GMI 6\.8%\.$/);
vm.runInContext('render({phase:"idle",samples:[],now:2})',ctx);
assert.equal(get("metrics").hidden,true);
vm.runInContext('online=true;render({phase:"sensor_stale",scenario:"sensor_loss",sensorStale:true,sampleObservedAt:1796500000000,timeline:[{at:1796500000000,offset:4800,actor:"System",label:"Brak nowych danych"}],samples:[109],totalSamples:23,run:"stale",now:3})',ctx);
assert.equal(get("readingLabel").textContent,"Ostatni dostępny odczyt");
assert.match(get("sampleClock").textContent,/Godzina ostatniej próbki/);
assert.equal(get("sampleInfo").textContent,"Trend zatrzymany");
assert.equal(get("timeline").children.length,1);
console.log("PASS: delayed alert banner, stale annotation and rendered timeline");
const deskView=vm.createContext({
 document:{hidden:false,getElementById:get,createElementNS(){return {setAttribute(){}};},createElement(){return {dataset:{},setAttribute(){},append(){}};},addEventListener(){}},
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
assert.match(get("headline").textContent,/Kontakt potwierdzony przez dyżur GlukoCare/);
assert.equal(get("scanner").dataset.signal,"ack");
assert.match(get("flowText").textContent,/Dyżur GlukoCare potwierdził kontakt\. To nie jest potwierdzenie udzielenia pomocy/);
vm.runInContext('render({phase:"no_contact",deskPhase:"unresolved",samples:[],now:3})',deskView);
assert.equal(get("scanner").dataset.signal,"no_contact");
assert.match(get("flowText").textContent,/Sprawa pozostaje otwarta/);
vm.runInContext('render({phase:"no_contact",deskPhase:"no_result",deskTaken:5,deskMissed:7,samples:[],now:4})',deskView);
assert.equal(get("primary").hidden,true);assert.equal(get("failedContact").hidden,true);
vm.runInContext('render({phase:"no_contact",deskPhase:"no_result",deskTaken:5,deskAttempt:6,deskMissed:7,samples:[],now:5})',deskView);
assert.equal(get("primary").hidden,false);assert.equal(get("primary").dataset.action,"desk-confirm");
assert.match(get("primary").textContent,/po terminie/);assert.equal(get("failedContact").hidden,false);
assert.match(get("detail").textContent,/Termin minął.*sprawa pozostaje otwarta/);
assert.equal(get("deskMissedRow").hidden,false);
vm.runInContext('render({phase:"no_contact",deskPhase:"confirmed",deskLate:true,deskTaken:5,deskAttempt:6,deskMissed:7,deskEnded:8,samples:[],now:6})',deskView);
assert.match(get("headline").textContent,/Kontakt potwierdzony przez dyżur GlukoCare \(po terminie\)/);
assert.match(get("deskEndedLabel").textContent,/\(po terminie\)/);assert.equal(get("primary").hidden,true);
assert.equal(get("statusCard").dataset.desk,"confirmed");
vm.runInContext('render({phase:"no_contact",deskPhase:"unresolved",samples:[],now:7})',deskView);
assert.equal(get("statusCard").dataset.desk,"unresolved");
assert.match(page.payload,/\.alertcard\[data-desk="confirmed"\]\{[^}]*background:#fff/);
console.log("PASS: desk UI exposes only the next allowed action");
vm.runInContext("network(true)",ctx);
vm.runInContext('render({phase:"monitoring",run:"m",samples:[109],totalSamples:23,now:10})',ctx);
assert.equal(get("sensorLoss").hidden,false);
vm.runInContext('render({phase:"monitoring",run:"m",sensorLost:11,samples:[109],totalSamples:23,now:11})',ctx);
assert.equal(get("sensorLoss").hidden,true);
assert.match(get("detail").textContent,/Brak nowej próbki z sensora/);
assert.equal(get("sensorLostRow").hidden,false);
vm.runInContext('render({phase:"sensor_stale",run:"m",sensorLost:11,sensorStale:true,sampleObservedAt:11,samples:[109],totalSamples:23,now:12})',ctx);
assert.equal(get("readingLabel").textContent,"Ostatni dostępny odczyt");
assert.equal(get("scanner").dataset.signal,"stale");
vm.runInContext('render({phase:"monitoring",run:"m",scenario:"quick",timeline:[],samples:[109],totalSamples:23,now:13})',ctx);
assert.equal(get("sensorLoss").hidden,true);
vm.runInContext('render({phase:"monitoring",run:"m",samples:[109],totalSamples:23,now:14})',roleView);
assert.equal(get("sensorLoss").hidden,true);
console.log("PASS: sensor-loss button only for the patient in manual monitoring, waiting copy, stale reading");
const own=v=>JSON.parse(vm.runInContext('JSON.stringify(ownership('+JSON.stringify(v)+'))',ctx));
const stg=v=>JSON.parse(vm.runInContext('JSON.stringify(stages('+JSON.stringify(v)+'))',ctx));
for(const [v,expected] of [
 [{phase:"idle"},null],[{phase:"monitoring"},null],[{phase:"sensor_stale"},null],
 [{phase:"alert"},["open","Sprawa otwarta · czeka na opiekuna A"]],
 [{phase:"backup"},["open","Sprawa otwarta · czeka na opiekuna B"]],
 [{phase:"accepted",acceptedBy:"B"},["open","Sprawa otwarta · prowadzi: opiekun B"]],
 [{phase:"contacted",acceptedBy:"B"},["closed","Sprawa zamknięta: kontakt potwierdzony przez opiekuna B"]],
 [{phase:"no_contact"},["open","Sprawa otwarta · nikt jej nie prowadzi"]],
 [{phase:"unclaimed",deskPhase:"waiting"},["open","Sprawa otwarta · czeka na dyżur GlukoCare"]],
 [{phase:"unclaimed",deskPhase:"unattended"},["open","Sprawa otwarta · nikt jej nie prowadzi"]],
 [{phase:"no_contact",deskPhase:"owned"},["open","Sprawa otwarta · prowadzi: dyżur GlukoCare"]],
 [{phase:"no_contact",deskPhase:"attempted"},["open","Sprawa otwarta · prowadzi: dyżur GlukoCare"]],
 [{phase:"no_contact",deskPhase:"no_result"},["open","Sprawa otwarta · dyżur nie podał wyniku w terminie"]],
 [{phase:"no_contact",deskPhase:"unresolved"},["open","Sprawa otwarta · dyżur nie nawiązał kontaktu"]],
 [{phase:"no_contact",deskPhase:"confirmed"},["closed","Sprawa zamknięta: kontakt potwierdzony przez dyżur GlukoCare"]],
 [{phase:"no_contact",deskPhase:"confirmed",deskLate:true},["closed","Sprawa zamknięta: kontakt potwierdzony przez dyżur GlukoCare (po terminie)"]]
])assert.deepEqual(own(v),expected,JSON.stringify(v));
assert.equal(stg({phase:"monitoring"}),null);
assert.deepEqual(stg({phase:"alert"}),[["Alert","now"],["Przejęcie",""],["Kontakt",""]]);
assert.deepEqual(stg({phase:"accepted",acceptedBy:"A"}),[["Alert","done"],["Przejęcie","now"],["Kontakt",""]]);
assert.deepEqual(stg({phase:"contacted",acceptedBy:"A",accepted:5}),[["Alert","done"],["Przejęcie","done"],["Kontakt","done"]]);
assert.deepEqual(stg({phase:"no_contact",failedA:3,failedB:6}),[["Alert","done"],["Przejęcie","done"],["Kontakt","now"]]);
assert.deepEqual(stg({phase:"unclaimed",deskPhase:"waiting"}),[["Alert","done"],["Przejęcie","missed"],["Dyżur","now"],["Kontakt",""]]);
assert.deepEqual(stg({phase:"no_contact",deskPhase:"waiting",timedB:9}),[["Alert","done"],["Przejęcie","done"],["Dyżur","now"],["Kontakt",""]]);
assert.deepEqual(stg({phase:"no_contact",deskPhase:"unresolved",failedB:4}),[["Alert","done"],["Przejęcie","done"],["Dyżur","now"],["Kontakt",""]]);
assert.deepEqual(stg({phase:"no_contact",deskPhase:"confirmed",failedB:4}).map(x=>x[1]),["done","done","done","done"]);
assert.deepEqual(stg({phase:"unclaimed",deskPhase:"confirmed"}).map(x=>x[1]),["done","missed","done","done"]);
vm.runInContext('render({phase:"idle",samples:[],now:20})',ctx);
assert.equal(get("owner").hidden,true);assert.equal(get("stages").hidden,true);
vm.runInContext('render({phase:"backup",target:"B",samples:[],now:21})',ctx);
assert.equal(get("owner").hidden,false);assert.equal(get("owner").dataset.state,"open");
assert.equal(get("owner").textContent,"Sprawa otwarta · czeka na opiekuna B");
assert.equal(get("stages").hidden,false);assert.equal(get("stages").children.length,3);
vm.runInContext('render({phase:"alert",target:"A",samples:[],now:22})',deskView);
assert.equal(get("headline").textContent,"Kolejka dyżuru jest pusta");
assert.equal(get("primary").hidden,true);
vm.runInContext('render({phase:"contacted",acceptedBy:"A",samples:[],now:23})',deskView);
assert.equal(get("headline").textContent,"Kontakt potwierdzony");
assert.equal(get("owner").dataset.state,"closed");
console.log("PASS: case owner for every state, stage bar, empty desk queue copy");

// Research export: pseudonym, minimal content, role, append-only audit, isolation.
{
 const who='research-owner', R={who,method:'POST'};
 const exp=(body,opts={})=>call('/api/research/export',{...R,...opts,body});
 assert.deepEqual((await call('/api/research',{who})).payload,{pseudonym:null,audit:[]});
 assert.equal((await exp({role:'R',format:'csv'})).status,409); // no readings yet
 assert.equal((await call('/api/research',{who})).payload.pseudonym,null); // a refused export creates nothing
 const run=(await call('/api/start',{who,method:'POST'})).payload.run;
 assert.equal((await exp({role:'A',format:'csv'})).status,403);
 assert.equal((await exp({role:null,format:'csv'})).status,403);
 assert.equal((await exp({role:'R',format:'xlsx'})).status,400);
 assert.equal((await exp({role:'R',format:'csv'},{origin:'https://other.invalid'})).status,403);
 assert.equal((await call('/api/research/export',{who})).status,405);
 const csv=await exp({role:'R',format:'csv'});
 assert.equal(csv.status,200);
 const pseudo=csv.payload.pseudonym;
 assert.match(pseudo,/^GC-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
 const [head,line]=csv.payload.body.trim().split('\r\n');
 assert.equal(head,'pseudonym,synthetic,definitions,period_start,period_end,readings,expected_readings,sensor_active_percent,sufficient,insufficient_because,pct_very_low,pct_low,pct_in_range,pct_tight_range,pct_high,pct_very_high,mean_mg_dl,sd_mg_dl,cv_percent,gmi_percent');
 assert.ok(line.startsWith(pseudo+',true,attd-2019+ispad-2022/v1,'));
 assert.equal(line.split(',').length,20);
 {// Two reasons are joined with ';' and the cell is quoted (scripted sensor loss: 8 of 23 readings).
  const real=Date.now;let t=real();Date.now=()=>t;
  try{
   await call('/api/start',{who:'research-loss',method:'POST',body:{scenario:'sensor_loss'}});t+=60000;
   const l=(await call('/api/research/export',{who:'research-loss',method:'POST',body:{role:'R',format:'csv'}})).payload.body.trim().split('\r\n')[1];
   assert.match(l,/,8,23,34\.78,false,"okres 0 dni < 14 dni; aktywność sensora 34,8% < 70%",/);
  }finally{Date.now=real;}
 }
 assert.equal(csv.payload.filename,'glukocare-'+pseudo+'.csv');
 for(const secret of [who,run])assert.equal(csv.payload.body.includes(secret),false,'export leaks '+secret);
 const f1=await exp({role:'R',format:'fhir'}),f2=await exp({role:'R',format:'fhir'});
 assert.equal(f1.payload.pseudonym,pseudo);
 const b1=JSON.parse(f1.payload.body),b2=JSON.parse(f2.payload.body);
 for(const secret of [who,run])assert.equal(f1.payload.body.includes(secret),false,'FHIR export leaks '+secret);
 const pat=b1.entry.find(e=>e.resource.resourceType==='Patient').resource;
 assert.deepEqual(pat.identifier,[{system:'urn:glukocare:demo:pseudonym',value:pseudo}]);assert.equal('name' in pat,false);
 assert.equal(b1.entry.some(e=>e.resource.meta.profile?.[0]?.endsWith('cgm-sensor-reading-mass-per-volume')),false); // no raw readings
 assert.equal(b1.entry.length,8); // Patient, panel, six members
 const ids=b=>b.entry.map(e=>e.resource.id);
 assert.ok(ids(b1).every(id=>/^[0-9a-f-]{36}$/.test(id)));
 assert.equal(ids(b1).filter(id=>ids(b2).includes(id)).length,0); // two exports cannot be joined by id
 const panel=b1.entry.find(e=>e.resource.meta.profile?.[0]?.endsWith('/cgm-summary')).resource;
 assert.ok(panel.hasMember.every(r=>b1.entry.some(e=>'Observation/'+e.resource.id===r.reference)));
 let log=(await call('/api/research',{who})).payload;
 assert.deepEqual(log.audit.map(a=>a.action+':'+(a.format||'')),['export:fhir','export:fhir','export:csv','pseudonym:']);
 assert.ok(log.audit.every(a=>a.role===(a.action==='pseudonym'?'system':'R')));
 // Restart keeps the pseudonym and the audit; refused exports leave no entry.
 await call('/api/start',{who,method:'POST'});
 await exp({role:'A',format:'csv'});
 log=(await call('/api/research',{who})).payload;
 assert.equal(log.pseudonym,pseudo);assert.equal(log.audit.length,4);
 // Concurrent exports: none is lost from the audit; a conflicting one is refused, not silently dropped.
 const many=await Promise.all([1,2,3].map(()=>exp({role:'R',format:'csv'})));
 const ok=many.filter(r=>r.status===200).length;
 assert.ok(ok>=1);assert.ok(many.every(r=>r.status===200||r.status===409));
 assert.equal((await call('/api/research',{who})).payload.audit.length,4+ok);
 // Another account gets its own pseudonym and sees none of these entries.
 await call('/api/start',{who:'research-other',method:'POST'});
 const other=await call('/api/research/export',{who:'research-other',method:'POST',body:{role:'R',format:'csv'}});
 assert.notEqual(other.payload.pseudonym,pseudo);assert.equal(other.payload.audit.length,2);
}
{// Synthetic 14-day cohort: listed for everyone on the account, exported as CSV by the researcher, audited.
 const who='research-cohort';
 const list=(await call('/api/research/synthetic',{who})).payload;
 assert.equal(list.dataset,'synthetic-14d');assert.deepEqual(list.participants.map(p=>p.id),['SYN-01','SYN-02','SYN-03','SYN-04']);
 assert.deepEqual(list.participants.map(p=>p.metrics.sufficient),[true,true,true,false]);
 assert.equal(list.agpBinMin,15);
 for(const p of list.participants){
  assert.equal(p.agp.length,96);
  assert.ok(p.agp.every(b=>b===null||(b.length===5&&b.every((v,i)=>Number.isInteger(v)&&(i===0||v>=b[i-1])))),p.id+' AGP bins are ordered integer percentiles');
 }
 assert.ok(list.participants[3].agp.filter(Boolean).length===96); // gaps are spread over days, so every bin still has data
 const x=body=>call('/api/research/export',{who,method:'POST',body});
 assert.equal((await x({role:'R',format:'fhir',dataset:'synthetic-14d'})).status,400);
 assert.equal((await x({role:'R',format:'csv',dataset:'real'})).status,400);
 assert.equal((await x({role:'B',format:'csv',dataset:'synthetic-14d'})).status,403);
 const c=await x({role:'R',format:'csv',dataset:'synthetic-14d'}); // works without a running simulation
 assert.equal(c.status,200);assert.equal(c.payload.filename,'glukocare-syntetyczny-14-dni.csv');
 const lines=c.payload.body.trim().split('\r\n');
 assert.equal(lines.length,5);assert.ok(lines.slice(1).every((l,i)=>l.startsWith('SYN-0'+(i+1)+',true,')));
 assert.ok(lines[1].includes(',2026-01-05,2026-01-18,'));
 assert.equal(c.payload.audit[0].dataset,'synthetic-14d');assert.equal(c.payload.audit[0].participants,4);
}
console.log('PASS: research export: pseudonym, minimal CSV/FHIR without account or run ids, researcher only, append-only audit, isolation');

{
 const mk=(inRange,below,veryLow,above,veryHigh,active,sufficient)=>({percent:{inRange,below,veryLow,above,veryHigh},activePercent:active,sufficient,
  insufficientBecause:sufficient?[]:['aktywność sensora 62,3% < 70%'],cvPercent:30.44,gmiPercent:6.84});
 const responses={'/api/research':{pseudonym:'GC-ABCD-EFGH',audit:[{at:1796500000000,role:'system',action:'pseudonym'}]},
  '/api/research/synthetic':{participants:[{id:'SYN-01',label:'przebieg umiarkowany',metrics:mk(75.24,3.31,0.71,21.45,1.7,97.2,true)},
   {id:'SYN-04',label:'przerwy w noszeniu sensora',metrics:mk(69.6,2.4,0.1,28,3.3,62.3,false)}]},
  '/api/research/export':{body:'pseudonym,synthetic\r\nGC-ABCD-EFGH,true\r\n',filename:'x.csv',contentType:'text/csv',pseudonym:'GC-ABCD-EFGH',
   audit:[{at:1796500001000,role:'R',action:'export',format:'csv',sufficient:false},{at:1796500000000,role:'system',action:'pseudonym'}]}};
 const researcher=vm.createContext({
  document:{hidden:false,getElementById:get,createElementNS(){return {setAttribute(){}};},createElement(){return {dataset:{},setAttribute(){},append(){}};},addEventListener(){}},
  addEventListener(){},setInterval(){},matchMedia:()=>({matches:true}),Blob,
  AbortSignal,URL,location:{href:"https://demo.invalid/?widok=badacz"},
  fetch:async u=>Response.json(responses[u.split('?')[0]]??{phase:"idle",samples:[],now:1})
 });
 get("research").hidden=true;
 vm.runInContext(script,researcher);
 await new Promise(setImmediate);await new Promise(setImmediate);
 assert.equal(get("research").hidden,false);
 assert.equal(get("researcher").attributes["aria-current"],"page");
 assert.equal(get("researchId").textContent,"Pseudonim uczestnika: GC-ABCD-EFGH");
 assert.match(get("audit").children[0].textContent,/ · System: nadano pseudonim$/);
 assert.equal(get("cohort").children.length,2);
 {// AGP helpers: readout text, sparse bins, SVG markup with bands, median and guides, hourly table.
  const agp=Array.from({length:96},(_,i)=>i===10?null:[60+i,90+i,120+i,150+i,200+i]);
  assert.equal(vm.runInContext('agpReadout('+JSON.stringify(agp)+',34)',researcher),"08:30–08:45 · mediana 154 · 25–75: 124–184 · 5–95: 94–234 mg/dL");
  assert.equal(vm.runInContext('agpReadout('+JSON.stringify(agp)+',10)',researcher),"02:30–02:45 · za mało odczytów w tym przedziale");
  assert.equal(vm.runInContext('agpRuns('+JSON.stringify(agp)+').map(r=>r.length).join()',researcher),"10,85"); // the gap splits the bands
  const svg=vm.runInContext('agpSvg('+JSON.stringify(agp)+',"AGP test")',researcher);
  for(const cls of ['agp-outer','agp-inner','agp-median','agp-guide','agp-cursor'])assert.ok(svg.includes('class="'+cls+'"'),cls);
  assert.equal((svg.match(/class="agp-guide"/g)||[]).length,2); // 70 and 180 only; 300 is a plain grid line
  assert.equal((svg.match(/<text class="agp-axis"[^>]*>(\d\d:00)</g)||[]).length,5);
  assert.equal(vm.runInContext('agpY(400)===AGP.t&&agpY(40)===AGP.h-AGP.b&&agpY(500)===agpY(400)',researcher),true);
  const table=vm.runInContext('agpTable('+JSON.stringify(agp)+')',researcher);
  assert.equal((table.match(/<tr><td>/g)||[]).length,24);assert.ok(table.includes('<tr><td>08:00</td><td>92</td><td>122</td><td>152</td><td>182</td><td>232</td></tr>'));
 }
 assert.equal(get("cohort").children[0].textContent,"SYN-01 · przebieg umiarkowany: w zakresie 75,2%, poniżej 3,3% (<54: 0,7%), powyżej 21,5% (>250: 1,7%), aktywność sensora 97,2%. CV 30,4%, GMI 6,8%.");
 assert.match(get("cohort").children[1].textContent,/aktywność sensora 62,3%\. Za mało danych do oceny \(aktywność sensora 62,3% < 70%\), bez CV i GMI\.$/);
 await get("exportCsv").onclick();
 assert.equal(get("exportOut").hidden,false);assert.match(get("exportOut").textContent,/^pseudonym,synthetic/);
 assert.match(get("audit").children[0].textContent,/Badacz: eksport CSV \(za mało danych do oceny\)$/);
 assert.equal(get("exportDownload").download,"x.csv");
 await get("exportCohort").onclick();
 assert.equal(get("cohortOut").hidden,false);assert.match(get("cohortOut").textContent,/^pseudonym,synthetic/);
 responses['/api/research/export']={error:'Brak odczytów do eksportu. Uruchom symulację.'};
 const failing=researcher.fetch;researcher.fetch=async u=>u==='/api/research/export'?Response.json(responses[u],{status:409}):failing(u);
 vm.runInContext('fetch=globalThis.fetch',researcher);
 await get("exportFhir").onclick();
 assert.equal(get("researchMsg").hidden,false);assert.equal(get("researchMsg").textContent,"Brak odczytów do eksportu. Uruchom symulację.");
}
console.log('PASS: researcher view: pseudonym, audit list, export output and download, error message');
{// Dark theme: zoomable, no external code, decorative wave driven only by real state, scenario descriptions, TIR bars.
 const html=(await call('/')).payload;
 const viewport=html.match(/<meta name="viewport" content="([^"]*)">/)[1];
 assert.equal(viewport,"width=device-width, initial-scale=1");assert.doesNotMatch(viewport,/user-scalable|maximum-scale/);
 assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+stylesheet|cdn\.|https?:\/\/[^"']*\.(js|css)\b/);
 assert.match(html,/<meta name="theme-color" content="#f3f5f9">/);// light look of the phone app (cool blue-white since 2026-12-31)
 assert.match(html,/<section class="card reading-card" id="readingCard"[^>]*data-wave="idle"><canvas class="wave" id="wave" aria-hidden="true"><\/canvas>/);
 assert.match(html,/\.reading-card>\.wave\{[^}]*pointer-events:none/);
 assert.doesNotMatch(html,/Live Touch|Audit Log|\bSLA\b|24\/7|SUKCES|Incydent zamknięty|wraca do normy/);
 // Each scenario button says what its script really does; no description claims help, resolution or messaging.
 const desc=Object.fromEntries([...html.matchAll(/<button id="(go\w+)">[^<]+<small>([^<]+)<\/small><\/button>/g)].map(m=>[m[1],m[2]]));
 assert.deepEqual(Object.keys(desc).sort(),["goContact","goDelivery","goDesk","goDeskFail","goQuick","goSensor","goUnknown"]);
 assert.match(desc.goUnknown,/Brak potwierdzenia to nie odbiór/);
 // Fewer options at once (2026-12-22): four scenarios in view, three under "Więcej scenariuszy"; the tools start folded
 // (the desk opens them in the script); joining or creating a room waits under its own line.
 {const fold=(box,ids)=>{const b=html.indexOf('id="'+box+'"'),e=html.indexOf('</details>',b);assert.ok(b>0&&/^<details/.test(html.slice(html.lastIndexOf('<',b),b)),box+' is a details');for(const id of ids){const i=html.indexOf('id="'+id+'"');assert.ok(i>b&&i<e,id+' folded in '+box);}};
  fold('moreScenarios',['goSensor','goDeskFail','goUnknown']);fold('roomMore',['roomCodeInput','roomJoin','roomCreate']);
  const m=html.indexOf('id="moreScenarios"');for(const id of ['goQuick','goDelivery','goContact','goDesk'])assert.ok(html.indexOf('id="'+id+'"')<m,id+' in view');
  assert.match(html,/<details class="tools" id="toolsBox">/,'tools folded in the markup');assert.ok(html.indexOf('id="roomLeave"')>html.indexOf('</details>',html.indexOf('id="roomMore"')),'leaving a room stays in view');}
 for(const text of Object.values(desc))assert.doesNotMatch(text,/pomoc|rozwiąz|sukces|SMS|norm|służb/i,text);
 assert.match(desc.goContact,/otwarta/);assert.match(desc.goSensor,/nie powstaje z nieaktualnych/);
 assert.match(desc.goDelivery,/Błąd dostawy do A/);assert.match(desc.goDelivery,/tylko podgląda/);
 assert.match(desc.goDesk,/zapisuje próbę i potwierdza kontakt/);
 assert.match(desc.goDeskFail,/bez kontaktu.*otwarta.*symulacja/);

 const make=(canvas,reducedRef,frames)=>{
  const els=new Map();
  const g=id=>{if(!els.has(id))els.set(id,id==="wave"&&canvas?canvas:{dataset:{},attributes:{},style:{},setAttribute(k,v){this.attributes[k]=v;},replaceChildren(...n){this.children=n;},getBoundingClientRect(){},classList:{add(){},remove(){},toggle(){}},append(){},addEventListener(){}});return els.get(id);};
  const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS(){return {setAttribute(){}};},createElement(){return {dataset:{},setAttribute(){},append(){}};},addEventListener(){}},
   addEventListener(){},setInterval(){},matchMedia:()=>({get matches(){return reducedRef.value;},addEventListener(){}}),performance:{now:()=>0},
   requestAnimationFrame:f=>{frames.push(f);return frames.length;},cancelAnimationFrame(){},Blob,AbortSignal,URL,location:{href:"https://demo.invalid/"},
   fetch:async()=>Response.json({phase:"idle",samples:[],now:1})});
  vm.runInContext(script,c);return {c,g};
 };
 {// State mapping: lost and stale win over every phase; open cases are "alert"; contact closes the flow but is not shown as help.
  const {c,g}=make(null,{value:false},[]);
  await new Promise(setImmediate);
  const ws=(v,ok=true)=>vm.runInContext('waveState('+JSON.stringify(v)+','+ok+')',c);
  assert.equal(ws({phase:"alert"},false),"lost");assert.equal(ws(null,false),"lost");
  assert.equal(ws({phase:"monitoring",sensorStale:true}),"stale");assert.equal(ws({phase:"sensor_stale",sensorStale:true},false),"lost");
  for(const phase of ["alert","backup","unclaimed","no_contact"])assert.equal(ws({phase}),"alert",phase);
  assert.equal(ws({phase:"accepted"}),"owned");assert.equal(ws({phase:"contacted"}),"closed");
  assert.equal(ws({phase:"monitoring"}),"monitoring");assert.equal(ws({phase:"idle"}),"idle");
  for(const deskPhase of ["waiting","unresolved","unattended","no_result"])assert.equal(ws({phase:"no_contact",deskPhase}),"alert",deskPhase);
  for(const deskPhase of ["owned","attempted"])assert.equal(ws({phase:"no_contact",deskPhase}),"owned",deskPhase);
  assert.equal(ws({phase:"no_contact",deskPhase:"confirmed"}),"closed");
  vm.runInContext('network(true);render({phase:"alert",samples:[],now:2})',c);assert.equal(g("readingCard").dataset.wave,"alert");
  vm.runInContext('render({phase:"monitoring",sensorStale:true,samples:[],now:3})',c);assert.equal(g("readingCard").dataset.wave,"stale");
  vm.runInContext('network(false)',c);assert.equal(g("readingCard").dataset.wave,"lost");
  vm.runInContext('network(true)',c);assert.equal(g("readingCard").dataset.wave,"stale");
 }
 {// Animation: only with a canvas; reduced motion and frozen states draw one static frame and schedule nothing more.
  const calls=[];const ctx2d=new Proxy({},{get:(_,k)=>(...a)=>{calls.push(k);}, set:()=>true});
  const canvas={clientWidth:300,clientHeight:200,width:0,height:0,getContext:()=>ctx2d};
  const reducedRef={value:true},frames=[];
  const {c,g}=make(canvas,reducedRef,frames);
  await new Promise(setImmediate);
  const run=()=>{const f=frames.shift();f(1000);};
  while(frames.length)run();
  vm.runInContext('setWave("alert")',c);assert.equal(frames.length,1);calls.length=0;run();
  assert.ok(calls.includes("fill"));assert.equal(frames.length,0,"reduced motion: no next frame");
  assert.equal(canvas.width,Math.round(300*Math.min(2,globalThis.devicePixelRatio||1)));
  reducedRef.value=false;vm.runInContext('kickWave()',c);run();assert.equal(frames.length,1,"moving alert wave keeps animating");
  frames.length=0;vm.runInContext('waveRaf=0;setWave("stale")',c);run();assert.equal(frames.length,0,"stale data: wave is frozen");
  vm.runInContext('setWave("lost")',c);run();assert.equal(frames.length,0,"no server: wave is frozen");
  assert.equal(g("readingCard").dataset.wave,"lost");
 }
 {// TIR bar: one segment per non-empty band, widths are the metrics exactly, label in Polish with decimal commas.
  const {c}=make(null,{value:false},[]);
  const bar=vm.runInContext('tirBar({veryLow:0.71,low:2.6,inRange:75.24,high:19.75,veryHigh:1.7})',c);
  assert.deepEqual([...bar.matchAll(/<i class="(t-\w+)" style="flex:([\d.]+) 1 0"><\/i>/g)].map(m=>[m[1],Number(m[2])]),
   [["t-vlow",0.71],["t-low",2.6],["t-in",75.24],["t-high",19.75],["t-vhigh",1.7]]);
  assert.match(bar,/role="img" aria-label="Odsetek odczytów \(mg\/dL\): &lt;54 0,7%, 54–69 2,6%, 70–180 75,2%, 181–250 19,8%, &gt;250 1,7%"/);
  const sparse=vm.runInContext('tirBar({veryLow:0,low:0.1,inRange:37.6,high:39.8,veryHigh:22.6})',c);
  assert.equal((sparse.match(/<i /g)||[]).length,4);assert.doesNotMatch(sparse,/t-vlow/);
  assert.match(html,/<ul class="tir-key"[^>]*>(<li><i class="tk-\w+"><\/i>[^<]+<\/li>){5}<\/ul>/);
 }
}
console.log('PASS: dark theme: zoomable, no external code, wave follows real state and respects reduced motion, scenario descriptions, TIR bars');
{// Access policy: the researcher gets no readings, timeline or FHIR preview; other views get no research data;
 // the body role must match the view; every read of the cohort is logged before the data leaves the server.
 const who='access-'+Math.random();
 Date.now=()=>now; // an earlier block restores the real clock
 const post=(path,body,view)=>call(path,{who,method:'POST',body,view});
 for(const path of ['/api/state','/api/demo/fhir']){
  const r=await call(path,{who,view:'R'});assert.equal(r.status,403,path);
  assert.match(r.payload.error,/Widok badacza nie ma dostępu do odczytów/);assert.equal(r.payload.samples,undefined);
  assert.equal((await call(path,{who,view:null})).status,400,path+' without a view');
  assert.equal((await call(path,{who,view:'X'})).status,400,path+' unknown view');
 }
 assert.equal((await call('/api/demo/fhir?widok=badacz',{who,view:null})).status,403);
 const fhirAsLink=await call('/api/demo/fhir?widok=pacjent',{who,view:null});assert.equal(fhirAsLink.status,200);
 assert.equal((await call('/api/demo/fhir?widok=pacjent',{who,view:'R'})).status,403,'the header wins over the link parameter');
 assert.equal((await call('/api/state?widok=pacjent',{who,view:'X'})).status,400,'an unknown header is not rescued by the link parameter');
 for(const view of ['P','A','B','D']){
  assert.equal((await call('/api/state',{who,view})).status,200,view);
  for(const path of ['/api/research','/api/research/synthetic']){
   const r=await call(path,{who,view});assert.equal(r.status,403,view+' '+path);assert.equal(r.payload.error,"Dane badawcze są dostępne tylko w widoku badacza.");
  }
  assert.equal((await post('/api/research/export',{role:'R',format:'csv',dataset:'synthetic-14d'},view)).status,403,view+' export');
 }
 assert.equal((await post('/api/start',{run:null,role:'R',scenario:'quick'},'R')).status,403,'researcher cannot drive the simulation');
 assert.equal((await post('/api/start',{run:null,role:'A'},'P')).status,403,'body role must match the view');
 assert.equal((await post('/api/start',{run:null,role:null},'A')).status,403,'carer view cannot act as the patient');
 const started=await post('/api/start',{run:null,role:null},'P');assert.equal(started.status,200);
 now+=7000;await call('/api/state',{who});
 assert.equal((await post('/api/accept',{run:started.payload.run,role:'B'},'A')).status,403);
 {const acc=await post('/api/accept',{run:started.payload.run,role:'A'},'A');assert.equal(acc.status,200,JSON.stringify(acc.payload).slice(0,200));}
 // Researcher: a cohort read is logged first; the export of this simulation still carries metrics only.
 const before=(await call('/api/research',{who})).payload.audit.length;
 const cohort=await call('/api/research/synthetic',{who});assert.equal(cohort.status,200);assert.equal(cohort.payload.participants.length,4);
 const log=(await call('/api/research',{who})).payload.audit;
 assert.equal(log.length,before+2,'pseudonym on first use, then the read');
 assert.deepEqual(log[0],{at:now,role:'R',action:'read',dataset:'synthetic-14d',timeZone:'Europe/Warsaw'});
 await call('/api/research/synthetic',{who});assert.equal((await call('/api/research',{who})).payload.audit.length,before+3,'every read is logged');
 const exp=await post('/api/research/export',{role:'R',format:'csv'},'R');assert.equal(exp.status,200);
 assert.doesNotMatch(exp.payload.body,new RegExp(started.payload.run));
 assert.equal((await post('/api/research/export',{role:'R',format:'csv'},'A')).status,403,'export needs the researcher view too');
 // No data without its log entry: if the append keeps failing, the cohort is not served.
 const failing={DB:{prepare(q){const s=env.DB.prepare(q);return /^UPDATE research/.test(q)?{bind:()=>({run:async()=>({meta:{changes:0}}),first:async()=>null})}:s;}}};
 const r=await worker.fetch(new Request('https://demo.invalid/api/research/synthetic',{headers:{'oai-authenticated-user-id':who,'X-GlukoCare-View':'R'}}),failing);
 assert.equal(r.status,409);const body=await r.json();assert.equal(body.participants,undefined);assert.match(body.error,/Dane nie zostały udostępnione/);
 Date.now=original;
}
{// Client: the researcher view never polls the live state and hides live cards and the FHIR link; every request names its view.
 const html=(await call('/')).payload;const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const run=async href=>{
  const els=new Map();const urls=[];
  const g=id=>{if(!els.has(id))els.set(id,{dataset:{},attributes:{},style:{},setAttribute(k,v){this.attributes[k]=v;},replaceChildren(...n){this.children=n;},getBoundingClientRect(){},classList:{add(){},remove(){},toggle(){}},append(){},addEventListener(){}});return els.get(id);};
  const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS(){return {setAttribute(){}};},createElement(){return {dataset:{},setAttribute(){},append(){}};},addEventListener(){}},
   addEventListener(){},setInterval(){},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,location:{href},
   fetch:async(u,o={})=>{urls.push([u,o.headers?.["X-GlukoCare-View"]]);return Response.json(u.startsWith('/api/research/synthetic')?{participants:[]}:u==='/api/research'?{pseudonym:null,audit:[]}:{phase:"idle",samples:[],now:1});}});
  vm.runInContext(script,c);for(let i=0;i<4;i++)await new Promise(setImmediate);
  return {g,urls,c};
 };
 const r=await run("https://demo.invalid/?widok=badacz");
 assert.deepEqual(r.urls,[['/api/research/synthetic?strefa=Europe%2FWarsaw','R'],['/api/research','R']],'cohort read first, then the log; never /api/state');
 for(const id of ["showcase","statusCard","scanner","readingCard","flowGraph","fhirNote"])assert.equal(r.g(id).hidden,true,id);
 assert.equal(r.g("fhirLink").href,"/api/demo/fhir?widok=badacz");
 vm.runInContext('sync("start")',r.c);await new Promise(setImmediate);assert.equal(r.urls.length,2,'no actions from the researcher view');
 const a=await run("https://demo.invalid/?widok=opiekun");
 assert.deepEqual(a.urls[0],['/api/state','A']);assert.equal(a.g("fhirLink").href,"/api/demo/fhir?widok=opiekun");
 const p=await run("https://demo.invalid/");assert.deepEqual(p.urls[0],['/api/state','P']);assert.equal(p.g("fhirLink").href,"/api/demo/fhir?widok=pacjent");
 assert.match(html,/Badacz: odczyt zestawu syntetycznego 14 dni/);
}
console.log('PASS: access policy: researcher without readings, others without research data, role matches view, every cohort read logged first');
{// AGP time zone: Polish time by default (January = UTC+1, so bins move by 4), UTC on request, same metrics, unknown zone refused
 // before anything is logged; the client switch asks for the zone and labels the charts with what the server computed.
 const who='zone-'+Math.random();
 const warsaw=(await call('/api/research/synthetic',{who})).payload, utc=(await call('/api/research/synthetic?strefa=UTC',{who})).payload;
 assert.equal(warsaw.timeZone,'Europe/Warsaw');assert.equal(utc.timeZone,'UTC');
 for(let k=0;k<4;k++){
  const w=warsaw.participants[k],u=utc.participants[k];
  assert.deepEqual(w.metrics,u.metrics,'metrics do not depend on the zone');
  for(let i=0;i<96;i++)assert.deepEqual(w.agp[i],u.agp[(i-4+96)%96],w.id+' bin '+i);
 }
 assert.equal(JSON.stringify(warsaw.participants[0].agp)===JSON.stringify(utc.participants[0].agp),false);
 const log=(await call('/api/research',{who})).payload.audit;
 assert.deepEqual(log.slice(0,2).map(a=>a.timeZone),['UTC','Europe/Warsaw']);
 const bad=await call('/api/research/synthetic?strefa=Mars%2FOlympus',{who});
 assert.equal(bad.status,400);assert.match(bad.payload.error,/Nieznana strefa czasowa\. Dostępne: Europe\/Warsaw, UTC\./);
 assert.equal((await call('/api/research',{who})).payload.audit.length,log.length,'a refused read is not logged');
 assert.equal((await call('/api/research/synthetic?strefa=UTC',{who,view:'A'})).status,403);

 const html=(await call('/')).payload;const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 assert.match(html,/<div class="zone" role="group" aria-label="Pora dnia na wykresach AGP">.*<span>Pora dnia:<\/span>.*id="zoneWarsaw" aria-pressed="true">Czas polski<\/button>.*id="zoneUtc" aria-pressed="false">UTC<\/button><\/div>/);
 const els=new Map();const urls=[];let zoneAnswer='Europe/Warsaw';
 const g=id=>{if(!els.has(id))els.set(id,{dataset:{},attributes:{},style:{},setAttribute(k,v){this.attributes[k]=v;},replaceChildren(...n){this.children=n;},getBoundingClientRect(){},classList:{add(){},remove(){},toggle(){}},append(){},addEventListener(){}});return els.get(id);};
 const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS(){return {setAttribute(){}};},createElement(){return {dataset:{},setAttribute(){},append(){}};},addEventListener(){}},
  addEventListener(){},setInterval(){},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,
  location:{href:"https://demo.invalid/?widok=badacz"},
  fetch:async u=>{urls.push(u);return Response.json(u.startsWith('/api/research/synthetic')?{timeZone:zoneAnswer,participants:[]}:
   {pseudonym:'GC-ABCD-EFGH',audit:[{at:1796500000000,role:'R',action:'read',dataset:'synthetic-14d',timeZone:zoneAnswer}]});}});
 vm.runInContext(script,c);for(let i=0;i<4;i++)await new Promise(setImmediate);
 assert.deepEqual(urls,['/api/research/synthetic?strefa=Europe%2FWarsaw','/api/research']);
 assert.equal(vm.runInContext('AGP_ZONE_NOTE[agpZoneShown]',c),'czas polski, z uwzględnieniem czasu letniego');
 assert.match(g("audit").children[0].textContent,/Badacz: odczyt zestawu syntetycznego 14 dni \(czas polski\)$/);
 zoneAnswer='UTC';await g("zoneUtc").onclick();for(let i=0;i<4;i++)await new Promise(setImmediate);
 assert.deepEqual(urls.slice(2),['/api/research/synthetic?strefa=UTC','/api/research']);
 assert.equal(g("zoneUtc").attributes["aria-pressed"],"true");assert.equal(g("zoneWarsaw").attributes["aria-pressed"],"false");
 assert.equal(vm.runInContext('AGP_ZONE_NOTE[agpZoneShown]',c),'czas UTC');
 assert.match(g("audit").children[0].textContent,/\(UTC\)$/);
 await g("zoneUtc").onclick();assert.equal(urls.length,4,'pressing the active zone does not read again');
 zoneAnswer='Europe/Warsaw';await g("zoneWarsaw").onclick();for(let i=0;i<4;i++)await new Promise(setImmediate);
 assert.equal(vm.runInContext('agpZoneShown',c),'Europe/Warsaw');
 zoneAnswer=undefined;await vm.runInContext('agpZone="Europe/Warsaw";loadCohort()',c);for(let i=0;i<4;i++)await new Promise(setImmediate);
 assert.equal(vm.runInContext('agpZoneShown',c),'UTC','no zone in the answer: label it UTC, the library default');
}
console.log('PASS: AGP time zone: Polish time by default, UTC on request, same metrics, refused zone not logged, client switch and labels');
{// Dose-free calculators: POST /api/calc/<name>, stateless (works without the database), same view rules, Polish errors.
 const post=(name,body,o={})=>call('/api/calc/'+name,{method:'POST',body,...o});
 let r=await post('a1c',{meanGlucose:154});
 assert.equal(r.status,200);assert.equal(r.payload.calculator,'a1c');assert.equal(r.payload.result.eA1c.value,7);
 r=await post('bmi',{weightKg:37.0496897088487*2.25,heightCm:150,ageMonths:141.04,sex:'K'});
 assert.equal(r.payload.result.who.z,3.81,'WHO tables reach the calculator through the worker');
 assert.equal((await post('meal',{carbsG:60,fiberG:5,proteinG:20,fatG:10})).payload.result.ww.value,5.5);
 assert.equal((await post('egfr',{creatinine:1,ageYears:50,sex:'M'},{view:'D'})).payload.result.value,92);
 assert.equal((await post('kidney',{egfrValue:50,uacr:50},{view:'A'})).payload.result.risk,'wysokie');
 assert.equal((await post('homa',{glucose:90,insulin:10},{view:'B'})).payload.result.value,2.22);
 r=await post('homa',{glucose:90,insulin:10,onInsulin:true});assert.equal(r.status,400);assert.match(r.payload.error,/nie ma sensu/);
 r=await post('a1c',{meanGlucose:'x'});assert.equal(r.status,400);assert.match(r.payload.error,/musi być liczbą/);
 assert.equal((await post('a1c',{meanGlucose:154},{view:'R'})).status,403,'researcher view has no calculators');
 assert.equal((await post('a1c',{meanGlucose:154},{view:null})).status,400);
 assert.equal((await post('a1c',{meanGlucose:154},{origin:'https://evil.invalid'})).status,403);
 assert.equal((await post('a1c',[1])).status,400);
 assert.equal((await post('a1c',{meanGlucose:154,pad:'x'.repeat(700)})).status,400,'body size limit');
 assert.equal((await post('dose',{carbsG:60})).status,404,'no such calculator');
 assert.equal((await post('constructor',{})).status,404,'prototype names are not calculators');
 assert.equal((await call('/api/calc/a1c')).status,405);
 assert.equal((await call('/api/calc/a1c',{method:'POST',body:{meanGlucose:154},who:null})).status,401);
 const noDb=await worker.fetch(new Request('https://demo.invalid/api/calc/a1c',{method:'POST',body:'{"meanGlucose":154}',headers:{'oai-authenticated-user-id':'x','X-GlukoCare-View':'P','Origin':'https://demo.invalid','Content-Type':'application/json'}}),{});
 assert.equal(noDb.status,200,'calculators need no database');

 // Client: the form follows the table, sends the view header and the fields, shows the result and the source;
 // years become months for the WHO chart; the researcher view hides the card.
 const html=(await call('/')).payload;const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 assert.match(html,/<section class="card calc" id="calcCard" aria-label="Kalkulatory"><p class="label">KALKULATORY · BEZ DAWEK<\/p>/);
 assert.match(html,/Aplikacja nie podaje dawek insuliny ani leków\./);
 const run=async href=>{
  const els=new Map();const sent=[];
  const make=tag=>({tag,dataset:{},kids:[],value:'',checked:false,type:'',attributes:{},setAttribute(k,v){this.attributes[k]=v;},append(...n){this.kids.push(...n);},
   replaceChildren(...n){this.kids=n;this.children=n;},querySelectorAll(){const out=[];const walk=x=>{for(const k of x.kids||[])if(typeof k==='object'){if(k.dataset?.key)out.push(k);walk(k);}};walk(this);return out;},
   classList:{add(){},remove(){},toggle(){}},getBoundingClientRect(){},addEventListener(){},style:{}});
  const g=id=>{if(!els.has(id))els.set(id,make('div'));return els.get(id);};
  const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS(){return {setAttribute(){}};},createElement:make,addEventListener(){}},
   addEventListener(){},setInterval(){},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,
   location:{href},fetch:async(u,o={})=>{if(!u.startsWith('/api/calc/'))return Response.json({phase:'idle',samples:[]});sent.push([u,o.headers?.['X-GlukoCare-View'],JSON.parse(o.body)]);
    const res=await call(u,{method:'POST',body:JSON.parse(o.body),view:o.headers['X-GlukoCare-View']});return Response.json(res.payload,{status:res.status});}});
  vm.runInContext(script,c);await new Promise(setImmediate);
  return {g,c,sent,field:k=>g('calcFields').querySelectorAll().find(f=>f.dataset.key===k)};
 };
 const p=await run('https://demo.invalid/');
 assert.deepEqual(p.g('calcTabs').children.map(b=>b.id),['calc-a1c','calc-meal','calc-bmi','calc-egfr','calc-kidney','calc-homa']);
 assert.equal(p.g('calcTabs').children[0].attributes['aria-pressed'],'true');
 p.field('meanGlucose').value='154';p.field('unit').value='mg/dL';
 await p.g('calcGo').onclick();
 assert.deepEqual(p.sent[0],['/api/calc/a1c','P',{meanGlucose:'154',unit:'mg/dL'}]);
 const lines=p.g('calcOut').children.map(li=>li.kids[0]+li.kids[1].textContent);
 assert.deepEqual(lines,['Szacowane HbA1c (eA1c): 7 % (53 mmol/mol)','GMI: 7 %']);
 assert.match(p.g('calcSrc').textContent,/Nie zastępuje oznaczenia HbA1c.* Źródło: Nathan DM/);
 // BMI for a 10-year-old: years → months; an error from the server is shown as it came.
 p.g('calcTabs').children[2].onclick();
 assert.equal(p.g('calcTabs').children[2].attributes['aria-pressed'],'true');
 p.field('weightKg').value='31,2';p.field('heightCm').value='140';p.field('ageYears').value='10';p.field('sex').value='M';
 await p.g('calcGo').onclick();
 assert.deepEqual(p.sent[1][2],{weightKg:'31,2',heightCm:'140',sex:'M',ageMonths:120});
 assert.match(p.g('calcOut').children.map(li=>li.kids[0]+li.kids[1].textContent).join('|'),/BMI: 15,9 kg\/m²\|Centyl \(WHO 2007\): \d+(,\d)? \(z = -?\d(,\d+)?\)\|Kategoria: prawidłowa masa ciała/);
 p.field('sex').value='';await p.g('calcGo').onclick();
 assert.equal(p.g('calcMsg').hidden,false);assert.match(p.g('calcMsg').textContent,/płeć/);assert.equal(p.g('calcOut').children.length,0);
 // Checkbox fields are sent as booleans.
 p.g('calcTabs').children[5].onclick();p.field('glucose').value='90';p.field('insulin').value='10';p.field('onInsulin').checked=true;
 await p.g('calcGo').onclick();assert.equal(p.sent.at(-1)[2].onInsulin,true);assert.match(p.g('calcMsg').textContent,/nie ma sensu/);
 // A late answer for a calculator the user has left is not shown under another one.
 p.g('calcTabs').children[0].onclick();p.field('meanGlucose').value='154';
 const late=p.g('calcGo').onclick();p.g('calcTabs').children[1].onclick();await late;
 assert.equal(p.g('calcOut').children.length,0);assert.equal(p.g('calcMsg').hidden,true);
 const a=await run('https://demo.invalid/?widok=opiekun');a.field('meanGlucose').value='100';await a.g('calcGo').onclick();assert.equal(a.sent[0][1],'A');
 const rr=await run('https://demo.invalid/?widok=badacz');assert.equal(rr.g('calcCard').hidden,true);assert.equal(rr.g('calcTabs').children,undefined);
}
console.log('PASS: calculators API and card: six calculators, view rules, no database needed, Polish errors, years to months, researcher without the card');
{// Messaging API: views, role in the body, consent, moderation, read markers, conditional writes, errors in Polish.
 const who='chat-'+Math.random();
 const post=(path,body,view)=>call('/api/chat/'+path,{who,method:'POST',body:{...body,...(view&&view!=='P'?{role:view}:{})},view:view??'P'});
 const get=(path,view='P')=>call('/api/chat'+(path?'/'+path:''),{who,view});
 let r=await get('');assert.equal(r.status,200);assert.match(r.payload.banner,/nie alarm.*112/);
 assert.deepEqual(r.payload.channels.map(c=>c.id),['rodzina','pacjent-zespol','grupa']);
 assert.equal((await get('','R')).status,403,'researcher view has no messages');
 assert.equal((await call('/api/chat',{who,view:null})).status,400);
 assert.equal((await call('/api/chat',{who:null})).status,401);
 r=await post('rodzina/send',{text:'Wracam o 17.'},'A');assert.equal(r.status,200);assert.equal(r.payload.message.status,'delivered');
 assert.equal(r.payload.channel.messages.length,1);
 assert.equal((await get('','P')).payload.channels[0].unread,1);
 r=await post('rodzina/read',{upTo:1},'P');assert.equal(r.status,200);
 assert.deepEqual((await get('rodzina','A')).payload.messages[0].readBy,['Pacjent (14 lat)']);
 assert.equal((await get('','P')).payload.channels[0].unread,0);
 // Role in the body must match the view; writes need a member.
 assert.equal((await call('/api/chat/rodzina/send',{who,method:'POST',body:{text:'x',role:'B'},view:'A'})).status,403);
 r=await post('rodzina-zespol/send',{text:'hej'},'P');assert.equal(r.status,403);assert.match(r.payload.error,/tylko czytać albo nie masz/);
 assert.equal((await get('rodzina-zespol','P')).status,403);
 assert.equal((await get('nieznany','P')).status,404);
 assert.equal((await post('rodzina/archive',{},'A')).status,404);
 assert.equal((await call('/api/chat/rodzina/send',{who,method:'POST',origin:'https://evil.invalid',body:{text:'x',role:'A'},view:'A'})).status,403);
 assert.equal((await post('rodzina/send',{text:'x'.repeat(1600)},'A')).status,400);
 assert.equal((await post('rodzina/read',{upTo:1,pad:'x'.repeat(1600)},'P')).status,400,'body size limit before parsing');
 r=await post('rodzina/send',{text:'   '},'A');assert.equal(r.status,400);assert.match(r.payload.error,/pusta/);
 // Patient–team: parents see the count only.
 await post('pacjent-zespol/send',{text:'Czy mogę iść na basen?'});
 r=await get('pacjent-zespol','A');assert.equal(r.payload.count,1);assert.deepEqual(r.payload.messages,[]);assert.equal(JSON.stringify(r.payload).includes('basen'),false);
 assert.equal((await get('pacjent-zespol','D')).payload.messages[0].text,'Czy mogę iść na basen?');
 // Teen group: closed, consent by a parent only, moderation and decisions by the team.
 r=await post('grupa/send',{text:'hej'});assert.equal(r.status,403);assert.match(r.payload.error,/zgody/);
 assert.equal((await post('consent',{granted:true})).status,403,'the patient cannot consent');
 r=await post('consent',{granted:true},'B');assert.equal(r.status,200);assert.equal(r.payload.channel.consent.byName,'Opiekun B');assert.equal(r.payload.channel.role,'peek');
 r=await post('grupa/send',{text:'Mój numer 600 700 800'});assert.equal(r.payload.message.status,'blocked');
 r=await post('grupa/send',{text:'Ile jednostek bierzesz do pizzy?'});assert.equal(r.payload.message.status,'review');const held=r.payload.message.id;
 assert.equal((await get('','D')).payload.channels.find(c=>c.id==='grupa').pending,1);
 assert.equal((await post('decide',{id:held,decision:'approve'},'A')).status,403);
 r=await post('decide',{id:held,decision:'approve'},'D');assert.equal(r.status,200);
 assert.equal(r.payload.channel.messages.at(-1).status,'delivered');
 r=await post('decide',{id:held,decision:'approve'},'D');assert.equal(r.status,404,'the held number is gone after approval');
 // Two sends at once both land (conditional write with retries).
 const [x,y]=await Promise.all([post('rodzina/send',{text:'pierwsza'},'A'),post('rodzina/send',{text:'druga'},'B')]);
 assert.equal(x.status,200);assert.equal(y.status,200);
 assert.deepEqual((await get('rodzina','P')).payload.messages.map(m=>m.text).slice(-2).sort(),['druga','pierwsza']);
 assert.notEqual(x.payload.message.id,y.payload.message.id);
 // Accounts are separate.
 assert.deepEqual((await call('/api/chat/rodzina',{who:'other-'+Math.random(),view:'A'})).payload.messages,[]);
 assert.equal((await call('/api/chat/rodzina',{who,method:'PUT',view:'A'})).status,405);

 // Client: tabs from the server, unread badge, read marker sent on opening, send clears the box, states explained,
 // parent consent button, moderator buttons, researcher without the card.
 const html=(await call('/')).payload;const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 assert.match(html,/<section class="card chat" id="chatCard" aria-label="Wiadomości">.*<p class="chat-banner" id="chatBanner">Wiadomość to nie alarm\. W nagłej sytuacji użyj alertu albo zadzwoń pod 112\.<\/p>/s);
 const run=async(href,view,user)=>{
  const els=new Map();const sent=[];
  const make=tag=>({tag,dataset:{},kids:[],value:'',attributes:{},className:'',textContent:'',setAttribute(k,v){this.attributes[k]=v;},append(...n){this.kids.push(...n);},
   replaceChildren(...n){this.kids=n;this.children=n;},querySelectorAll(){return [];},classList:{add(){},remove(){},toggle(){}},getBoundingClientRect(){},addEventListener(){},style:{}});
  const g=id=>{if(!els.has(id))els.set(id,make('div'));return els.get(id);};
  const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS(){return {setAttribute(){}};},createElement:make,addEventListener(){}},
   addEventListener(){},setInterval(){},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,Intl,
   location:{href},fetch:async(u,o={})=>{if(!u.startsWith('/api/chat'))return Response.json({phase:'idle',samples:[]});
    const body=o.body?JSON.parse(o.body):undefined;sent.push([u,o.headers?.['X-GlukoCare-View'],body]);
    const res=await call(u,{who:user,method:o.method,body,view:o.headers['X-GlukoCare-View']});return Response.json(res.payload,{status:res.status});}});
  vm.runInContext(script,c);for(let i=0;i<8;i++)await new Promise(setImmediate);
  const items=()=>g('chatList').children.map(li=>({status:li.dataset.status,mine:li.className==='mine',who:li.kids[0].textContent,text:li.kids[1].textContent,state:li.kids[2].textContent,mod:li.kids[3]}));
  const settle=async()=>{for(let i=0;i<8;i++)await new Promise(setImmediate);};
  return {g,c,sent,items,settle};
 };
 const user='chatui-'+Math.random();
 await call('/api/chat/rodzina/send',{who:user,method:'POST',body:{text:'Obiad o 14.',role:'A'},view:'A'});
 const p=await run('https://demo.invalid/','P',user);
 assert.deepEqual(p.g('chatTabs').children.map(b=>b.id),['chat-rodzina','chat-pacjent-zespol','chat-grupa']);
 assert.equal(p.g('chatTabs').children[0].attributes['aria-pressed'],'true');
 assert.deepEqual(p.sent.slice(0,3).map(x=>x[0]),['/api/chat','/api/chat/rodzina','/api/chat/rodzina/read']);
 assert.deepEqual(p.sent[2][2],{upTo:1,role:null},'opening the channel marks it read');
 assert.deepEqual(p.items().map(i=>[i.who,i.text,i.mine]),[['Opiekun A','Obiad o 14.',false]]);
 assert.match(p.items()[0].state,/^Zapisana \d{1,2}:\d{2}$/);
 assert.equal(p.g('chatCompose').hidden,false);assert.equal(p.g('chatList').scrollTop,1e9,'list shows the newest message');
 p.g('chatText').value='Ok, będę.';await p.g('chatSend').onclick();await p.settle();
 assert.equal(p.g('chatText').value,'');assert.deepEqual(p.items().map(i=>i.mine),[false,true]);
 // A parent reading the family channel sees who read it.
 const a=await run('https://demo.invalid/?widok=opiekun','A',user);
 assert.match(a.items()[0].state,/przeczytali: Pacjent \(14 lat\)/);
 // Group: the patient sees it closed; the parent consents; the patient's blocked message explains itself.
 p.g('chatTabs').children[2].onclick();await p.settle();
 assert.equal(p.g('chatCompose').hidden,true);assert.match(p.g('chatNote').textContent,/zamknięta, dopóki rodzic/);assert.equal(p.g('chatConsent').hidden,true);
 a.g('chatTabs').children[3].onclick();await a.settle();
 assert.equal(a.g('chatConsent').hidden,false);assert.equal(a.g('chatConsentText').textContent,'Zgoda na grupę: brak');
 await a.g('chatConsentBtn').onclick();await a.settle();
 assert.equal(a.g('chatConsentText').textContent,'Zgoda na grupę: tak (Opiekun A)');assert.equal(a.g('chatConsentBtn').textContent,'Wycofaj zgodę');
 assert.match(a.g('chatNote').textContent,/Treść widzą tylko jej uczestnicy\. Wiadomości: 2\./);
 p.g('chatTabs').children[2].onclick();await p.settle();
 p.g('chatText').value='pisz na ola@example.pl';await p.g('chatSend').onclick();await p.settle();
 assert.equal(p.items().at(-1).status,'blocked');assert.match(p.items().at(-1).state,/^Nie wysłano: adres e-mail, link\. Takich danych nie udostępniamy w grupie\.$/);
 p.g('chatText').value='Spotkajmy się po szkole';await p.g('chatSend').onclick();await p.settle();
 assert.match(p.items().at(-1).state,/^Czeka na moderatora \(propozycja spotkania\)\. Nikt poza moderatorem jej nie widzi\.$/);
 assert.equal(p.items().at(-1).mod,undefined,'only the moderator gets the decision buttons');
 // The team sees the queue badge and decides.
 const d=await run('https://demo.invalid/?widok=dyzur','D',user);
 const tab=d.g('chatTabs').children.find(b=>b.id==='chat-grupa');assert.equal(tab.kids[1].textContent,'1','pending badge');
 tab.onclick();await d.settle();
 assert.equal(d.g('chatCompose').hidden,true,'the moderator does not post in the group');
 const queued=d.items().find(i=>i.status==='review');assert.equal(queued.mod.kids.map(b=>b.textContent).join(),'Dopuść,Odrzuć');
 await queued.mod.kids[1].onclick();await d.settle();
 assert.equal(d.items().find(i=>i.text==='Spotkajmy się po szkole').status,'rejected');
 // An error from the server is shown, and the box keeps the text.
 p.g('chatTabs').children[0].onclick();await p.settle();
 p.g('chatText').value='x'.repeat(501);await p.g('chatSend').onclick();await p.settle();
 assert.equal(p.g('chatMsg').hidden,false);assert.match(p.g('chatMsg').textContent,/najwyżej 500 znaków/);assert.equal(p.g('chatText').value.length,501);
 const rr=await run('https://demo.invalid/?widok=badacz','R',user);assert.equal(rr.g('chatCard').hidden,true);assert.equal(rr.sent.length,0);
}
console.log('PASS: messaging API and card: channels per view, consent, moderation and decisions, read markers, concurrent sends, client states');
{// Simulated ZRM step and nearest facilities: fictional map, desk only, run-bound, window, conditional writes, client card.
 // Saturday 12 December 2026, 12:00 in Poland: clinics closed, night care open.
 now=Date.UTC(2026,11,12,11,0);Date.now=()=>now;
 const who='zrm-'+Math.random();
 const start=async scenario=>(await call('/api/start',{who,method:'POST',body:{scenario}})).payload;
 const get=(path,view='P')=>call(path,{who,view});
 const post=(step,body,view='D')=>call('/api/zrm/'+step,{who,method:'POST',body:{...(view!=='P'?{role:view}:{}),...body},view});
 // Places: straight-line distances on the fictional map, positions to choose from, opening flags.
 let r=await get('/api/places?miejsce=dom');assert.equal(r.status,200);
 assert.deepEqual([r.payload.zrm[0].id,r.payload.zrm[0].km],['zrm-polnoc',1.8]);
 assert.deepEqual(r.payload.positions.map(p=>p.id),['dom','szkola','basen','dziadkowie']);
 assert.deepEqual(r.payload.clinics.map(c=>[c.id,c.openNow]),[['poz-klonowa',false],['diab-dzieci',false],['nocna',true],['poz-brzozowa',false]],'Saturday noon in Polish time');assert.match(r.payload.note,/nie czas dojazdu/);
 assert.equal((await get('/api/places?x=5&y=5')).payload.zrm[0].id,'zrm-centrum');
 assert.equal((await get('/api/places?miejsce=ksiezyc')).status,400);assert.equal((await get('/api/places?x=12&y=1')).status,400);
 assert.equal((await get('/api/places','R')).status,403);assert.equal((await get('/api/zrm','R')).status,403);
 assert.equal((await call('/api/zrm',{who:null})).status,401);
 // Before any run, and after a desk that reached the family: nothing to report.
 assert.equal((await get('/api/zrm','D')).payload.phase,'none');
 let run=(await start('desk')).run;now+=24100;
 assert.equal((await get('/api/zrm','D')).payload.phase,'none','desk reached the family: no ZRM step');
 assert.equal((await post('prepare',{run,place:'dom'})).status,409);
 // Desk without contact: the step becomes available, only the desk gets the action.
 run=(await start('desk_fail')).run;
 now+=24099;assert.equal((await get('/api/zrm','D')).payload.phase,'none');
 now+=1;r=await get('/api/zrm','D');
 assert.deepEqual([r.payload.run,r.payload.phase,r.payload.actions],[run,'available',['prepare']]);
 r=await get('/api/zrm','A');assert.equal(r.payload.open,true);assert.deepEqual(r.payload.actions,[]);
 assert.equal((await get('/api/state')).payload.deskPhase,'unresolved');
 // Guards: role, view, run, origin, content type, size, place.
 assert.equal((await post('prepare',{run,place:'dom'},'A')).status,403);
 assert.equal((await call('/api/zrm/prepare',{who,method:'POST',body:{run,role:'A',place:'dom'},view:'D'})).status,403);
 r=await post('prepare',{run:'stary',place:'dom'});assert.equal(r.status,409);assert.match(r.payload.error,/Odśwież/);
 assert.equal((await call('/api/zrm/prepare',{who,method:'POST',origin:'https://other.invalid',body:{run,role:'D',place:'dom'},view:'D'})).status,403);
 assert.equal((await post('prepare',{run,place:'x'.repeat(300)})).status,400);
 assert.equal((await post('prepare',{run,place:'nigdzie'})).status,400);
 assert.equal((await post('prepare',{run,place:'dom',pad:'x'.repeat(260)})).status,400,'body limit, even for a valid step');
 assert.equal((await call('/api/zrm/prepare',{who,view:'D'})).status,405);assert.equal((await post('wyslij',{run})).status,404);
 assert.equal((await post('handover',{run})).status,409,'nothing prepared yet');
 // Two desks prepare at once: one write wins, the other is told to refresh.
 const both=await Promise.all([post('prepare',{run,place:'szkola'}),post('prepare',{run,place:'basen'})]);
 assert.deepEqual(both.map(x=>x.status).sort(),[200,409]);
 r=await get('/api/zrm','B');
 assert.equal(r.payload.phase,'prepared');assert.match(r.payload.text,/Nic nie zostało wysłane/);
 const place=both.find(x=>x.status===200).payload.report.position.name;assert.equal(r.payload.report.position.name,place);
 assert.equal(r.payload.report.attempts.at(-1).what,'nie nawiązał kontaktu');assert.equal(r.payload.report.attempts.at(-1).who,'Dyżur GlukoCare');
 assert.equal(r.payload.report.lastReading.unit,'mg/dL');
 // Hand-over, then no answer within the window: no confirmation, open, and a late answer is refused.
 now+=1000;r=await post('handover',{run});assert.equal(r.status,200);assert.equal(r.payload.phase,'handed_over');assert.equal(r.payload.secondsLeft,15);
 now+=14999;assert.equal((await get('/api/zrm','A')).payload.secondsLeft,1);
 now+=1;r=await get('/api/zrm','P');assert.deepEqual([r.payload.phase,r.payload.open],['no_confirmation',true]);assert.match(r.payload.text,/112/);
 r=await post('dispatcher-accept',{run});assert.equal(r.status,409);assert.match(r.payload.error,/brak potwierdzenia/);
 // A new run starts clean; an answer within the window is "accepted", which is still not help arriving.
 run=(await start('desk_fail')).run;assert.equal((await get('/api/zrm','D')).payload.phase,'none','old case does not carry over');
 now+=24100;assert.equal((await post('prepare',{run,place:'dom'})).status,200);
 assert.equal((await post('handover',{run})).status,200);now+=5000;
 r=await post('dispatcher-accept',{run});assert.equal(r.status,200);
 r=await get('/api/zrm','A');assert.equal(r.payload.phase,'accepted');assert.match(r.payload.text,/nie oznacza, że pomoc dotarła.*otwarta/);
 assert.equal((await post('dispatcher-accept',{run})).status,409);
 // Client card: places, lists, the case and the desk's buttons; nothing for the researcher.
 const script=page.payload.match(/<script>([\s\S]*?)<\/script>/)[1];
 const ui=async href=>{
  const els=new Map();const sent=[];const ticks=[];const holds=[];
  const make=tag=>({tag,dataset:{},kids:[],value:'',attributes:{},className:'',textContent:'',setAttribute(k,v){this.attributes[k]=v;},append(...n){this.kids.push(...n);},
   replaceChildren(...n){this.kids=n;this.children=n;},querySelectorAll(){return [];},classList:{add(){},remove(){},toggle(){}},getBoundingClientRect(){},addEventListener(){},style:{}});
  const g=id=>{if(!els.has(id))els.set(id,make('div'));return els.get(id);};
  const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS:(ns,tag)=>make(tag),createElement:make,addEventListener(){}},
   addEventListener(){},setInterval(f){ticks.push(f);},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,Intl,
   location:{href},fetch:async(u,o={})=>{if(!/^\/api\/(places|zrm)/.test(u))return Response.json({phase:'idle',samples:[]});
    const body=o.body?JSON.parse(o.body):undefined;sent.push([u,o.headers?.['X-GlukoCare-View'],body]);
    const res=await call(u,{who,method:o.method,body,view:o.headers['X-GlukoCare-View']});
    // A held answer was computed now but reaches the page only when released: a late, stale response.
    const h=holds.findIndex(x=>u.startsWith(x.prefix));if(h>=0){const [x]=holds.splice(h,1);await x.gate;}
    return Response.json(res.payload,{status:res.status});}});
  vm.runInContext(script,c);const settle=async()=>{for(let i=0;i<8;i++)await new Promise(setImmediate);};await settle();
  const texts=id=>(g(id).children||[]).map(li=>li.textContent);
  const hold=prefix=>{let release;holds.push({prefix,gate:new Promise(r=>release=r)});return ()=>release();};
  const tick=()=>ticks.forEach(f=>f());
  return {g,sent,settle,texts,hold,tick};
 };
 run=(await start('desk_fail')).run;
 const p0=await ui('https://demo.invalid/');assert.equal(p0.g('zrmCase').hidden,true,'no case card before the desk recorded no contact');
 now+=24100;
 const d=await ui('https://demo.invalid/?widok=dyzur');
 assert.deepEqual(d.g('zrmPlaces').children.map(b=>[b.id,b.attributes['aria-pressed']]),[['place-dom','true'],['place-szkola','false'],['place-basen','false'],['place-dziadkowie','false']]);
 assert.equal(d.texts('zrmStations')[0],'Stacja ZRM Północ · 1,8 km');
 assert.equal(d.texts('zrmClinics')[0],'POZ Klonowa · 1,0 km · zamknięta teraz (pn–pt 8:00–18:00)');
 assert.match(d.texts('zrmClinics').find(t=>t.startsWith('Nocna')),/ · otwarta teraz \(/);
 assert.match(d.g('zrmNote').textContent,/fikcyjne/);
 assert.ok(d.g('zrmMap').children.some(n=>n.tag==='circle'&&n.attributes.class==='me'));
 assert.equal(d.g('zrmCase').hidden,false);assert.equal(d.g('zrmTitle').textContent,'Możliwe zgłoszenie do ZRM (symulacja)');
 assert.deepEqual(d.g('zrmActions').children.map(b=>b.id),['zrm-prepare']);
 // A slow answer for an earlier choice does not overwrite the later one.
 {const release=d.hold('/api/places?miejsce=szkola');d.g('zrmPlaces').children[1].onclick();await d.settle();
  d.g('zrmPlaces').children[2].onclick();await d.settle();release();await d.settle();}
 assert.equal(d.g('zrmNote').textContent.length>0,true);
 assert.equal(d.texts('zrmStations')[0],'Stacja ZRM Południe · 1,6 km');
 // A poll answered before the step but arriving after it does not bring the old phase back.
 {const release=d.hold('/api/zrm');d.tick();await d.settle();
  await d.g('zrmActions').children[0].onclick();await d.settle();release();await d.settle();}
 assert.deepEqual(d.sent.find(x=>x[0]==='/api/zrm/prepare')[2],{run,role:'D',place:'basen'});
 assert.equal(d.g('zrmCase').dataset.phase,'prepared');assert.ok(d.texts('zrmReport').includes('Pacjent: Osoba, 14 lat, cukrzyca typu 1 (dane fikcyjne)'));
 assert.ok(d.texts('zrmReport').some(t=>/^Miejsce: Basen · najbliższa stacja: Stacja ZRM Południe, 1,6 km w linii prostej$/.test(t)));
 assert.deepEqual(d.g('zrmActions').children.map(b=>b.id),['zrm-handover']);
 await d.g('zrmActions').children[0].onclick();await d.settle();
 assert.match(d.g('zrmText').textContent,/nie oznacza przyjęcia\. Zostało 15 s\.$/);
 now+=15000;
 const a=await ui('https://demo.invalid/?widok=opiekun');
 assert.equal(a.g('zrmCase').dataset.phase,'no_confirmation');assert.deepEqual(a.g('zrmActions').children,[]);
 // An error from the server is shown: the desk's stale button after the window closed.
 await d.g('zrmActions').children[0].onclick();await d.settle();
 assert.equal(d.g('zrmMsg').hidden,false);assert.match(d.g('zrmMsg').textContent,/brak potwierdzenia/);
 const rr=await ui('https://demo.invalid/?widok=badacz');assert.equal(rr.g('zrmCard').hidden,true);assert.equal(rr.sent.length,0);
 assert.match(page.payload,/<section class="card zrmcard" id="zrmCard"/);
 Date.now=original;assert.match(page.payload,/niczego nie wysyła do ZRM i nie używa GPS/);
}
console.log('PASS: ZRM simulation API and card: fictional places, desk-only steps after no contact, guards, conditional write, window, run-bound, client states');
{// All roles on one screen (/razem): the four live views in frames of the ordinary page, the researcher left out, no
 // script of its own, framing only this origin; a framed page drops header, tabs and the cards outside the alert flow.
 const all=await call('/razem');
 assert.equal(all.status,200);
 const frames=[...all.payload.matchAll(/<iframe src="([^"]+)" title="([^"]+)"><\/iframe>/g)].map(m=>[m[1],m[2]]);
 assert.deepEqual(frames,[['/?widok=pacjent&amp;osadzony=1','Widok: Pacjent'],['/?widok=opiekun&amp;osadzony=1','Widok: Opiekun A'],
  ['/?widok=rezerwowy&amp;osadzony=1','Widok: Opiekun B'],['/?widok=dyzur&amp;osadzony=1','Widok: Dyżur GlukoCare']]);
 assert.doesNotMatch(all.payload,/<iframe[^>]*badacz|<script/);
 assert.match(all.payload,/fikcyjnych danych/);
 const res=await worker.fetch(new Request('https://demo.invalid/razem',{headers:{'oai-authenticated-user-id':'test'}}),env);
 assert.equal(res.headers.get('content-security-policy'),"default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; base-uri 'none'; form-action 'none'");
 assert.equal(res.headers.get('cache-control'),'no-store');
 assert.equal((await call('/razem',{who:null})).status,401);
 assert.equal((await call('/razem',{method:'POST',body:{}})).status,405);
 const html=(await call('/')).payload;
 // The shared top bar (lib/site-nav.mjs) leads to /razem from the "Więcej" menu; nothing else on the page lists pages.
 // The family app's menu (2026-12-29, second UX audit) holds only the phone's places and one way back to the site;
 // the presenter page is listed in the menu of the site's other pages.
 assert.doesNotMatch(html,/id="navAll"/);assert.match((await call('/makieta')).payload,/<a id="navAll" href="\/razem"><b>Tryb prezentera<\/b>/);assert.match(all.payload,/<nav class="gcn"/);
 assert.doesNotMatch(html,/class="allroles"|id="allRoles"/);
 const rule=html.match(/html\[data-embedded\] :is\(([^)]*)\)\{display:none!important\}/);
 assert.ok(rule,'framed pages hide their chrome');
 assert.deepEqual(rule[1].split(','),['.gcn','header','.intro','.tabs','#roomCard','#calcCard','#evCard','#installCard','#caseCard','footer','.role-line','.demo-head','.demo-sub']);
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const run=async href=>{
  const root={dataset:{}};const urls=[];
  const g=()=>({dataset:{},attributes:{},style:{},setAttribute(){},replaceChildren(){},getBoundingClientRect(){},classList:{add(){},remove(){},toggle(){}},append(){},addEventListener(){}});
  const c=vm.createContext({document:{hidden:false,documentElement:root,getElementById:g,createElementNS(){return {setAttribute(){}};},createElement(){return {dataset:{},setAttribute(){},append(){}};},addEventListener(){}},
   addEventListener(){},setInterval(){},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,location:{href},
   fetch:async(u,o={})=>{urls.push([u,o.headers?.["X-GlukoCare-View"]]);return Response.json({phase:"idle",samples:[],now:1});}});
  vm.runInContext(script,c);for(let i=0;i<4;i++)await new Promise(setImmediate);
  return {root,urls};
 };
 const framed=await run('https://demo.invalid/?widok=dyzur&osadzony=1');
 assert.equal(framed.root.dataset.embedded,'true');assert.deepEqual(framed.urls[0],['/api/state','D'],'a framed view is the same view');
 assert.equal((await run('https://demo.invalid/?widok=dyzur')).root.dataset.embedded,undefined);
 assert.equal((await run('https://demo.invalid/?widok=opiekun&osadzony=0')).root.dataset.embedded,undefined);
}
console.log('PASS: all roles on one screen: four live views framed from this origin, researcher left out, framed pages without chrome');
{// Demo of a lost server on one device: the page's live requests fail as with no network, the last reading stays but is
 // marked as possibly old with the time of the last answer, and it is not called a sensor loss. The server goes on: the
 // alert passes to B meanwhile, an answer landing during the cut is not shown, and after it the page shows B as owner.
 const who='outage-'+Math.random();let now=Date.now();const realNow=Date.now;Date.now=()=>now;
 const run=(await call('/api/start',{who,method:'POST',body:{}})).payload.run;
 for(let i=0;i<60&&(await call('/api/state',{who})).payload.phase!=='alert';i++)now+=400;
 assert.equal((await call('/api/state',{who})).payload.phase,'alert');
 const script=page.payload.match(/<script>([\s\S]*?)<\/script>/)[1];
 const els=new Map();const asked=[];const ticks=[];let held=null;
 const make=()=>({dataset:{},attributes:{},style:{},textContent:'',setAttribute(k,v){this.attributes[k]=v;},replaceChildren(...n){this.children=n;},append(){},querySelectorAll(){return [];},
  getBoundingClientRect(){},classList:{add(){},remove(){},toggle(){}},addEventListener(){}});
 const g=id=>{if(!els.has(id))els.set(id,make());return els.get(id);};
 const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS:make,createElement:make,addEventListener(){}},
  addEventListener(){},setInterval(f){ticks.push(f);},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,Intl,Date,
  location:{href:'https://demo.invalid/?widok=opiekun'},fetch:async(u,o={})=>{
   if(!u.startsWith('/api/state'))return Response.json({},{status:404});
   asked.push(u);const res=await call(u,{who,view:o.headers['X-GlukoCare-View']});
   if(held){const gate=held;held=null;await gate.promise;}
   return Response.json(res.payload,{status:res.status});}});
 vm.runInContext(script,c);
 const settle=async()=>{for(let i=0;i<8;i++)await new Promise(setImmediate);};
 const poll=async()=>{vm.runInContext('nextPoll=0',c);ticks.forEach(f=>f());await settle();};
 await settle();
 assert.equal(g('networkBadge').textContent,'Serwer online');assert.equal(g('primary').textContent,'Przejmuję alert');
 assert.equal(g('serverLoss').hidden,false);assert.equal(g('serverLoss').textContent,'Symuluj brak serwera (8 s)');
 // An answer computed now but landing after the cut is not shown.
 let release;held={promise:new Promise(r=>release=r)};const late=vm.runInContext('sync()',c);await settle();
 g('serverLoss').onclick();release();await late;await settle();
 assert.equal(g('networkBadge').textContent,'Brak łączności');assert.equal(g('network').hidden,false);
 assert.match(g('network').textContent,/^Symulowany brak serwera na tym urządzeniu \(demo\)\. Serwer i pozostałe widoki działają dalej\. Widoczne dane mogą być nieaktualne/);
 assert.equal(g('readingCard').dataset.server,'lost');assert.equal(g('readingCard').dataset.stale,'false','a lost server is not stale sensor data');
 assert.equal(g('readingCard').dataset.wave,'lost');
 assert.equal(g('readingLabel').textContent,'Ostatni odczyt z serwera (może być nieaktualny)');assert.equal(g('sampleClock').hidden,false);
 assert.match(g('sampleClock').textContent,/^Ostatnia odpowiedź serwera: \d\d:\d\d:\d\d\. To brak połączenia z serwerem, nie utrata danych z sensora\.$/);
 assert.equal(g('primary').disabled,true,'no action without the server');assert.equal(g('demoTimer').hidden,true,'no countdown that may be wrong');
 assert.equal(g('serverLoss').textContent,'Przywróć połączenie z serwerem');
 // Meanwhile the server goes on: no reaction from A, so the alert passes to B, and B takes it.
 const before=asked.length;now+=4000;await poll();assert.equal(asked.length,before,'no request leaves the page during the cut');
 now+=7000;assert.equal((await call('/api/accept',{who,method:'POST',body:{run,role:'B'}})).status,200);
 now+=1000;await poll();
 assert.equal(g('networkBadge').textContent,'Serwer online','the cut ends by itself after 8 s');
 assert.equal(g('readingCard').dataset.server,'ok');assert.equal(g('readingLabel').textContent,'Odczyt z symulatora');
 assert.match(g('owner').textContent,/prowadzi: opiekun B/);assert.equal(g('primary').hidden,true,'A cannot take what B owns');
 // Ending the cut early asks the server at once.
 g('serverLoss').onclick();assert.equal(g('networkBadge').textContent,'Brak łączności');
 const n=asked.length;g('serverLoss').onclick();await settle();assert.equal(asked.length,n+1);assert.equal(g('networkBadge').textContent,'Serwer online');
 Date.now=realNow;
}
console.log('PASS: server loss demo: one device only, last reading kept and marked old, not a sensor loss, no late answer shown, owner from the server after');
{// Case history (GET /api/demo/report, lib/case-report.mjs): every step a row of its own, the case open without a confirmed
 // contact, a contact never called help, the researcher kept out, and the client card read on request and printable.
 const {caseReport}=await import('../lib/case-report.mjs');
 assert.equal(caseReport({phase:'idle',now:1},1).state,'none');
 assert.match(caseReport({phase:'sensor_stale',sensorStale:true,run:'x',now:1},1).status,/^Brak alertu: nie docierają nowe dane z sensora/);
 const who='case-'+Math.random();let now=Date.now();const realNow=Date.now;Date.now=()=>now;
 const act=(a,run,role)=>call('/api/'+a,{who,method:'POST',body:{run,role}});
 const report=async(view='P')=>(await call('/api/demo/report',{who,view})).payload;
 assert.equal((await report()).state,'none');
 // Manual: A takes the alert and records no contact, B takes it and records no contact; the desk queue waits.
 let run=(await call('/api/start',{who,method:'POST',body:{}})).payload.run;
 for(let i=0;i<60&&(await call('/api/state',{who})).payload.phase!=='alert';i++)now+=400;
 now+=500;assert.equal((await act('accept',run,'A')).status,200);
 now+=500;assert.equal((await act('failed-contact',run,'A')).status,200);
 now+=500;assert.equal((await act('accept',run,'B')).status,200);
 now+=500;assert.equal((await act('failed-contact',run,'B')).status,200);
 let r=await report('D');
 assert.equal(r.state,'open');assert.equal(r.status,'Sprawa otwarta: sprawa czeka w kolejce dyżuru GlukoCare.');
 assert.equal(r.run,run);assert.equal(r.scenario,'manual');
 assert.deepEqual(r.rows.map(x=>x.actor+': '+x.text),['System: Uruchomiono fikcyjny sensor (tryb ręczny)',
  'System: Alert zapisany na serwerze. Dostarczenie do telefonu nie jest w trybie ręcznym potwierdzane.',
  'Opiekun A: Przejmuje alert','Opiekun A: Nie nawiązano kontaktu','System: Alert przekazany do opiekuna B',
  'Opiekun B: Przejmuje alert','Opiekun B: Nie nawiązano kontaktu','System: Sprawa trafia do kolejki dyżuru GlukoCare']);
 assert.ok(r.rows.every((x,i)=>i===0||x.at>=r.rows[i-1].at),'rows in time order');
 assert.ok(r.notes.includes('Potwierdzony kontakt nie jest dowodem udzielenia pomocy.'));
 assert.deepEqual(await report('A'),r,'every live view reads the same history');
 assert.equal((await call('/api/demo/report',{who,view:'R'})).status,403);
 assert.equal((await call('/api/demo/report',{who,view:null})).status,400);
 assert.equal((await call('/api/demo/report',{who:null})).status,401);
 // The desk takes it and the result never comes in time: still open, with the missed deadline as its own row.
 now+=500;assert.equal((await act('desk-accept',run,'D')).status,200);
 now+=500;assert.equal((await act('desk-attempt',run,'D')).status,200);
 now+=60000;r=await report();
 assert.match(r.status,/^Sprawa otwarta: brak wyniku od dyżuru GlukoCare w terminie\. Pętla bezpieczeństwa ponawia powiadomienia \(runda \d+, symulacja\)\.$/);
 assert.deepEqual(r.rows.filter(x=>x.actor!=='Pętla bezpieczeństwa').slice(-3).map(x=>x.text),['Przejmuje sprawę','Zapisuje próbę kontaktu','Dyżur GlukoCare: brak wyniku w terminie']);
 // A late confirmation closes the flow but says it was late, and is still not help.
 assert.equal((await act('desk-confirm',run,'D')).status,200);r=await report();
 assert.equal(r.state,'closed');assert.match(r.status,/dyżur GlukoCare potwierdził kontakt\. To nie jest potwierdzenie udzielenia pomocy\.$/);
 assert.equal(r.rows.at(-1).text,'Potwierdza kontakt. To nie jest potwierdzenie udzielenia pomocy. (po terminie)');
 // Manual contact by A: the take-over and the contact are two rows.
 run=(await call('/api/start',{who,method:'POST',body:{}})).payload.run;
 for(let i=0;i<60&&(await call('/api/state',{who})).payload.phase!=='alert';i++)now+=400;
 await act('accept',run,'A');now+=700;await act('contact',run,'A');r=await report();
 assert.equal(r.state,'closed');assert.equal(r.status,'Obieg zakończony: opiekun A potwierdził kontakt. To nie jest potwierdzenie udzielenia pomocy.');
 assert.deepEqual(r.rows.slice(-2).map(x=>x.actor+': '+x.text),['Opiekun A: Przejmuje alert','Opiekun A: Potwierdza kontakt. To nie jest potwierdzenie udzielenia pomocy.']);
 // Scripted: the channel accepting the alert is not delivery; a desk without contact leaves the case open.
 run=(await call('/api/start',{who,method:'POST',body:{scenario:'unknown'}})).payload.run;now+=6400;r=await report();
 assert.equal(r.scenario,'unknown');assert.equal(r.state,'open');assert.equal(r.status,'Sprawa otwarta: alert czeka na opiekuna A.');
 assert.match(r.rows.at(-1).text,/To nie jest potwierdzenie odbioru/);
 run=(await call('/api/start',{who,method:'POST',body:{scenario:'desk_fail'}})).payload.run;now+=30000;r=await report();
 assert.equal(r.state,'open');assert.equal(r.status,'Sprawa otwarta: dyżur GlukoCare nie nawiązał kontaktu. Pętla bezpieczeństwa ponawia powiadomienia (runda 1, symulacja).');
 assert.equal(r.rows.filter(x=>x.actor!=='Pętla bezpieczeństwa').at(-1).text,'Nie nawiązano kontaktu. Sprawa pozostaje otwarta.');
 assert.match(r.rows.at(-1).text,/^Runda 1: ponowne powiadomienie \(Opiekun A, Opiekun B, Dyżur GlukoCare\)\. Symulacja, nic nie wysłano\.$/);
 // Client: the card shows with a run, reads the report on request, and a new run hides the old history.
 const script=page.payload.match(/<script>([\s\S]*?)<\/script>/)[1];
 const ui=async href=>{
  const els=new Map();const asked=[];
  const make=()=>({dataset:{},attributes:{},style:{},textContent:'',children:[],setAttribute(k,v){this.attributes[k]=v;},replaceChildren(...n){this.children=n;},append(...n){this.children.push(...n);},
   querySelectorAll(){return [];},getBoundingClientRect(){},classList:{add(){},remove(){},toggle(){}},addEventListener(){}});
  const g=id=>{if(!els.has(id))els.set(id,make());return els.get(id);};
  const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS:make,createElement:make,addEventListener(){}},
   addEventListener(){},setInterval(){},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,Intl,Date,
   location:{href},fetch:async(u,o={})=>{if(!/^\/api\/(state|demo\/report)/.test(u))return Response.json({},{status:404});asked.push(u);
    const res=await call(u,{who,view:o.headers['X-GlukoCare-View']});return Response.json(res.payload,{status:res.status});}});
  vm.runInContext(script,c);for(let i=0;i<8;i++)await new Promise(setImmediate);
  return {g,c,asked};
 };
 const d=await ui('https://demo.invalid/?widok=dyzur');
 assert.equal(d.g('caseCard').hidden,false);assert.equal(d.g('caseOut').hidden,undefined);assert.ok(!d.asked.includes('/api/demo/report'),'not polled');
 await d.g('caseShow').onclick();
 assert.equal(d.g('caseOut').hidden,false);assert.equal(d.g('casePrint').hidden,false);assert.equal(d.g('caseShow').textContent,'Odśwież przebieg sprawy');
 assert.equal(d.g('caseStatus').textContent,r.status);assert.equal(d.g('caseStatus').dataset.state,'open');
 assert.match(d.g('caseMeta').textContent,/^Dyżur bez kontaktu · stan na /);
 assert.equal(d.g('caseRows').children.length,r.rows.length);assert.equal(d.g('caseNotes').children.length,3);
 now+=1000;await call('/api/start',{who,method:'POST',body:{scenario:'quick'}});
 vm.runInContext('sync()',d.c);for(let i=0;i<8;i++)await new Promise(setImmediate);
 assert.equal(d.g('caseOut').hidden,true,'a new run hides the old history');assert.equal(d.g('caseShow').textContent,'Pokaż przebieg sprawy');
 const rr=await ui('https://demo.invalid/?widok=badacz');assert.notEqual(rr.g('caseCard').hidden,false);assert.deepEqual(rr.asked,[]);
 assert.ok(page.payload.includes('@media print{html,body{background:#fff!important;color:#000!important}body *{visibility:hidden}#caseCard,#caseCard *{visibility:visible'),'only the case card is printed');
 Date.now=realNow;
}
console.log('PASS: case history: separate steps, open without confirmed contact, contact is not help, late result marked, researcher kept out, card on request');
{// Shared demo room: the host's code lets another account see and drive the host's simulation, messages and ZRM;
 // research data stays per account; a new code, closing, leaving or expiry sends members back to their own demo;
 // an action for the host's run from an account that left is refused. Fictional data only.
 let now=Date.now();const realNow=Date.now;Date.now=()=>now;
 const tag=Math.random().toString(36).slice(2,8),h='host-'+tag,m='member-'+tag,x='other-'+tag;
 const room=(who,action,body,extra={})=>call('/api/room'+(action?'/'+action:''),{who,...(action?{method:'POST',body:body??{}}:{}),view:'P',...extra});
 assert.deepEqual((await room(m)).payload,{role:'none',code:null,minutesLeft:null,note:'Każde konto ma własną symulację. Pokój pozwala kilku kontom oglądać jedną.'});
 assert.equal((await room(m,null,null,{view:'R'})).status,403);assert.equal((await room(m,null,null,{view:null})).status,400);
 assert.equal((await call('/api/room',{who:null})).status,401);
 assert.equal((await room(h,'create',{},{origin:'https://other.invalid'})).status,403);
 let r=(await room(h,'create')).payload;
 assert.equal(r.role,'host');assert.match(r.code,/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);assert.equal(r.minutesLeft,120);
 assert.match(r.note,/mogą nią sterować\. Dane badawcze zostają przy każdym koncie\./);
 const code=r.code;
 assert.equal((await room(m,'join',{code:'ABC'})).status,400);assert.equal((await room(m,'join',{code:42})).status,400);
 assert.equal((await room(m,'join',{code:'2222-2222'})).status,404);
 assert.equal((await room(h,'join',{code})).status,409,'the host has an open room');
 r=(await room(m,'join',{code:code.toLowerCase().replace('-',' ')})).payload;
 assert.equal(r.role,'member');assert.equal(r.code,code);assert.equal((await room(m,'create')).status,409,'a member cannot open a room');
 // One simulation for both accounts: the host starts, the member takes the alert as A, the host sees A as owner.
 const run=(await call('/api/start',{who:h,method:'POST',body:{}})).payload.run;
 assert.equal((await call('/api/state',{who:m})).payload.run,run);
 assert.equal((await call('/api/state',{who:x})).payload.phase,'idle','other accounts keep their own demo');
 for(let i=0;i<60&&(await call('/api/state',{who:m})).payload.phase!=='alert';i++)now+=400;
 assert.equal((await call('/api/accept',{who:m,method:'POST',body:{run,role:'A'}})).status,200);
 assert.equal((await call('/api/state',{who:h})).payload.acceptedBy,'A');
 assert.equal((await call('/api/chat/rodzina/send',{who:m,method:'POST',body:{role:'A',text:'Wiadomość z pokoju.'}})).status,200);
 assert.ok(JSON.stringify((await call('/api/chat/rodzina',{who:h})).payload).includes('Wiadomość z pokoju.'));
 // Research stays with each account.
 const ph=(await call('/api/research/export',{who:h,method:'POST',body:{role:'R',format:'csv'}})).payload.pseudonym;
 const pm=(await call('/api/research/export',{who:m,method:'POST',body:{role:'R',format:'csv',dataset:'synthetic-14d'}})).payload.pseudonym;
 assert.ok(ph&&pm&&ph!==pm,'one pseudonym per account');
 assert.equal((await call('/api/research/export',{who:m,method:'POST',body:{role:'R',format:'csv'}})).status,409,'a member exports from its own demo, not the host one');
 assert.equal((await call('/api/research',{who:h})).payload.audit.filter(a=>a.action==='export').length,1);
 // A new code ends the old one: the member sees its own demo, and a late action for the host's run is refused.
 const fresh=(await room(h,'create')).payload.code;assert.notEqual(fresh,code);
 r=(await room(m)).payload;assert.equal(r.role,'none');assert.equal(r.note,'Pokój '+code+' jest zamknięty albo wygasł. Widzisz znowu własną symulację.');
 assert.notEqual((await call('/api/state',{who:m})).payload.run,run);
 assert.notEqual((await call('/api/contact',{who:m,method:'POST',body:{run,role:'A'}})).status,200,'no action on the host run after leaving');
 assert.equal((await call('/api/state',{who:h})).payload.contacted??null,null);
 assert.equal((await room(m,'join',{code})).status,404);
 // Leave, expiry and closing.
 assert.equal((await room(m,'join',{code:fresh})).payload.role,'member');
 r=(await room(m,'leave')).payload;assert.equal(r.role,'none');assert.equal(r.note,'Opuszczono pokój. Widzisz znowu własną symulację.');
 assert.equal((await room(m,'join',{code:fresh})).payload.role,'member');
 now+=2*60*60*1000;assert.equal((await room(m)).payload.role,'none','the room expires');assert.equal((await room(h)).payload.role,'none');
 const third=(await room(h,'create')).payload.code;assert.equal((await room(m,'join',{code:third})).payload.role,'member');
 r=(await room(h,'leave')).payload;assert.equal(r.note,'Pokój zamknięty. Osoby z kodem widzą znowu własne symulacje.');
 assert.equal((await room(m)).payload.role,'none');assert.equal((await room(x,'join',{code:third})).status,404);
 assert.equal((await call('/api/room/nothing',{who:h,method:'POST',body:{}})).status,404);assert.equal((await call('/api/room',{who:h,method:'POST',body:{}})).status,405);
 // Client: the card for every live view, nothing for the researcher; joining reloads the page to show the host's demo.
 const script=page.payload.match(/<script>([\s\S]*?)<\/script>/)[1];
 const ui=async(href,who)=>{
  const els=new Map();const asked=[];let reloads=0;
  const make=()=>({dataset:{},attributes:{},style:{},textContent:'',value:'',children:[],setAttribute(k,v){this.attributes[k]=v;},replaceChildren(...n){this.children=n;},append(){},
   querySelectorAll(){return [];},getBoundingClientRect(){},classList:{add(){},remove(){},toggle(){}},addEventListener(){}});
  const g=id=>{if(!els.has(id))els.set(id,make());return els.get(id);};
  const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS:make,createElement:make,addEventListener(){}},
   addEventListener(){},setInterval(){},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,Intl,Date,
   location:{href,reload(){reloads++;}},fetch:async(u,o={})=>{if(!/^\/api\/(state|room)/.test(u))return Response.json({},{status:404});asked.push(u);
    const body=o.body?JSON.parse(o.body):undefined;const res=await call(u,{who,method:o.method,body,view:o.headers['X-GlukoCare-View']});return Response.json(res.payload,{status:res.status});}});
  vm.runInContext(script,c);const settle=async()=>{for(let i=0;i<8;i++)await new Promise(setImmediate);};await settle();
  return {g,asked,settle,reloads:()=>reloads};
 };
 const code4=(await room(h,'create')).payload.code;
 const a=await ui('https://demo.invalid/?widok=opiekun',m);
 assert.equal(a.g('roomCard').hidden,false);assert.equal(a.asked[0],'/api/state');assert.ok(a.asked.includes('/api/room'));
 assert.equal(a.g('roomJoinBox').hidden,false);assert.equal(a.g('roomLeave').hidden,true);
 a.g('roomCodeInput').value='zzzz-zzzz';await a.g('roomJoin').onclick();await a.settle();
 assert.equal(a.g('roomMsg').hidden,false);assert.equal(a.g('roomMsg').textContent,'Nie ma otwartego pokoju z tym kodem.');assert.equal(a.reloads(),0);
 a.g('roomCodeInput').value=code4;await a.g('roomJoin').onclick();await a.settle();
 assert.equal(a.reloads(),1,'joining shows the host demo from scratch');assert.match(a.g('roomCodeShow').textContent,/^Pokój: [A-Z2-9]{4}-[A-Z2-9]{4} · jeszcze 120 min \(demo\)$/);
 assert.equal(a.g('roomLeave').textContent,'Opuść pokój');assert.equal(a.g('roomJoinBox').hidden,true);
 const host=await ui('https://demo.invalid/',h);assert.equal(host.g('roomLeave').textContent,'Zamknij pokój');assert.equal(host.g('roomCreate').textContent,'Nowy kod');
 const rr=await ui('https://demo.invalid/?widok=badacz',m);assert.notEqual(rr.g('roomCard').hidden,false);assert.ok(!rr.asked.includes('/api/room'));
 Date.now=realNow;
}
console.log('PASS: shared demo room: one simulation for host and members, research per account, new code/close/leave/expiry return members, late action refused, client card');
