// Every variant tells one story everywhere: the dashboards (lib/care-loop.mjs VARIANTS with lib/ebm.mjs), the step-by-step
// pathway (lib/pathway.mjs) and the clinic's points must agree on who the patient is, where it happens, what happened with
// the glucagon and how the case ends. An older adult at home is never sent to a school; a camp is not a PE lesson; the
// crew's and the SOR's criteria on the dashboards and the choices the pathway blocks point the same way.
// The two keep separate code (the dashboards decide from recorded findings, the pathway from choices); this test is what
// keeps them from drifting apart. Demo on fictional data; no dose anywhere.
import assert from 'node:assert/strict';
import {VARIANTS,TEAMS,TASK_TEXT,contextOfCase,demoFindingsOf,patientOf,yearsPl,newCase,DEMO_LABS} from '../lib/care-loop.mjs';
import {zrmCriteria,sorCriteria,contextRecommendations,episodeRecommendations,classifyHypo,classifyDka} from '../lib/ebm.mjs';
import {TREES,PATHS,PATH_OF_VARIANT,FLAGS,DISPOSITION_ORDER,walk} from '../lib/pathway.mjs';
import {wordProblems,ADULT_WORDS,BAD_AGE} from './variant-words.mjs';

const T=1797000000000;
const problems=[];

// 1. Polish ages and the word lists themselves.
assert.deepEqual([1,2,4,5,9,11,12,14,15,21,22,24,25,74,81,112].map(yearsPl),['1 rok','2 lata','4 lata','5 lat','9 lat','11 lat','12 lat','14 lat','15 lat','21 lat','22 lata','24 lata','25 lat','74 lata','81 lat','112 lat']);
assert.ok(BAD_AGE.test('Osoba, 74 lat')&&!BAD_AGE.test('Osoba, 74 lata')&&!BAD_AGE.test('Osoba, 12 lat')&&!BAD_AGE.test('Osoba, 14 lat'));
assert.ok(ADULT_WORDS.test('Ustal z rodziną i szkołą')&&ADULT_WORDS.test('dziecko zostało')&&!ADULT_WORDS.test('Ustal z pacjentem, rodziną i opiekunami'));
assert.equal(wordProblems('hypo','senior','Droga sprawy: szkoła we Wrzeszczu').length,1,'the bug the owner saw is caught');

// The crew's and the SOR's criteria on the dashboards, and the pathway's findings that stand for the same thing.
const ZRM_FLAG={'zrm-oral':['vomit','oralUnsafe','noFluids'],'zrm-seizure':['seizure'],'zrm-injury':['injury'],'zrm-adult':['noAdult']};
const SOR_FLAG={'sor-home':['noCareHome','noGuardian'],'sor-conscious':['neuro'],'sor-recurrence':['recurrence'],'sor-oral':['noFluids']};
const ADMIT=new Set(['admit','transfer','picu']);

