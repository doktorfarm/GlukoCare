// Step-by-step pathway (lib/pathway.mjs, page lib/pathway-page.mjs, worker /sciezka): the decision tree behind the variants.
// The tree is whole (every choice leads to a step, every step reaches an ending), each variant walks from the first minute
// to an ending without a blocked choice, the variants differ (start, branches, endings, returns), a finding blocks what it
// must (the crew cannot leave a child without an adult, the SOR cannot discharge during ketoacidosis), times come from the
// sources where there is one, nothing doses, and the page walks exactly what the module walks.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {TREES,PATHS,FLAGS,SOURCES,REAL,PHASES,ROLES,DISPOSITIONS,DISPOSITION_ORDER,ENDINGS,DISCLAIMER,PATH_OF_VARIANT,choicesAt,walk,fmtRange} from '../lib/pathway.mjs';
import {PATHWAY_PAGE,PATHWAY_SCRIPT_MARK} from '../lib/pathway-page.mjs';
import {VARIANTS} from '../lib/care-loop.mjs';
import {siteNav,NAV_WORKER,NAV_PAGES} from '../lib/site-nav.mjs';
import worker from '../worker/index.js';

const W=(p,keys=p.keys)=>walk(TREES[p.scenario],p.start,keys,FLAGS,DISPOSITION_ORDER);
const path=id=>PATHS.find(p=>p.id===id);
const DOSE=/dawk(?!ek)|\bj\.\s|jednost(ek|ki) insuliny|bolus|\d+\s?(mg|µg|ml|g)\b(?!\/dl)|\bml\/kg|\bmg\/kg/i;

// 1. The tree is whole: unique keys, known phases, roles and sources; every choice leads to a step; every step reaches an end.
for(const [sc,tree] of Object.entries(TREES)){
 const steps=tree.steps;
 for(const s of Object.values(steps)){
  assert.ok(PHASES.some(p=>p.id===s.phase),s.id+' phase');assert.ok(Object.hasOwn(ROLES,s.who),s.id+' who');
  assert.ok(s.do.length>0&&s.title,s.id+' says what to do');
  for(const id of s.src)assert.ok(Object.hasOwn(SOURCES,id),s.id+' source '+id);for(const id of s.real||[])assert.ok(Object.hasOwn(REAL,id),s.id+' real '+id);
  assert.ok(s.dur===null||(s.dur.length===2&&s.dur[0]<=s.dur[1]&&s.dur[0]>=0),s.id+' duration');
  if(s.end){assert.ok(Object.hasOwn(ENDINGS,s.end));assert.equal(s.choices.length,0);}else assert.ok(s.choices.length>0,s.id+' has choices');
  if(s.disp)assert.ok(Object.hasOwn(DISPOSITIONS,s.disp));
  assert.equal(new Set(s.choices.map(c=>c.k)).size,s.choices.length,s.id+' unique keys');
  for(const c of s.choices){assert.ok(steps[c.to],s.id+' → '+c.to);for(const f of [...(c.set||[]),...(c.block||[])])assert.ok(Object.hasOwn(FLAGS,f),s.id+' flag '+f);
   if(c.time)assert.ok(c.time[0]<=c.time[1]&&c.time[0]>=0,s.id+'/'+c.k+' time');if(c.time===null)assert.ok(c.timeNote,'an unknown time says why');
   for(const id of c.timeSrc||[])assert.ok(Object.hasOwn(SOURCES,id));
   if(c.back)assert.ok(PHASES.findIndex(p=>p.id===steps[c.to].phase)<=PHASES.findIndex(p=>p.id===s.phase),s.id+'/'+c.k+' a return goes back, not forward');}
 }
 // Every step can be reached from a start, and from every step an ending can be reached.
 const reach=new Set(tree.starts),todo=[...tree.starts];while(todo.length){for(const c of steps[todo.pop()].choices)if(!reach.has(c.to)){reach.add(c.to);todo.push(c.to);}}
 assert.deepEqual([...reach].sort(),Object.keys(steps).sort(),sc+': every step reachable');
 const ends=new Set(Object.values(steps).filter(s=>s.end).map(s=>s.id));let grew=true;
 while(grew){grew=false;for(const s of Object.values(steps))if(!ends.has(s.id)&&s.choices.some(c=>ends.has(c.to))){ends.add(s.id);grew=true;}}
 assert.equal(ends.size,Object.keys(steps).length,sc+': an ending reachable from every step');
}
for(const f of Object.values(FLAGS))for(const id of f.src)assert.ok(Object.hasOwn(SOURCES,id));

