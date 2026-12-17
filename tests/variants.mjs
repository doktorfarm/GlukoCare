// Variants of the two scenarios (lib/care-loop.mjs VARIANTS) and the simulated location for the crew (worker locationOf):
// the night after training, the expired glucagon, no adult nearby, an older person living alone, a sick day, a pump
// failure. A variant changes the story, the place, the demo findings and the clinic's points, never a threshold. The place
// is a point of the drawn map, shared from the alarm until the crew is on the scene, shown as old while the phone sends
// nothing, seen only by the crew and the clinic; no page asks the browser for its position.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {EVIDENCE} from '../lib/evidence.mjs';
import {zrmCriteria,sorCriteria,contextRecommendations,EPISODE_CAUSES} from '../lib/ebm.mjs';
import {VARIANTS,variantOf,patientOf,demoFindingsOf,newCase,LoopError} from '../lib/care-loop.mjs';
import {DISTRICT} from '../lib/district.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';
import {TWO_SYSTEMS_PAGE} from '../lib/two-systems.mjs';

const DOSE=/dawk|\bj\.\s|jednost(ek|ki) insuliny|bolus|\d+\s?(mg\/kg|ml\/kg|j\b)/i;
const known=new Set(EVIDENCE.map(e=>e.id));
const T=1797000000000;

// 1. The variants: every place is on the map with a way for the crew; old cases and a missing variant get the first one.
assert.deepEqual(Object.keys(VARIANTS.hypo),['wf','night','noglucagon','alone','senior','alcohol','cgm','insulinError','camp','school','dementia','accident','flight','redirect']);assert.deepEqual(Object.keys(VARIANTS.dka),['sick','pump','heat','newOnset']);
for(const [sc,vs] of Object.entries(VARIANTS))for(const [id,v] of Object.entries(vs)){
 assert.ok(DISTRICT.places.some(p=>p.id===v.at),id+' place on the map');if(sc==='hypo')assert.ok(DISTRICT.zrmRoutes[v.at],id+' crew route');
 assert.doesNotMatch(JSON.stringify(v),DOSE,id+' no dose');assert.doesNotMatch(v.story,/cukier/i,'medical terms');
 const k=newCase('v-'+id,sc,T,id);assert.equal(k.variant,id);assert.ok(k.log[0].what.includes(v.label.toLowerCase()),id+' in the log');}
assert.equal(newCase('a','hypo',T).variant,'wf');assert.equal(newCase('b','dka',T).variant,'sick');
assert.throws(()=>newCase('c','hypo',T,'pump'),LoopError,'a DKA variant does not fit the hypoglycaemia');assert.throws(()=>newCase('c','hypo',T,'toString'),LoopError);assert.throws(()=>newCase('c','hypo',T,7),LoopError);
const old=newCase('o','hypo',T);delete old.variant;assert.equal(variantOf(old).label,'Po lekcji WF w szkole');assert.equal(patientOf(old).age,12);
assert.equal(patientOf({scenario:'hypo',variant:'senior'}).age,74);

