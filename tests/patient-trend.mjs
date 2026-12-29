// Patient controls in the phone app (2026-12-23, "aplikacja dla osoby chorej … nic nie da się tam zmieniać"):
// the fictional patient chooses which way the fictional reading goes (POST /api/start with trend, POST /api/trend) and
// can say on the phone that the alarm is seen (POST /api/patient-seen). Checked here:
// - the fixed trace without a choice is exactly as before (alert at 6.4 s, 23 samples);
// - a steered run builds the same numbers for every view; a change never rewrites samples already sent;
// - the alert comes from the readings (3 samples below 70 in a row) or not at all, never from a high or steady reading;
// - a reading that comes back up after the alert does not close the case or change who it waits for;
// - "Widzę alarm" is recorded for everyone but is not contact, does not change the owner and does not close the case;
// - only the patient view steers, only in the manual run, not after the sensor is lost or the series ended;
// - the page script shows the controls to the patient only and tells the carers what the patient confirmed.
// Fictional data only; nothing is sent anywhere.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../worker/index.js';
import {TRENDS,TREND_SAMPLES,ALERT_RUN,parseLog,writeLog,seriesOf,alertIndex,directionOf,levelOf} from '../lib/patient-trend.mjs';
import {CLIENT_SCRIPT} from '../lib/client-script.mjs';