for(const [sc,vs] of Object.entries(VARIANTS))for(const [id,v] of Object.entries(vs)){
  const tag=sc+':'+id,cx=contextOfCase({scenario:sc,variant:id}),texts=[];
  // 2. Every variant has a whole pathway that walks to an end.
  const pid=PATH_OF_VARIANT[sc][id];assert.ok(pid,tag+': has a step-by-step pathway');
  const p=PATHS.find(x=>x.id===pid),tree=TREES[sc],r=walk(tree,p.start,p.keys,FLAGS,DISPOSITION_ORDER);
  assert.equal(r.error,null,tag+': '+r.error);assert.ok(r.end,tag+': the pathway ends');
  const at=sid=>r.steps.find(s=>s.id===sid),chose=(sid,k)=>{const s=at(sid);return !!(s&&s.choice&&s.choice.k===k);};
  // 3. The crew: the dashboards' criteria and the pathway's choice point the same way; each criterion met is a finding
  // there that rules out staying.
  if(sc==='hypo'){
    const zc=zrmCriteria(demoFindingsOf({scenario:sc,variant:id},'zrm'),{adultPatient:!!v.adultPatient});
    assert.equal(chose('h-zrm','zostaje'),zc.pointsTo==='stay',tag+': crew decision on the dashboard ('+zc.pointsTo+') and on the pathway');
    const zi=r.steps.findIndex(s=>s.id==='h-zrm');assert.ok(zi>=0,tag+': the crew comes');
    const zs={flags:(r.steps[zi+1]||r.steps[zi]).flags};// what the crew found, once it has assessed
    for(const c of zc.criteria.filter(x=>x.met))if(ZRM_FLAG[c.id])assert.ok(ZRM_FLAG[c.id].some(f=>zs.flags.includes(f)),tag+': '+c.id+' is a finding on the pathway');
    // The glucagon: given before the crew on both, or on neither.
    const given=r.steps.some(s=>s.id==='h-give'||s.id==='f-plane');
    assert.equal(given,v.glucagon==='given',tag+': glucagon given ('+v.glucagon+') on the pathway too');
    if(v.adult===false)assert.ok(zs.flags.includes('noAdult'),tag+': nobody stays with the patient on the pathway too');
    // 4. The SOR, when the patient gets there.
    if(zc.pointsTo==='transport'){
      const sc2=sorCriteria('hypo',demoFindingsOf({scenario:sc,variant:id},'sor'));const dec=at('h-decide');
      assert.equal(ADMIT.has(r.disp),sc2.pointsTo==='admit',tag+': SOR decision on the dashboard ('+sc2.pointsTo+') and on the pathway ('+r.disp+')');
      for(const c of sc2.criteria.filter(x=>x.met))if(SOR_FLAG[c.id])assert.ok(dec&&SOR_FLAG[c.id].some(f=>dec.flags.includes(f)),tag+': '+c.id+' is a finding at the SOR decision');
    }else assert.equal(r.disp,'home',tag+': stays at home on both');
  }else{
    const cl=classifyDka(DEMO_LABS.dka);assert.ok(cl.dka);assert.ok(ADMIT.has(r.disp),tag+': ketoacidosis in the demo labs, admitted on the pathway too');
  }
  // 5. The words: the variant itself, the pathway it links to, the clinic's points and the carers' task.
  texts.push(v.label,v.story,v.training??'',v.onway??'',v.arrival??'',v.by??'');
  for(const s of r.steps){const st=tree.steps[s.id];texts.push(st.title,...st.do,s.choice?s.choice.label:'');}
  const ctx={cause:v.cause,glucagon:sc==='hypo'?v.glucagon:null,adult:sc==='hypo'?v.adult:undefined,adultPatient:!!v.adultPatient,setting:cx.setting,pump:!!v.pump,flags:v.flags??[],newOnset:!!v.newOnset};
  const recs=[...(sc==='hypo'?episodeRecommendations(classifyHypo(DEMO_LABS.hypo),{adultPatient:!!v.adultPatient}):[]),...contextRecommendations(ctx)];
  for(const x of recs)texts.push(x.finding,x.consider);
  const team=TEAMS.find(t=>t.id===cx.teams[0]);texts.push(team.name,v.training??TASK_TEXT.training[sc]);
  if(cx.adult)assert.deepEqual(cx.teams,['zespol-dom'],tag+': no school team for an adult, not even on escalation');
  if(cx.setting==='school')assert.equal(cx.teams[0],'zespol-szkola',tag+': the school team first at school');
  const k=newCase('c-'+id,sc,T,id);texts.push(k.log[0].what);assert.ok(k.log[0].what.includes(yearsPl(patientOf(k).age)),tag+': age in words in the log');
  for(const x of wordProblems(sc,id,texts.join('\n')))problems.push(tag+' · '+x.rule+' · '+x.line);
}
// 6. The criteria never read "Brak dorosłego…: nie" while the criterion is met.
for(const c of [...zrmCriteria(demoFindingsOf({scenario:'hypo',variant:'senior'},'zrm'),{adultPatient:true}).criteria,...sorCriteria('hypo',demoFindingsOf({scenario:'hypo',variant:'senior'},'sor')).criteria])
  if(/^Brak/.test(c.text))assert.doesNotMatch(c.value,/^(tak|nie)$/,c.id+': a bare yes/no after a "Brak…" criterion reads backwards');
assert.deepEqual(problems,[],'words that do not fit the variant:\n'+problems.join('\n'));
console.log('PASS: every variant has a pathway that agrees with the dashboards (crew, SOR, glucagon, adult), fits words to the patient and place, ages in Polish, criteria read the right way');
