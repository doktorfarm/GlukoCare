// Two systems, one goal (lib/care-loop.mjs, lib/ebm.mjs, worker /api/loop, page /przychodnia-sor): guideline criteria at
// their boundaries, decision support without doses and with known sources, message states kept apart, the lead moved
// only by an explicit step, late requests refused, no contact leaves the case open, a broken link fails visibly and a
// resend recovers, each system sees only its own data, and the page script runs and draws real messages.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import vm from 'node:vm';
import worker from '../worker/index.js';
import {EVIDENCE} from '../lib/evidence.mjs';
import {CGM_TARGETS,DKA,EbmError,classifyDka,classifyHypo,cgmRecommendations,triageSignals,episodeRecommendations,zrmCriteria,sorCriteria} from '../lib/ebm.mjs';
import {DEMO_FINDINGS,LoopError,newCase,act,settle,msgStatus,taskStatus,currentTasks,progress,nextSteps,PATIENTS,DEMO_LABS,FOLLOW_UP,sensorState,sensorReadings,glucoseKind,SENSOR_TRACES} from '../lib/care-loop.mjs';
import {DEFINITIONS} from '../lib/cgm-metrics.mjs';
import {DISTRICT} from '../lib/district.mjs';
import {TWO_SYSTEMS_PAGE,LOOP_SCRIPT_MARK} from '../lib/two-systems.mjs';
import {siteNav,NAV_WORKER,NAV_PAGES} from '../lib/site-nav.mjs';
import {DESK_PAGE,DESK_SCRIPT_MARK} from '../lib/desk.mjs';
import {LANDING_PAGE} from '../lib/landing.mjs';
import {themed,PASTEL_PAGES} from '../lib/pastel.mjs';
import {LANDING_SCENE} from '../lib/landing-scene.mjs';
import {SUPPLIES,SUPPLY_WARN_DAYS,supplyStatus,rescueView} from '../lib/rescue.mjs';

const known=new Set(EVIDENCE.map(e=>e.id));
const DOSE=/dawk|jednost(ek|ki) insuliny|\bj\.\s?m\.|bolus|ml\/kg|\bmg\/kg|przelicznik|podaj \d/i;

// 1. DKA by ISPAD 2022: all three criteria; boundaries are strict (>200, <7.3, <18, ≥3); severity by the worse of pH and HCO3.
const dka=o=>classifyDka({glucoseMgdl:420,ph:7.25,bicarbonate:15,ketonesMmol:4,...o});
assert.equal(dka({}).severity,'łagodna');
assert.equal(dka({glucoseMgdl:200}).dka,false,'200 mg/dl is not >200');assert.equal(dka({glucoseMgdl:201}).dka,true);
assert.equal(dka({ph:7.3,bicarbonate:18}).dka,false,'pH 7.3 and HCO3 18 are not acidosis');assert.equal(dka({ph:7.3,bicarbonate:17.9}).dka,true);
assert.equal(dka({ketonesMmol:2.9}).dka,false);assert.equal(dka({ketonesMmol:3}).dka,true);
assert.equal(dka({ph:7.19}).severity,'umiarkowana');assert.equal(dka({ph:7.2}).severity,'łagodna');assert.equal(dka({bicarbonate:9.9}).severity,'umiarkowana');
assert.equal(dka({ph:7.09}).severity,'ciężka');assert.equal(dka({ph:7.25,bicarbonate:4.9}).severity,'ciężka','bicarbonate alone can make it severe');
assert.equal(dka({ph:7.4,bicarbonate:20}).severity,null);assert.match(dka({ph:7.4,bicarbonate:20}).summary,/kwasica/);
assert.deepEqual([DKA.glucoseMgdl,DKA.ph,DKA.bicarbonate,DKA.ketonesMmol,DKA.moderate.ph,DKA.moderate.bicarbonate,DKA.severe.ph,DKA.severe.bicarbonate],[200,7.3,18,3,7.2,10,7.1,5]);
for(const bad of [{ph:'7.1'},{ph:8},{glucoseMgdl:NaN},{bicarbonate:-1},{ketonesMmol:null}])assert.throws(()=>dka(bad),EbmError);
// Hypoglycaemia: levels 1 and 2 by glucose, level 3 by the event whatever the number.
assert.deepEqual([70,69,54,53].map(g=>classifyHypo({glucoseMgdl:g,neededAssistance:false}).level),[0,1,1,2]);
assert.equal(classifyHypo({glucoseMgdl:80,neededAssistance:true}).level,3,'level 3 has no threshold');
assert.throws(()=>classifyHypo({glucoseMgdl:40}),/pomocy/);

// 2. Recommendations: targets of ISPAD 2022, known sources only, no doses anywhere, nothing for a non-event.
const m=(p,o={})=>({sufficient:true,percent:{inRange:80,below:2,veryLow:0.5,above:18,veryHigh:2,...p},cvPercent:30,gmiPercent:7,...o});
assert.deepEqual(cgmRecommendations(m({})).map(r=>r.id),['cgm-on-target']);
assert.deepEqual(cgmRecommendations(m({below:4})).map(r=>r.id),['cgm-on-target'],'exactly at the target is on target');
assert.deepEqual(cgmRecommendations(m({below:4.1})).map(r=>r.id),['cgm-below']);
assert.deepEqual(cgmRecommendations(m({veryLow:1.1})).map(r=>r.id),['cgm-below']);
assert.deepEqual(cgmRecommendations(m({inRange:69.9,above:26},{cvPercent:36.1})).map(r=>r.id),['cgm-tir','cgm-above','cgm-cv']);
assert.deepEqual(cgmRecommendations(m({},{sufficient:false})).map(r=>r.id),['cgm-insufficient'],'no targets judged on too little data');
assert.deepEqual(triageSignals(m({veryLow:3.6})).map(x=>x.id),['tri-lows']);assert.deepEqual(triageSignals(m({},{sufficient:false})).map(x=>x.id),['tri-nodata']);
assert.deepEqual(episodeRecommendations(classifyHypo({glucoseMgdl:38,neededAssistance:true})).map(r=>r.id),['ep-hypo3']);
assert.deepEqual(episodeRecommendations(classifyHypo({glucoseMgdl:60,neededAssistance:false})),[]);
assert.deepEqual(episodeRecommendations(dka({})).map(r=>r.id),['ep-dka']);assert.deepEqual(episodeRecommendations(dka({ketonesMmol:1})),[]);
const all=[...cgmRecommendations(m({below:9,veryLow:4,inRange:40,above:50,veryHigh:20},{cvPercent:50})),...cgmRecommendations(m({},{sufficient:false})),
 ...episodeRecommendations(dka({})),...episodeRecommendations(classifyHypo({glucoseMgdl:30,neededAssistance:true})),...triageSignals(m({veryLow:5,above:60}))];
for(const r of all){for(const id of r.evidence)assert.ok(known.has(id),r.id+': '+id+' in the register');assert.doesNotMatch(JSON.stringify(r),DOSE,r.id+' has no dosing');}
for(const c of [dka({}),classifyHypo({glucoseMgdl:30,neededAssistance:true})]){for(const id of c.evidence)assert.ok(known.has(id));assert.match(c.note,/nie podaje dawek/);}
assert.equal(CGM_TARGETS.belowMax,4);

