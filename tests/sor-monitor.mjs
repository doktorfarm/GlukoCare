// "Monitor ZRM" on the SOR dashboard (lib/sor-monitor.mjs, worker /api/loop view E, /pulpit?rola=sor). Before it the SOR saw
// the crew's card only once the child was in the room and had no idea where the ambulance was. Now:
// - before the transport decision the SOR sees the stage only: no findings, no place of the child (crew and clinic only);
// - from the transport decision on: the crew's control glucose with its time, the alarm value marked as not current, the
//   glucagon given before the crew with the window it happened in (never an invented hour), the state, the vital signs;
// - the ambulance on the drawn map from the scene to the right SOR, with a demo arrival time; never GPS;
// - the crew's measurement turns "old" with time; a child left at the scene is "not coming", with no clinical data;
// - no dose anywhere; the crew's own treatment stays in its card.
// Demo on fictional data.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {sorMonitor,legToSor,along,TRANSPORT_MS,MEASURE_OLD_MS,DEMO_VITALS} from '../lib/sor-monitor.mjs';
import {DEMO_FINDINGS,demoFindingsOf,newCase} from '../lib/care-loop.mjs';
import {AVPU,EPISODE_CAUSES,zrmCriteria} from '../lib/ebm.mjs';
import {DISTRICT} from '../lib/district.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';

const DOSE=/dawk[aię](?! ani)|\bj\.\s|jednost(ek|ki) insuliny|bolus|\d+\s?(mg\/kg|ml\/kg|j\b)/i;
const place=id=>DISTRICT.places.find(p=>p.id===id);

// 1. The pure function, stage by stage.
const T=1797000000000;
const base={scenario:'hypo',now:T,adultPatient:false,detected:null,zrm:{arrived:null,assessed:null,decided:null,decision:null,findings:null},sorArrived:null,glucagonPlan:'given',
 by:'Karetka ZRM',scene:place('szkola'),sor:place('sor'),route:DISTRICT.zrmRoutes.szkola,destination:'SOR, Szpital Demo (fikcyjny)',avpuText:AVPU,causeText:EPISODE_CAUSES,
 kind:m=>m<54?'hypo2':m<70?'hypo1':m<=180?'range':'hyper1',kindText:{range:'W zakresie 70–180 mg/dl',hypo2:'poziom 2'}};
