// "Przewodnik AI na żywo" on /start (lib/guide.mjs): commands picked by key words, questions left to the Komunikator,
// the Komunikator's guards win over commands, the landing page frames /pulpit from its own origin only, the dashboards
// obey only their parent page of the same origin, and the city programme numbers match the Gdańsk plan.
// Usage: node tests/guide.mjs   (no browser; fictional data only)
import assert from 'node:assert/strict';
import {SOUND_LOGIC} from '../lib/alert-sound.mjs';
import {guideCommand,GUIDE_TOUR,GUIDE_CHIPS} from '../lib/guide.mjs';
import {answer} from '../lib/assistant.mjs';
import {LANDING_PAGE,GUIDE_LINKS_WORKER,guideLinks} from '../lib/landing.mjs';
import {NAV_PAGES} from '../lib/site-nav.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';
import {LANDING_CITY} from '../lib/landing-city.mjs';
import {buildCity} from '../scripts/build-landing-city.mjs';
import {readFileSync} from 'node:fs';

const cmd=t=>guideCommand(t);
// Commands, as typed or as the buttons send them.
for(const [t,c,a] of [['Start','start','hypo:wf'],['uruchom','start','hypo:wf'],['włącz sprawę','start','hypo:wf'],['Pauza','pause'],['stop','pause'],['zatrzymaj','pause'],
  ['Wznów','resume'],['kontynuuj','resume'],['Dalej','next'],['następny','next'],['Wróć','back'],['cofnij','back'],['Krok','step'],['następny krok','step'],
  ['krok po kroku','stepMode'],['na żywo','live'],['Pokaż SOR','role','E'],['pokaż poradnię','role','K'],['otwórz ZRM','role','M'],['karetka','role','M'],['pacjent','role','C'],['centrum','role','S'],
  ['Co się dzieje?','status'],['scenariusz kwasica','start','dka:sick'],['w nocy','start','hypo:night'],['senior','start','hypo:senior'],['pomoc','help'],
  ['Glukagon w mieście','city'],['pokaż program miejski','city'],['pokaż aplikację rodzica','open','phone'],['sfera','open','sphere'],['oprowadź mnie','tour']]){
  const r=cmd(t);assert.ok(r,t+': a command');assert.equal(r.cmd,c,t);if(a)assert.equal(r.arg,a,t+' arg');}
// Questions go to the Komunikator: they must not start, stop or switch anything.
for(const t of ['Co gdy rodzic w szkole jest nieosiągalny?','Dlaczego ZRM nie jedzie?','Czym różni się odbiór od kontaktu?','co to jest SOR','Jak działa alarm?','dziecko jest nieprzytomne','Ile insuliny podać?',''])
  assert.equal(cmd(t),null,JSON.stringify(t)+' is not a command');
// The page asks the Komunikator's guards before commands: a real emergency wins even with a command word in it.
assert.equal(answer('start, dziecko nieprzytomne').id,'emergency');assert.equal(answer('pauza, ile glukagonu podać').id,'dose');assert.equal(answer('wyślij SMS do mamy').id,'send');
const landing=readFileSync(new URL('../lib/landing.mjs',import.meta.url),'utf8');
assert.ok(landing.indexOf('if(a.id==="emergency")')<landing.indexOf('var c=guideCommand(text)'),'guards are checked before commands');
// The tour: six stages over the five dashboards, each sentence free of doses; the buttons send commands the parser knows.
assert.deepEqual(GUIDE_TOUR.map(s=>s.role),['S','C','K','M','E','S']);
for(const s of GUIDE_TOUR){assert.doesNotMatch(s.text,/\b\d+\s*(j\.|jednost|mg\b|ml\b)/i,s.id+': no dose');}
for(const c of GUIDE_CHIPS)assert.ok(cmd(c),c+': a button the parser understands');
assert.match(GUIDE_TOUR[3].text,/dyspozytor 112/);assert.match(GUIDE_TOUR[5].text,/sam kontakt nie jest dowodem pomocy/);
// The landing page: guide section under the opening, frame loaded only on start, same-origin messages only, no API of its own.
assert.match(LANDING_PAGE,/id="toGuide" href="#przewodnik"/);assert.ok(LANDING_PAGE.indexOf('id="przewodnik"')<LANDING_PAGE.indexOf('id="czas"'),'the guide comes right after the opening');
assert.match(LANDING_PAGE,/<iframe id="gFrame" title="[^"]+"><\/iframe>/,'the frame starts empty (no src) and loads on start');
assert.match(LANDING_PAGE,/ev\.source!==frame\.contentWindow\|\|ev\.origin!==location\.origin/,'the page reads only its own frame');
assert.match(LANDING_PAGE,/postMessage\(m,location\.origin\)/,'commands go to this origin only');assert.doesNotMatch(LANDING_PAGE,/postMessage\([^)]*["']\*["']\)/);
// Voice and the local notification come only from the shared sound module (off until the visitor taps it).
{const own=LANDING_PAGE.replace(SOUND_LOGIC,'');assert.ok(LANDING_PAGE.includes(SOUND_LOGIC),'the guide carries the sound module');
 assert.doesNotMatch(own,/fetch\(|localStorage|sendBeacon|XMLHttpRequest|speechSynthesis|Notification/,'the landing page calls nothing itself');}
assert.ok(LANDING_PAGE.includes(GUIDE_LINKS_WORKER));assert.match(GUIDE_LINKS_WORKER,/"desk":"\/pulpit"/);assert.equal(guideLinks(NAV_PAGES).desk,'pulpit.html');assert.equal(guideLinks(NAV_PAGES).gdansk,'gdansk.html');
// The dashboards: the bridge listens only inside a frame with ?wbudowany=1 and only to its parent of the same origin.
assert.match(DESK_PAGE,/var EMBED=q\.get\("wbudowany"\)==="1"&&window\.parent&&window\.parent!==window;/);
assert.match(DESK_PAGE,/if\(ev\.source!==window\.parent\|\|ev\.origin!==location\.origin\)return;/);
assert.match(DESK_PAGE,/window\.parent\.postMessage\(st,location\.origin\)/);
// The city programme: generated from the Gdańsk plan; more kits cover more people; caveats said on the page.
assert.equal(buildCity(),readFileSync(new URL('../lib/landing-city.mjs',import.meta.url),'utf8'),'lib/landing-city.mjs is out of date: run node scripts/build-landing-city.mjs');
const P=LANDING_CITY.plans;assert.deepEqual(P.map(p=>p.count),[10,30,60]);for(let i=1;i<P.length;i++){assert.ok(P[i].before>P[i-1].before&&P[i].within15>P[i-1].within15&&P[i].meanMin<P[i-1].meanMin);}
for(const p of P){assert.equal(p.kits.length,p.count);assert.ok(p.within15>=p.before);}
assert.match(LANDING_PAGE,/id="miasto"/);assert.match(LANDING_PAGE,/Zestawów jeszcze nigdzie nie ma/);assert.match(LANDING_PAGE,/lekiem na receptę/);assert.match(LANDING_PAGE,/najpierw 112/);
assert.match(LANDING_PAGE,/id="toGdansk" href="\/gdansk"/);assert.match(LANDING_PAGE,/id="toCity" href="\/glukagon"/);
console.log('PASS: live guide: commands vs questions, guards first, six-stage tour, frame of this origin only, bridge only for its parent, city programme from the Gdańsk plan');
