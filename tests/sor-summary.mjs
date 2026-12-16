// "Podsumowanie sprawy dla SOR" (lib/sor-summary.mjs, POST /api/loop/summary): only the SOR asks; without a key the fixed
// template is shown and no outside service is called; an AI text is labelled and kept only if it passes the checked rules
// (no colloquial word for glycaemia, no dose or order, the patient as "Osoba, N lat", an open case said to be open);
// sensor values reach the SOR only through the clinic's hand-over card; a missing record is said to be missing; a contact
// is not proof of help; one paid call per case version; the desk page has the card.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {DEMO_LABS,DEMO_FINDINGS,PATIENTS} from '../lib/care-loop.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';
import {summaryFacts,templateSummary,checkAiText,aiConfig,SUMMARY_NOTES,SYSTEM_PROMPT} from '../lib/sor-summary.mjs';

const dir=new URL('../drizzle/',import.meta.url);
const sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const DB={prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}};
let env={DB};
const T=Date.UTC(2026,11,16,9,0,0);
const realNow=Date.now,realFetch=globalThis.fetch;let now=T;Date.now=()=>now;
/** Calls to outside services, by the stub below. */
let calls=[],reply=()=>{throw new Error('no outside call expected');};
globalThis.fetch=async(url,init)=>{calls.push({url:String(url),init});return reply(String(url),init);};
const O='https://demo.invalid';
const call=async(path,{view='E',body,method,headers={}}={})=>{
  const r=await worker.fetch(new Request(O+path,{method:method??(body?'POST':'GET'),body:body&&JSON.stringify(body),
    headers:{'oai-authenticated-user-id':'sum','X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{}),...headers}}),env);
  return {status:r.status,j:await r.json()};
};
const summary=()=>call('/api/loop/summary',{body:{role:'E'}});
const COLLOQUIAL=/(?<!\p{L})cuk(?:ier|r(?:u|em|ze|y)?)(?!\p{L})/iu;

// 1. Guards: no case yet, other views, method, origin.
assert.equal((await summary()).status,409,'no case yet');
await call('/api/loop/start',{view:'K',body:{scenario:'hypo',role:'K'}});
for(const v of ['K','M','C','Q','W','N'])assert.equal((await call('/api/loop/summary',{view:v,body:{role:v}})).status,403,v+' does not ask for the SOR summary');
assert.equal((await call('/api/loop/summary',{method:'GET'})).status,405);
assert.equal((await worker.fetch(new Request(O+'/api/loop/summary',{method:'POST',body:'{"role":"E"}',headers:{'oai-authenticated-user-id':'sum','X-GlukoCare-View':'E',Origin:'https://evil.invalid','Content-Type':'application/json'}}),env)).status,403);

// 2. Before the clinic's card arrived the SOR has no sensor values, and the summary says so. No key: template, no outside call.
now=T+12*700+50;
let v=(await call('/api/loop',{view:'E'})).j.case;
await call('/api/loop/step',{body:{step:'arrive',version:v.version,role:'E'}});
let r=await summary();assert.equal(r.status,200);
assert.equal(r.j.source,'template');assert.equal(calls.length,0,'no key: no outside service is called');
assert.equal(r.j.facts.sensor,null,'no sensor values before the card arrived');
assert.match(r.j.text,/karta przekazania z poradni: .*SOR nie ma danych z czujnika/);
assert.match(r.j.why,/Brak klucza/);assert.equal(r.j.label,SUMMARY_NOTES.template);
assert.ok(r.j.notes.includes(SUMMARY_NOTES.fictional),'always labelled as fictional data');
assert.match(r.j.text,/^Osoba, 12 lat\./);assert.doesNotMatch(r.j.text,COLLOQUIAL);
assert.match(r.j.text,/glukagonu lub glukozy przed przyjęciem: brak wpisu w systemie/,'a missing record is said to be missing');
assert.match(r.j.text,/Prowadzi SOR\./);assert.match(r.j.text,/Sprawa otwarta\./);

// 3. After the card arrived: detection, trend before it and the last reading, all from the card; steps keep their own times.
now+=3700;v=(await call('/api/loop',{view:'E'})).j.case;
await call('/api/loop/step',{body:{step:'triage',version:v.version,role:'E'}});
now+=100;v=(await call('/api/loop',{view:'E'})).j.case;
await call('/api/loop/step',{body:{step:'assess',version:v.version,role:'E',labs:DEMO_LABS.hypo}});
r=await summary();const f=r.j.facts;
assert.deepEqual(f.sensor.detected&&f.sensor.detected.mgdl,51,'first reading below 54 mg/dl');
assert.deepEqual(f.sensor.trend.map(x=>x.mgdl),[71,64,57,51],'trend up to the detection');
assert.match(r.j.text,/Trend przed rozpoznaniem: 71 \(40\. min\) → 64 .* → 51 \(55\. min\) mg\/dl\./);
assert.deepEqual(f.steps.map(s=>s.text.split(' ')[0]),['Rozpoznanie','Przyjęcie','Triaż','Wyniki']);
assert.match(r.j.text,/Triaż z danymi z karty przekazania poradni/);
assert.match(r.j.text,/Ocena według kryteriów: .* Rozpoznanie stawia lekarz\./);
assert.doesNotMatch(r.j.text,/dawk|mg\/kg|podaj/i,'no dose and no order');

// 4. Contact rules, from the facts alone: a confirmed contact is not proof of help; no contact keeps the case open.
const base={k:{scenario:'dka',owner:'K',msgs:[],sor:{arrived:T,triaged:null,assessed:null,discharged:null},poz:{contact:[{at:T,result:'ok'}],closed:null}},
  sensor:{readings:[],last:null,stale:false,lost:false,detected:null},patient:PATIENTS.dka,packageArrived:false,packageStatus:'nie dostarczona',classification:null,trip:{by:'Rodzice'},dischargeStatus:null};
assert.match(templateSummary(summaryFacts(base)).join(' '),/potwierdziła kontakt z rodziną\. To nie jest dowód udzielenia pomocy\./);
const none=summaryFacts({...base,k:{...base.k,poz:{contact:[{at:T,result:'none'}],closed:null}}});
assert.match(templateSummary(none).join(' '),/nie nawiązała kontaktu z rodziną; sprawa zostaje otwarta/);
assert.match(templateSummary(none).join(' '),/^Osoba, 14 lat\./);
assert.match(templateSummary(none).join(' '),/karta przekazania z poradni: nie dostarczona/,'a failed card is not shown as delivered');

// 5. Checks on an AI text.
const ok='Osoba, 12 lat, przywieziona przez ZRM po epizodzie hipoglikemii poziomu 2 rozpoznanym przez czujnik. Sprawa otwarta.';
assert.equal(checkAiText(ok,f),null);
for(const bad of ['Osoba, 12 lat, niski cukier. Sprawa otwarta. '+'x'.repeat(30),'Osoba, 12 lat. Należy podać 1 mg glukagonu. Sprawa otwarta.',
  'Osoba, 12 lat. Glukoza 0,5 ml/kg. Sprawa otwarta i bez dalszych uwag teraz.','Ania, 12 lat. Sprawa otwarta, hipoglikemia poziomu 2, transport ZRM.',
  'Osoba, 12 lat, hipoglikemia poziomu 2, przywieziona przez ZRM do SOR.','krótko'])
  assert.notEqual(checkAiText(bad,f),null,bad);
assert.equal(checkAiText('Osoba, 12 lat, cukrzyca typu 1, hipoglikemia poziomu 2 rozpoznana przez czujnik. Sprawa otwarta.',f),null,'"cukrzyca" is a medical term');
assert.equal(aiConfig({}),null);assert.equal(aiConfig({OPENAI_API_KEY:'k',ANTHROPIC_API_KEY:'a'}).provider,'openai');
assert.equal(aiConfig({ANTHROPIC_API_KEY:'a'}).model,'claude-opus-5-5');assert.equal(aiConfig({OPENAI_API_KEY:'k',AI_MODEL:'bad model;'}).model,'gpt-6-luna');
assert.match(SYSTEM_PROMPT,/nigdy potocznego słowa/);assert.match(SYSTEM_PROMPT,/Nie podawaj dawek/);

// 6. With an OpenAI key: one call, labelled AI text; the same case version is not paid for twice.
env={DB,OPENAI_API_KEY:'sk-test'};
reply=()=>new Response(JSON.stringify({choices:[{message:{content:ok}}]}),{headers:{'Content-Type':'application/json'}});
r=await summary();
assert.equal(r.j.source,'ai');assert.equal(r.j.text,ok);assert.equal(r.j.label,SUMMARY_NOTES.ai);assert.equal(calls.length,1);
assert.equal(calls[0].url,'https://api.openai.com/v1/chat/completions');assert.equal(calls[0].init.headers.Authorization,'Bearer sk-test');
const sent=JSON.parse(calls[0].init.body);assert.equal(sent.model,'gpt-6-luna');assert.match(sent.messages[1].content,/"patient":"Osoba, 12 lat"/);
assert.equal((await summary()).j.source,'ai');assert.equal(calls.length,1,'cached for the same case version');

// 7. A text that breaks a rule, an HTTP error or a refusal falls back to the template with the reason.
now+=100;v=(await call('/api/loop',{view:'E'})).j.case;
await call('/api/loop/step',{body:{step:'observe',version:v.version,role:'E',findings:DEMO_FINDINGS.sor}});
v=(await call('/api/loop',{view:'E'})).j.case;assert.equal(v.sor.criteria.pointsTo,'discharge','the criteria are shown before the doctor decides');
await call('/api/loop/step',{body:{step:'decide',version:v.version,role:'E',result:'discharge'}});
v=(await call('/api/loop',{view:'E'})).j.case;assert.equal(v.sor.decision,'discharge');
await call('/api/loop/step',{body:{step:'discharge',version:v.version,role:'E'}});
reply=()=>new Response(JSON.stringify({choices:[{message:{content:'Osoba, 12 lat, cukier 38. Sprawa otwarta, transport ZRM, wypis.'}}]}));
r=await summary();assert.equal(r.j.source,'template');assert.match(r.j.why,/Tekst AI odrzucony: niedozwolone/);assert.equal(calls.length,2);
reply=()=>new Response('{}',{status:500});
now+=1;sqlite.exec("UPDATE loop SET state=json_set(state,'$.version',json_extract(state,'$.version')+1)");
r=await summary();assert.equal(r.j.source,'template');assert.match(r.j.why,/Usługa AI nie odpowiedziała \(OpenAI HTTP 500\)/);

// 8. Anthropic: the request shape, and a refusal.
env={DB,ANTHROPIC_API_KEY:'ak-test'};
sqlite.exec("UPDATE loop SET state=json_set(state,'$.version',json_extract(state,'$.version')+1)");
reply=()=>new Response(JSON.stringify({stop_reason:'end_turn',content:[{type:'thinking',thinking:''},{type:'text',text:ok}]}));
r=await summary();assert.equal(r.j.source,'ai');assert.equal(r.j.provider,'anthropic');
const a=calls.at(-1);assert.equal(a.url,'https://api.anthropic.com/v1/messages');assert.equal(a.init.headers['x-api-key'],'ak-test');
const ab=JSON.parse(a.init.body);assert.equal(ab.model,'claude-opus-5-5');assert.equal(ab.system,SYSTEM_PROMPT);assert.equal(ab.temperature,undefined);
sqlite.exec("UPDATE loop SET state=json_set(state,'$.version',json_extract(state,'$.version')+1)");
reply=()=>new Response(JSON.stringify({stop_reason:'refusal',content:[]}));
r=await summary();assert.equal(r.j.source,'template');assert.match(r.j.why,/odmowa/);

// 9. The SOR desk has the card, labelled, with its own fixed-height text box.
assert.match(DESK_PAGE,/id="eSum"[^>]*>.*Podsumowanie sprawy dla SOR.*dane fikcyjne/s);
assert.match(DESK_PAGE,/id="eSumBtn"/);assert.match(DESK_PAGE,/\.sumtxt\{height:190px;overflow:auto/);
assert.match(DESK_PAGE,/wygenerowane przez AI, do weryfikacji przez lekarza/);

Date.now=realNow;globalThis.fetch=realFetch;
console.log('PASS: SOR summary: SOR only, template without a key and no outside call, sensor values only from the clinic card, missing record said, contact not proof of help, AI text checked (colloquial word, dose, order, name, open case), labelled, one call per version, OpenAI and Anthropic shapes, desk card');
