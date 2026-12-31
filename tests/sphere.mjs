// "Sfera AI" (lib/sphere.mjs, page lib/sphere-page.mjs, worker /sfera): the sphere and the page palette follow the live
// case. Calm while nothing needs a person; high-contrast alarm from the server's alert until a confirmed contact; a taken
// alert is not a contact; contact is never called help; a lost sensor has its own tone and is never called a server
// fault; a lost server keeps the last tone (marked old) and is never called a sensor loss; a late answer never replaces a
// newer one, so it cannot reset the owner or bring back the calm palette. The page uses the module's own code.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {FRESH_MS,newerState,sphereView} from '../lib/sphere.mjs';
import {SPHERE_PAGE,SPHERE_SCRIPT_MARK,SPHERE_SCENARIOS} from '../lib/sphere-page.mjs';
import {siteNav,NAV_WORKER,NAV_PAGES} from '../lib/site-nav.mjs';
import {SOUND_LOGIC} from '../lib/alert-sound.mjs';
import worker from '../worker/index.js';

const on={online:true};
const base={run:'r1',started:1000,now:9000,samples:[100,80,57],sampleObservedAt:9000};
const v=(o)=>sphereView({...base,...o},on);

// 1. Calm: no run, monitoring, a sensor sample that is late but not yet stale.
assert.equal(sphereView(null,on).tone,'calm');assert.equal(sphereView(null,on).reading.value,null);
assert.equal(v({phase:'monitoring'}).tone,'calm');assert.equal(v({phase:'monitoring'}).reading.fresh,true);
assert.match(v({phase:'monitoring',sensorLost:8800}).detail,/Czekamy/);assert.equal(v({phase:'monitoring',sensorLost:8800}).tone,'calm');

// 2. Alarm from the server's alert, through backup and every open ending; the owner is the person who has the step.
for(const phase of ['alert','backup','accepted','unclaimed','no_contact'])assert.equal(v({phase}).tone,'alarm',phase);
assert.equal(v({phase:'alert'}).owner,'Czeka na: Opiekun A');assert.equal(v({phase:'backup'}).owner,'Czeka na: Opiekun B');
assert.match(v({phase:'alert',deliveryA:'pending'}).detail,/Odbiór nie jest jeszcze potwierdzony/,'a pending delivery is not a receipt');
assert.match(v({phase:'backup',deliveryA:'failed'}).detail,/błąd dostawy/,'a delivery failure is named as such');
assert.match(v({phase:'backup',deliveryA:'unknown'}).detail,/Nie potwierdzono dostarczenia/,'an unknown delivery is not a failure');
{const a=v({phase:'accepted',acceptedBy:'B'});assert.equal(a.owner,'Prowadzi: Opiekun B');assert.match(a.detail,/Przejęcie to nie kontakt/);assert.match(a.detail,/otwarta/);}
for(const d of ['waiting','owned','attempted','unattended','no_result','unresolved']){const s=v({phase:'no_contact',deskPhase:d});assert.equal(s.tone,'alarm',d);assert.match(s.detail,/Sprawa zostaje otwarta/,d);}
assert.equal(v({phase:'no_contact',deskPhase:'owned'}).owner,'Prowadzi: Dyżur GlukoCare');

// 3. Back to the soft palette only after a confirmed contact, and contact is never presented as help.
for(const s of [v({phase:'contacted',acceptedBy:'A'}),v({phase:'no_contact',deskPhase:'confirmed'}),
  v({phase:'no_contact',deskPhase:'unresolved',safety:{closedAt:9000,closedBy:'Opiekun B'}})]){
  assert.equal(s.tone,'after');assert.match(s.detail,/nie jest potwierdzenie\w* udzielenia pomocy/);assert.doesNotMatch(s.title+s.detail,/pomoc(?:y)? (?:udzielon|zapewnion)/);}
assert.equal(v({phase:'no_contact',deskPhase:'unresolved',safety:{closedAt:null,closedBy:null}}).tone,'alarm','a running safety loop keeps the alarm');

// 4. Lost sensor: own tone, old reading, never called a server fault and never an alert on an old reading.
{const s=v({phase:'sensor_stale',sensorLost:7000,sampleObservedAt:6800});assert.equal(s.tone,'sensor');assert.equal(s.reading.fresh,false);
 assert.match(s.reading.label,/sensor/);assert.match(s.detail,/nie awaria serwera/);assert.match(s.detail,/Alert na starym odczycie nie powstaje/);}
assert.equal(v({phase:'monitoring',sensorLost:5000,sampleObservedAt:9000-FRESH_MS-1}).reading.fresh,false,'an old sample after a sensor loss is not fresh');

// 5. Lost server: the last tone stays (an alarm is not calmed by a lost connection), marked old, never a sensor loss.
{const s=sphereView({...base,phase:'accepted',acceptedBy:'B'},{online:false,ageMs:5000});
 assert.equal(s.tone,'alarm');assert.equal(s.offline,true);assert.equal(s.owner,'Prowadzi: Opiekun B');assert.equal(s.reading.fresh,false);
 assert.match(s.reading.label,/brak połączenia z serwerem od 5 s/);assert.match(s.detail,/To nie jest utrata danych z sensora/);}