// 2. Every variant walks from its start to an ending, with no blocked or unknown choice on the way.
assert.ok(PATHS.length>=20,'twenty and more whole variants');assert.equal(new Set(PATHS.map(p=>p.id)).size,PATHS.length);
const runs=Object.fromEntries(PATHS.map(p=>[p.id,W(p)]));
for(const p of PATHS){const r=runs[p.id];assert.equal(r.error,null,p.id+': '+r.error);assert.ok(r.end,p.id+' ends');assert.equal(r.steps.length,p.keys.length+1,p.id+' uses every key');}

// 3. The variants differ: the starts of each scenario (a child at home or away, an adult alone or with a carer, a plane), every disposition and both endings, returns, and no two alike.
assert.deepEqual([...new Set(PATHS.filter(p=>p.scenario==='hypo').map(p=>p.start))].sort(),['a-alarm','a-carer','f-plane','h-alarm','h-scene']);
assert.deepEqual([...new Set(PATHS.filter(p=>p.scenario==='dka').map(p=>p.start))].sort(),['d-new','d-start']);
assert.deepEqual([...new Set(Object.values(runs).map(r=>r.disp))].sort(),[...DISPOSITION_ORDER].sort(),'every way a case ends up is shown');
assert.deepEqual([...new Set(Object.values(runs).map(r=>r.end))].sort(),['closed','open']);
const stays=Object.values(runs).filter(r=>r.disp==='home').length;assert.ok(stays<=PATHS.length/4,'"stays at home" is not the usual ending ('+stays+')');
assert.ok(Object.values(runs).filter(r=>r.returns>0).length>=4,'several variants go back to an earlier step');
const sig=r=>r.steps.map(s=>s.id+':'+(s.choice?.k||'')).join('>');assert.equal(new Set(Object.values(runs).map(sig)).size,PATHS.length,'no two variants are the same walk');
const firstFork=p=>runs[p.id].steps.findIndex(s=>s.id==='h-glucagon');
assert.ok(PATHS.filter(p=>p.scenario==='hypo').some(p=>firstFork(p)<0),'some hypoglycaemia variants never reach the glucagon question (alarm, resuscitation)');

// 4. The branches the user asked for, from the first minute.
// Expired glucagon: back to searching; a kit from the city works; a closed point means waiting for the crew.
{const r=runs['po-terminie-apteka'];assert.ok(r.steps.some(s=>s.id==='h-expired'));assert.ok(r.steps.find(s=>s.id==='h-city').back,'from the expired kit back to searching');
 assert.ok(r.steps.some(s=>s.id==='h-give'),'the kit from the city is given');
 const z=runs['po-terminie-zamkniete'];assert.ok(!z.steps.some(s=>s.id==='h-give'),'no glucagon given at all');assert.equal(z.disp,'admit');}
