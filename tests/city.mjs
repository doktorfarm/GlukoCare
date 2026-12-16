// Glucagon in the city (lib/rescue.mjs cityGlucagonView, page lib/city-glucagon.mjs, worker /glukagon): public kits
// like an AED. The nearest kit named is in date, open at that hour and not flagged by its thermometer; closer kits that
// are not usable are listed with the reason; 112 comes first; no dose anywhere; the page computes what the module does.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {PUBLIC_POINTS,CITY_SPOTS,CITY_TIMES,CITY_SOURCES,isOpen,cityGlucagonView} from '../lib/rescue.mjs';
import {CITY_PAGE,CITY_SCRIPT_MARK} from '../lib/city-glucagon.mjs';
import {siteNav,NAV_WORKER,NAV_PAGES} from '../lib/site-nav.mjs';
import worker from '../worker/index.js';

const NOW=Date.parse('2026-12-16T12:00:00Z');
const spot=id=>CITY_SPOTS.find(s=>s.id===id);

// 1. Opening hours: open at the opening hour, closed at the closing hour, a night window passes midnight, 0–24 always.
assert.equal(isOpen(8,{open:8,close:20}),true);assert.equal(isOpen(20,{open:8,close:20}),false);assert.equal(isOpen(7.99,{open:8,close:20}),false);
assert.equal(isOpen(23,{open:22,close:6}),true);assert.equal(isOpen(2,{open:22,close:6}),true);assert.equal(isOpen(12,{open:22,close:6}),false);
assert.equal(isOpen(3,{open:0,close:24}),true);

// 2. On the platform in the evening: the station kit is 40 m away but out of date, so it is skipped with that reason.
{const v=cityGlucagonView(NOW,spot('peron'),21.5);
 assert.equal(v.nearest.id,'pp-apteka-aleja');assert.ok(v.nearest.usable&&v.nearest.status!=='expired'&&v.nearest.open);
 const skm=v.skipped.find(i=>i.id==='pp-skm');assert.ok(skm,'the closer expired kit is listed');assert.equal(skm.why,'przeterminowany');
 assert.ok(v.skipped.every(i=>i.metres<v.nearest.metres&&!i.usable));
 assert.match(v.steps[0],/^Zadzwoń pod 112/,'112 comes first');assert.match(v.steps[1],/Apteka przy alei/);
 assert.match(v.service.join(' '),/Stacja SKM.*przeterminowany, do wymiany/);assert.match(v.service.join(' '),/ostatni przegląd 75 dni/);}

// 3. A kit never becomes the one to fetch when it is expired, closed at that hour or flagged by its thermometer.
for(const s of CITY_SPOTS)for(const t of CITY_TIMES){const v=cityGlucagonView(NOW,s,t.hour);
 for(const pick of [v.nearest,v.fallback])if(pick){assert.notEqual(pick.status,'expired');assert.equal(pick.open,true);assert.equal(pick.storage,'ok');}
 if(v.nearest&&v.fallback)assert.ok(v.fallback.metres>=v.nearest.metres);}
{const v=cityGlucagonView(NOW,{x:175,y:332},12);assert.notEqual(v.nearest.id,'pp-hala','the overheated kit next door is not offered');
 assert.match(v.skipped.find(i=>i.id==='pp-hala').why,/przegrzana/);}
{const v=cityGlucagonView(NOW,spot('boisko'),2);assert.notEqual(v.nearest.id,'pp-szkola','the school lodge is closed at night');
 assert.match(v.skipped.find(i=>i.id==='pp-szkola').why,/zamknięte o tej porze \(7:00–17:00\)/);}

// 4. Nothing usable: no kit named, and the person is told to stay and wait for the team (the case stays with 112).
{const pts=PUBLIC_POINTS.map(p=>({...p,open:8,close:9}));const v=cityGlucagonView(NOW,spot('park'),2,pts);
 assert.equal(v.nearest,null);assert.equal(v.fallback,null);assert.match(v.steps[1],/Brak dostępnego zestawu.*czekaj na zespół/);assert.equal(v.skipped.length,pts.length);}

// 5. Expiry follows the day: a kit expiring today is still in date ("kończy się"), the day after it is out of date.
{const one=[{...PUBLIC_POINTS[1],days:0}];assert.equal(cityGlucagonView(NOW,spot('aleja'),12,one).nearest.status,'soon');
 const gone=[{...PUBLIC_POINTS[1],days:-1}];assert.equal(cityGlucagonView(NOW,spot('aleja'),12,gone).nearest,null);}

// 6. Guards and boundaries: no dose, no drug order, no GPS; a bad place or hour is refused.
assert.throws(()=>cityGlucagonView(NOW,{x:NaN,y:1},12),RangeError);assert.throws(()=>cityGlucagonView(NOW,spot('park'),24),RangeError);assert.throws(()=>cityGlucagonView(NOW,null,12),RangeError);
const all=JSON.stringify([cityGlucagonView(NOW,spot('park'),12),CITY_SOURCES]);
assert.doesNotMatch(all,/\d+\s?(mg|µg|ml|j\.|jednost)|\bpodaj\b|wstrzyknij/i,'no dose and no order to give the drug');
assert.match(all,/nie podaje dawek/);assert.match(all,/Nie korzysta z GPS/);
for(const s of CITY_SOURCES)assert.match(s.checked,/^\d{4}-\d{2}-\d{2}$/);

// 7. The page computes exactly what the module computes (its logic is the module's own source).
const script=CITY_PAGE.split(CITY_SCRIPT_MARK)[1].split('(function(){')[0];
const ctx=vm.createContext({});vm.runInContext(script,ctx);
for(const s of CITY_SPOTS)for(const t of CITY_TIMES)assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('cityGlucagonView('+NOW+','+JSON.stringify(s)+','+t.hour+')',ctx))),JSON.parse(JSON.stringify(cityGlucagonView(NOW,s,t.hour))));
assert.doesNotMatch(CITY_PAGE,/fetch\(|XMLHttpRequest|geolocation|navigator\.(geo|send)/,'no network, no GPS');

// 8. The worker serves it with a CSP that allows no connection; the top bar links to it in both builds.
const r=await worker.fetch(new Request('https://x.test/glukagon',{headers:{'oai-authenticated-user-id':'city'}}),{});
assert.equal(r.status,200);const csp=r.headers.get('Content-Security-Policy');assert.match(csp,/default-src 'none'/);assert.doesNotMatch(csp,/connect-src/);
const html=await r.text();assert.match(html,/<h1>Glukagon w mieście<\/h1>/);assert.match(html,/id="navCity" href="\/glukagon" aria-current="page"/);
assert.equal((await worker.fetch(new Request('https://x.test/glukagon',{method:'POST',headers:{'oai-authenticated-user-id':'city'}}),{})).status,405);
assert.match(siteNav(NAV_PAGES,'start'),/id="navCity" href="glukagon.html"/);assert.match(siteNav(NAV_WORKER,'city'),/summary data-here="1"/);
console.log('PASS: glucagon in the city: nearest kit in date, open and stored well; closer ones listed with the reason; 112 first; no dose, no GPS; page = module; route and nav');
