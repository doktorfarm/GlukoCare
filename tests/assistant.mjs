// The answers of the one communicator (lib/assistant.mjs): about the show, never a dose, never sends, alarm only for a
// real emergency. Since 2026-12-25 (owner: "nie rozumiem potrzeby tego komunikatora na stronie… potrzebny bardziej na
// podstronach poradni") they answer in place on the clinic, SOR and ZRM dashboards ("Zapytaj AI"); Start, the menu and
// the phone app have no communicator, and /komunikator leads to the clinic dashboard with its question. The site-wide
// motion layer stays switchable off and under the content.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import worker from '../worker/index.js';
import {answer,answerFor,ASSISTANT_KB,ASSISTANT_CHIPS,ASSISTANT_TOPICS,ASSISTANT_GUARDS} from '../lib/assistant.mjs';
import {NAV_WORKER,NAV_PAGES} from '../lib/site-nav.mjs';
import {pastelPage,PASTEL_BASE} from '../lib/pastel.mjs';

// 1. Every suggested question gets a real answer, not the fallback.
for(const c of ASSISTANT_CHIPS){const a=answer(c);assert.notEqual(a.id,'fallback',c);assert.notEqual(a.tone,'alarm',c);}
const topicOf=q=>answer(q).id;
assert.equal(topicOf('Od czego zacząć pokaz?'),'start');
assert.equal(topicOf('Jak działa alarm?'),'alarm');
assert.equal(topicOf('co to jest alarm'),'alarm','specific topic wins a tie over "co to"');
assert.equal(topicOf('Czym różni się odbiór od kontaktu?'),'states');
assert.equal(topicOf('Dlaczego ZRM nie jedzie?'),'zrm');
assert.equal(topicOf('Co gdy rodzic jest nieosiągalny?'),'school');
assert.equal(topicOf('Gdzie jest glukagon w mieście?'),'city');
assert.equal(topicOf('stary odczyt z czujnika'),'stale');
assert.equal(topicOf('zupełnie nie na temat xyz'),'fallback');
assert.equal(answer('   ').id,'empty');

// 2. Guards win: a dose question is refused, a real emergency says 112 and that nothing is sent, sending is refused.
for(const q of ['Ile insuliny podać?','jaka dawka glukagonu','Ile jednostek na 40 g?','przelicz insulinę','ile cukru dać dziecku przy alarmie']){
  const a=answer(q);assert.equal(a.id,'dose',q);assert.equal(a.tone,'refuse',q);
}
for(const q of ['dziecko jest nieprzytomne','ma drgawki, alarm!','Nie mogę dobudzić syna']){
  const a=answer(q);assert.equal(a.id,'emergency',q);assert.equal(a.tone,'alarm',q);
  assert.match(a.text,/112/);assert.match(a.text,/niczego nie wysyła/);
}
for(const q of ['wyślij SMS do mamy','zadzwoń po karetkę','powiadom szkołę']){assert.equal(answer(q).id,'send',q);}
assert.equal(answer('dziecko nieprzytomne, ile glukagonu?').id,'emergency','an emergency wins over a dose question');

// 3. No answer gives a dose, a number of units or says contact proves help; the states stay apart.
const all=[...ASSISTANT_GUARDS,...ASSISTANT_TOPICS];
for(const t of all){
  assert.doesNotMatch(t.text,/\d+\s*(j\b|jedn|mg|ml|g\b|µg|mcg)/i,'no dose in '+t.id);
  assert.doesNotMatch(t.text,/(^|\s)(podaj|wstrzyknij|wstrzyknąć|podać)([\s.,!]|$)/i,'no instruction to give a drug in '+t.id);
  assert.doesNotMatch(t.text,/[\u2014]/,'no em dash in '+t.id);
}
const states=ASSISTANT_TOPICS.find(t=>t.id==='states').text;
for(const w of ['czeka na dostawę','błąd dostawy','odebrane','przejęte','kontakt','nie jest dowodem','otwarta'])assert.ok(states.includes(w),'states names '+w);
assert.match(ASSISTANT_TOPICS.find(t=>t.id==='owner').text,/nie może zmienić właściciela/);
assert.match(ASSISTANT_TOPICS.find(t=>t.id==='stale').text,/utrata serwera to coś innego niż utrata danych z czujnika/);

// 4. answerFor is self-contained: rebuilt from its source alone, it answers the same.
const copy=new Function('return '+answerFor.toString())();
for(const q of [...ASSISTANT_CHIPS,'Ile insuliny?','nieprzytomny','xyz'])assert.deepEqual(copy(q,ASSISTANT_KB),answer(q),q);

