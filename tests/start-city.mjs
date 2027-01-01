// Start without the AI guide (2026-12-25, owner: "nie rozumiem potrzeby tego komunikatora na stronie :), on jest
// potrzebny bardziej na stronach pod stronach poradni"): no guide section, no corner button, no framed dashboard, no
// sound controls, nothing the page calls itself; the dashboards no longer listen to a parent page. The city programme
// "Glukagon jak AED" stays, its numbers generated from the Gdańsk plan.
// Usage: node tests/start-city.mjs   (no browser; fictional data only)
import assert from 'node:assert/strict';
import {LANDING_PAGE} from '../lib/landing.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';
import {LANDING_CITY} from '../lib/landing-city.mjs';
import {buildCity} from '../scripts/build-landing-city.mjs';
import {readFileSync,existsSync} from 'node:fs';

// Start: one way in, no communicator.
assert.doesNotMatch(LANDING_PAGE,/id="przewodnik"|id="toGuide"|id="gDock"|id="gFrame"|<iframe|Przewodnik AI|answerFor|id="sndOn"/,'no AI guide on Start');
assert.doesNotMatch(LANDING_PAGE,/postMessage|fetch\(|XMLHttpRequest|sendBeacon|localStorage|WebSocket|speechSynthesis|Notification/,'the landing page calls and keeps nothing');
assert.match(LANDING_PAGE,/id="enter" href="\/makieta"/,'the one way in stays: Pokaz on three devices (2027-01-01)');
assert.ok(LANDING_PAGE.indexOf('id="top"')<LANDING_PAGE.indexOf('id="czas"'),'"Każda minuta" follows the opening directly');
// The dashboards obey no other page, except the mock-up page /makieta (2026-12-26, lib/mockup.mjs) that frames them with
// ?osadzony=1: only then they listen, and only to their own parent window from this origin. Start frames nothing.
assert.doesNotMatch(DESK_PAGE,/wbudowany/,'no old guide mode');
assert.equal((DESK_PAGE.match(/addEventListener\("message"/g)||[]).length,1,'one listener');
assert.match(DESK_PAGE,/if\(EMB\)\{[^\n]*\n window\.addEventListener\("message",function\(ev\)\{if\(ev\.origin!==location\.origin\|\|ev\.source!==window\.parent\)return;/,'listens only when framed by the mock-up page, same origin, own parent');
assert.match(DESK_PAGE,/var EMB=q\.get\("osadzony"\)==="1"/);
// The static copy: no guide links swapped in.
const dist=new URL('../hosted/dist/index.html',import.meta.url);
if(existsSync(dist))assert.doesNotMatch(readFileSync(dist,'utf8'),/id="przewodnik"|var LINKS=/,'Pages copy without the guide');

// The city programme: generated from the Gdańsk plan; more kits cover more people; caveats said on the page.
assert.equal(buildCity(),readFileSync(new URL('../lib/landing-city.mjs',import.meta.url),'utf8'),'lib/landing-city.mjs is out of date: run node scripts/build-landing-city.mjs');
const P=LANDING_CITY.plans;assert.deepEqual(P.map(p=>p.count),[10,30,60]);for(let i=1;i<P.length;i++){assert.ok(P[i].before>P[i-1].before&&P[i].within15>P[i-1].within15&&P[i].meanMin<P[i-1].meanMin);}
for(const p of P){assert.equal(p.kits.length,p.count);assert.ok(p.within15>=p.before);}
assert.match(LANDING_PAGE,/id="miasto"/);assert.match(LANDING_PAGE,/Zestawów jeszcze nigdzie nie ma/);assert.match(LANDING_PAGE,/lekiem na receptę/);assert.match(LANDING_PAGE,/najpierw 112/);
assert.match(LANDING_PAGE,/id="toGdansk" href="\/gdansk"/);assert.match(LANDING_PAGE,/id="toCity" href="\/glukagon"/);
assert.match(LANDING_PAGE,/\/\* city \*\/[\s\S]*\.cnum button/,'the 10/30/60 switch keeps its script');
console.log('PASS: Start without the AI guide (no section, frame, sound or calls; dashboards obey no parent), city programme from the Gdańsk plan');
