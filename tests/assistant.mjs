// The answers of the one communicator (lib/assistant.mjs): about the show, never a dose, never sends, alarm only for a
// real emergency. Since 2026-12-22 ("może powinien być jeden… do opowiadania") they live in the guide on Start, which
// also tells the case; /komunikator and every "Zapytaj AI" lead there with the question. The site-wide motion layer
// stays switchable off and under the content.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import worker from '../worker/index.js';
import {answer,answerFor,ASSISTANT_KB,ASSISTANT_CHIPS,ASSISTANT_TOPICS,ASSISTANT_GUARDS} from '../lib/assistant.mjs';
import {guideLinks} from '../lib/landing.mjs';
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

// 5. One communicator: the guide on Start carries the answers and the voice, links only to real pages, sends nothing.
const get=async path=>{const r=await worker.fetch(new Request('https://demo.invalid'+path,{headers:{'oai-authenticated-user-id':'assistant-test'}}),{});return r;};
const start=await (await get('/start')).text();
assert.ok(start.includes('var answerFor='),'the guide answers with the same rules');assert.ok(start.includes('id="sndOn"'),'voice and sound in the guide');
assert.match(start,/searchParams\.get\("pytanie"\)/,'a question from an old link is asked');
const guideJs=start.slice(start.indexOf('/* guide */'),start.indexOf('window.__guide'));
assert.doesNotMatch(guideJs,/fetch\(|XMLHttpRequest|sendBeacon|localStorage|WebSocket/,'sends and keeps nothing');
const links=guideLinks(NAV_WORKER);for(const t of all)for(const l of t.links)assert.ok(links[l.to],'link '+l.to+' of '+t.id);

// 6. Old addresses land in the guide with their question; the bar on every page leads to it; the static build too.
const r=await get('/komunikator?pytanie='+encodeURIComponent('Kto prowadzi sprawę?'));
assert.equal(r.status,302);assert.equal(r.headers.get('Location'),'/start?pytanie='+encodeURIComponent('Kto prowadzi sprawę?')+'#przewodnik');
assert.equal((await get('/komunikator')).headers.get('Location'),'/start#przewodnik');
assert.equal((await get('/komunikator?pytanie='+'x'.repeat(500))).headers.get('Location').length,'/start?pytanie=#przewodnik'.length+300,'question cut to 300 characters');
for(const path of ['/start','/pulpit','/','/razem','/glukagon','/sciezka','/przychodnia-sor'])
  assert.ok((await (await get(path)).text()).includes('id="navAi" href="/start#przewodnik"'),'bar on '+path+' leads to the guide');
const dist=new URL('../hosted/dist/',import.meta.url);
if(existsSync(new URL('komunikator.html',dist))){
  assert.match(readFileSync(new URL('komunikator.html',dist),'utf8'),/location\.replace\("\.\/"\+location\.search\+"#przewodnik"\)/);
  for(const f of ['index.html','pulpit.html','telefon.html','glukagon.html','sciezka.html'])
    assert.ok(readFileSync(new URL(f,dist),'utf8').includes('id="navAi" href="./#przewodnik"'),f);
}

// 7. Site-wide motion: layers under the content and without clicks, transform/opacity only, off for reduced motion.
assert.match(PASTEL_BASE,/body::before,body::after\{[^}]*pointer-events:none;z-index:-1\}/);
assert.match(PASTEL_BASE,/@media\(prefers-reduced-motion:reduce\)\{body::before,body::after,\.card,main section\{animation:none\}/);
assert.match(PASTEL_BASE,/animation:gcRise [^;]*backwards/,'card entry leaves no style behind when it ends');
assert.match(PASTEL_BASE,/@keyframes gcRise\{from\{opacity:0\}\}/,'card entry only fades: layout stands still (presenter columns measured in the first frames)');
for(const k of PASTEL_BASE.matchAll(/@keyframes \w+\{(.*?)\}\}/g))assert.doesNotMatch(k[1],/(width|height|top|left|margin|padding):/,'keyframes animate only cheap properties');

console.log('PASS: one communicator: answers, no dose, emergency → 112 and nothing sent, carried by the guide on Start with voice, old /komunikator links land there with their question, bar link everywhere, motion switchable');
