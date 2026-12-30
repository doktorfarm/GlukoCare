// POZ (primary care: family doctor, nurse, school nurse, night care) and the diabetes clinic (poradnia diabetologiczna) are
// two different places. This test keeps them apart in names and in the algorithm:
// - a view name means one place: "poz"/"punkt" is primary care (Q), "poradnia" is the clinic (K); the old "przychodnia"
//   stays an alias of the clinic only so old links keep working, and no sign-in level uses it any more;
// - after the SOR the follow-up visit is in the diabetes clinic on the dashboards and in the step-by-step pathway alike;
//   primary care gets information, it does not take the lead.
// Demo on fictional data; no dose anywhere.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FOLLOW_UP,TASK_TEXT,TASK_TITLES,SYSTEMS,CLINIC_HOURS,newCase,act} from '../lib/care-loop.mjs';
import {TREES} from '../lib/pathway.mjs';
import {LOGIN_LEVELS} from '../lib/login.mjs';
import {PLACES,KIND_NAMES} from '../lib/zrm.mjs';
import {TWO_SYSTEMS_PAGE} from '../lib/two-systems.mjs';

// 1. View names. The worker's table is read from its source (it is not exported).
const src=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8');
const m=/const VIEW_CODES=(\{[^}]*\})/.exec(src);assert.ok(m,'VIEW_CODES found in worker/index.js');
const codes=Function('return '+m[1])();
assert.equal(codes.poz,'Q');assert.equal(codes.punkt,'Q');assert.equal(codes.poradnia,'K');
assert.equal(codes.przychodnia,'K','old links to the clinic keep working');
const only=/var ONLY=(\(\{[^}]*\}\))/.exec(TWO_SYSTEMS_PAGE);assert.ok(only,'?system= table found');
const sys=Function('return '+only[1])();
assert.equal(sys.poz,'Q');assert.equal(sys.punkt,'Q');assert.equal(sys.poradnia,'K');assert.equal(sys.przychodnia,'K');
assert.equal(SYSTEMS.K,'Poradnia');assert.equal(SYSTEMS.Q,'Punkt POZ');

// 2. Sign-in: one level per place, the word "przychodnia" alone names neither.
const ids=LOGIN_LEVELS.map(l=>l.id);assert.equal(new Set(ids).size,ids.length);
assert.ok(!ids.includes('przychodnia'),'no sign-in level called "przychodnia"');
const poz=LOGIN_LEVELS.find(l=>l.id==='poz'),clinic=LOGIN_LEVELS.find(l=>l.id==='poradnia');
assert.match(poz.name,/^POZ/);assert.match(clinic.name,/^Poradnia diabetologiczna/);
for(const e of poz.entries)assert.equal(sys[new URL(e.worker,'https://x').searchParams.get('system')],'Q',e.worker);
for(const e of clinic.entries.filter(e=>e.worker.includes('system=')))assert.equal(sys[new URL(e.worker,'https://x').searchParams.get('system')],'K',e.worker);
assert.ok(poz.not.some(s=>/prowadzenia cukrzycy/.test(s)),'POZ does not lead the diabetes care in the demo');
assert.doesNotMatch(clinic.short,/odczyt/,'the clinic does not watch live readings');
assert.doesNotMatch(LOGIN_LEVELS.map(l=>l.name+' '+l.short).join(' '),/Przychodnia/,'no bare "Przychodnia" on the sign-in page');

// 3. The fictional town calls a primary-care point POZ.
for(const c of PLACES.filter(c=>c.kind==='poz'))assert.match(c.name,/^POZ /,c.id);
assert.match(KIND_NAMES.poz,/POZ/);

// 4. Follow-up after the SOR: in the clinic on the dashboards...
for(const sc of ['hypo','dka'])assert.match(FOLLOW_UP[sc],/^Wizyta kontrolna w poradni diabetologicznej/,sc);
assert.match(FOLLOW_UP.hypo,/glukagonu/,'a new glucagon kit after a severe hypo');
assert.doesNotMatch(TASK_TITLES.visit+' '+TASK_TEXT.visit,/^Wizyta kontrolna|Wizyta kontrolna po/,'primary care gets information, not the follow-up visit');
assert.match(TASK_TEXT.visit,/prowadzi poradnia diabetologiczna/);
// ...and in the pathway: every discharge that books the clinic visit also informs primary care, and no step sends the follow-up to POZ.
let booked=0;
for(const [sc,tree] of Object.entries(TREES))for(const [id,st] of Object.entries(tree.steps)){
  const text=[st.title,...(st.do??[])].join(' ');
  assert.doesNotMatch(text,/wizyt\w* (kontroln\w* )?w POZ/i,sc+':'+id+': no follow-up visit in primary care');
  if(/Termin wizyty w poradni diabetologicznej/.test(text)){booked++;assert.match(text,/Informacja dla lekarza rodzinnego \(POZ\)/,sc+':'+id+': primary care is informed');}
}
assert.ok(booked>=2,'both trees book the clinic visit at discharge');
console.log('PASS: POZ and the diabetes clinic: one name per place (views, ?system=, sign-in, town), follow-up visit in the clinic on dashboards and pathway, primary care informed');

// 5. The clinic keeps its hours: a card read while it is closed (Warsaw clock, or a night story) says it waited in GlukoCare.
assert.equal(CLINIC_HOURS,PLACES.find(p=>p.kind==='diab').hours,'one source for the clinic hours');
const T=1797000000000,D=1800;
const atCard=variant=>{const k=newCase('h-'+variant,'hypo',T,variant);return {...k,owner:'E',msgs:[...k.msgs,{id:'m9',kind:'discharge',from:'E',to:'K',sent:T,linkDown:false,read:null,accepted:null,attempt:1}]};};
const read=(variant,clinicOpen)=>{const k=atCard(variant);return act(k,{now:T+D+10,delivery:D,timeout:5000,clinicOpen},{who:'K',step:'read',version:k.version}).log.at(-1).what;};
assert.doesNotMatch(read('wf',true),/zamknięta/,'open clinic, day story: no note');
assert.match(read('wf',false),/Poradnia była zamknięta \(pn–pt 8:00–15:00\): karta czekała w GlukoCare/,'closed now: the card waited');
assert.match(read('night',true),/Poradnia była zamknięta/,'a night story is read on the next working day');
assert.doesNotMatch(read('wf',null),/zamknięta/,'unknown hours: no claim either way');
console.log('PASS: clinic hours: a card that comes while the clinic is closed waits in GlukoCare until the next working day');