assert.equal(sphereView(null,{online:false,ageMs:0}).tone,'calm');assert.equal(sphereView({...base,phase:'sensor_stale'},{online:false}).tone,'sensor');

// 6. A late answer never replaces a newer one: the owner B stays, the alarm stays; an older run never comes back.
{const shown={...base,phase:'accepted',acceptedBy:'B',now:12000};
 assert.equal(newerState(shown,{...base,phase:'alert',now:11000}),false,'late answer of the same run');
 assert.equal(newerState(shown,{...base,phase:'idle',run:'r0',started:500,now:12500}),false,'an older run');
 assert.equal(newerState(shown,{...base,phase:'monitoring',run:'r2',started:12400,now:12500}),true,'a new run');
 assert.equal(newerState(shown,{...base,phase:'contacted',acceptedBy:'B',now:12400}),true);
 assert.equal(newerState(null,{phase:'idle',now:1}),true);assert.equal(newerState({phase:'idle',now:1},{...base,now:2}),true,'from idle to a run');}

// 7. The page uses the module's code, has no external resource and starts only the server's own scenarios.
assert.ok(SPHERE_PAGE.includes(newerState.toString())&&SPHERE_PAGE.includes(sphereView.toString()),'page = module');
assert.ok(SPHERE_PAGE.includes(SPHERE_SCRIPT_MARK));assert.doesNotMatch(SPHERE_PAGE,/(src|href)="https?:/,'no external resource');
assert.doesNotMatch(SPHERE_PAGE,/cukier|navigator\.geolocation|sendBeacon|PushManager|pushManager/i);
// The only notification is the local one of lib/alert-sound.mjs (off by default, after a tap; tests/alert-sound.mjs).
assert.ok(SPHERE_PAGE.includes(SOUND_LOGIC));assert.doesNotMatch(SPHERE_PAGE.replace(SOUND_LOGIC,''),/Notification/);
assert.match(SPHERE_PAGE,/prefers-reduced-motion/);assert.match(SPHERE_PAGE,/dane fikcyjne/);assert.match(SPHERE_PAGE,/aria-live="polite"/);

// 8. Through the worker: route and CSP, nav in both builds, the page's scenarios exist, the live answers fit the module.
const dir=new URL('../drizzle/',import.meta.url),sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const O='https://demo.invalid',real=Date.now;let now=Date.parse('2026-12-18T12:00:00Z');Date.now=()=>now;
const call=async(path,body)=>{const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
 headers:{'oai-authenticated-user-id':'sphere','X-GlukoCare-View':'P',...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);return {status:r.status,r};};
try{
 const p=await call('/sfera');assert.equal(p.status,200);const csp=p.r.headers.get('Content-Security-Policy');
 assert.match(csp,/default-src 'none'/);assert.match(csp,/connect-src 'self'/);assert.doesNotMatch(csp,/script-src[^;]*https?:/);
 assert.match(await p.r.text(),/id="navSphere" href="\/sfera" aria-current="page"/);
 assert.equal((await call('/sfera',{})).status,405);
 assert.match(siteNav(NAV_PAGES,'start'),/id="navSphere" href="sfera.html"/);assert.match(siteNav(NAV_WORKER,'sphere'),/summary data-here="1"/);
 const states=[];
 for(const [scenario] of SPHERE_SCENARIOS){const s=await call('/api/start',{run:null,role:null,scenario});assert.equal(s.status,200,scenario);}
 // The quick run, step by step in server time: calm, alarm on the alert, still alarm when taken, soft after contact.
 assert.equal((await call('/api/start',{run:null,role:null,scenario:'quick'})).status,200);const t0=now;
 for(const ms of [1000,6500,9000,11500]){now=t0+ms;states.push(await (await call('/api/state')).r.json());}
 assert.deepEqual(states.map(s=>sphereView(s,on).tone),['calm','alarm','alarm','after']);
 assert.equal(sphereView(states[2],on).owner,'Prowadzi: Opiekun A');
 assert.equal(newerState(states[3],states[1]),false,'the alert answer arriving after the contact answer is ignored');
 // The sensor-loss run reaches the amber tone with an old reading.
 assert.equal((await call('/api/start',{run:null,role:null,scenario:'sensor_loss'})).status,200);const t1=now;
 let tone=null;for(let ms=0;ms<=20000&&tone!=='sensor';ms+=500){now=t1+ms;tone=sphereView(await (await call('/api/state')).r.json(),on).tone;assert.notEqual(tone,'alarm','no alarm on an old reading');}
 assert.equal(tone,'sensor');
}finally{Date.now=real;}
console.log('PASS: Sfera AI: calm → alarm on the server alert → soft only after contact (not help), taken ≠ contact, own tone for sensor loss, server loss keeps the alarm, late answers ignored, page = module, route and nav');
