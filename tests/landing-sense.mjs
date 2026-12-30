// Strona startowa mówi, po co jest GlukoCare, i pokazuje, na jakich danych sprawdzono model hipo30 (2026-12-25).
// Liczby pochodzą z raportów hipo30-diadata/walidacja-54-noc-wiek.md i walidacja-diadata.md (folder projektu);
// tutaj pilnujemy, żeby strona brała je z jednego miejsca, nie zawyżała ich i zawsze pokazywała zastrzeżenia.
import assert from 'node:assert/strict';
import {LANDING_PAGE} from '../lib/landing.mjs';
import {HIPO_VALIDATION as V,HIPO_CAVEATS} from '../lib/hipo-validation.mjs';

const text=(/** @type {string} */ h)=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const sec=(/** @type {string} */ id)=>{const i=LANDING_PAGE.indexOf('<section class="in" id="'+id+'"');assert.ok(i>0,'section '+id);return LANDING_PAGE.slice(i,LANDING_PAGE.indexOf('</section>',i));};

// 1. Sens: zaraz po wstępie, przed przewodnikiem; alarm to początek sprawy, kontakt to nie pomoc, sprawa zostaje otwarta.
const sens=sec('sens'),st=text(sens);
assert.ok(LANDING_PAGE.indexOf('id="sens"')<LANDING_PAGE.indexOf('id="model"'),'sense comes before the data');
assert.ok(LANDING_PAGE.indexOf('id="sens"')>LANDING_PAGE.indexOf('</header>'),'sense right after the hero');
for(const w of ['Po co to jest','Wcześniej','Do ludzi','Do końca','sprawa zostaje otwarta','system opieki, a nie sam alarm'])assert.ok(st.includes(w),'sense says: '+w);
assert.match(st,/Wysłanie, odbiór, przejęcie i kontakt to osobne kroki/,'delivery, receipt, takeover and contact are kept apart');
assert.match(st,/w aplikacji model nie działa/,'the model is research only');

// 2. Dane walidacji: liczby z jednego źródła, model i trend obok siebie, ten sam punkt fałszywych alarmów.
const m=sec('model'),mt=text(m),X=V.external;
assert.equal(X.people,1172);assert.equal(X.dbCount,7);assert.equal(X.falsePerDay,'1,5');
assert.deepEqual(X.rows.map(r=>[r.model,r.trend]),[[88,73],[86,58],[76,66]],'numbers as in walidacja-54-noc-wiek.md');
assert.deepEqual(X.ages.map(a=>a.people).reduce((a,b)=>a+b),X.people,'age groups add up to everyone tested');
assert.equal(V.wider.people,1320);assert.deepEqual([V.wider.model,V.wider.trend],[82,69],'1320-person run is its own number, not 88');
assert.ok(mt.includes(X.people+' osobach z '+X.dbCount+' innych badań'));
assert.ok(mt.includes(X.falsePerDay+' fałszywego alarmu na dobę dla obu metod'),'same false-alarm rate for both');
for(const r of X.rows){const i=m.indexOf('data-v="'+r.id+'"');assert.ok(i>0,r.id);const row=m.slice(i,m.indexOf('</div></div></div></div>',i));
  assert.ok(row.includes('<b>'+r.model+'</b>')&&row.includes('<b>'+r.trend+'</b>'),r.id+' shows model and trend');assert.ok(r.model>r.trend);}
for(const a of X.ages)assert.ok(m.includes('<th scope="row">'+a.ages+'</th><td>'+a.people+'</td><td><b>'+a.model+'</b></td><td>'+a.trend+'</td>'),'age row '+a.ages);
for(const w of ['PEDAP i DCLP5','DiaData','CC BY-NC 4.0',X.dbs,'wariant tylko z CGM','Co piąty spadek poniżej 54 ('+X.alreadyLowPct+'%)','eskalacja do ludzi','Najsłabiej wypadają dzieci i nastolatki'])assert.ok(mt.includes(w),'data says: '+w);
assert.ok(mt.includes(V.wider.people+' osób, '+V.wider.dbCount+' badań) model wyprzedził '+V.wider.model),'wider run shown with its own numbers');

// 3. Zastrzeżenia: wszystkie widoczne, w tym brak insuliny, ciężkich zdarzeń, glukagonu, testu z rodzinami i to, że to nie wyrób medyczny.
assert.ok(HIPO_CAVEATS.length>=5);for(const c of HIPO_CAVEATS)assert.ok(m.includes('<li>'+c+'</li>'),'caveat shown: '+c);
for(const w of ['historyczne','bez insuliny','ciężkich zdarzeniach','glukagonie','nie test z rodzinami','nie wyrób medyczny'])assert.ok(mt.includes(w),'caveat word: '+w);
assert.doesNotMatch(mt,/udowodni|gwarant|bezpieczny model|skuteczność kliniczn/i,'no claims of proof');

// 4. Liczba w pasku „5 / 8 / … / 0” to ta sama liczba z walidacji zewnętrznej, nie stara 93 z treningu.
assert.ok(text(sec('droga')).includes(X.rows[0].model+' spadków na 100 wyprzedza model badawczy u osób spoza treningu'));
assert.match(LANDING_PAGE,/sprawdzian na danych DiaData \(CC BY-NC 4\.0\)/,'footer names the validation data');
console.log('PASS: landing sense + validation data: one source of numbers, model vs trend at the same alarm rate, age groups, all caveats');