// 2. The demo findings of each variant against the crew's criteria: each way of the decision is shown somewhere.
const zr=id=>zrmCriteria(demoFindingsOf({scenario:'hypo',variant:id},'zrm'),{adultPatient:!!VARIANTS.hypo[id].adultPatient});
assert.equal(zr('wf').pointsTo,'transport','after PE: vomiting after glucagon');
assert.equal(zr('night').pointsTo,'stay','at night at home: awake, eating, a parent stays');assert.equal(zr('night').causeText,EPISODE_CAUSES.night);
const ng=zr('noglucagon');assert.equal(ng.glucagonGiven,false);assert.equal(ng.pointsTo,'stay','no glucagon is not by itself a criterion of transport');
assert.deepEqual(zr('alone').criteria.filter(x=>x.met).map(x=>x.id),['zrm-adult'],'alone in the park: only the missing adult');
assert.equal(zr('alcohol').pointsTo,'transport');assert.deepEqual(zr('insulinError').criteria.filter(x=>x.met).map(x=>x.id),['zrm-seizure']);
assert.equal(zr('cgm').pointsTo,'stay');assert.equal(zr('camp').pointsTo,'transport');assert.deepEqual(zr('school').criteria.filter(x=>x.met).map(x=>x.id),['zrm-cause']);
const ac=zr('accident');assert.deepEqual(ac.criteria.filter(x=>x.met).map(x=>x.id),['zrm-avpu','zrm-oral','zrm-injury','zrm-adult','zrm-cause'],'accident: unconscious despite glucose in range, injured');
assert.equal(sorCriteria('hypo',demoFindingsOf({scenario:'hypo',variant:'accident'},'sor')).pointsTo,'admit');
{const r=contextRecommendations({cause:'unknown',glucagon:'none',adult:false,flags:['injury']});assert.deepEqual(r.map(x=>x.id),['ep-injury','ep-glucagon','ep-alone']);assert.match(r[0].consider,/w ciągu godziny.*uraz/s);assert.ok(r[0].evidence.every(id=>known.has(id)));}
assert.equal(zr('flight').pointsTo,'transport');assert.deepEqual(contextRecommendations({cause:'meal',glucagon:'given',adult:true,flags:['flight']}).map(x=>x.id),['ep-flight']);
assert.match(VARIANTS.hypo.flight.by,/płycie lotniska/);assert.deepEqual(DISTRICT.zrmRoutes.lotnisko.at(-1),{x:820,y:180},'from the airport to the SOR');
assert.deepEqual(zr('dementia').criteria.filter(x=>x.met).map(x=>x.id),['zrm-avpu','zrm-oral']);
const sn=zr('senior');assert.equal(sn.pointsTo,'transport');assert.match(sn.note,/protokołów dla dorosłych \(konsensus/);assert.doesNotMatch(sn.note,/dla dzieci/);
assert.match(zr('wf').note,/dla dzieci nie ma zwalidowanych kryteriów/);
assert.equal(sorCriteria('hypo',demoFindingsOf({scenario:'hypo',variant:'senior'},'sor')).pointsTo,'admit','an older person with no one at home: admission');
assert.equal(sorCriteria('hypo',demoFindingsOf({scenario:'hypo',variant:'alone'},'sor')).pointsTo,'discharge');

// 3. The clinic's points for the circumstances: known sources, no dose, nothing for an ordinary case.
const ids=ctx=>contextRecommendations(ctx).map(r=>r.id);
assert.deepEqual(ids({cause:'exercise',glucagon:'given',adult:true}),['ep-exercise']);assert.deepEqual(ids({cause:'night',glucagon:'given',adult:true}),['ep-night']);
assert.deepEqual(ids({cause:'meal',glucagon:'expired',adult:true}),['ep-glucagon']);assert.deepEqual(ids({cause:'insulin',glucagon:'none',adult:false}),['ep-glucagon','ep-alone']);
assert.deepEqual(ids({cause:'pump',pump:true}),['ep-pump']);assert.deepEqual(ids({cause:'sick'}),[]);
assert.deepEqual(ids({cause:'alcohol',glucagon:'none',adult:false}),['ep-alcohol','ep-glucagon','ep-alone']);assert.deepEqual(ids({cause:'insulinError',glucagon:'given',adult:true}),['ep-insulin']);
assert.deepEqual(ids({cause:'insulin',glucagon:'given',adult:true,flags:['cgm']}),['ep-cgm']);assert.deepEqual(ids({cause:'unknown',glucagon:'given',adult:true,flags:['school']}),['ep-school']);
assert.deepEqual(ids({cause:'exercise',glucagon:'given',adult:true,flags:['remote']}),['ep-exercise','ep-remote']);
assert.match(contextRecommendations({cause:'alcohol'})[0].consider,/8–12 godzin/);assert.doesNotMatch(JSON.stringify(contextRecommendations({cause:'alcohol'})),/glukagon działa słabiej/,'not in the source');
// Points with no source in the register say so and cite nothing: dementia, heat, a new diagnosis.
for(const [ctx,id] of [[{flags:['dementia']},'ep-dementia'],[{flags:['heat']},'ep-heat'],[{newOnset:true},'ep-new']]){
 const r=contextRecommendations(ctx);assert.deepEqual(r.map(x=>x.id),[id]);assert.deepEqual(r[0].evidence,[]);assert.match(r[0].consider,/^Brak źródła w rejestrze: /);assert.equal(r[0].priority,'informacja');assert.doesNotMatch(JSON.stringify(r),DOSE);}
assert.match(contextRecommendations({glucagon:'expired'})[0].finding,/przeterminowany/);assert.match(contextRecommendations({cause:'night'})[0].consider,/7–12 godzin/);
for(const r of contextRecommendations({cause:'night',glucagon:'none',adult:false,pump:true})){assert.ok(r.evidence.length&&r.evidence.every(id=>known.has(id)),r.id);assert.doesNotMatch(JSON.stringify(r),DOSE,r.id);}

// 4. No real position anywhere: the pages never ask the browser, the map has no coordinates of the world.
for(const [name,html] of [['desk',DESK_PAGE],['two-systems',TWO_SYSTEMS_PAGE]]){assert.doesNotMatch(html,/geolocation|getCurrentPosition|watchPosition/,name);assert.match(html,/id="variant"/,name+' variant picker');}
assert.doesNotMatch(JSON.stringify(DISTRICT),/lat(itude)?"|lng|lon(gitude)?"/i);

// 5. API: start a variant; the place shared from the alarm to the crew's arrival, old while the phone sends nothing; who sees it.
const dir=new URL('../drizzle/',import.meta.url),sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const real=Date.now;let now=T;Date.now=()=>now;const O='https://demo.invalid';
const call=async(path,{view='K',body,user='vr'}={})=>{const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
 headers:{'oai-authenticated-user-id':user,'X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);return {status:r.status,j:await r.json()};};
const st=()=>JSON.parse(sqlite.prepare('SELECT state FROM loop WHERE owner=?').get('vr').state);
try{
 assert.equal((await call('/api/loop/start',{body:{scenario:'hypo',variant:'nope',role:'K'}})).status,400);
 let r=await call('/api/loop/start',{body:{scenario:'hypo',variant:'alone',role:'K'}});assert.equal(r.status,200);
 assert.deepEqual(r.j.variants.hypo.map(x=>x.id),Object.keys(VARIANTS.hypo),'the pages list the variants from the server');
 assert.equal(r.j.case.variant,'alone');assert.equal(r.j.case.patient.age,15);assert.equal(r.j.case.scene.at,'park');assert.equal(r.j.case.location,null,'nothing shared before the alarm');
 let m=(await call('/api/loop',{view:'M'})).j.case;assert.equal(m.location,null);assert.equal(m.at,'park');assert.deepEqual(m.route,DISTRICT.zrmRoutes.park);
 // The alarm: the place is shared now, fresh.
 const SE=r.j.demo.sensorEvery;now=T+12*SE;
 m=(await call('/api/loop',{view:'M'})).j.case;assert.equal(m.location.place,'park');assert.equal(m.location.fresh,true);assert.equal(m.location.ended,null);assert.match(m.location.source,/symulacja, bez GPS/);
 assert.match(m.location.who,/tylko ZRM i poradnia/);assert.deepEqual(m.demoFindings,demoFindingsOf({scenario:'hypo',variant:'alone'},'zrm'));
 let k=(await call('/api/loop',{view:'K'})).j.case;assert.equal(k.location.name,'Park na wzgórzu (alejka)');assert.deepEqual(k.circumstances,{cause:'insulin',glucagon:'none',adult:false,pump:false,flags:[],newOnset:false,adultPatient:false,setting:'outdoors'});
 assert.equal((await call('/api/loop',{view:'E'})).j.case.location,undefined,'the SOR does not get the place');
 const cv=(await call('/api/loop',{view:'C'})).j.case;assert.equal(cv.location,undefined);assert.match(cv.stageText,/Ratownicy znają miejsce/);
 for(const v of ['Q','Z','W','N'])assert.equal(JSON.stringify((await call('/api/loop',{view:v})).j.case??{}).includes('"location"'),false,v+' does not get the place');
 // The phone stops sending (the same link as the sensor): the last known place, shown as old, never as current.
 const s=st();s.sensor.gaps.push({from:now+1,to:null});sqlite.prepare('UPDATE loop SET state=? WHERE owner=?').run(JSON.stringify(s),'vr');
 now+=4*SE;m=(await call('/api/loop',{view:'M'})).j.case;assert.equal(m.location.fresh,false);assert.ok(m.location.at<now);assert.match(m.location.text,/ostatnie znane miejsce, nie bieżące/);
 const s2=st();s2.sensor.gaps.at(-1).to=now;sqlite.prepare('UPDATE loop SET state=? WHERE owner=?').run(JSON.stringify(s2),'vr');
 // The crew is on the scene: sharing ends.
 r=await call('/api/loop/step',{view:'M',body:{step:'scene',version:m.version,role:'M'}});assert.equal(r.status,200);
 m=(await call('/api/loop',{view:'M'})).j.case;assert.equal(m.location.fresh,false);assert.equal(m.location.ended,now);assert.match(m.location.text,/zakończone/);
 r=await call('/api/loop/step',{view:'M',body:{step:'zrmAssess',version:m.version,role:'M',findings:m.demoFindings}});assert.deepEqual(r.j.case.zrm.criteria.criteria.filter(x=>x.met).map(x=>x.id),['zrm-adult']);
 // The clinic's plan for this variant, once it holds the card: the glucagon no one could give and the missing adult.
 const sx=st();const kk={...sx,zrm:{...sx.zrm,decision:'transport',decided:now},sor:{...sx.sor,arrived:now,triaged:now,assessed:now,labs:{glucoseMgdl:38,neededAssistance:true},findings:demoFindingsOf(sx,'sor'),decision:'discharge',decided:now,discharged:now},
  msgs:[...sx.msgs,{id:'mx',kind:'discharge',from:'E',to:'K',sent:now-1,linkDown:false,read:now,accepted:now,attempt:1}],owner:'K',version:sx.version+1};
 sqlite.prepare('UPDATE loop SET state=? WHERE owner=?').run(JSON.stringify(kk),'vr');
 k=(await call('/api/loop',{view:'K'})).j;assert.deepEqual(k.case.clinic.plan.recs.filter(x=>x.isNew).map(x=>x.id),['ep-hypo3','ep-glucagon','ep-alone']);assert.doesNotMatch(JSON.stringify(k.case.clinic),DOSE);
 const tr=k.case.net.mine.find(t=>t.kind==='training');if(tr)assert.match(tr.text,/wyjścia bez dorosłego/);
 // The older person: the clinic's name changes, no "children" there; the DKA variant with a pump: no place shared.
 r=await call('/api/loop/start',{body:{scenario:'hypo',variant:'senior',role:'K'}});assert.equal(r.j.sites.K,'Poradnia diabetologiczna (fikcyjna)');assert.equal(r.j.case.patient.age,74);
 r=await call('/api/loop/start',{body:{scenario:'dka',variant:'pump',role:'K'}});now+=40*SE;k=(await call('/api/loop',{view:'K'})).j;
 assert.equal(k.case.location,null,'ketoacidosis: the parents drive, nothing shared');assert.equal(k.case.circumstances.pump,true);assert.equal(k.sites.K,'Poradnia diabetologiczna dla dzieci (fikcyjna)');
 assert.match(k.case.patient.story,/zestaw infuzyjny/i);

 // Signal lost after the alarm (CGM variant): readings stop, the place shared turns old; the detection stays.
 r=await call('/api/loop/start',{body:{scenario:'hypo',variant:'cgm',role:'K'}});const t0=now;now=t0+15*SE;k=(await call('/api/loop',{view:'K'})).j.case;
 assert.ok(k.sensor.detected,'the alarm came before the signal was lost');assert.equal(k.sensor.readings.at(-1).i,11);assert.equal(k.sensor.stale,true);assert.equal(k.location.fresh,false);
 // The camp: the road does not serve, the helicopter comes, the phone is out of range.
 r=await call('/api/loop/start',{body:{scenario:'hypo',variant:'camp',role:'K'}});now+=15*SE;m=(await call('/api/loop',{view:'M'})).j.case;
 assert.match(m.arrival.blocked,/Karetka nie dojedzie/);assert.match(m.by,/Śmigłowiec LPR/);assert.equal(m.at,'oboz');assert.deepEqual(m.route,DISTRICT.zrmRoutes.oboz);
 // The other hospital: the SOR of the case is the other one, the crew drives there.
 r=await call('/api/loop/start',{body:{scenario:'hypo',variant:'redirect',role:'K'}});assert.equal(r.j.sites.E,'SOR, Szpital Rejonowy (fikcyjny)');assert.equal(r.j.case.scene.dest,'sor2');
 m=(await call('/api/loop',{view:'M'})).j.case;assert.equal(m.destination,'SOR, Szpital Rejonowy (fikcyjny)');assert.equal(m.dest,'sor2');assert.deepEqual(m.route,DISTRICT.zrmRoutes['szkola>sor2']);
 // A new diagnosis: no sensor, no CGM report, no card to ask for; the SOR triages without clinic data; the plan cites no source for what follows.
 r=await call('/api/loop/start',{body:{scenario:'dka',variant:'newOnset',role:'K'}});k=r.j.case;assert.equal(k.clinic.metrics,null);assert.deepEqual(k.sensor.readings,[]);assert.deepEqual(k.clinic.plan.recs,[]);
 assert.match(k.clinic.plan.basis,/nie jest jeszcze w poradni/);assert.match((await call('/api/loop',{view:'C'})).j.case.stageText,/Rodzice jadą z Tobą/);
 let ev=(await call('/api/loop',{view:'E'})).j.case;r=await call('/api/loop/step',{view:'E',body:{step:'arrive',version:ev.version,role:'E'}});assert.equal(r.status,200);
 assert.equal(r.j.case.msgs.length,0,'no request to any clinic');assert.deepEqual(r.j.case.next,['triage']);
 r=await call('/api/loop/step',{view:'E',body:{step:'triage',version:r.j.case.version,role:'E'}});assert.equal(r.j.case.sor.triageWithClinicData,false);
 assert.match(st().log.at(-1).what,/bez rozpoznanej cukrzycy/);
}finally{Date.now=real;}
console.log('PASS: variants: places and routes on the map, old cases default, each demo variant leads its own way (stay at night, transport alone, admission of an older person), clinic points with sources and no dose; location simulated from the alarm to the crew, old while the phone is silent, only crew and clinic, no browser GPS');