const dir=new URL('../drizzle/',import.meta.url);
const sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const T=Date.UTC(2026,11,23,12,0,0);let now=T;Date.now=()=>now;
globalThis.fetch=async url=>{throw new Error('nothing may be sent: '+url);};
const O='https://demo.invalid';let who='pilot';
const call=async(path,{view='P',body}={})=>{
  const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
    headers:{'oai-authenticated-user-id':who,'X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);
  return {status:r.status,j:await r.json()};
};
const state=async(view='P')=>(await call('/api/state',{view})).j;
const start=async extra=>(await call('/api/start',{body:{run:null,role:null,...extra}}));
const act=(a,run,extra={},role=null)=>call('/api/'+a,{view:role??'P',body:{run,role,...extra}});
const FIXED=[109,108,106,103,100,98,95,92,89,85,82,78,74,70,66,62,59,57,56,55,55,56,57];

// 1. The module alone.
assert.equal(alertIndex(FIXED,70)*400,6400,'the fixed trace keeps its 6.4 s alert');
assert.deepEqual(seriesOf([],FIXED),FIXED,'no choice = the fixed trace');
assert.equal(ALERT_RUN,3);assert.equal(TREND_SAMPLES,40);
const fast=seriesOf([{trend:'fall_fast',at:0}],FIXED);
assert.equal(fast.length,TREND_SAMPLES);assert.equal(fast[0],109);assert.equal(fast[1],105);assert.equal(Math.min(...fast),TRENDS.fall_fast.floor);
assert.equal(alertIndex(fast,70),12,'109-4i: 69, 65, 61 → third low sample at index 12');
const steady=seriesOf([{trend:'steady',at:0}],FIXED);
assert.equal(alertIndex(steady,70),null);assert.ok(steady.every(v=>v>=108&&v<=110),'steady wobbles by one');
const rise=seriesOf([{trend:'rise',at:0}],FIXED);
assert.equal(Math.max(...rise),240);assert.equal(alertIndex(rise,70),null);
const turned=seriesOf([{trend:'steady',at:0},{trend:'fall_fast',at:5}],FIXED);
assert.deepEqual(turned.slice(0,6),steady.slice(0,6),'samples up to the change stay as sent');
assert.equal(turned[6],turned[5]-4);
const legacyTurn=seriesOf([{trend:'rise',at:7}],FIXED);
assert.deepEqual(legacyTurn.slice(0,8),FIXED.slice(0,8),'a change in a fixed-trace run keeps the trace up to it');
assert.deepEqual(parseLog(writeLog([{trend:'rise',at:0},{trend:'steady',at:12}])),[{trend:'rise',at:0},{trend:'steady',at:12}]);
assert.deepEqual(parseLog('rise@0;dose@3;steady@x;fall_slow@4'),[{trend:'rise',at:0},{trend:'fall_slow',at:4}],'malformed parts are dropped');
assert.equal(directionOf([109]),null);
assert.equal(directionOf([100,96,92]).key,'fall_fast');assert.equal(directionOf([100,98,96]).key,'fall_slow');
assert.equal(directionOf([100,101,100]).key,'steady');assert.equal(directionOf([100,106,112]).key,'rise');
const g={veryLow:54,low:70,high:180,veryHigh:250};
assert.deepEqual([50,60,100,200,260].map(v=>levelOf(v,g).key),['very_low','low','in_range','high','very_high']);
for(const t of Object.values(TRENDS))assert.doesNotMatch(t.label,/insulin|dawk|glukagon|cukier|zjedz|jedz/i,'labels say only where the reading goes');
console.log('PASS: trend module: fixed trace unchanged, sent samples never rewritten, alert from 3 low samples, arrows and levels');

// 2. No choice: the run is exactly as before.
let s=(await start()).j;
assert.equal(s.totalSamples,23);assert.equal(s.trend,null);
now+=6400;s=await state();assert.equal(s.phase,'alert');assert.equal(s.received,T+6400);assert.equal(s.alertAt,T+6400);
console.log('PASS: without a choice the fixed trace and its 6.4 s alert stay as they were');

// 3. Steady reading: no alert at all, the same numbers for A as for the patient.
who='steady';now=T;
s=(await start({trend:'steady'})).j;
assert.equal(s.phase,'monitoring');assert.equal(s.totalSamples,TREND_SAMPLES);assert.equal(s.trend,'steady');assert.equal(s.steerable,true);
now+=20000;s=await state();
assert.equal(s.phase,'monitoring','a steady in-range reading raises no alert');assert.equal(s.received,null);
assert.equal(s.level.key,'in_range');assert.equal(s.direction.key,'steady');
assert.deepEqual((await state('A')).samples,s.samples,'A sees the same readings');
assert.equal((await act('trend',s.run,{trend:'fall_fast'})).status,409,'the series has ended');
console.log('PASS: steady run raises no alert; every view reads the same numbers; nothing to steer after the series ends');

// 4. Steady, then the patient turns it down fast: alert from the readings; A is asked; samples sent before stay.
who='turn';now=T;
s=(await start({trend:'steady'})).j;const run=s.run;
now=T+2000;const before=(await state()).samples;
let r=await act('trend',run,{trend:'fall_fast'});assert.equal(r.status,200);
assert.equal(r.j.trend,'fall_fast');assert.deepEqual(r.j.samples,before,'nothing already sent changes');
const expected=seriesOf([{trend:'steady',at:0},{trend:'fall_fast',at:5}],FIXED),ai=alertIndex(expected,70);
now=T+ai*400-1;s=await state();assert.equal(s.phase,'monitoring');assert.equal(s.level.key,'low','already below 70 but not yet 3 samples');
now=T+ai*400;s=await state();assert.equal(s.phase,'alert');assert.equal(s.received,T+ai*400);assert.equal(s.target,'A');
assert.equal((await state('A')).phase,'alert');
// 5. After the alert the reading goes back up: the case stays open and still waits for A.
r=await act('trend',run,{trend:'rise'});assert.equal(r.status,200);
now+=4000;s=await state();
assert.ok(s.samples.at(-1)>=70,'the reading came back up');assert.equal(s.received,T+ai*400,'the alert time stays');
assert.ok(['alert','backup'].includes(s.phase),'the case is still open: '+s.phase);assert.equal(s.direction.key,'rise');
// 6. "Widzę alarm": recorded for all, not contact, no change of owner or phase.
const phaseBefore=s.phase,targetBefore=s.target;
assert.equal((await act('patient-seen',run,{},'A')).status,403,'only the patient view');
r=await act('patient-seen',run);assert.equal(r.status,200);
assert.equal(r.j.patientSeen,now);assert.equal(r.j.phase,phaseBefore);assert.equal(r.j.target,targetBefore);assert.equal(r.j.contacted,null);
assert.equal((await state('B')).patientSeen,now,'carers see it');
assert.equal((await act('patient-seen',run)).status,409,'once per run');
r=await act('accept',run,{},'A');
if(r.status===200){assert.equal(r.j.phase,'accepted');assert.equal(r.j.contacted,null,'patient-seen is not contact');}
console.log('PASS: turning down raises the alert from the readings; a recovering reading keeps the case open; "Widzę alarm" is not contact');

// 7. Who may steer and when.
who='guards';now=T;
assert.equal((await start({trend:'dose'})).status,400,'unknown trend');
assert.equal((await call('/api/start',{view:'A',body:{run:null,role:'A',trend:'rise'}})).status,400,'carers do not choose the trend');
assert.equal((await start({trend:'rise',scenario:'quick'})).status,400,'not in a ready-made scenario');
s=(await start({scenario:'quick'})).j;
assert.equal((await act('trend',s.run,{trend:'rise'})).status,409,'ready-made scenario keeps its own course');
s=(await start({trend:'fall_slow'})).j;
assert.equal((await act('trend',s.run,{trend:'rise'},'A')).status,403);
assert.equal((await act('trend',s.run,{trend:'sugar'})).status,400);
assert.equal((await act('patient-seen',s.run)).status,409,'no alarm yet');
now+=800;assert.equal((await act('sensor-loss',s.run)).status,200);
assert.equal((await act('trend',s.run,{trend:'rise'})).status,409,'no readings to steer with the sensor off');
now+=30000;s=await state();assert.equal(s.phase,'sensor_stale','a lost sensor is not an alert');assert.equal(s.received,null);
console.log('PASS: only the patient steers, only in the manual run, not after the sensor is lost');

// 8. Rising reading: high, but no alert and nobody called; a run whose readings never go low can lose its sensor later.
who='high';now=T;
s=(await start({trend:'rise'})).j;
now+=12000;s=await state();
assert.equal(s.phase,'monitoring');assert.equal(s.level.key,'high');
assert.equal((await act('sensor-loss',s.run)).status,200,'no alert planned: sensor loss allowed while the series runs');
console.log('PASS: a high reading is shown as high and raises no alert in this demo');

// 9. Page script: controls for the patient only, the carers read what the patient confirmed.
const html=await (await worker.fetch(new Request(O+'/',{headers:{'oai-authenticated-user-id':who}}),env)).text();
for(const id of ['pilotCard','trend-fall_fast','trend-fall_slow','trend-steady','trend-rise','patientSeen','patientSeenInfo','recoverNote','arrow','level','lowLine','pilotNow'])assert.match(html,new RegExp('id="'+id+'"'),id);
assert.doesNotMatch(html.match(/id="pilotCard"[\s\S]*?<\/section>/)[0],/insulin|dawk[aię]|podaj|zjedz/i,'no advice on the card');
function boot(search){
  const els={};
  const node=id=>els[id]??=({id,hidden:false,disabled:false,textContent:'',dataset:{},style:{},attrs:{},open:false,
    setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},removeAttribute(k){delete this.attrs[k];},
    replaceChildren(){},append(){},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];},getContext(){return null;},scrollIntoView(){},before(){},
    get clientWidth(){return 0;},get clientHeight(){return 0;}});
  const ctx={document:{getElementById:node,createElement:()=>node('x'+Math.random()),createElementNS:()=>node('x'+Math.random()),addEventListener(){},documentElement:{dataset:{}},hidden:false,querySelectorAll:()=>[]},
    location:{href:'https://demo.invalid/'+search,pathname:'/'},matchMedia:()=>({matches:true,addEventListener(){}}),fetch:()=>new Promise(()=>{}),
    setInterval(){},setTimeout(){},clearTimeout(){},requestAnimationFrame(){return 1;},cancelAnimationFrame(){},addEventListener(){},performance:{now:()=>0},
    AbortSignal:{timeout:()=>undefined},navigator:{},URL,Intl,Date,Math,JSON,Object,Array,String,Number,Boolean,Error,TypeError,Promise,console,localStorage:{getItem:()=>null,setItem(){}},globalThis:{}};
  ctx.window=ctx;ctx.self=ctx;vm.createContext(ctx);
  try{vm.runInContext(CLIENT_SCRIPT,ctx);}catch(e){/* parts of the page script that need a real browser may stop here */if(!els.pilotCard)throw e;}
  return {ctx,els,run:c=>vm.runInContext(c,ctx)};
}
const P=boot(''),A=boot('?widok=opiekun');
const alertState={phase:'alert',run:'x',received:T,target:'A',samples:[80,74,70,66,62,72,80],totalSamples:40,trend:'rise',steerable:true,patientSeen:T+1000,
  direction:{key:'rise',arrow:'↗',label:'Rośnie'},level:{key:'in_range',text:'W zakresie 70–180'},now:T+2000};