// 3. The case: states apart, lead moved only by a step, late requests refused, no contact keeps it open.
const T=1797000000000,D=1800,TO=5000;
const SE=700,SS=2500,G={veryLow:54,low:70,high:180,veryHigh:250},SENS={sensorEvery:SE,sensorStale:SS,glucose:G};
const clk=t=>({now:t,delivery:D,timeout:TO,...SENS});
const assess=(labs,s)=>s==='dka'?classifyDka(labs):classifyHypo(labs);
const checkF=(p,f,s)=>p==='zrm'?zrmCriteria(f):sorCriteria(s,f);
let k=newCase('c1','hypo',T);assert.equal(k.owner,'K');assert.throws(()=>newCase('c','grypa',T),LoopError);
const step=(who,stepName,t,extra={})=>{k=act(k,clk(t),{who,step:stepName,version:k.version,...extra},assess,undefined,checkF);return k;};
assert.throws(()=>act(k,clk(T),{who:'K',step:'arrive',version:1},assess),e=>e.status===403,'only the SOR admits');
step('E','arrive',T+100);assert.equal(k.owner,'E','admission moves the lead to the SOR');
const req=k.msgs[0];
assert.equal(msgStatus(req,clk(T+100+D-1)),'pending');assert.equal(msgStatus(req,clk(T+100+D)),'delivered','delivered only after the delivery time');
assert.equal(settle(k,clk(T+100+D-1)),k,'nothing to settle before delivery');
const s1=settle(k,clk(T+100+D));assert.deepEqual(s1.msgs.map(x=>x.kind),['request','summary']);assert.equal(s1.msgs[1].sent,T+100+D,'the answer is dated when the request arrived');
assert.equal(msgStatus(s1.msgs[0],clk(T+100+D)),'accepted','the clinic system handled the request');assert.equal(s1.version,k.version,'settling is not a decision');
assert.equal(settle(s1,clk(T+99999)),s1,'answered once');
// Triage before the package arrives: recorded as without clinic data. With it: package read and taken over.
const early=act(k,clk(T+200),{who:'E',step:'triage',version:k.version},assess);assert.equal(early.sor.triageWithClinicData,false);
step('E','triage',T+100+2*D);assert.equal(k.sor.triageWithClinicData,true);assert.equal(msgStatus(k.msgs[1],clk(T+100+2*D)),'accepted');
assert.throws(()=>step('E','discharge',T+5000),/po ocenie/);
assert.throws(()=>step('E','assess',T+5000,{labs:{glucoseMgdl:'x',neededAssistance:true}}),EbmError,'bad labs are refused');
step('E','assess',T+6000,{labs:{...DEMO_LABS.hypo,extra:'dropped'}});assert.deepEqual(k.sor.labs,{glucoseMgdl:38,neededAssistance:true},'only the known fields are kept');
assert.throws(()=>step('E','discharge',T+6500),/po decyzji lekarza/,'no discharge before the doctor decides');
assert.throws(()=>step('E','decide',T+6500,{result:'discharge'}),/ocenę po obserwacji/,'the decision needs the findings after observation');
assert.throws(()=>step('E','observe',T+6500,{findings:{...DEMO_FINDINGS.sor,recurrence:'może'}}),EbmError,'bad findings are refused');
assert.deepEqual(nextSteps(k,clk(T+6500),'E'),['observe']);
step('E','observe',T+6550,{findings:{...DEMO_FINDINGS.sor,extra:'dropped'}});assert.deepEqual(Object.keys(k.sor.findings).sort(),Object.keys(DEMO_FINDINGS.sor).sort(),'only the known fields are kept');
assert.match(k.log.at(-1).what,/Żadne kryterium/);assert.deepEqual(nextSteps(k,clk(T+6550),'E'),['decide']);
assert.throws(()=>step('E','decide',T+6560,{result:'home'}),LoopError);
step('E','decide',T+6600,{result:'discharge'});assert.equal(k.sor.decision,'discharge');assert.match(k.log.at(-1).what,/wypis do domu po obserwacji.*Żadne kryterium/);
assert.throws(()=>step('E','decide',T+6700,{result:'admit'}),/raz/,'decided once');
step('E','discharge',T+7000);
const dis=k.msgs.at(-1);assert.equal(dis.kind,'discharge');assert.equal(k.owner,'E','sending the discharge does not hand over the lead');
assert.throws(()=>step('K','read',T+7000+D-1),/jeszcze nie dotarła/,'not delivered, not readable');
assert.equal(progress(k,clk(T+7000+D)).milestones.find(x=>x.id==='handback').done,false,'delivered is not taken over');
assert.throws(()=>step('K','accept',T+7000+D),/Najpierw odczytaj/,'delivered is not read');
step('K','read',T+7000+D);assert.equal(k.owner,'E','read is not taken over');
const beforeAccept=k.version;
step('K','accept',T+9000);assert.equal(k.owner,'K','only the explicit acceptance moves the lead back');
assert.ok(k.log.at(-1).what.endsWith(FOLLOW_UP.hypo),'taking over plans the follow-up visit in the diabetes clinic, not in primary care');
// A late request made on the version before the acceptance cannot move the lead or change anything.
assert.throws(()=>act(k,clk(T+9500),{who:'E',step:'resend',version:beforeAccept},assess),e=>e.status===409);
assert.throws(()=>act(k,clk(T+9500),{who:'E',step:'arrive',version:beforeAccept},assess),e=>e.status===409);
assert.equal(k.owner,'K');
step('K','contact',T+10000,{result:'none'});
let pr=progress(k,clk(T+10000));assert.equal(pr.open,true);assert.equal(pr.noContact,true,'no contact leaves the case open');
assert.throws(()=>step('K','close',T+10100),/kontakcie/);assert.deepEqual(nextSteps(k,clk(T+10100),'K'),['dispatch','contact']);
assert.match(k.log.at(-1).what,/otwarta/);
step('K','contact',T+11000,{result:'ok'});assert.match(k.log.at(-1).what,/nie jest dowód/,'contact is not proof of help');
assert.equal(progress(k,clk(T+11000)).milestones.find(x=>x.id==='closed').done,false,'contact alone does not close the loop');
assert.throws(()=>step('K','close',T+11100),/nadzoru/,'no closing before the network is confirmed');
// 3a. The sensor stage: the thresholds are those of lib/cgm-metrics.mjs; the system detects the episode only from a
// reading at the moment it arrived; a lost signal leaves a gap (not filled in later) and the last value turns old.
{const g=DEFINITIONS.thresholds['mg/dL'];assert.deepEqual(G,{veryLow:g.veryLow,low:g.low,high:g.high,veryHigh:g.veryHigh},'test clock uses the consensus thresholds');
 assert.deepEqual([53,54,69,70,180,181,250,251].map(v=>glucoseKind(v,G)),['hypo2','hypo1','hypo1','range','range','hyper1','hyper1','hyper2']);
 let ks=newCase('s1','hypo',T);const first=SENSOR_TRACES.hypo.findIndex(v=>v<54);
 assert.equal(sensorReadings(ks,clk(T)).length,1);assert.equal(sensorReadings(ks,clk(T+3*SE)).length,4);
 assert.equal(sensorState(ks,clk(T+first*SE-1)).detected,null,'not before the reading arrives');
 assert.deepEqual(sensorState(ks,clk(T+first*SE)).detected,{at:T+first*SE,mgdl:SENSOR_TRACES.hypo[first],kind:'hypo2',text:'Hipoglikemia poziomu 2 (<54 mg/dl): pilne działanie'});
 assert.equal(progress(ks,clk(T+first*SE)).milestones[0].id,'detected');assert.equal(progress(ks,clk(T+first*SE)).milestones[0].done,true);
 assert.equal(sensorState(ks,clk(T+3*SE)).change,SENSOR_TRACES.hypo[3]-SENSOR_TRACES.hypo[2]);
 const kd=newCase('s2','dka',T),hi=SENSOR_TRACES.dka.findIndex(v=>v>250);assert.equal(sensorState(kd,clk(T+20*SE)).detected.at,T+hi*SE);assert.equal(sensorState(kd,clk(T+20*SE)).detected.kind,'hyper2');
 assert.throws(()=>act(ks,clk(T+SE),{who:'E',step:'sensor',version:ks.version,down:true},assess),e=>e.status===403,'only the clinic side drives the patient sensor demo');
 assert.throws(()=>act(ks,clk(T+SE),{who:'K',step:'sensor',version:ks.version,down:'tak'},assess),LoopError);
 const lostAt=T+5*SE+10;ks=act(ks,clk(lostAt),{who:'K',step:'sensor',version:ks.version,down:true},assess);
 assert.match(ks.log.at(-1).what,/utrata sygnału.*serwer działa dalej/);
 let st=sensorState(ks,clk(lostAt+SS-20));assert.equal(st.lost,true);assert.equal(st.stale,false,'not old yet');
 st=sensorState(ks,clk(lostAt+SS+SE));assert.equal(st.stale,true,'the last value turns old');assert.equal(st.readings.at(-1).i,5);assert.equal(st.detected,null);
 assert.equal(sensorState(ks,clk(T+30*SE)).detected,null,'no detection while no new readings arrive');
 const back=T+8*SE+5;ks=act(ks,clk(back),{who:'K',step:'sensor',version:ks.version,down:false},assess);assert.match(ks.log.at(-1).what,/nie są dopisywane/);
 st=sensorState(ks,clk(T+30*SE));assert.deepEqual(st.readings.map(r=>r.i),[0,1,2,3,4,5,9,10,11,12,13,14,15],'the gap stays a gap');
 assert.equal(st.detected.at,T+first*SE);assert.equal(st.stale,false,'the trace ended normally: not old');
 assert.equal(act(ks,clk(back+1),{who:'K',step:'sensor',version:ks.version,down:false},assess),ks,'restoring twice changes nothing');
 const old=newCase('s3','hypo',T);delete old.sensor;assert.deepEqual(sensorState(old,clk(T+5000)).readings,[],'a case stored before the sensor stage still works');
 // The map: every participant of the network and both systems have a place; each trip ends at the SOR.
 const ids=new Set(DISTRICT.places.map(p=>p.id));for(const id of ['dom','szkola','poradnia','sor','zrm','poz-klonowa','poz-brzozowa','nocna','zespol-szkola','zespol-dom','wolontariusz-ania','wolontariusz-marek','nadzor'])assert.ok(ids.has(id),id);
 for(const [sc,tr] of Object.entries(DISTRICT.trips)){const end=tr.route.at(-1),sor=DISTRICT.places.find(p=>p.id==='sor');assert.deepEqual([end.x,end.y],[sor.x,sor.y],sc);assert.ok(ids.has(tr.at),sc);}
 assert.match(DISTRICT.note,/fikcyjne.*nie korzysta z GPS/);}
