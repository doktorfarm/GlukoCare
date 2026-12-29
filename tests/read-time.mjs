// One rule for how long an explanation stays on screen before a show moves on by itself (2026-12-22: "explanations
// go away too fast"). Checks the rule and that every page with a self-moving explanation uses it, not its own fixed time.
// Usage: node tests/read-time.mjs   (no browser; the browser side is in tests/read-time-browser.mjs).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMs,READ_TIME_JS,READ_BASE_MS,READ_WORD_MS,READ_MIN_MS,READ_MAX_MS} from '../lib/read-time.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';
import {TWO_SYSTEMS_PAGE} from '../lib/two-systems.mjs';
import {LANDING_SCENE} from '../lib/landing-scene.mjs';

const words=n=>Array.from({length:n},(_,i)=>'słowo'+i).join(' ');
// The rule: base + per word, between the minimum and the maximum; the numbers in the function are the named ones.
assert.equal(readMs(''),READ_MIN_MS,'empty text: the minimum');
assert.equal(readMs(null),READ_MIN_MS);
assert.equal(readMs(words(3)),READ_MIN_MS,'a short title still stays the minimum');
for(const n of [12,20,40])assert.equal(readMs(words(n)),Math.min(READ_MAX_MS,Math.max(READ_MIN_MS,READ_BASE_MS+n*READ_WORD_MS)),n+' words');
assert.equal(readMs(words(500)),READ_MAX_MS,'a very long text is capped; the window still has a button to go on');
assert.equal(readMs('Alarm — 48 mg/dl · ( ) .'),readMs('Alarm 48 mg/dl'),'dashes, dots and brackets are not words');
for(let n=1;n<80;n++)assert.ok(readMs(words(n))>=readMs(words(n-1)),'longer text never gets less time');
// Before: windows on /pulpit 6 s whatever their length, the landing line 3 s per station. A real window now gets more.
const pop='Krok 2 · decyzja ZRM ZRM nie jedzie na SOR: dziecko zostaje na miejscu Dziecko zostaje z dorosłym, który je obserwuje. Karta z wyjazdu trafia do poradni. Dlaczego: żadne kryterium transportu nie jest spełnione: glikemia kontrolna co najmniej 70 mg/dl, przytomność prawidłowa, przyczyna znana, dziecko je i pije, zostaje przy nim dorosły. Kryteria tylko wskazują kierunek; decyduje kierownik zespołu.';
assert.ok(readMs(pop)>=15000,'a window with "Dlaczego" stays at least 15 s, got '+readMs(pop));

// The inline copy is the same function.
const inline=new Function(READ_TIME_JS+'return readMs;')();
for(const t of ['',words(7),pop,words(300)])assert.equal(inline(t),readMs(t),'inline copy = module');

// Every page that moves an explanation on by itself defines the rule once and uses it, with no fixed time left.
assert.equal(DESK_PAGE.split(READ_TIME_JS).length,2,'/pulpit: the rule inlined once');
assert.match(DESK_PAGE,/var ms=readMs\(\[ev\.w,ev\.t,ev\.x,ev\.y\?"Dlaczego: "\+ev\.y:"",ev\.d\]\.join\(" "\)\)/,'/pulpit: each window from its whole text');
assert.match(DESK_PAGE,/popTimer=setTimeout\(popNext,ms\)/);assert.doesNotMatch(DESK_PAGE,/POP_MS/,'/pulpit: no fixed window time');
assert.equal(TWO_SYSTEMS_PAGE.split(READ_TIME_JS).length,2,'/przychodnia-sor: the rule inlined once');
assert.match(TWO_SYSTEMS_PAGE,/if\(!pick\|\|\(mode==="live"&&reading\(\)\)\)return wait\(500\)\.then\(loop\);/,'/przychodnia-sor: the live show waits for the explanation');
assert.match(TWO_SYSTEMS_PAGE,/setTimeout\(function\(\)\{if\(online\[sys\]\)o\.hidden=true;\},readMs\(text\)\)/,'/przychodnia-sor: server notes stay readMs');
const scene=readFileSync(new URL('../landing/scene.js',import.meta.url),'utf8');
assert.match(scene,/import \{ readMs \} from "\.\.\/lib\/read-time\.mjs";/);assert.match(scene,/const hold = \(i\) => readMs\(ST\[i\]\[0\] \+ " " \+ ST\[i\]\[2\]\) \/ 1000;/,'/start: each station from its text');
assert.doesNotMatch(scene,/"\+=1\.9"/,'/start: no fixed 1.9 s hold');
assert.ok(LANDING_SCENE.includes('Math.min(25e3,Math.max(5e3,2e3+'),'/start bundle rebuilt with the rule (node scripts/build-landing.mjs)');
console.log('PASS read-time: one rule ('+READ_MIN_MS/1000+'–'+READ_MAX_MS/1000+' s, '+READ_WORD_MS+' ms a word) on /pulpit, /przychodnia-sor, /start');