P.run('network(true);render('+JSON.stringify(alertState)+')');A.run('network(true);render('+JSON.stringify(alertState)+')');
assert.equal(P.els.pilotCard.hidden,false,'patient sees the controls');assert.equal(A.els.pilotCard.hidden,true,'carers do not');
assert.equal(P.els['trend-rise'].attrs['aria-pressed'],'true');assert.equal(P.els['trend-steady'].attrs['aria-pressed'],'false');
assert.equal(P.els.patientSeen.hidden,true,'already confirmed');
assert.match(A.els.patientSeenInfo.textContent,/Pacjent potwierdził na telefonie, że widzi alarm.*To nie jest kontakt z opiekunem/);
assert.equal(A.els.recoverNote.hidden,false,'reading back in range, case open: said so');
assert.equal(A.els.arrow.textContent,'↗');assert.match(P.els.pilotNow.textContent,/Teraz: 80 mg\/dL ↗ · W zakresie/);assert.equal(A.els.pilotNow.hidden,true);assert.equal(A.els.level.dataset.level,'in_range');
P.run('render('+JSON.stringify({...alertState,patientSeen:null,now:T+3000})+')');
assert.equal(P.els.patientSeen.hidden,false,'patient may confirm an open alarm');
P.run('render('+JSON.stringify({...alertState,phase:'contacted',patientSeen:null,now:T+4000})+')');
assert.equal(P.els.patientSeen.hidden,true,'nothing to confirm once the case is closed');assert.equal(P.els.recoverNote.hidden,true);
P.run('render('+JSON.stringify({phase:'monitoring',run:'y',scenario:'quick',timeline:[],samples:[109],totalSamples:23,now:T+5000})+')');
assert.equal(P.els['trend-rise'].disabled,true,'a ready-made scenario keeps its course');assert.match(P.els.pilotNote.textContent,/gotowy scenariusz/);
P.run('render('+JSON.stringify({phase:'idle',samples:[],totalSamples:23,now:T+6000})+')');
assert.equal(P.els['trend-rise'].disabled,false,'at idle a trend starts the run');
P.run('render('+JSON.stringify({phase:'monitoring',run:'z',samples:[109,115,121,127,133,139,145,151,157,163,169,175,181,187,193],totalSamples:40,trend:'rise',steerable:true,now:T+7000})+')');
assert.equal(P.els.yTop.textContent,'200','the chart widens for a high reading');assert.equal(P.els.xEnd.textContent,'16 s');
P.run('render('+JSON.stringify({phase:'monitoring',run:'w',samples:[109,108],totalSamples:23,now:T+8000})+')');
assert.equal(P.els.yTop.textContent,'110');assert.equal(P.els.yLow.textContent,'60');assert.equal(P.els.xEnd.textContent,'8 s','the fixed trace keeps its old axes');
console.log('PASS: page script: controls for the patient only, pressed trend, "Widzę alarm" once, carers told it is not contact, chart scale');