let m=sorMonitor(base);assert.equal(m.stage,'none');assert.equal(m.data,null);assert.equal(m.track,null);
assert.equal(sorMonitor({...base,scenario:'dka',zrm:null}).involved,false,'no crew in the ketoacidosis case');
const det={at:T+100,mgdl:45};
m=sorMonitor({...base,detected:det,now:T+200});assert.equal(m.stage,'dispatched');assert.equal(m.data,null);assert.equal(m.track,null,'no ambulance position while it drives to the child');
assert.doesNotMatch(JSON.stringify(m),/Szkoła|"x"/,'the child\'s place is not the SOR\'s to know');
const z1={...base.zrm,arrived:T+1000};
m=sorMonitor({...base,detected:det,zrm:z1,now:T+1100});assert.equal(m.stage,'scene');assert.equal(m.data,null);
const F=DEMO_FINDINGS.zrm,z2={...z1,assessed:T+1500,findings:F};
m=sorMonitor({...base,detected:det,zrm:z2,now:T+1600});assert.equal(m.stage,'assessed');assert.equal(m.data,null,'findings travel with the transport decision only');
// Transport: the data and the ambulance.
const z3={...z2,decided:T+2000,decision:'transport'};
m=sorMonitor({...base,detected:det,zrm:z3,now:T+2000+TRANSPORT_MS/2});
assert.equal(m.stage,'transport');assert.equal(m.data.glucose.crew.mgdl,F.glucoseMgdl);assert.equal(m.data.glucose.crew.at,T+1500,'the crew\'s measurement keeps its own time');
assert.equal(m.data.glucose.alarm.mgdl,45);assert.match(m.data.glucose.alarm.text,/nie bieżący/);assert.equal(m.data.glucose.change,F.glucoseMgdl-45);
assert.equal(m.data.glucose.crew.old,false);
const gl=m.data.given[0];assert.equal(gl.status,'given');assert.deepEqual(gl.window,{from:det.at,to:z1.arrived},'glucagon: the window between the alarm and the crew, no invented hour');
assert.equal(m.data.given[1].status,'card');assert.match(m.data.given[1].text,/nie zapisuje leków ani dawek/);
assert.equal(m.data.state.find(s=>s.id==='avpu').value,AVPU.A);assert.equal(m.data.state.find(s=>s.id==='vomit').alert,true,'vomiting is flagged');
assert.equal(m.data.state.find(s=>s.id==='cause').value,EPISODE_CAUSES.exercise);
assert.deepEqual({hr:m.data.vitals.hr,spo2:m.data.vitals.spo2},{hr:DEMO_VITALS.child.normal.hr,spo2:DEMO_VITALS.child.normal.spo2});assert.match(m.data.vitals.crew,/w normie według zespołu/);
assert.match(m.data.vitals.note,/symulowane.*nie ocenia/s);
assert.equal(m.track.phase,'transport');assert.equal(m.track.fraction,.5);assert.equal(m.track.etaMs,TRANSPORT_MS/2);
assert.deepEqual(m.track.leg[0],{x:place('szkola').x,y:place('szkola').y},'the leg starts at the scene');
assert.deepEqual(m.track.leg.at(-1),{x:place('sor').x,y:place('sor').y},'and ends at the SOR');
assert.match(m.track.note,/bez GPS/);
// Old measurement, abnormal vitals, an adult, no glucagon.
m=sorMonitor({...base,detected:det,zrm:{...z3,findings:{...F,vitalsNormal:false,glucagonGiven:false,avpu:'V'}},glucagonPlan:'expired',adultPatient:true,now:T+1500+MEASURE_OLD_MS+1});
assert.equal(m.data.glucose.crew.old,true);assert.match(m.data.glucose.crew.text,/stary pomiar/);assert.equal(m.data.vitals.old,true);
assert.equal(m.data.vitals.hr,DEMO_VITALS.adult.abnormal.hr);assert.match(m.data.vitals.crew,/poza normą/);
assert.equal(m.data.given[0].status,'expired');assert.equal(m.data.given[0].window,null);assert.match(m.data.given[0].text,/przeterminowany/);
assert.equal(m.data.state.find(s=>s.id==='avpu').alert,true);
assert.equal(m.track.fraction,1);assert.equal(m.track.etaMs,0,'arrival time never negative');
// The child stays at the scene: not coming, no clinical data.
m=sorMonitor({...base,detected:det,zrm:{...z2,decided:T+2000,decision:'stay'},now:T+2100});
assert.equal(m.stage,'stay');assert.equal(m.data,null);assert.equal(m.track,null);assert.match(m.stageText,/nie przyjeżdża/);
// Handed over: data kept, measurement no longer turns old, no ambulance to move.
m=sorMonitor({...base,detected:det,zrm:z3,sorArrived:T+5000,now:T+99999});
assert.equal(m.stage,'handed');assert.equal(m.data.glucose.crew.old,false);assert.equal(m.track.phase,'handed');assert.equal(m.track.leg,null);
assert.ok(m.events.some(e=>/Przekazanie na SOR/.test(e.text)));
// Every variant with a crew: a leg to the right hospital, no dose in any output.
for(const [id,route] of Object.entries(DISTRICT.zrmRoutes)){const p=place(id.split('>')[0]);const leg=legToSor(route,p);assert.ok(leg.length>=2,id);
 assert.ok(DISTRICT.places.some(q=>q.kind==='sor'&&q.x===leg.at(-1).x&&q.y===leg.at(-1).y),id+' ends at a SOR');}
assert.deepEqual(along([{x:0,y:0},{x:10,y:0}],.3),{x:3,y:0});