// 5. Help where the work is: the clinic, SOR and ZRM dashboards answer in place with the same rules; no communicator
// on Start, in the menu or in the phone app; the help sends and keeps nothing.
const get=async path=>{const r=await worker.fetch(new Request('https://demo.invalid'+path,{headers:{'oai-authenticated-user-id':'assistant-test'}}),{});return r;};
const desk=await (await get('/pulpit')).text();
assert.ok(desk.includes(',answerFor='+answerFor.toString()+';'),'the dashboards answer with the same rules');
const asks=[...desk.matchAll(/<button type="button" class="aiq" data-ai="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(asks,['Kto prowadzi sprawę?','Co dostaje SOR przy przekazaniu?','Dlaczego karetka czasem nie jedzie?'],'one question each: clinic, SOR, ZRM');
for(const q of asks)assert.notEqual(answer(q).id,'fallback',q);
const chips=new Function('return '+desk.match(/var AI_CHIPS=(\{[^;]*\});/)[1])();
assert.deepEqual(Object.keys(chips),['K','E','M'],'help only on the clinic, SOR and ZRM dashboards');
for(const r of Object.keys(chips))for(const c of chips[r]){const a=answer(c);assert.notEqual(a.id,'fallback',r+': '+c);assert.notEqual(a.tone,'alarm',r+': '+c);}
assert.ok(desk.indexOf('data-r="C"')>0);
{const c=desk.slice(desk.indexOf('<section class="dash" data-r="C"'));assert.doesNotMatch(c.slice(0,c.indexOf('</section>')),/class="aiq"/,'the patient dashboard stays simple: no AI button');}
const aiJs=desk.slice(desk.indexOf('var AI_KB='),desk.indexOf('// Old links to the Komunikator'));
assert.doesNotMatch(aiJs,/fetch\(|XMLHttpRequest|sendBeacon|localStorage|WebSocket|innerHTML=[^']/,'sends and keeps nothing; answers go in as text');
assert.match(aiJs,/li\.textContent=a\.text/,'answer written as text, not markup');
assert.doesNotMatch(desk,/href="[^"]*komunikator/,'no link away to a communicator page');
for(const path of ['/start','/pulpit','/','/razem','/glukagon','/sciezka','/przychodnia-sor']){const t=await (await get(path)).text();
  assert.doesNotMatch(t,/id="navAi"|Przewodnik AI|#przewodnik/,path+': no communicator in the bar or on the page');}
{const start=await (await get('/start')).text();assert.doesNotMatch(start,/answerFor|id="gLog"|id="gFrame"|id="sndOn"/,'Start has no guide');}
assert.doesNotMatch(await (await get('/')).text(),/id="aiAsk"|href="[^"]*komunikator/,'the phone app has no communicator button');

// 6. Old addresses land on the clinic dashboard with their question answered there; the static build too.
const r=await get('/komunikator?pytanie='+encodeURIComponent('Kto prowadzi sprawę?'));
assert.equal(r.status,302);assert.equal(r.headers.get('Location'),'/pulpit?rola=poradnia&pytanie='+encodeURIComponent('Kto prowadzi sprawę?'));
assert.equal((await get('/komunikator')).headers.get('Location'),'/pulpit?rola=poradnia');
assert.equal((await get('/komunikator?pytanie='+'x'.repeat(500))).headers.get('Location').length,'/pulpit?rola=poradnia&pytanie='.length+300,'question cut to 300 characters');
assert.match(desk,/if\(q\.get\("pytanie"\)\)\{var aiB=/,'the dashboard asks a question from an old link');
const dist=new URL('../hosted/dist/',import.meta.url);
if(existsSync(new URL('komunikator.html',dist))){
  assert.match(readFileSync(new URL('komunikator.html',dist),'utf8'),/location\.replace\("pulpit\.html\?rola=poradnia"/);
  for(const f of ['index.html','pulpit.html','telefon.html','glukagon.html','sciezka.html'])
    assert.doesNotMatch(readFileSync(new URL(f,dist),'utf8'),/id="navAi"|#przewodnik/,f);
}

// 7. Site-wide motion: layers under the content and without clicks, transform/opacity only, off for reduced motion.
assert.match(PASTEL_BASE,/body::before,body::after\{[^}]*pointer-events:none;z-index:-1\}/);
assert.match(PASTEL_BASE,/@media\(prefers-reduced-motion:reduce\)\{body::before,body::after,\.card,main section\{animation:none\}/);
assert.match(PASTEL_BASE,/animation:gcRise [^;]*backwards/,'card entry leaves no style behind when it ends');
assert.match(PASTEL_BASE,/@keyframes gcRise\{from\{opacity:0\}\}/,'card entry only fades: layout stands still (presenter columns measured in the first frames)');
for(const k of PASTEL_BASE.matchAll(/@keyframes \w+\{(.*?)\}\}/g))assert.doesNotMatch(k[1],/(width|height|top|left|margin|padding):/,'keyframes animate only cheap properties');

console.log('PASS: Zapytaj AI: answers, no dose, emergency → 112 and nothing sent, only on the clinic, SOR and ZRM dashboards, none on Start, in the menu or the phone app, old /komunikator links land on the clinic with their question, motion switchable');