// 10. The same steps on the in-browser database of the GitHub Pages build (hosted/minisql.js).
{
  const {createMiniDb}=await import('../hosted/minisql.js');
  const mini=createMiniDb();
  for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())mini.exec(readFileSync(new URL(f,dir),'utf8'));
  env.DB={prepare(q){const s=mini.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}};
  who='mini';now=T;
  let m=(await start({trend:'steady'})).j;assert.equal(m.trend,'steady');
  now+=2000;let r=await act('trend',m.run,{trend:'fall_fast'});assert.equal(r.status,200);assert.equal(r.j.trend,'fall_fast');
  now+=6000;m=await state();assert.equal(m.phase,'alert');
  r=await act('patient-seen',m.run);assert.equal(r.status,200);assert.equal(r.j.patientSeen,now);
  m=(await start()).j;assert.equal(m.trend,null);assert.equal(m.patientSeen,null,'a new run starts clean');
  console.log('PASS: the same steps on the Pages in-browser database');
}
{
  const {caseReport}=await import('../lib/case-report.mjs');
  const rep=caseReport({phase:'alert',now:T+5000,run:'r',started:T,received:T+1000,patientSeen:T+2000},T+5000);
  const row=rep.rows.find(x=>x.actor==='Pacjent');
  assert.ok(row&&/nie jest kontakt/.test(row.text),'the case history has the patient step, marked as not contact');
  assert.equal(rep.state,'open','the patient step does not close the case');
  console.log('PASS: case history: patient step kept apart from contact, case stays open');
}