// 2. Through the worker: view E gets the monitor; the crew's card still comes in full with the child.
const dir=new URL('../drizzle/',import.meta.url),sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const real=Date.now;let now=T;Date.now=()=>now;const O='https://demo.invalid';
const call=async(path,{view='K',body}={})=>{const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
 headers:{'oai-authenticated-user-id':'mon','X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);return {status:r.status,j:await r.json()};};
try{
 for(const variant of ['wf','redirect']){
  let r=await call('/api/loop/start',{body:{scenario:'hypo',role:'K',variant}});assert.equal(r.status,200);
  now+=12*700;let e=(await call('/api/loop',{view:'E'})).j.case;assert.equal(e.sor.monitor.stage,'dispatched',variant);assert.equal(e.sor.monitor.data,null);
  assert.equal(e.location,undefined,'the SOR view carries no place of the child');
  let mz=(await call('/api/loop',{view:'M'})).j.case;
  r=await call('/api/loop/step',{view:'M',body:{step:'scene',version:mz.version,role:'M'}});
  const f=demoFindingsOf(newCase('x','hypo',T,variant),'zrm');now+=50;
  r=await call('/api/loop/step',{view:'M',body:{step:'zrmAssess',version:r.j.case.version,role:'M',findings:f}});
  e=(await call('/api/loop',{view:'E'})).j.case;assert.equal(e.sor.monitor.stage,'assessed');assert.equal(e.sor.monitor.data,null);
  r=await call('/api/loop/step',{view:'M',body:{step:'zrmDecide',version:r.j.case.version,role:'M',result:'transport'}});
  now+=1000;e=(await call('/api/loop',{view:'E'})).j.case;const mon=e.sor.monitor;
  assert.equal(mon.stage,'transport');assert.equal(mon.data.glucose.crew.mgdl,f.glucoseMgdl);assert.ok(mon.track.fraction>0&&mon.track.fraction<1,'the ambulance is on its way');
  const destId=variant==='redirect'?'sor2':'sor';assert.deepEqual(mon.track.leg.at(-1),{x:place(destId).x,y:place(destId).y},variant+': to the right hospital');
  assert.equal(mon.destination,variant==='redirect'?'SOR, Szpital Rejonowy (fikcyjny)':'SOR, Szpital Demo (fikcyjny)');
  assert.doesNotMatch(JSON.stringify(mon),DOSE,'no dose in the monitor');
  assert.equal(e.sor.zrm,null,'the full crew card still comes with the child');
  assert.equal(e.sensor,undefined,'the SOR never gets the raw sensor stream');
  r=await call('/api/loop/step',{view:'E',body:{step:'arrive',version:e.version,role:'E'}});assert.equal(r.status,200);
  e=(await call('/api/loop',{view:'E'})).j.case;assert.equal(e.sor.monitor.stage,'handed');assert.ok(e.sor.zrm,'the card is there now');
  now+=60000;
 }
 // The ketoacidosis case: no ambulance to follow.
 await call('/api/loop/start',{body:{scenario:'dka',role:'K'}});const e=(await call('/api/loop',{view:'E'})).j.case;assert.equal(e.sor.monitor.involved,false);assert.match(e.sor.monitor.stageText,/rodzice/);
}finally{Date.now=real;}

// 3. The dashboard has the monitor card, paints it, and keeps the ambulance still while the server does not answer.
assert.match(DESK_PAGE,/id="eMon"/);assert.match(DESK_PAGE,/Monitor ZRM: dane z karetki i dojazd/);
assert.match(DESK_PAGE,/paintE\(\);paintMon\(\);/);assert.match(DESK_PAGE,/online\?Math\.min\(1,Math\.max\(0,\(now-tr\.since\)\/tr\.durationMs\)\):tr\.fraction/,'offline: last known position, no extrapolation');
assert.match(DESK_PAGE,/Brak połączenia z serwerem: pokazuję ostatnie dane/);
assert.match(DESK_PAGE,/TRIP=5200/);assert.equal(TRANSPORT_MS,5200/2,'the monitor\'s transport time matches the autopilot\'s wait before "arrive"');
assert.doesNotMatch(DESK_PAGE.slice(DESK_PAGE.indexOf('id="eMon"'),DESK_PAGE.indexOf('id="eD"')),DOSE);
console.log('PASS: SOR monitor: stage before transport, crew data and glucagon window from the transport decision, old measurement, ambulance to the right SOR, no place, no dose, no raw sensor');
