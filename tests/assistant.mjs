// "Komunikator AI" (lib/assistant.mjs, lib/assistant-page.mjs): answers about the show, never a dose, never sends,
// alarm only for a real emergency; the page is light by itself, carries the logic and links to real pages; every page's
// bar leads to it; the site-wide motion layer stays switchable off and under the content.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import worker from '../worker/index.js';
import {answer,answerFor,ASSISTANT_KB,ASSISTANT_CHIPS,ASSISTANT_TOPICS,ASSISTANT_GUARDS} from '../lib/assistant.mjs';
import {assistantPage,ASSISTANT_SCRIPT_MARK} from '../lib/assistant-page.mjs';
import {lookLight,darkFromLight,DARK_PAGES} from '../lib/pastel.mjs';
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

// 5. The page: light by itself (pastel leaves it), logic inside, links only to real pages, nothing sent.
for(const [p,name] of [[NAV_WORKER,'worker'],[NAV_PAGES,'pages']]){
  const html=assistantPage(p);
  assert.ok(!html.includes('color-scheme:dark'),'light by itself');
  assert.equal(pastelPage(html),html,'pastel leaves the page as it is');
  assert.ok(html.includes(ASSISTANT_SCRIPT_MARK));
  assert.ok(html.includes('id="navAi" href="'+p.ai+'" aria-current="page"'),name+': bar marks the page');
  assert.doesNotMatch(html,/fetch\(|XMLHttpRequest|sendBeacon|localStorage|WebSocket/,'sends and keeps nothing');
  assert.match(html,/bez modelu językowego/);assert.match(html,/dzwoń 112/);
  const links=JSON.parse(html.match(/var LINKS=(\{.*?\});/)[1]);
  for(const t of all)for(const l of t.links)assert.ok(links[l.to],name+': link '+l.to+' of '+t.id);
  assert.equal(links.step,p.show+'&tempo=krok');
  assert.match(html,/prefers-reduced-motion:reduce/);
}

// 6. The worker serves it with a strict CSP; every page's bar links to it; the static build writes it.
const get=async path=>{const r=await worker.fetch(new Request('https://demo.invalid'+path,{headers:{'oai-authenticated-user-id':'assistant-test'}}),{});assert.equal(r.status,200,path);return r;};
const r=await get('/komunikator');
assert.match(r.headers.get('Content-Security-Policy'),/default-src 'none'/);
assert.doesNotMatch(r.headers.get('Content-Security-Policy'),/connect-src/,'the page may not call anything');
assert.equal(await r.text(),lookLight('ai',assistantPage(NAV_WORKER)));
for(const path of ['/start','/pulpit','/','/razem','/glukagon','/sciezka','/przychodnia-sor'])
  assert.ok((await (await get(path)).text()).includes('id="navAi" href="/komunikator"'),'bar on '+path+' leads to the guide');
const dist=new URL('../hosted/dist/',import.meta.url);
if(existsSync(new URL('komunikator.html',dist))){
  assert.equal(readFileSync(new URL('komunikator.html',dist),'utf8'),darkFromLight(assistantPage(NAV_PAGES),DARK_PAGES.ai));
  for(const f of ['index.html','pulpit.html','telefon.html','glukagon.html','sciezka.html'])
    assert.ok(readFileSync(new URL(f,dist),'utf8').includes('id="navAi" href="komunikator.html"'),f);
}

// 7. Site-wide motion: layers under the content and without clicks, transform/opacity only, off for reduced motion.
assert.match(PASTEL_BASE,/body::before,body::after\{[^}]*pointer-events:none;z-index:-1\}/);
assert.match(PASTEL_BASE,/@media\(prefers-reduced-motion:reduce\)\{body::before,body::after,\.card,main section\{animation:none\}/);
assert.match(PASTEL_BASE,/animation:gcRise [^;]*backwards/,'card entry leaves no style behind when it ends');
assert.match(PASTEL_BASE,/@keyframes gcRise\{from\{opacity:0\}\}/,'card entry only fades: layout stands still (presenter columns measured in the first frames)');
for(const k of PASTEL_BASE.matchAll(/@keyframes \w+\{(.*?)\}\}/g))assert.doesNotMatch(k[1],/(width|height|top|left|margin|padding):/,'keyframes animate only cheap properties');

console.log('PASS: komunikator: answers, no dose, emergency → 112 and nothing sent, page light and self-contained, bar link everywhere, motion switchable');
