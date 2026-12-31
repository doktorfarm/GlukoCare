// Simulated ZRM step and nearest facilities (lib/zrm.mjs): fictional map, distances, opening hours, the report, and
// the case states, which never pretend that a hand-over or an acceptance means help arrived.
import assert from 'node:assert/strict';
import {PLACES,POSITIONS,TOWN,ZRM_PHASES,ZrmError,isOpen,positionOf,km,nearest,buildReport,zrmPhase,zrmView,zrmPrepare,zrmHandOver,zrmAccept} from '../lib/zrm.mjs';

// Map: fictional, on the 10 × 10 km grid, no real coordinates.
assert.match(TOWN,/fikcyjne/);
for(const p of [...PLACES,...Object.values(POSITIONS)]){assert.ok(p.x>=0&&p.x<=10&&p.y>=0&&p.y<=10,p.name);assert.doesNotMatch(p.name,/\bul\.|\d{2}-\d{3}/,'no street addresses or postcodes');}
assert.equal(PLACES.filter(p=>p.kind==='zrm').length,3);
assert.equal(km({x:0,y:0},{x:3,y:4}),5);assert.equal(km({x:1,y:1},{x:1.04,y:1}),0);

// Nearest: sorted by distance, ZRM apart from clinics.
let n=nearest(positionOf('dom'));
assert.deepEqual(n.zrm.map(p=>p.id),['zrm-polnoc','zrm-centrum','zrm-poludnie']);
assert.equal(n.zrm[0].km,1.8);
assert.deepEqual(n.clinics.map(p=>p.id),['poz-klonowa','diab-dzieci','nocna','poz-brzozowa']);
assert.match(n.note,/nie czas dojazdu.*dyspozytor/);
assert.equal(nearest(positionOf('basen')).zrm[0].id,'zrm-poludnie');
assert.equal(nearest(positionOf({x:5,y:5})).zrm[0].id,'zrm-centrum');
for(const list of [n.zrm,n.clinics])for(let i=1;i<list.length;i++)assert.ok(list[i-1].km<=list[i].km);
assert.throws(()=>positionOf('ksiezyc'),ZrmError);
assert.throws(()=>positionOf({x:11,y:2}),/0–10 km/);assert.throws(()=>positionOf({x:2,y:10.1}),ZrmError);assert.throws(()=>positionOf({x:-0.1,y:2}),ZrmError);assert.throws(()=>positionOf({x:2,y:-1}),ZrmError);assert.equal(positionOf({x:10,y:10}).id,'punkt');assert.throws(()=>positionOf({x:'a',y:2}),ZrmError);assert.throws(()=>positionOf(null),ZrmError);

// Opening hours: weekday 1 = Monday … 7 = Sunday; minute of the day in Polish time.
const poz=PLACES.find(p=>p.kind==='poz'),diab=PLACES.find(p=>p.kind==='diab'),night=PLACES.find(p=>p.kind==='night'),st=PLACES.find(p=>p.kind==='zrm');
assert.deepEqual([[1,479],[1,480],[5,1079],[5,1080],[6,600]].map(([d,m])=>isOpen(poz,d,m)),[false,true,true,false,false]);
assert.deepEqual([[3,899],[3,900]].map(([d,m])=>isOpen(diab,d,m)),[true,false]);
assert.deepEqual([[2,479],[2,480],[2,1079],[2,1080],[6,720],[7,0]].map(([d,m])=>isOpen(night,d,m)),[true,false,false,true,true,true]);
assert.equal(isOpen(st,1,600),null,'ZRM stations have no opening hours');
n=nearest(positionOf('szkola'),{weekday:6,minute:600});
assert.deepEqual(n.clinics.map(p=>[p.id,p.openNow]).sort(),[['diab-dzieci',false],['nocna',true],['poz-brzozowa',false],['poz-klonowa',false]]);
assert.equal(nearest(positionOf('szkola')).clinics[0].openNow,null,'no time given, no open flag');

// Report: last reading and its age, attempts in time order, nearest station; frozen data, a clear disclaimer.
const T=1796900000000;
const state={samples:[80,60,55],sampleObservedAt:T-30000,sensorStale:false,failedA:T-20000,failedB:T-12000,deskTaken:T-9000,deskAttempt:T-6000,deskEnded:T-2000,timedA:null};
const rep=buildReport(state,positionOf('dom'),T);
assert.deepEqual(rep.lastReading,{value:55,unit:'mg/dL',at:T-30000,ageSeconds:30,stale:false});
assert.deepEqual(rep.attempts.map(a=>a.who+': '+a.what),['Opiekun A: nie nawiązał kontaktu','Opiekun B: nie nawiązał kontaktu','Dyżur GlukoCare: przejął sprawę','Dyżur GlukoCare: zapisał próbę kontaktu','Dyżur GlukoCare: nie nawiązał kontaktu']);
assert.deepEqual(rep.nearestZrm,{name:'Stacja ZRM Północ',km:1.8});
assert.match(rep.patient,/dane fikcyjne/);assert.match(rep.note,/Nic nie zostało wysłane.*112/);
assert.equal(buildReport({...state,sensorStale:true},positionOf('dom'),T).lastReading.stale,true);
assert.equal(buildReport({samples:[]},positionOf('dom'),T).lastReading,null);
assert.deepEqual(buildReport({...state,failedA:T-1,deskEnded:null},positionOf('dom'),T).attempts.at(-1).who,'Opiekun A','sorted by time, not by role');