// 3b. The care network: tasks after the hand-back, kept apart like messages; overdue goes to the supervisor, who moves
// it on; a late answer from the withdrawn participant is refused; the volunteer gets nothing clinical.
const W7=7000,nclk=t=>({now:t,delivery:D,timeout:TO,taskWindow:W7,...SENS});
const POINTS=[{id:'poz-klonowa',name:'POZ Klonowa',openNow:true},{id:'nocna',name:'Nocna i świąteczna opieka',openNow:false},{id:'poz-brzozowa',name:'POZ Brzozowa',openNow:true}];
const nstep=(who,stepName,t,extra={})=>{k=act(k,nclk(t),{who,step:stepName,version:k.version,points:POINTS,...extra},assess,undefined,checkF);return k;};
assert.throws(()=>nstep('E','dispatch',T+12000),e=>e.status===403);
nstep('K','dispatch',T+12000);
assert.deepEqual(k.net.tasks.map(t=>[t.id,t.kind,t.role,t.to]),[['t1','visit','Q','poz-klonowa'],['t2','training','Z','zespol-szkola'],['t3','support','W','wolontariusz-ania']]);
assert.throws(()=>nstep('K','dispatch',T+12001),/raz/);
assert.equal(taskStatus(k.net.tasks[0],nclk(T+12000+D-1)),'pending');assert.equal(taskStatus(k.net.tasks[0],nclk(T+12000+D)),'delivered');
assert.equal(taskStatus(k.net.tasks[0],nclk(T+12000+D+W7)),'overdue','not taken within the window: overdue, not reassigned by itself');
assert.throws(()=>nstep('Q','take',T+12000+D-1,{task:'t1'}),/nie dotarło/,'not delivered, not takeable');
assert.throws(()=>nstep('Z','take',T+12000+D,{task:'t1'}),e=>e.status===403,'a task is taken by its addressee role');
assert.throws(()=>nstep('Q','done',T+12000+D,{task:'t1'}),/ten, kto przyjął/,'delivered is not done');
assert.throws(()=>nstep('N','escalate',T+12000+D,{task:'t1'}),/nie wymaga/,'nothing to escalate while it still waits in time');
assert.deepEqual(nextSteps(k,nclk(T+12000+D+W7),'N'),['escalate:t1','escalate:t2','escalate:t3']);
const old=k.version;
nstep('N','escalate',T+12000+D+W7,{task:'t1'});
const kNet=structuredClone(k);
assert.equal(k.net.tasks[0].withdrawn,T+12000+D+W7);assert.deepEqual([k.net.tasks[3].to,k.net.tasks[3].attempt],['poz-brzozowa',2],'next open point, the closed one skipped');
assert.throws(()=>nstep('Q','take',T+12000+D+W7+1,{task:'t1'}),/przekazał już/,'a late answer from the withdrawn point cannot take the task back');
assert.throws(()=>act(k,nclk(T+12000+D+W7+1),{who:'Q',step:'take',version:old,task:'t4',points:POINTS},assess),e=>e.status===409,'nor can a request on the older version');
nstep('Z','take',T+20000,{task:'t2'});nstep('Z','decline',T+20100,{task:'t2'});assert.equal(taskStatus(k.net.tasks[1],nclk(T+20100)),'declined');
nstep('N','escalate',T+20200,{task:'t2'});assert.equal(k.net.tasks.at(-1).to,'zespol-dom');
assert.throws(()=>nstep('N','confirm',T+20300),/wszystkie zadania/);
for(const [who,id] of [['Q','t4'],['Z','t5'],['W','t3']]){nstep(who,'take',T+30000,{task:id});nstep(who,'done',T+30001,{task:id});}
assert.ok(currentTasks(k).every(t=>t.done),'every current task done');
nstep('N','confirm',T+30100);assert.equal(progress(k,nclk(T+30100)).milestones.find(x=>x.id==='network').done,true);
assert.ok(k.log.filter(e=>e.net).length>=10,'network steps are marked for the network log');
// Escalation runs out of people: the case stays open with a clear message.
{let kx=JSON.parse(JSON.stringify(k));kx.poz.closed=null;kx.net.confirmed=null;
 kx.net.tasks=kx.net.tasks.map(t=>t.kind==='support'?{...t,done:null,taken:null,declined:T}:t);
 kx=act(kx,nclk(T+31000),{who:'N',step:'escalate',version:kx.version,task:'t3',points:POINTS},assess);assert.equal(kx.net.tasks.at(-1).to,'wolontariusz-marek');
 kx.net.tasks[kx.net.tasks.length-1].declined=T;
 assert.throws(()=>act(kx,nclk(T+31000),{who:'N',step:'escalate',version:kx.version,task:kx.net.tasks.at(-1).id,points:POINTS},assess),/Nie ma kolejnego wykonawcy.*otwarta/);}
nstep('K','close',T+31000);
pr=progress(k,nclk(T+31000));assert.equal(pr.open,false);assert.ok(pr.milestones.every(x=>x.done));
const kClosed=structuredClone(k);
assert.throws(()=>step('E','resend',T+14000),/zamknięta/);assert.deepEqual(nextSteps(k,clk(T+14000),'E'),[]);

// 4. A broken link: the message fails at the timeout (not pending forever), restoring the link does not deliver it, a
// resend does; a lost package is asked for again; an older answer keeps the link state it was sent with.
k=newCase('c2','dka',T);step('K','link',T,{down:true});assert.equal(k.linkDown,true);
assert.equal(act(k,clk(T),{who:'E',step:'link',version:k.version,down:true},assess),k,'no change, no new version');
step('E','arrive',T+10);
assert.equal(msgStatus(k.msgs[0],clk(T+10+D)),'pending','not delivered over a broken link');
assert.equal(msgStatus(k.msgs[0],clk(T+10+TO)),'failed');assert.equal(progress(k,clk(T+10+TO)).failed,1);
assert.deepEqual(nextSteps(k,clk(T+10+TO),'E'),['triage','resend']);
assert.throws(()=>step('E','resend',T+20),/Nie ma niedostarczonej/,'a pending message is not duplicated');
step('K','link',T+TO+20,{down:false});
assert.equal(msgStatus(k.msgs[0],clk(T+TO+5000)),'failed','restoring the link does not deliver a failed message');
step('E','resend',T+TO+30);const again=k.msgs.at(-1);assert.equal(again.attempt,2);assert.equal(again.linkDown,false);
k=settle(k,clk(T+TO+30+D));assert.equal(k.msgs.at(-1).kind,'summary');assert.equal(k.msgs.at(-1).attempt,2);
assert.equal(progress(k,clk(T+TO+30+D)).failed,0,'the replaced message no longer counts as failed');
// The package itself lost: the SOR asks again.
k=newCase('c3','hypo',T);step('E','arrive',T);k=settle(k,clk(T+D));
const sent=k.msgs.at(-1);assert.equal(sent.kind,'summary');
k={...k,msgs:k.msgs.map(x=>x===sent?{...x,linkDown:true}:x)};
assert.equal(msgStatus(k.msgs.at(-1),clk(T+D+TO)),'failed');assert.ok(nextSteps(k,clk(T+D+TO),'E').includes('resend'));
step('E','resend',T+D+TO);assert.equal(k.msgs.at(-1).kind,'request');assert.equal(k.msgs.at(-1).attempt,2);