// No contact with the family: the crew cannot leave the child, the SOR cannot discharge, and the case stays open.
{const p=path('brak-kontaktu-rodzina'),r=runs[p.id];assert.deepEqual(r.flags,['noAdult','noGuardian']);assert.equal(r.end,'open');
 const atZrm=r.steps.find(s=>s.id==='h-zrm'),zc=choicesAt(TREES.hypo,'h-zrm',atZrm.flags,FLAGS).find(c=>c.k==='zostaje');
 assert.ok(zc.blocked);assert.match(zc.reasons.map(x=>x.text).join(),/nie ma dorosłego/);
 const atSor=r.steps.find(s=>s.id==='h-decide'),dc=choicesAt(TREES.hypo,'h-decide',atSor.flags,FLAGS).find(c=>c.k==='wypis');
 assert.ok(dc.blocked);assert.match(dc.reasons.map(x=>x.text).join(),/nie ma komu przekazać/);
 const bad=[...p.keys];bad[bad.indexOf('przyjecie')]='wypis';const e=W(p,bad);assert.match(e.error,/niemożliwy \(nie ma komu przekazać/,'the walk refuses a blocked choice');
 // On the ward too: no discharge without someone to take the child; the case ends open with the ward leading.
 const atWard=r.steps.find(s=>s.id==='h-diab'),wc=choicesAt(TREES.hypo,'h-diab',atWard.flags,FLAGS);
 assert.ok(wc.find(c=>c.k==='wypis').blocked,'the ward cannot discharge either');assert.equal(r.steps.at(-2).choice.k,'brak-rodziny');assert.ok(!r.steps.some(s=>s.id==='h-out'),'no discharge on the way');
 assert.ok(!choicesAt(TREES.hypo,'h-diab',[],FLAGS).some(c=>c.k==='brak-rodziny'),'"stays without family" is offered only when nobody was reached');}
// Lost contact: no data is not an improvement; the crew goes to the last known place and cannot leave a child alone.
{const r=runs['utrata-sygnalu'];assert.equal(r.steps[1].id,'h-lost');assert.match(TREES.hypo.steps['h-lost'].do.join(' '),/nie zakłada, że glikemia wróciła/);assert.ok(r.flags.includes('noAdult'));}
// Recurrence at night: back to the very first step, and then the crew may no longer leave the child at home.
{const r=runs['nawrot-w-nocy'];const i=r.steps.findIndex(s=>s.back);assert.equal(r.steps[i].id,'h-scene');assert.ok(r.steps[i].revisit);
 const second=r.steps.filter(s=>s.id==='h-zrm')[1];assert.ok(choicesAt(TREES.hypo,'h-zrm',second.flags,FLAGS).find(c=>c.k==='zostaje').blocked);assert.equal(r.disp,'admit');}
// No signal: back to the call, then on.
{const r=runs['brak-zasiegu-oboz'];assert.equal(r.steps[2].id,'h-nosignal');assert.equal(r.steps[3].id,'h-call');assert.ok(r.steps[3].back);assert.ok(r.unknown,'the helicopter time is unknown, not guessed');}
// Ketoacidosis: discharge is shown and blocked; severe goes to the PICU; a new diagnosis is admitted even when better.
{const r=runs['kwasica-oddzial'];const at=r.steps.find(s=>s.id==='d-dka');const w=choicesAt(TREES.dka,'d-dka',at.flags,FLAGS).find(c=>c.k==='wypis');
 assert.ok(w.blocked);assert.match(w.reasons[0].text,/kwasica ketonowa wymaga leczenia dożylnego/);assert.deepEqual(w.reasons[0].src,['ispadDka','bjaDka']);
 assert.equal(runs['kwasica-ciezka'].disp,'picu');assert.equal(runs['obrzek-mozgu'].disp,'picu');
 const n=runs['nowe-rozpoznanie'],nd=n.steps.find(s=>s.id==='d-decide');assert.ok(choicesAt(TREES.dka,'d-decide',nd.flags,FLAGS).find(c=>c.k==='wypis').blocked);
 assert.equal(runs['ketoza-wypis-brak-kontaktu'].disp,'discharge');assert.equal(runs['ketoza-wypis-brak-kontaktu'].end,'open');
 assert.ok(runs.pompa.steps.find(s=>s.id==='d-start'&&s.back),'after the pump change, the assessment starts again');}
// The crew may leave a child only when nothing rules it out; one variant shows that, others show each reason.
{assert.equal(runs['szkola-dom'].disp,'home');for(const id of ['po-wf-wymioty','sama-w-parku','drgawki-pomylka','uraz-brak-reakcji']){
 const r=runs[id],z=r.steps.find(s=>s.id==='h-zrm');assert.ok(choicesAt(TREES.hypo,'h-zrm',z.flags,FLAGS).find(c=>c.k==='zostaje').blocked,id);}}

// 4b. Who leads the case: it passes only when the next team confirms, every hand-over is recorded, and the hospital
// stay ends with a discharge letter to the clinic (no jump from a ward straight to the clinic's own step).
for(const p of PATHS){const r=runs[p.id],ids=r.steps.map(s=>s.id);
 for(let i=1;i<r.steps.length;i++){const s=r.steps[i],prev=r.steps[i-1];
  if(s.owner==='SOR'&&prev.owner==='ZRM')assert.match(prev.id,/-handover$/,p.id+': the SOR leads only after the hand-over');
  if(/Diabetologia|Pediatria|Neurologia|OIT/.test(s.owner)&&prev.owner==='SOR')assert.match(prev.id,/consult|transfer|triage|edema/,p.id+': a ward leads only after the SOR arranged it');
  if(s.owner==='Poradnia'&&/Diabetologia|Pediatria|Neurologia/.test(prev.owner))assert.match(r.steps[i-1].id,/-out$/,p.id+': the ward discharges to the clinic');}
 assert.equal(r.handovers.length,new Set(r.steps.map((s,i)=>i&&s.owner!==r.steps[i-1].owner?i:null).filter(x=>x!==null)).size,p.id+': every change of lead is a hand-over');
 if(ids.includes('h-zrm')&&ids.includes('h-triage'))assert.ok(r.handovers.some(h=>h.from==='ZRM'&&h.to==='SOR'),p.id);
 if(r.disp==='admit'||r.disp==='picu')assert.ok(ids.some(id=>/-(diab|ward|neuroward)$/.test(id)),p.id+' reaches a ward');
 // A child nobody of the family can take home stays on the ward: the ward still leads and the case stays open.
 if(r.steps.some(s=>s.choice&&s.choice.k==='brak-rodziny')){assert.match(r.owner,/Diabetologia|Pediatria/,p.id+': the ward leads while nobody can take the child');assert.equal(r.end,'open',p.id);}
 else assert.equal(r.owner,'Poradnia',p.id+': the clinic leads at the end');}
assert.deepEqual(runs['kwasica-ciezka'].handovers.map(h=>h.to),['ZRM','SOR','OIT dziecięcy','Diabetologia dziecięca','Poradnia'],'PICU, then diabetology, then the clinic');
// Guidelines the owner sent (MP Interna 2026, ERC 2025 BLS): the hyperosmolar state is not sent home; the unconscious
// person is reported to 112 at once and breathing is judged while the call connects; adult and child sources that differ say so.
{const r=runs['hiperosmolalny'],at=r.steps.find(s=>s.id==='d-hhs');const w=choicesAt(TREES.dka,'d-hhs',at.flags,FLAGS).find(c=>c.k==='wypis');
 assert.ok(w.blocked);assert.match(w.reasons.map(x=>x.text).join(),/hiperosmolalny/);assert.deepEqual(w.reasons.find(x=>/hiperosmolalny/.test(x.text)).src,['mpHhs','ispadDka']);
 assert.equal(r.disp,'admit');assert.deepEqual(r.handovers.map(h=>h.to),['SOR','Diabetologia dziecięca','Poradnia'],'parents bring the teenager; SOR, ward, clinic');
 const scene=TREES.hypo.steps['h-scene'];assert.ok(scene.src.includes('ercBls'));assert.match(scene.do.join(' '),/od razu dzwoń pod 112.*nie dłużej niż 10 sekund/i);
 assert.ok(TREES.hypo.steps['h-nosignal'].src.length>0,'losing the line now rests on ERC 2025');
 assert.match(TREES.dka.steps['d-triage'].note,/7,1.*7,0/,'child and adult severity thresholds are both named');
 assert.match(TREES.hypo.steps['h-zrm'].note,/Źródła się różnią/,'the adult and child sources on staying home disagree, and the page says so');
 assert.match(FLAGS.longInsulin.text,/16–20 godzin/);
 assert.ok(TREES.hypo.steps['h-cpr'].src.includes('ercEpals'));assert.match(TREES.hypo.steps['h-cpr'].do.join(' '),/5 oddechów.*15 uciśnięć na 2/);
 assert.match(TREES.hypo.steps['h-scene'].do.join(' '),/nie ma urazu: pozycja bezpieczna/,'no recovery position after a fall (ERC first aid)');
 assert.match(TREES.hypo.steps['h-zrm'].do[0],/ABCDE.*glikemia/);
 for(const id of ['mpHypo','mpDka','mpHhs','ercBls','ercFirstAid','ercEpals'])assert.ok(SOURCES[id]&&SOURCES[id].checked==='2026-12-17',id);}
assert.deepEqual(runs['po-terminie-zamkniete'].handovers.map(h=>h.to),['ZRM','SOR','Pediatria','Diabetologia dziecięca','Poradnia'],'paediatrics while diabetology is full, then diabetology');
assert.ok(runs['nawrot-w-nocy'].steps.some(s=>s.id==='h-handover'&&s.choice?.k==='czeka'),'the SOR is full: the crew keeps the patient meanwhile');
{const h=TREES.hypo.steps['h-handover'];assert.match(h.do.join(' '),/Do chwili, gdy SOR potwierdzi przyjęcie, za pacjenta odpowiada ZRM/);assert.equal(h.owner,undefined,'the hand-over step itself does not move the lead');}

// 5. Times: the crew's drive and the SOR categories come from their sources; totals add up; marks are in order.
{const w=TREES.hypo.steps['h-wait'].choices;assert.deepEqual(w.find(c=>c.k==='miasto').time,[8,15]);assert.deepEqual(w.find(c=>c.k==='poza').time,[15,20]);assert.equal(w.find(c=>c.k==='lpr').time,null);
 for(const c of w.filter(c=>c.time))assert.deepEqual(c.timeSrc,['prm24']);assert.match(SOURCES.prm24.says,/mediana do 8 minut, maksymalnie 15/);
 const t=TREES.hypo.steps['h-triage'].choices;assert.deepEqual(t.map(c=>c.time),[[0,0],[0,10],[0,60]]);assert.match(SOURCES.sorTriage.says,/pomarańczowy: do 10 minut; żółty: do 60/);}
{const r=runs['po-wf-wymioty'];const m=Object.fromEntries(r.marks.map(x=>[x.label,x.at]));
 assert.deepEqual(m['Zgłoszenie 112'],[0,2]);assert.ok(m['ZRM przy pacjencie'][0]>=8+1,'the crew comes after the call and the drive');
 assert.ok(m['Lekarz SOR przy pacjencie'][0]>m['ZRM przy pacjencie'][0]);
 for(let i=1;i<r.steps.length;i++)assert.ok(r.steps[i].from[0]>=r.steps[i-1].from[0]&&r.steps[i].from[1]>=r.steps[i-1].from[1],'time never goes back');
 assert.ok(r.total[0]<=r.total[1]);}
assert.equal(fmtRange([8,15]),'8–15 min');assert.equal(fmtRange([120,360]),'2–6 h');assert.equal(fmtRange([1440,4320]),'1–3 dni');assert.equal(fmtRange([0,0]),'0 min');assert.equal(fmtRange(null),'czas nieznany');

// 6. Boundaries: no dose, no fluid volume, no order; the disclaimer; sources honest about what was read.
const text=JSON.stringify([TREES,FLAGS,SOURCES,REAL]);assert.doesNotMatch(text,DOSE,'no dose anywhere in the tree');
assert.match(text,/system nie podaje dawek/);assert.match(DISCLAIMER,/nie jest porada medyczna.*112/);
assert.equal(SOURCES.erc.certainty,'M','the first-aid chapter was not read and is marked so');assert.match(SOURCES.erc.says,/nie udało się przeczytać/);
assert.match(TREES.hypo.steps['h-zrm'].note,/dla dzieci nie ma zwalidowanych kryteriów/);assert.match(TREES.hypo.steps['h-clinic'].do.join(' '),/nie jest dowodem udzielenia pomocy/);
assert.match(TREES.hypo.steps['h-expired'].note,/system nie rozstrzyga/);
for(const s of Object.values(SOURCES))assert.match(s.checked,/^\d{4}-\d{2}-\d{2}$/);

// 7. Variants of the case link to their pathway; every link names a real path of the right scenario.
for(const sc of ['hypo','dka'])for(const [v,id] of Object.entries(PATH_OF_VARIANT[sc])){assert.ok(Object.hasOwn(VARIANTS[sc],v),sc+'/'+v);assert.equal(path(id).scenario,sc);}
assert.equal(PATH_OF_VARIANT.hypo.wf,'po-wf-wymioty');assert.equal(PATH_OF_VARIANT.dka.newOnset,'nowe-rozpoznanie');
assert.ok(Object.keys(PATH_OF_VARIANT.hypo).length>=8);

// 8. The page walks exactly what the module walks, holds the disclaimer and asks nothing of the network.
const script=PATHWAY_PAGE.split(PATHWAY_SCRIPT_MARK)[1].split('(function(){')[0];
const ctx=vm.createContext({});vm.runInContext(script,ctx);
for(const p of PATHS)assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('walk(TREES['+JSON.stringify(p.scenario)+'],'+JSON.stringify(p.start)+','+JSON.stringify(p.keys)+',FLAGS,DISPOSITION_ORDER)',ctx))),JSON.parse(JSON.stringify(runs[p.id])),p.id);
assert.doesNotMatch(PATHWAY_PAGE,/fetch\(|XMLHttpRequest|geolocation|navigator\.(geo|send)/,'no network, no GPS');
assert.match(PATHWAY_PAGE,/id="disclaimer"><b>Uwaga:<\/b> Demo edukacyjne/);

// 9. The worker serves it with a CSP that allows no connection; the top bar links to it in both builds; the case carries its path.
const r=await worker.fetch(new Request('https://x.test/sciezka',{headers:{'oai-authenticated-user-id':'path'}}),{});
assert.equal(r.status,200);const csp=r.headers.get('Content-Security-Policy');assert.match(csp,/default-src 'none'/);assert.doesNotMatch(csp,/connect-src/);
const html=await r.text();assert.match(html,/<h1>Ścieżka postępowania krok po kroku<\/h1>/);assert.match(html,/id="navPath" href="\/sciezka" aria-current="page"/);
assert.equal((await worker.fetch(new Request('https://x.test/sciezka',{method:'POST',headers:{'oai-authenticated-user-id':'path'}}),{})).status,405);
assert.match(siteNav(NAV_PAGES,'start'),/id="navPath" href="sciezka.html"/);assert.match(siteNav(NAV_WORKER,'path'),/summary data-here="1"/);
console.log('PASS: step-by-step pathway: whole tree, '+PATHS.length+' variants from the first minute to an ending, returns, blocked choices with reasons, sourced times, no dose, page = module, route and nav');