// Case: only after the desk recorded no contact; only the desk acts; run-bound; late answers refused.
const W=15000,ctx=(now,o={})=>({run:'r1',deskPhase:'unresolved',now,window:W,...o});
assert.deepEqual(ZRM_PHASES,['none','available','prepared','handed_over','accepted','no_confirmation']);
for(const dp of [null,'waiting','owned','attempted','confirmed','unattended','no_result'])assert.equal(zrmPhase(null,ctx(T,{deskPhase:dp})),'none',String(dp));
assert.equal(zrmPhase(null,ctx(T)),'available');
let v=zrmView(null,ctx(T),'D');assert.deepEqual(v.actions,['prepare']);assert.match(v.text,/niczego nie wysyła sama/);
assert.deepEqual(zrmView(null,ctx(T),'A').actions,[]);assert.equal(zrmView(null,ctx(T),'P').open,true);
assert.equal(zrmView(null,ctx(T,{deskPhase:'confirmed'}),'D').open,false);
assert.throws(()=>zrmPrepare(null,ctx(T),{who:'A',place:'dom',state}),e=>e.status===403);
assert.throws(()=>zrmPrepare(null,ctx(T,{deskPhase:'confirmed'}),{who:'D',place:'dom',state}),e=>e.status===409);
assert.throws(()=>zrmPrepare(null,ctx(T),{who:'D',place:'nigdzie',state}),e=>e.status===400);
let c=zrmPrepare(null,ctx(T),{who:'D',place:'dom',state});
assert.deepEqual([c.run,c.prepared,c.handed,c.accepted],['r1',T,null,null]);
v=zrmView(c,ctx(T+1),'D');assert.equal(v.phase,'prepared');assert.deepEqual(v.actions,['handover']);assert.match(v.text,/Nic nie zostało wysłane/);assert.equal(v.report.position.name,'Dom');
assert.throws(()=>zrmPrepare(c,ctx(T+1),{who:'D',place:'dom',state}),e=>e.status===409,'prepared once');
assert.throws(()=>zrmAccept(c,ctx(T+1),{who:'D'}),e=>e.status===409,'no acceptance before hand-over');
c=zrmHandOver(c,ctx(T+2000),{who:'D'});
v=zrmView(c,ctx(T+2000),'B');assert.equal(v.phase,'handed_over');assert.equal(v.secondsLeft,15);assert.deepEqual(v.actions,[]);assert.match(v.text,/nie oznacza przyjęcia/);
assert.equal(zrmView(c,ctx(T+2000+W-1),'D').secondsLeft,1);
// No answer within the window: "no confirmation", the case stays open, and a late answer cannot erase it.
v=zrmView(c,ctx(T+2000+W),'P');assert.equal(v.phase,'no_confirmation');assert.match(v.text,/pozostaje otwarta.*112/);assert.equal(v.open,true);
assert.throws(()=>zrmAccept(c,ctx(T+2000+W),{who:'D'}),e=>e.status===409&&/brak potwierdzenia/.test(e.message));
// Answer within the window: accepted, which is still not help arriving.
const ok=zrmAccept(c,ctx(T+5000),{who:'D'});
v=zrmView(ok,ctx(T+99999),'A');assert.equal(v.phase,'accepted');assert.match(v.text,/nie oznacza, że pomoc dotarła.*pozostaje otwarta/);assert.deepEqual(v.actions,[]);
assert.throws(()=>zrmAccept(ok,ctx(T+6000),{who:'D'}),e=>e.status===409);
assert.throws(()=>zrmHandOver(c,ctx(T+3000),{who:'A'}),e=>e.status===403);
// A new run starts clean: an old case does not carry over.
assert.equal(zrmPhase(ok,ctx(T,{run:'r2'})),'available');assert.equal(zrmView(ok,ctx(T,{run:'r2',deskPhase:null}),'D').report,null);
// Wording: no claim that anything was sent or that help arrived.
const words=JSON.stringify([zrmView(null,ctx(T),'D'),zrmView(c,ctx(T+2000),'D'),zrmView(c,ctx(T+99999),'D'),zrmView(ok,ctx(T+9999),'D'),rep]);
assert.doesNotMatch(words.replace(/nie oznacza, że pomoc dotarła/g,'').replace(/Nic nie zostało wysłane/g,'').replace(/niczego nie wysyła/g,''),/wysłano|pomoc dotarła|karetka (jedzie|wysłana)|rozwiązan|sukces/i);
console.log('PASS: ZRM simulation: fictional map and distances, opening hours, report, case states with window, desk only, run-bound');