// 5. API: own table, own views, guards, conditional writes; each system sees only its part.
const dir=new URL('../drizzle/',import.meta.url);
const sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const hooks={run:null};
const env={DB:{prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>hooks.run?.(q,a)??{meta:s.run(...a)}};}};}}};
const real=Date.now;let now=T;Date.now=()=>now;
const O='https://demo.invalid';
const call=async(path,{view='K',body,who='loop',headers={}}={})=>{
 const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
  headers:{'oai-authenticated-user-id':who,'X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{}),...headers}}),env);
 return {status:r.status,j:r.headers.get('content-type')?.includes('json')?await r.json():await r.text()};
};
let r=await call('/api/loop');assert.equal(r.status,200);assert.equal(r.j.case,null);assert.match(r.j.goal,/Wspólny cel/);
for(const v of ['P','A','B','D','R']){assert.equal((await call('/api/loop',{view:v})).status,403,v+' has no clinic–SOR case');}
for(const [p,v] of [['/api/state','K'],['/api/state','E'],['/api/chat','E'],['/api/zrm','K'],['/api/research','E'],['/api/demo/fhir','K']])
 {r=await call(p,{view:v});assert.equal(r.status,403,p+' for '+v);}
assert.equal((await call('/api/loop/start',{body:{scenario:'hypo',role:'E'},view:'K'})).status,403,'role must match the view');
assert.equal((await worker.fetch(new Request(O+'/api/loop/start',{method:'POST',body:'{"scenario":"hypo","role":"K"}',headers:{'oai-authenticated-user-id':'loop','X-GlukoCare-View':'K','Origin':'https://evil.invalid','Content-Type':'application/json'}}),env)).status,403);
assert.equal((await call('/api/loop/start',{body:{scenario:'x'.repeat(700),role:'K'}})).status,400);
assert.equal((await call('/api/loop/nic',{body:{role:'K'}})).status,404);assert.equal((await call('/api/loop/start')).status,405);
assert.equal((await call('/api/loop/step',{body:{step:'arrive',version:1,role:'E'},view:'E'})).status,409,'no case yet');
r=await call('/api/loop/start',{body:{scenario:'dka',role:'K'}});assert.equal(r.status,200);
let ver=r.j.case.version;assert.equal(r.j.case.patient.name,PATIENTS.dka.name);assert.equal(r.j.case.clinic.plan.version,1);
assert.ok(r.j.case.clinic.plan.recs.some(x=>x.id==='cgm-tir'),'the DKA patient (SYN-03) misses the TIR target');
for(const x of r.j.case.clinic.plan.recs)for(const id of x.evidence)assert.ok(r.j.evidence[id]?.citation,id+' cited');
assert.equal(r.j.case.sor,undefined,'the clinic view has no SOR part');
r=await call('/api/loop',{view:'E'});assert.equal(r.j.case.clinic,undefined,'the SOR does not see the clinic plan');assert.equal(r.j.case.sor.package,null);
assert.deepEqual(r.j.case.next,['arrive']);assert.deepEqual(r.j.demoLabs,DEMO_LABS.dka);
r=await call('/api/loop/step',{view:'E',body:{step:'arrive',version:ver,role:'E'}});assert.equal(r.status,200);ver=r.j.case.version;assert.equal(r.j.case.owner,'E');
assert.equal(r.j.case.sor.package,null,'package not there before delivery');assert.match(r.j.case.sor.packageStatus,/zapytanie w drodze/);
now+=D;r=await call('/api/loop',{view:'E'});
assert.equal(r.j.case.msgs.length,2);assert.equal(r.j.case.msgs[1].status,'pending');assert.equal(r.j.case.version,ver,'the automatic answer is no new version');
assert.match(r.j.case.msgs[0].statusText,/obsłużona/);
// The answer was written at its moment: a later link failure does not turn it into a failed message.
r=await call('/api/loop/step',{view:'K',body:{step:'link',version:ver,role:'K',down:true}});ver=r.j.case.version;
now+=D;r=await call('/api/loop',{view:'E'});assert.equal(r.j.case.msgs[1].status,'delivered','sent before the failure, delivered');
assert.ok(r.j.case.sor.package.signals.some(x=>x.id==='tri-highs'));assert.equal(r.j.case.sor.package.planVersion,1);
for(const x of r.j.case.sor.package.signals)for(const id of x.evidence)assert.ok(r.j.evidence[id]);
r=await call('/api/loop/step',{view:'K',body:{step:'link',version:ver,role:'K',down:false}});ver=r.j.case.version;
// A step on an older version is refused and changes nothing.
r=await call('/api/loop/step',{view:'E',body:{step:'triage',version:ver-1,role:'E'}});assert.equal(r.status,409);
r=await call('/api/loop/step',{view:'E',body:{step:'triage',version:ver,role:'E'}});assert.equal(r.status,200);ver=r.j.case.version;assert.equal(r.j.case.sor.triageWithClinicData,true);
r=await call('/api/loop/step',{view:'E',body:{step:'assess',version:ver,role:'E',labs:{glucoseMgdl:420,ph:'zły',bicarbonate:9,ketonesMmol:4.8}}});assert.equal(r.status,400);assert.match(r.j.error,/pH/);
r=await call('/api/loop/step',{view:'E',body:{step:'assess',version:ver,role:'E',labs:DEMO_LABS.dka}});ver=r.j.case.version;
assert.equal(r.j.case.sor.classification.severity,'umiarkowana');assert.equal(r.j.evidence['ispad-2022-dka'].grade,'C');assert.equal(r.j.evidence['ispad-2022-dka'].certainty,'PT');
// A write that loses its race answers 409 and is not applied.
assert.deepEqual(r.j.case.next,['decide']);assert.equal(r.j.case.sor.criteria.criteria.length,0,'ketoacidosis: no criteria of the system, the doctor decides on the classification');
r=await call('/api/loop/step',{view:'E',body:{step:'decide',version:ver,role:'E',result:'admit'}});assert.equal(r.status,200);ver=r.j.case.version;assert.equal(r.j.case.sor.decisionText,'przyjęcie na oddział');
hooks.run=(q)=>q.startsWith('UPDATE loop')?{meta:{changes:0}}:null;
r=await call('/api/loop/step',{view:'E',body:{step:'discharge',version:ver,role:'E'}});assert.equal(r.status,409);hooks.run=null;
r=await call('/api/loop',{view:'E'});assert.equal(r.j.case.sor.discharged,null);
r=await call('/api/loop/step',{view:'E',body:{step:'discharge',version:ver,role:'E'}});ver=r.j.case.version;
r=await call('/api/loop',{view:'K'});assert.equal(r.j.case.clinic.discharge,null,'not readable before delivery');assert.match(r.j.case.clinic.dischargeStatus,/oczekuje/);
assert.equal((await call('/api/loop/step',{view:'E',body:{step:'read',version:ver,role:'E'}})).status,403,'the SOR cannot read for the clinic');
now+=D;r=await call('/api/loop',{view:'K'});assert.deepEqual(r.j.case.next,['read']);assert.equal(r.j.case.clinic.discharge,null,'delivered, not yet opened');
r=await call('/api/loop/step',{view:'K',body:{step:'read',version:ver,role:'K'}});ver=r.j.case.version;
assert.equal(r.j.case.clinic.discharge.classification.severity,'umiarkowana');assert.equal(r.j.case.owner,'E');assert.equal(r.j.case.clinic.plan.version,1);
r=await call('/api/loop/step',{view:'K',body:{step:'accept',version:ver,role:'K'}});ver=r.j.case.version;
assert.equal(r.j.case.owner,'K');assert.equal(r.j.case.clinic.plan.version,2);
assert.equal(r.j.case.clinic.plan.recs[0].id,'ep-dka');assert.equal(r.j.case.clinic.plan.recs[0].isNew,true);
assert.doesNotMatch(JSON.stringify(r.j.case.clinic),DOSE,'the clinic view holds no dosing');
r=await call('/api/loop',{view:'E'});assert.equal(r.j.case.msgs.at(-1).status,'accepted');assert.equal(r.j.case.progress.ownerText,'Poradnia');
// The care network through the API: the clinic dispatches to the nearest open point of the fictional town (lib/zrm.mjs);
// each participant sees its own task; the volunteer sees nothing clinical; the SOR sees only where tasks stand.
r=await call('/api/loop',{view:'K'});ver=r.j.case.version;assert.ok(r.j.case.next.includes('dispatch'));
assert.ok(r.j.case.sensor.readings.length>0,'the clinic system receives the sensor');assert.equal(r.j.case.scene.at,'dom');assert.equal(r.j.district.places.length,19);
assert.deepEqual(r.j.network.points.map(p=>p.id).sort(),['nocna','poz-brzozowa','poz-klonowa'],'points from the fictional town, not the lead clinic');
r=await call('/api/loop/step',{view:'K',body:{step:'dispatch',version:ver,role:'K'}});assert.equal(r.status,200);ver=r.j.case.version;
const pts=r.j.network.points,first=pts.find(p=>p.openNow)??pts[0];
assert.equal(r.j.case.net.mine[0].to,first.id);assert.equal(r.j.case.net.mine.length,3);
assert.match(r.j.case.net.mine.find(t=>t.kind==='training').text,/dni choroby/,'the DKA episode asks for sick-day training');
for(const v of ['Q','Z','W','N']){const x=await call('/api/loop',{view:v});assert.equal(x.status,200,v);
 assert.equal(x.j.case.clinic,undefined);assert.equal(x.j.case.sor,undefined);assert.equal(x.j.case.sensor,undefined,v+' gets no sensor data');assert.equal(x.j.case.scene,undefined);assert.deepEqual(x.j.case.msgs,[]);assert.ok(x.j.case.log.every(e=>e.net),v+' sees only the network log');
 assert.doesNotMatch(JSON.stringify(x.j.case.log),/SOR przyjął|kryteri/);}
r=await call('/api/loop',{view:'W'});assert.deepEqual(r.j.case.patient,{name:PATIENTS.dka.name});assert.equal(r.j.case.net.mine.length,1);
assert.doesNotMatch(JSON.stringify(r.j.case),/dka|kwasic|glikem|keton|SYN-0|percent|SOR/i,'the volunteer view holds nothing clinical, not even the hospital stay');
r=await call('/api/loop',{view:'E'});assert.deepEqual(r.j.case.net.mine,[]);assert.equal(r.j.case.sensor,undefined,'the SOR does not get the raw sensor stream');assert.equal(r.j.case.net.all.length,3);assert.equal(r.j.case.net.all[0].text,null);
r=await call('/api/loop/step',{view:'W',body:{step:'take',version:ver,role:'W',task:'t1'}});assert.equal(r.status,403,'a volunteer cannot take the clinic visit');
r=await call('/api/loop',{view:'K',who:'inne-konto'});assert.equal(r.j.case,null,'every account has its own case');
// 5a. Manual entries in the clinic system: a glucometer value rated by the consensus thresholds (fresh and old apart),
// a diagnosis checked against the guideline criteria, a meal in exchanges. Only the clinic records and sees them; the
// shared log says that an entry was made, never its values; no entry carries a dose.
{
  const who='wpisy';const E=(entry,view='K',v)=>call('/api/loop/step',{view,who,body:{step:'entry',version:v??ev,role:view,entry}});
  let r=await call('/api/loop/start',{who,body:{scenario:'hypo',role:'K'}});let ev=r.j.case.version;assert.deepEqual(r.j.case.entries,[]);
  assert.equal((await E({type:'glucose',mgdl:48},'E')).status,403,'only the clinic system records entries');
  assert.equal((await E({type:'glucose',mgdl:48},'K',ev-1)).status,409,'an entry on an older version is refused');
  assert.equal((await E({type:'dawka',units:4})).status,400,'unknown entry type');assert.equal((await E('x')).status,400);
  for(const bad of [{mgdl:10},{mgdl:48.5},{mgdl:'48'},{mgdl:700},{mgdl:48,minutesAgo:-1},{mgdl:48,minutesAgo:800}])assert.equal((await E({type:'glucose',...bad})).status,400,JSON.stringify(bad));
  const kinds=[[53,'hypo2'],[54,'hypo1'],[69,'hypo1'],[70,'range'],[180,'range'],[181,'hyper1'],[250,'hyper1'],[251,'hyper2']];
  for(const [mgdl,kind] of kinds){r=await E({type:'glucose',mgdl,minutesAgo:0});assert.equal(r.status,200);ev=r.j.case.version;assert.equal(r.j.case.entries[0].result.kind,kind,mgdl+' mg/dl');}
  r=await E({type:'glucose',mgdl:48,minutesAgo:15});ev=r.j.case.version;assert.equal(r.j.case.entries[0].result.fresh,true,'15 minutes is still the current reading (demo parameter)');
  r=await E({type:'glucose',mgdl:48,minutesAgo:40,extra:'x'});ev=r.j.case.version;let e=r.j.case.entries[0];
  assert.equal(e.result.fresh,false);assert.equal(e.result.measured,e.at-40*60000);assert.match(e.result.note,/stary odczyt/);assert.deepEqual(Object.keys(e.input),['mgdl','minutesAgo'],'unknown fields dropped');
  assert.deepEqual(e.result.evidence,['attd-2019-ranges']);assert.ok(r.j.evidence['attd-2019-ranges'].citation);
  r=await E({type:'diagnosis',kind:'hypo',glucoseMgdl:62,neededAssistance:true});ev=r.j.case.version;e=r.j.case.entries[0].result;
  assert.equal(e.level,3,'level 3 is the event, whatever the number');assert.ok(e.evidence.includes('isped-2024-hypo'));
  r=await E({type:'diagnosis',kind:'dka',glucoseMgdl:420,ph:7.05,bicarbonate:12,ketonesMmol:4});ev=r.j.case.version;e=r.j.case.entries[0].result;
  assert.equal(e.dka,true);assert.equal(e.severity,'ciężka','severity by the worse of pH and HCO3 (ISPAD 2022)');
  assert.equal((await E({type:'diagnosis',kind:'dka',glucoseMgdl:420})).status,400,'missing labs');assert.equal((await E({type:'diagnosis',kind:'x',glucoseMgdl:420})).status,400);
  r=await E({type:'meal',name:'Obiad',carbsG:60,fiberG:6,proteinG:25,fatG:15});ev=r.j.case.version;e=r.j.case.entries[0];
  assert.equal(e.result.ww.value,5.4);assert.equal(e.result.wbt.value,2.4);assert.deepEqual(e.result.evidence,['ww-wbt']);assert.match(e.result.note,/nie przelicza wymienników na insulinę/);
  assert.equal((await E({type:'meal',carbsG:5,fiberG:6})).status,400,'fibre above carbohydrates');assert.equal((await E({type:'meal',name:'x'.repeat(41),carbsG:5})).status,400);
  assert.doesNotMatch(JSON.stringify(r.j.case.entries),/dawk|jednost|\bj\.\s|units|bolus/i,'no entry carries a dose');
  assert.equal(r.j.case.entries.length,kinds.length+5);assert.equal(r.j.case.entries.at(-1).id,'e1','newest first');
  for(const v of ['E','Q','Z','W','N']){const x=await call('/api/loop',{view:v,who});assert.equal(x.j.case.entries,undefined,v+' does not see the entries');}
  // Rescue supplies: the clinic sees where glucagon and spare insulin are and whether each is in date; nobody else.
  const rk=(await call('/api/loop',{view:'K',who})).j;const rs=rk.case.rescue;
  assert.equal(rs.items.length,SUPPLIES.length);assert.deepEqual(rs.evidence,['isped-2024-hypo']);assert.ok(rk.evidence['isped-2024-hypo'],'its source travels with it');
  assert.equal(rs.items.find(i=>i.id==='szkola-glukagon').status,'expired');assert.notEqual(rs.nearest.status,'expired','an expired kit is never the nearest');
  assert.match(JSON.stringify(rs.alerts),/przeterminowany, do wymiany/);assert.doesNotMatch(JSON.stringify(rs),/dawk[ai] (?!insuliny\. Kto)|\d+\s?(mg|j\.|jednost|units)\b/i,'no dose in the rescue data');
  for(const v of ['E','Q','Z','W','N']){const x=await call('/api/loop',{view:v,who});assert.equal(x.j.case.rescue,undefined,v+' does not see the stock');}
  const log=(await call('/api/loop',{view:'E',who})).j.case.log.filter(l=>/wpis ręczny/.test(l.what));
  assert.equal(log.length,kinds.length+5);assert.ok(log.every(l=>!/\d/.test(l.what)),'the shared log names the entry, not its values');
  // The ambulance crew (M) sees the little that is its own and records only its own steps; the child (C) only reads.
  const m=(await call('/api/loop',{view:'M',who})).j;assert.equal(m.network,null);
  for(const f of ['msgs','log','clinic','sor','entries','net','progress','owner'])assert.equal(m.case[f],undefined,'M does not see '+f);
  assert.ok(m.case.next.every(x=>['scene','zrmAssess','zrmDecide','resend'].includes(x)),'the crew is offered only its own steps');assert.equal(m.case.zrm.arrived,null);
  assert.equal(m.case.involved,true,'the hypo case is brought by the ambulance');assert.equal(m.case.atName,'Szkoła');assert.equal(m.case.arrival.medianMin,8);assert.equal(m.case.arrival.maxMin,15);
  assert.match(m.case.arrival.source,/art\. 24/);assert.equal(m.case.rescue.items.length,SUPPLIES.length);assert.notEqual(m.case.rescue.nearest.status,'expired','an expired kit is never offered to the crew');
  assert.doesNotMatch(JSON.stringify(m.case),/dawk[ai] (?!insuliny\. Kto)|\b\d+\s?(j\.|jednost|units)\b|bolus/i,'no dose for the crew');
  const ks=rk.case.sensor;assert.ok(ks.readings.length>0,'the sensor has readings by now');
  assert.ok(ks.readings.every(r=>['hypo2','hypo1','range','hyper1','hyper2'].includes(r.kind)),'each reading carries its ATTD band from the server');
  if(ks.detected)assert.equal(ks.readings.find(r=>r.at===ks.detected.at).kind,'hypo2','the detected reading is the level-2 low');else assert.ok(ks.readings.every(r=>r.kind!=='hypo2'),'no level-2 low before detection');
  const ch=(await call('/api/loop',{view:'C',who})).j;assert.equal(ch.network,null);
  // familyText and stayed (the parent's phone on /makieta) are words and a flag about the same steps, no more data.
  assert.deepEqual(Object.keys(ch.case).sort(),['familyText','id','open','patient','reading','scenario','stage','stageText','stayed','version'],'the child sees only its own state');
  assert.deepEqual(Object.keys(ch.case.patient),['name']);assert.ok(['watch','onway'].includes(ch.case.stage));assert.match(ch.case.stageText,/poradni|Karetka/);
  for(const v of ['M','C']){
    assert.equal((await call('/api/loop/step',{view:v,who,body:{step:'arrive',version:ev,role:v}})).status,403,v+' cannot change the case');
    assert.equal((await call('/api/loop/start',{view:v,who,body:{scenario:'hypo',role:v}})).status,403,v+' cannot start a case');}
  assert.equal((await call('/api/loop',{view:'K',who})).j.case.version,ev,'their refused steps changed nothing');
}
Date.now=real;

// 5b. Expiry arithmetic: in date on the expiry day itself, out of date the day after; the warning window is a demo parameter.
assert.deepEqual(supplyStatus('2026-12-15','2026-12-15'),{status:'soon',daysLeft:0});assert.deepEqual(supplyStatus('2026-12-14','2026-12-15'),{status:'expired',daysLeft:-1});
assert.equal(supplyStatus('2027-01-14','2026-12-15').status,'soon');assert.equal(supplyStatus('2027-01-15','2026-12-15').status,'ok');assert.equal(SUPPLY_WARN_DAYS,30);
assert.throws(()=>supplyStatus('x','2026-12-15'),RangeError);
{const places=[{id:'a',name:'A',x:0,y:0},{id:'b',name:'B',x:10,y:0},{id:'c',name:'C',x:50,y:0}];
 const v=rescueView(Date.parse('2026-12-15T12:00:00Z'),'a',[...places,...SUPPLIES.map(x=>({id:x.place,name:x.place,x:999,y:999}))].filter((p,i,arr)=>arr.findIndex(q=>q.id===p.id)===i));
 assert.equal(v.asOf,'2026-12-15');assert.ok(v.items.every(i=>i.distance>0));assert.throws(()=>rescueView(0,'nowhere',places),RangeError);}
// 6. The page: served with a strict CSP, linked from the main page; its script runs, draws the real messages, and
// a failed request shows a lost connection, not lost data.
const page=await worker.fetch(new Request(O+'/przychodnia-sor',{headers:{'oai-authenticated-user-id':'loop'}}),env);
assert.equal(page.status,200);assert.match(page.headers.get('content-security-policy'),/default-src 'none'; script-src 'unsafe-inline'.*connect-src 'self'/);
const html=await page.text();assert.equal(html,themed('tech',TWO_SYSTEMS_PAGE,PASTEL_PAGES.tech),'the page as written, in the light pastel look');assert.ok(html.includes(LOOP_SCRIPT_MARK));assert.doesNotMatch(html,/https?:\/\/(?!www\.w3\.org)/,'no external code or calls');
const main=await (await worker.fetch(new Request(O+'/',{headers:{'oai-authenticated-user-id':'loop'}}),env)).text();
// One top bar on every page (lib/site-nav.mjs): Start, Pokaz, and the pages for experts under "Więcej". No other list of
// pages on the main page; the technical view is reached from the bar only.
for(const [k,v] of Object.entries(NAV_WORKER))assert.ok(siteNav(NAV_WORKER,'start').includes('href="'+v+'"'),k);
assert.ok(!/href="\//.test(siteNav(NAV_PAGES,'show')),'the static copy only uses relative addresses');
// The bar's dropdown (2026-12-22): every id once, the phone copies carry none, "Menu" holds every page; Escape/outside-click
// script on every page except /razem, whose CSP allows no script.
for(const h of Object.keys(NAV_WORKER)){const n=siteNav(NAV_WORKER,/** @type {any} */(h)),ids=[...n.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length,h+': ids unique');if(h!=='phone')assert.doesNotMatch(n.match(/<div class="gcn-mob">[\s\S]*?<\/div>/)[0],/ id=/,h+': copies without ids');
 assert.equal(n.includes('<script data-gcn>'),h!=='all',h+': closing script');}
{const n=siteNav(NAV_WORKER,'show'),m=n.indexOf('class="gcn-menu"');for(const id of ['navHome','navShow','navPhone'])assert.ok(n.indexOf('id="'+id+'"')<m,id+': one of the three main places in the bar');
 assert.deepEqual([...n.slice(m).matchAll(/class="gcn-h">([^<]+)</g)].map(x=>x[1]),['Ekrany produktu','Glukagon w mieście','Wiedza','Dla zespołu'],'the menu: four groups by what a page is (2026-12-26)');}
// 2026-12-26 ("trochę tu zamieszania" → "Tak uprość"): the product screens are named by role and device, show tools sit
// under "Dla zespołu", and each product screen opens its own dashboard tab, also on the static copy.
{const n=siteNav(NAV_WORKER,'show'),pg=siteNav(NAV_PAGES,'show'),grp=(/** @type {string} */ h)=>{const a=n.indexOf('class="gcn-h">'+h+'<');const b=n.indexOf('class="gcn-h"',a+1);return n.slice(a,b<0?undefined:b);};
 assert.match(grp('Ekrany produktu'),/id="navClinic" href="\/pulpit\?rola=poradnia"><b>Pulpit poradni<\/b>[\s\S]*id="navSor" href="\/pulpit\?rola=sor"><b>Pulpit SOR<\/b>[\s\S]*id="navZrm" href="\/pulpit\?rola=zrm"><b>Tablet ZRM<\/b>/);
 assert.match(grp('Dla zespołu'),/id="navTech"[^>]*><b>Integracja poradnia ⇄ SOR<\/b>[\s\S]*id="navAll"[^>]*><b>Tryb prezentera<\/b>[\s\S]*id="navResearch" href="\/\?widok=badacz"><b>Eksport do badania<\/b>/);
 assert.match(grp('Wiedza'),/navPath[\s\S]*navSphere"[^>]*><b>Koncept alarmu<\/b>/);
 assert.match(n,/id="navPhone" href="\/">Aplikacja rodziny<\/a>/);
 assert.match(pg,/id="navClinic" href="pulpit\.html\?rola=poradnia"/);assert.match(pg,/id="navResearch" href="telefon\.html#badacz"/);}
assert.doesNotMatch(siteNav(NAV_WORKER,'show'),/navAi|Przewodnik AI/,'no communicator in the menu (2026-12-25)');
for(const id of ['navTech','navAll','navPath','navCity','navGdansk','navSphere','navClinic','navSor','navZrm','navResearch']){const n=siteNav(NAV_WORKER,'show');assert.ok(n.indexOf('id="'+id+'"')>n.indexOf('class="gcn-menu"'),id+' in the menu');}
assert.ok(main.includes(siteNav(NAV_WORKER,'phone')),'the phone app carries the bar');assert.ok(html.includes(siteNav(NAV_WORKER,'tech')),'the technical view carries the bar');
assert.doesNotMatch(main,/id="twoSystems"|id="landing"|id="pulpity"|href="\/jak-to-dziala"/,'the main page no longer lists the pages itself');
assert.doesNotMatch(html,/jak-to-dziala|id="back"/,'no link from the technical view to the old story');
// The old slide story is now the dashboards' "Krok po kroku": its address forwards there, so an old link still works.
const story=await worker.fetch(new Request(O+'/jak-to-dziala',{headers:{'oai-authenticated-user-id':'loop'}}),env);
assert.equal(story.status,302);assert.equal(story.headers.get('location'),'/pulpit?start=1&tempo=krok');
assert.equal((await worker.fetch(new Request(O+'/jak-to-dziala',{method:'POST',headers:{'oai-authenticated-user-id':'loop'}}),env)).status,405);
// The desktop dashboards (lib/desk.mjs): same CSP as the system page, linked first from the main page, nothing external,
// each dashboard asks with its own view, and the crew and the child only ever read.
const desk=await worker.fetch(new Request(O+'/pulpit',{headers:{'oai-authenticated-user-id':'loop'}}),env);
assert.equal(desk.status,200);assert.match(desk.headers.get('content-security-policy'),/default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'/);
const deskHtml=await desk.text();assert.equal(deskHtml,themed('desk',DESK_PAGE,PASTEL_PAGES.desk));assert.ok(deskHtml.includes(DESK_SCRIPT_MARK));
assert.doesNotMatch(deskHtml,/https?:\/\/(?!www\.w3\.org)/,'no external code or calls');assert.doesNotMatch(deskHtml,/sendBeacon|XMLHttpRequest/);
// "Dostosuj" on the Poradnia: glucose and the system's alarm are fixed, SOR messages cannot be hidden.
assert.match(deskHtml,/FIXED=\{glu:1,alarm:1\},NOHIDE=\{msgs:1\}/);
for(const w of ['glu','alarm'])assert.match(deskHtml,new RegExp('data-w="'+w+'" data-fix="1"'));
assert.match(deskHtml,/id="kCust"[^>]*>Dostosuj</);assert.match(deskHtml,/id="kReset"[^>]*>Przywróć domyślny</);
// The only browser storage is the Poradnia layout key: card ids, nothing from the case.
{const uses=deskHtml.match(/localStorage\.\w+\([^)]*\)/g)||[];assert.ok(uses.length>=3,'layout is stored');
 for(const u of uses)assert.match(u,/^localStorage\.(getItem|setItem|removeItem)\(KEY_LAYOUT(\)|,JSON\.stringify\(lay\))$/,'only the layout key: '+u);
 assert.equal((deskHtml.match(/localStorage/g)||[]).length,uses.length,'no other storage use');}
for(const t of ['Przebieg','Poradnia','SOR','ZRM','Czytnik'])assert.match(deskHtml,new RegExp('role="tab"[^>]*><i></i>'+t+'<'),t+' tab');
assert.equal([...deskHtml.matchAll(/role="tab"/g)].length,5,'five dashboards: the school is the case line inside Centrum');assert.ok(deskHtml.includes(siteNav(NAV_WORKER,'flow')),'the dashboards carry the bar (as "Pulpity i integracje"; Pokaz is the three devices, 2027-01-01)');
// Simpler role screens (2026-12-22): the extra case buttons sit inside "Więcej"; folded cards keep their ids.
{const o=deskHtml.indexOf('<details class="opts" id="opts">'),oe=deskHtml.indexOf('</details>',o);
 for(const id of ['newHypo','newDka','newVariant','pathLink','variant']){const i=deskHtml.indexOf('id="'+id+'"');assert.ok(i>o&&i<oe,id+' under "Więcej"');}
 for(const id of ['vChips','auto','tempoStep'])assert.ok(deskHtml.indexOf('id="'+id+'"')<o,id+' in the one control row');
 const fold=(box,ids)=>{const b=deskHtml.indexOf('id="'+box+'"'),e=deskHtml.indexOf('</details>',b);for(const id of ids){const i=deskHtml.indexOf('id="'+id+'"');assert.ok(i>b&&i<e,id+' folded in '+box);}};
 fold('kMore',['kRecs','kNet']);fold('eMore',['ePk','eZ']);
 for(const id of ['kG','kChart','kMsgs','eD','eCr','eSum','eSumBtn','mMap','mCr'])assert.ok(!/<details[^>]*>(?:(?!<\/details>).)*$/s.test(deskHtml.slice(0,deskHtml.indexOf('id="'+id+'"'))),id+' stays in view');
 for(const r of ['K','E','M'])assert.match(deskHtml,new RegExp('id="d'+r+'"[^>]*data-empty="1"'),r+': no case until the first answer');}
// AI in view on the work screens (2026-12-22 "a gdzie AI"; 2026-12-25 help moved from a separate communicator onto the
// dashboards): the SOR summary marked AI stays unfolded; clinic, SOR and ZRM each have "Zapytaj AI" with their own
// question, answered in place; the patient screen stays simple without it.
{assert.match(deskHtml,/<span class="aitag">AI<\/span>Podsumowanie sprawy dla SOR/);
 const asks=[...deskHtml.matchAll(/<button type="button" class="aiq" data-ai="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(asks.length,3,'poradnia, SOR and ZRM each have the help');
 const {answerFor,ASSISTANT_KB}=await import('../lib/assistant.mjs');
 assert.deepEqual(asks.map(q=>answerFor(q,ASSISTANT_KB).id),['owner','sor','zrm'],'each role question has its own answer');
 assert.doesNotMatch(deskHtml,/function aiLinks|href="\/komunikator/,'no link away from the dashboard');}
// Centrum: the seven stations first, then four figures; the rest folds into one "Szczegóły" so a visitor sees one picture.
assert.ok(deskHtml.indexOf('id="xPipe"')<deskHtml.indexOf('id="sG"')&&deskHtml.indexOf('id="sG"')<deskHtml.indexOf('<details class="card s12 more" id="sMore"'),'stations, figures, then details');
assert.ok(deskHtml.indexOf('id="sMore"')<deskHtml.indexOf('<canvas id="chaos"')&&deskHtml.indexOf('id="sMore"')<deskHtml.indexOf('id="sFlow"'),'the metaphors are folded away');
assert.match(deskHtml,/XN=tall\?\[0,1,2,3,4,5,6\]\.map\([^\n]*?\):\[(\[\d+,\d+\],?){7}\]/,'seven stations, as on the landing page (one column on a phone)');assert.match(deskHtml,/>Jedna sprawa, siedem stacji</);assert.doesNotMatch(deskHtml,/cztery systemy|Pomoc już wie|pomoc już wie/);
// "Krok po kroku" replaces the slide story: the same case, waiting for "Dalej" after each step, with a narrator line.
assert.match(deskHtml,/id="tempoStep" aria-pressed="false">Krok po kroku</);assert.match(deskHtml,/<button id="next" hidden>Dalej ▶<\/button>/);assert.match(deskHtml,/stepMode=q\.get\("tempo"\)==="krok"/);
assert.match(deskHtml,/function pace\(\)\{if\(!stepMode\)return wait\(1300\);/);assert.match(deskHtml,/<p class="narr" id="narr" aria-live="polite" hidden><\/p>/);
assert.match(deskHtml,/<canvas id="chaos"/);assert.match(deskHtml,/id="rdV"/,'the CGM reader is drawn');assert.match(deskHtml,/class="mart"/,'the district base map is drawn');assert.doesNotMatch(deskHtml,/Dexcom|Libre|Medtronic|Abbott/i,'the reader carries no brand');assert.match(deskHtml,/id="xPipe"/);assert.match(deskHtml,/centrum:"S",szkola:"S"/,'an old ?rola=szkola link opens Centrum, where the school case line now is');assert.match(deskHtml,/system nie podaje dawek/);
assert.match(deskHtml,/READ=\["K","E","M","C"\]/,'each dashboard asks with its own view');
assert.match(deskHtml,/if\(k>1&&\(n\|\|0\)<3\)return fetchSet/,'views from two versions of the case are fetched again, never painted together');assert.doesNotMatch(deskHtml,/Promise\.all\((ALL|READ|\(auto)[^)]*\.map\(fetchView\)\)\.then\(paint/,'no paint straight from an unchecked set');
assert.doesNotMatch(deskHtml.replace(/\/api\/loop\/step",b\)|"\/api\/loop\/start",b\)|api\(pick\[0\],"\/api\/loop\/step"/g,''),/\/api\/loop\/(step|start)/,'only the three known writers');
assert.match(deskHtml,/Bez dawek i zleceń/);assert.match(deskHtml,/kontakt z rodziną nie jest dowodem udzielenia pomocy/);assert.match(deskHtml,/przeterminowany nie jest podpowiadany/);
assert.equal((await worker.fetch(new Request(O+'/pulpit',{method:'POST',headers:{'oai-authenticated-user-id':'loop'}}),env)).status,405);
// The landing page /start: static (no API calls, no connect-src), nothing external (the film and its poster come from
// this origin, media-src/img-src 'self'), every button leads into /pulpit,
// and it says the model is a retrospective test, not a clinical tool.
const land=await worker.fetch(new Request(O+'/start',{headers:{'oai-authenticated-user-id':'loop'}}),env);
assert.equal(land.status,200);assert.equal(land.headers.get('content-security-policy'),"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src 'self'; media-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'");
const landHtml=await land.text();assert.equal(landHtml,themed('landing',LANDING_PAGE,PASTEL_PAGES.landing));assert.ok(landHtml.includes(LANDING_SCENE),'the bundled scene (Three.js, GSAP) is inlined');assert.ok(LANDING_SCENE.length>100000&&!/<\/script/i.test(LANDING_SCENE));
assert.doesNotMatch(landHtml,/https?:\/\/(?!www\.w3\.org)/,'no external code or calls');assert.doesNotMatch(landHtml,/fetch\(|localStorage|sendBeacon|XMLHttpRequest/);
assert.match(landHtml,/id="enter" href="\/makieta"/,'the main button opens Pokaz: one case on three devices (2027-01-01)');
for(const r of ['centrum','poradnia','sor','zrm','pacjent'])assert.match(landHtml,new RegExp('href="/pulpit\\?rola='+r+'&start=1"'),r+' card');
assert.ok(landHtml.includes(siteNav(NAV_WORKER,'start')),'the landing page carries the bar, with its own button in');assert.match(deskHtml,/id="navStart" href="\/start"/,'the dashboards link back to the landing page');
assert.doesNotMatch(landHtml,/jak-to-dziala|id="zdanie"|id="wiek"|rola=szkola/,'one way in: no slide story, no extra sections');assert.match(landHtml,/id="enterStep" href="\/pulpit\?start=1&amp;tempo=krok"/);assert.match(landHtml,/seniorów to kierunek rozwoju/);
assert.equal((await worker.fetch(new Request(O+'/start',{method:'POST',headers:{'oai-authenticated-user-id':'loop'}}),env)).status,405);
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const els=new Map();
const make=tag=>({tag,dataset:{},kids:[],attributes:{},hidden:false,textContent:'',classList:{add(){}},append(...n){this.kids.push(...n);},replaceChildren(...n){this.kids=n;},
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},
 querySelectorAll(){return [];},querySelector(){return null;},elements:{namedItem:n=>g('field:'+n)}});
const g=id=>{if(!els.has(id))els.set(id,make('div'));return els.get(id);};
const views={K:null,E:null};let fail=false;
const ctx=vm.createContext({document:{hidden:false,addEventListener(){},getElementById:g,createElement:make,createElementNS:(n,t)=>make(t),querySelectorAll:()=>[],querySelector:()=>null,body:{dataset:{}}},
 location:{href:O+'/przychodnia-sor'},URL,Intl,Promise,performance,setTimeout,setInterval(){},requestAnimationFrame(){},matchMedia:()=>({matches:false}),
 fetch:async(u,o)=>{if(fail)throw new TypeError('offline');const v=o.headers['X-GlukoCare-View'];return new Response(JSON.stringify(views[v]),{status:200});}});
now=Date.now();const snap=async v=>{const x=await call('/api/loop',{view:v});return x.j;};
// Freeze a moment with one message in flight and one failed.
let kk=newCase('p1','hypo',now-10000);kk=act(kk,clk(now-10000),{who:'K',step:'link',version:1,down:true},assess);kk=act(kk,clk(now-9000),{who:'E',step:'arrive',version:2},assess);
sqlite.prepare('INSERT INTO loop(owner,state) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET state=excluded.state').run('loop',JSON.stringify(kk));
views.K=await snap('K');views.E=await snap('E');
vm.runInContext(script,ctx);const settleAll=async()=>{for(let i=0;i<8;i++)await new Promise(setImmediate);};await settleAll();
assert.equal(g('packets').kids.length,1);assert.equal(g('packets').kids[0].attributes['data-s'],'failed');
assert.match(g('msgs').kids[0].kids.at(-1),/nie dostarczono/);
assert.deepEqual(g('actsE').kids.map(b=>b.attributes['data-step']),['triage','resend']);
assert.equal(g('who').kids[1].textContent,'SOR');assert.equal(g('sysE').dataset.lead,'1');
assert.equal(g('link').textContent,'Przywróć łącze');
assert.equal(g('nStep').textContent,'Krok 3 z 7');assert.match(g('nTitle').textContent,/SOR przyjął pacjenta/);assert.equal(g('nWarn').hidden,false);assert.match(g('nWarn').textContent,/Awaria łącza/);
assert.match(g('nLat').textContent,/serwer odpowiada w \d+ ms.*1,8 s \(parametr pokazu/,'real time: measured round trip, the delivery time named as a demo parameter');assert.equal(g('nNext').hidden,true);
assert.equal(g('nodes').kids.length,9,'network drawn: 3 POZ points, 2 teams, 2 volunteers, supervisor, the clinic hub');
fail=true;g('newHypo').onclick();await settleAll();
for(const sys of ['K','E']){assert.equal(g('off'+sys).hidden,false);assert.match(g('off'+sys).textContent,/Brak połączenia z serwerem demo.*brak łączności, nie utrata danych pacjenta/);}
assert.ok(g('actsE').kids.every(b=>b.disabled),'no step offered while the server is unreachable');
assert.equal(g('packets').kids[0].attributes['data-s'],'failed','the last known state stays on screen');
// The network map: rings around the clinic, one history chip per network event plus "Teraz"; a chip replays the map
// at that moment from the recorded times (the escalated point is back to "sent"), the filter dims idle participants.
fail=false;kNet.owner='p2';sqlite.prepare('UPDATE loop SET state=? WHERE owner=?').run(JSON.stringify(kNet),'loop');
views.K=await snap('K');views.N=await snap('N');views.E=await snap('E');
assert.equal(views.E.case.net.all[0].withdrawn,kNet.net.tasks[0].withdrawn,'task times reach the page');
els.clear();vm.runInContext(script,vm.createContext(ctx));await settleAll();
const nodeOf=id=>{const x=g('nodes').kids.find(n=>n.kids[0].textContent.startsWith(id));assert.ok(x,id);return x;};
const evs=views.K.case.log.filter(e=>e.net);assert.ok(evs.length>=2);
assert.equal(g('rings').kids.filter(n=>n.tag==='circle').length,2,'two rings');
assert.equal(g('hist').kids.length,evs.length+1,'a chip per network event and one for now');assert.equal(g('hist').kids.at(-1).attributes['aria-pressed'],'true');
assert.equal(nodeOf('POZ Klonowa').attributes['data-s'],'withdrawn');assert.equal(g('replay').hidden,true);
g('hist').kids[0].onclick();await settleAll();
assert.equal(nodeOf('POZ Klonowa').attributes['data-s'],'pending','replayed at dispatch: the first point had just been sent the visit');
assert.equal(nodeOf('POZ Brzozowa').attributes['data-s'],undefined,'the escalation had not happened yet');
assert.equal(g('replay').hidden,false);assert.match(g('replay').textContent,/Podgląd mapy z/);
g('hist').kids.at(-1).onclick();await settleAll();assert.equal(nodeOf('POZ Klonowa').attributes['data-s'],'withdrawn');assert.equal(g('replay').hidden,true);
// The sensor stage and the district map on the same page: the stream, the detection with its source, the map places.
assert.equal(g('sNow').textContent,'38 mg/dl');assert.equal(g('sKind').attributes['data-k'],'hypo2');
assert.match(g('sDet').kids.at(-1).kids[0].textContent,/Rozpoznanie systemu .*Hipoglikemia poziomu 2/);
assert.equal(g('mPlaces').kids.length,19,'every place of the district drawn');assert.equal(g('mapTitle').textContent,'Mapa: Wrzeszcz (schemat dzielnicy)');
assert.equal(g('mMove').kids.at(-1).attributes.transform,'translate(820.0 180.0)','the admitted patient is at the SOR');
g('fActive').checked=true;g('fActive').onchange.call(g('fActive'));
assert.equal(nodeOf('Nocna opieka').attributes['data-dim'],'1','an idle participant is dimmed');assert.equal(nodeOf('POZ Brzozowa').attributes['data-dim'],undefined);
// Manual entries on the page: newest first, the result and its source; the narrator follows the case.
views.K=(await call('/api/loop',{view:'K',who:'wpisy'})).j;views.E=(await call('/api/loop',{view:'E',who:'wpisy'})).j;
els.clear();vm.runInContext(script,vm.createContext(ctx));await settleAll();
assert.equal(g('elist').kids.length,views.K.case.entries.length);
assert.match(g('elist').kids[0].kids[0].textContent,/Posiłek: Obiad/);assert.equal(g('elist').kids[0].kids[2].textContent,'5,4 WW · 2,4 WBT · 463 kcal');
const oldLi=g('elist').kids.find(li=>/Stary odczyt/.test(li.kids[2]?.textContent||''));assert.ok(oldLi,'an old glucometer reading is marked as old');
assert.equal(g('nStep').textContent,'Krok 2 z 7');assert.match(g('nTitle').textContent,/System rozpoznał: hipoglikemia poziomu 2/);assert.match(g('nText').textContent,/poniżej 54 mg\/dl/);
// Fewer options (2026-12-22): the control row is the variant and "▶ Odtwórz"; the other case buttons and the link failure
// sit in one "Więcej", the manual forms are folded. "Odtwórz" after a finished case starts the chosen variant again
// (it used to stop at once, so a second run needed the hidden buttons).
{const b=html.indexOf('<details class="barmore" id="barMore">'),be=html.indexOf('</details>',b),bar=html.indexOf('id="bar"');
 assert.ok(b>bar,'"Więcej" in the control row');
 for(const id of ['newVariant','newHypo','newDka','link']){const i=html.indexOf('id="'+id+'"');assert.ok(i>b&&i<be,id+' under "Więcej"');}
 for(const id of ['variant','auto']){const i=html.indexOf('id="'+id+'"');assert.ok(i>bar&&i<b,id+' in view');}
 const f=html.indexOf('<details class="emore" id="eMore">'),fe=html.indexOf('</details>',f);
 for(const id of ['fGlu','fDx','fMeal']){const i=html.indexOf('id="'+id+'"');assert.ok(i>f&&i<fe,id+' folded');}
 assert.ok(html.indexOf('id="elist"')>fe,'the list of entries stays in view');
 const kDone=structuredClone(kClosed);kDone.owner='p3';sqlite.prepare('UPDATE loop SET state=? WHERE owner=?').run(JSON.stringify(kDone),'loop');
 const vv={};for(const v of ['K','E','Q','Z','W','N','M'])vv[v]=await snap(v);assert.equal(vv.E.case.progress.open,false,'a finished case');
 const posts=[],keep=ctx.fetch;ctx.fetch=async(u,o)=>{if(o.method==='POST')posts.push([u,JSON.parse(o.body)]);return new Response(JSON.stringify(vv[o.headers['X-GlukoCare-View']]),{status:200});};
 els.clear();vm.runInContext(script,ctx);await settleAll();
 g('auto').onclick();for(let i=0;i<40&&!posts.length;i++)await settleAll();
 assert.deepEqual(posts[0],['/api/loop/start',{scenario:'hypo',role:'K',variant:'wf'}],'"Odtwórz" starts the chosen variant after a finished case');
 g('auto').onclick();ctx.fetch=keep;}
{let k30=newCase('p30','hypo',T);k30={...k30,entries:Array.from({length:30},(_,i)=>({id:'e'+(i+1),at:T,type:'glucose',input:{mgdl:100}}))};
 assert.throws(()=>act(k30,clk(T),{who:'K',step:'entry',version:1,entry:{type:'glucose',mgdl:100}},assess,()=>{}),e=>e.status===409,'entry limit');}
console.log('PASS: clinic ↔ SOR: ISPAD criteria at the boundaries, cited dose-free support, message states apart, lead moved only by a step, late requests refused, no contact stays open, broken link and resend, per-system data, manual entries (glucometer fresh/old, criteria, exchanges, no dose), narrator, page script');
