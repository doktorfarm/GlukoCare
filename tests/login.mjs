// The mock-up sign-in (lib/login.mjs, worker /logowanie, Pages logowanie.html): every level the owner listed is there,
// each person or device opens a view that exists (on the worker and on GitHub Pages), the page asks for no password,
// has no form, sends nothing, and the band says it uses no real GPS. Fictional data only.
import assert from 'node:assert/strict';
import {lookLight} from '../lib/pastel.mjs';
import {LOGIN_LEVELS,LOGIN_PAGE,LOGIN_SCRIPT_MARK,loginPage} from '../lib/login.mjs';
import {siteNav,NAV_WORKER,NAV_PAGES} from '../lib/site-nav.mjs';
import worker from '../worker/index.js';

const H={'oai-authenticated-user-id':'login'};
const level=id=>LOGIN_LEVELS.find(l=>l.id===id);

// 1. The levels the owner asked for, with the patient's three devices and the carers' phones.
assert.deepEqual(LOGIN_LEVELS.map(l=>l.id),['przychodnia','sor','poradnia','zrm','pacjent','opiekunowie']);
assert.deepEqual(level('pacjent').entries.map(e=>e.id),['czujnik','telefon','opaska']);
assert.deepEqual(level('opiekunowie').entries.map(e=>e.id),['a','b','dyzur'],'carers A and B, and the demo duty desk, each on a phone');
assert.ok(level('opiekunowie').entries.every(e=>/telefon/.test(e.device)));
for(const l of LOGIN_LEVELS){assert.ok(l.sees.length&&l.not.length,l.id+' says what it sees and what it does not');assert.ok(l.entries.length,l.id);}
// Raw sensor readings go only to the clinic: SOR and POZ say they do not see them.
for(const id of ['sor','przychodnia'])assert.ok(level(id).not.some(s=>/surowych odczytów czujnika/.test(s)),id);
// The band: no real GPS, and it says that it has no view of its own yet.
assert.match(level('pacjent').entries.find(e=>e.id==='opaska').note,/Bez rzeczywistego GPS.*fikcyjnym schemacie.*Osobnego widoku opaski jeszcze nie ma/s);

// 2. Each entry lands on its own view. Worker: the path answers 200 with a page. Pages: a file the static build writes.
const PAGES_FILES=new Set(['telefon.html','pulpit.html','przychodnia-sor.html']);
const VIEWS={'/?widok=pacjent':'telefon.html#pacjent','/?widok=opiekun':'telefon.html#opiekun','/?widok=rezerwowy':'telefon.html#rezerwowy','/?widok=dyzur':'telefon.html#dyzur'};
for(const l of LOGIN_LEVELS)for(const e of l.entries){
  const r=await worker.fetch(new Request('https://x.test'+e.worker,{headers:H}),{});
  assert.equal(r.status,200,l.id+'/'+e.id+' '+e.worker);assert.match(r.headers.get('Content-Type'),/text\/html/);
  assert.ok(PAGES_FILES.has(e.pages.split(/[?#]/)[0]),e.pages);assert.ok(!e.pages.startsWith('/'),'relative on Pages');
  if(VIEWS[e.worker])assert.equal(e.pages,VIEWS[e.worker],'the phone views by #hash on Pages');
  else assert.equal(e.pages.split('?')[1],e.worker.split('?')[1],'same query on both');
}
// The roles reach the dashboards and technical views they name.
assert.equal(level('sor').entries[0].worker,'/pulpit?rola=sor');assert.equal(level('poradnia').entries[0].worker,'/pulpit?rola=poradnia');
assert.equal(level('zrm').entries[0].worker,'/pulpit?rola=zrm');assert.equal(level('przychodnia').entries[0].worker,'/przychodnia-sor?system=punkt');
assert.equal(level('opiekunowie').entries[1].worker,'/?widok=rezerwowy','carer B is the stand-by view');

// 3. The page: a mock-up. No password, no form, no inputs, nothing external, nothing sent.
for(const page of [LOGIN_PAGE,loginPage('pages')]){
  assert.ok(!/<form|type="password"|password|hasło:/i.test(page),'no form, no password field');
  // Google and e-mail are a look only: one e-mail field, never read or sent, only cleared; each button says it is a mock-up.
  assert.equal((page.match(/<input/g)||[]).length,1);assert.match(page,/<input id="authEmail" type="email"[^>]*autocomplete="off"/);
  assert.ok(!/authEmail"\)\.value(?!="")/.test(page),'the address is never read, only cleared');
  for(const id of ['authGoogle','authMail','authSignup'])assert.match(page,new RegExp('id="'+id+'"'));
  assert.match(page,/Kontynuuj z Google/);assert.match(page,/Makieta: logowanie przez Google nie działa/);assert.match(page,/Adresu nie zapisano/);
  assert.ok(!/fetch\(|XMLHttpRequest|localStorage|sessionStorage|navigator\.geolocation|sendBeacon/.test(page),'sends and keeps nothing, no geolocation');
  assert.ok(!/\b(src|href)="https?:/.test(page),'no external resources');
  assert.match(page,/makieta/);assert.match(page,/[Dd]ane fikcyjne/);assert.match(page,/bez hasła/);assert.match(page,/nie zastępuje 112/);
  assert.equal(page.split(LOGIN_SCRIPT_MARK).length,2,'one page script');
  for(const l of LOGIN_LEVELS){assert.ok(page.includes('id="lv-'+l.id+'"'),l.id);for(const e of l.entries)assert.ok(page.includes('id="en-'+l.id+'-'+e.id+'"'),e.id);}
}
assert.ok(!/data-href="\//.test(loginPage('pages')),'the static copy only uses relative addresses');
assert.ok(LOGIN_PAGE.includes('data-href="/pulpit?rola=sor"')&&loginPage('pages').includes('data-href="pulpit.html?rola=sor"'));

// 4. The worker serves it with a CSP that allows no requests at all, and only to GET.
{const r=await worker.fetch(new Request('https://x.test/logowanie',{headers:H}),{});assert.equal(r.status,200);assert.equal(await r.text(),lookLight('login',LOGIN_PAGE),'served in the dark look');
 const csp=r.headers.get('Content-Security-Policy');assert.match(csp,/default-src 'none'/);assert.ok(!/connect-src/.test(csp),'no connect-src: the page cannot call the server');
 assert.equal((await worker.fetch(new Request('https://x.test/logowanie',{method:'POST',headers:H}),{})).status,405);
 assert.equal((await worker.fetch(new Request('https://x.test/logowanie'),{})).status,401,'behind the same sign-in check as every page');}

// 5. Every page's top bar leads here.
assert.match(siteNav(NAV_WORKER,'start'),/id="navLogin" href="\/logowanie"/);assert.match(siteNav(NAV_PAGES,'show'),/id="navLogin" href="logowanie.html"/);
assert.match(siteNav(NAV_WORKER,'login'),/id="navLogin" href="\/logowanie" aria-current="page"/);
assert.ok(LOGIN_PAGE.includes(siteNav(NAV_WORKER,'login')),'the page carries the bar');

console.log('PASS: login mock-up: six levels, patient sensor/phone/band, carers A/B on phones, each lands on an existing view (worker and Pages), no password or form, sends nothing, no GPS');
