// Wczesny alarm Sfery (lib/early-alarm.mjs) i jego miejsce w Pokazie (/pulpit?start=1, karta „Sfera pacjenta”).
// Sprawdza: regułę trendu z hipo30 na śladzie z Pokazu (uwaga przy prognozie <70, alarm przy prognozie <54, zanim odczyt
// spadnie poniżej 54), brak prognozy przy przerwie i przy starym odczycie, brak fałszywego „spadku” przy wzroście,
// dźwięk bez wezwania po glukagon przy samej prognozie, oraz że serwer dodaje poziom do widoku poradni, a sprawa
// (rozpoznanie, alarm opiekunów) rusza dalej dopiero przy odczycie <54, jak przed zmianą. Strona: karta, okno „Krok 0”.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {earlyAlarm,earlyCue,firstEarly,EARLY_LOGIC,SLOPE_LAG,FORECAST_STEPS} from '../lib/early-alarm.mjs';
import {SENSOR_TRACES} from '../lib/care-loop.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';
import {BYSTANDER_CALL} from '../lib/alert-sound.mjs';

const g={low:70,veryLow:54,high:180,veryHigh:250};
const trace=SENSOR_TRACES.hypo;
const upTo=n=>trace.slice(0,n+1).map((mgdl,i)=>({i,mgdl,at:i*1000}));

// 1. Reguła z badania hipo30: prognoza za 30 min = obecny + 6 × (zmiana z 15 min / 3).
assert.equal(SLOPE_LAG,3);assert.equal(FORECAST_STEPS,6);
const levels=trace.map((_,n)=>earlyAlarm(upTo(n),g).level);
assert.deepEqual(levels,['none','none','none','calm','watch','alarm','alarm','alarm','alarm','alarm','alarm','low','low','low','low','low']);
const w=earlyAlarm(upTo(4),g);assert.equal(w.forecast,106+2*(106-128));assert.equal(w.title,'Uwaga: spadek istotny');assert.ok(w.early);assert.equal(w.tone,'watch');
const a=earlyAlarm(upTo(5),g);assert.equal(a.forecast,49);assert.equal(a.title,'Alarm: spadek alarmujący');assert.ok(a.early&&a.mgdl>=70);assert.equal(a.tone,'alarm');
assert.match(a.detail,/prognoza, nie pomiar/);
// Wczesny alarm wyprzedza odczyt <54 o 30 min zapisu (6 odczytów po 5 min).
const firstLow=trace.findIndex(v=>v<54);assert.equal(firstLow-5,6);
assert.deepEqual(firstEarly(upTo(15),g),{at:5000,mgdl:97,change15:-24,forecast:49});
assert.equal(firstEarly(upTo(4),g),null,'sama uwaga to nie wczesny alarm');
// Odczyt poniżej 70 to alarm niezależnie od prognozy, ale już nie „wczesny”.
assert.equal(earlyAlarm(upTo(9),g).title,'Alarm: niski odczyt');assert.equal(earlyAlarm(upTo(9),g).early,false);

// 2. Bez kolejnych odczytów z 15 min nie ma prognozy: przerwa w sygnale nie jest zgadywana.
const gap=upTo(6).filter(r=>r.i!==3);
assert.equal(earlyAlarm(gap,g).forecast,null);assert.equal(earlyAlarm(gap,g).level,'none');
// Stary odczyt i utracony sygnał: brak prognozy, ton czujnika, nie alarm ze starej wartości.
for(const f of [{stale:true},{lost:true}]){const e=earlyAlarm(upTo(6),g,f);assert.equal(e.level,'sensor');assert.equal(e.forecast,null);assert.match(e.detail,/nie jest awaria serwera/);}
// Wzrost (kwasica): tylko istniejące kategorie wysokie, bez prognozy spadku.
const up=SENSOR_TRACES.dka.map((mgdl,i)=>({i,mgdl}));
assert.equal(earlyAlarm(up.slice(0,1),g).level,'none');assert.equal(earlyAlarm(up.slice(0,3),g).title,'Uwaga: glikemia powyżej zakresu');
assert.equal(earlyAlarm(up,g).title,'Alarm: bardzo wysoka glikemia');assert.equal(firstEarly(up,g),null);
// Stabilnie: spokój.
assert.equal(earlyAlarm([100,101,100,101].map((mgdl,i)=>({i,mgdl})),g).level,'calm');

// 3. Dźwięk: cisza w spokoju, bez powtórzeń tego samego poziomu; prognoza nie woła po glukagon ani 112.
assert.equal(earlyCue(null,earlyAlarm(upTo(3),g)),null);
assert.equal(earlyCue(a,earlyAlarm(upTo(6),g)),null,'ten sam poziom nie gra drugi raz');
const cw=earlyCue(earlyAlarm(upTo(3),g),w,BYSTANDER_CALL);assert.equal(cw.sound,'warn');
const ca=earlyCue(w,a,BYSTANDER_CALL);assert.equal(ca.sound,'alarm');assert.doesNotMatch(ca.say,/glukagon|112/);assert.match(ca.say,/dane fikcyjne|danych fikcyjnych/);
const cl=earlyCue(a,earlyAlarm(upTo(11),g),BYSTANDER_CALL);assert.ok(cl.say.startsWith(BYSTANDER_CALL));
assert.doesNotMatch(EARLY_LOGIC,/fetch\(|Notification|localStorage|dawk/);

// 4. Serwer: poziom w widoku poradni; rozpoznanie (start sprawy) nadal dopiero przy odczycie <54.
const dir=new URL('../drizzle/',import.meta.url);
const sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){const s=sqlite.prepare(q);return {bind(...x){return {first:async()=>s.get(...x)??null,run:async()=>({meta:s.run(...x)}),all:async()=>({results:s.all(...x)})};}};}}};
const O='https://demo.invalid';
let now=Date.now();const real=Date.now;Date.now=()=>now;
const call=async(path,{view='K',body,who='early'}={})=>{
  const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
    headers:{'oai-authenticated-user-id':who,'X-GlukoCare-View':view,...(body?{Origin:O,'Content-Type':'application/json'}:{})}}),env);
  return {status:r.status,j:r.headers.get('content-type')?.includes('json')?await r.json():await r.text()};
};
try{
  assert.equal((await call('/api/loop/start',{body:{scenario:'hypo',role:'K'}})).status,200);
  const seen=[];
  for(let n=0;n<16;n++){
    const s=(await call('/api/loop')).j.case.sensor;
    seen.push({i:s.last.i,level:s.early.level,det:!!s.detected,earlyAt:!!s.earlyAt});
    now+=700;
  }
  const at=i=>seen.find(x=>x.i===i);
  assert.equal(at(4).level,'watch');assert.equal(at(5).level,'alarm');assert.equal(at(5).det,false,'wczesny alarm nie jest rozpoznaniem sprawy');
  assert.ok(at(5).earlyAt&&at(15).earlyAt,'krok wczesnego alarmu zostaje w widoku po nim');
  assert.equal(seen.find(x=>x.det).i,11,'sprawa rusza przy odczycie <54, jak dotąd');
  assert.equal(at(11).level,'low');
  // Inne systemy nie dostają strumienia z czujnika, więc i poziomu Sfery.
  const e=(await call('/api/loop',{view:'E'})).j.case;assert.ok(!e||!e.sensor);
}finally{Date.now=real;}

// 5. Strona Pokazu: karta Sfery z poziomami, dźwięk wyłączony do dotknięcia, okno „Krok 0” przed krokiem 1.
for(const id of ['sfCard','sfOrb','sfT','sfD','sndOn','sndMute','sndTest','sndVol','sndNote'])assert.ok(DESK_PAGE.includes('id="'+id+'"'),id);
assert.ok(DESK_PAGE.includes(EARLY_LOGIC));
for(const t of ['Uwaga: spadek istotny','Alarm: spadek alarmujący','Bardzo niska glikemia','Prognoza to nie pomiar','Krok 0 · Sfera'])assert.ok(DESK_PAGE.includes(t),t);
assert.ok(DESK_PAGE.indexOf('add("early"')<DESK_PAGE.indexOf('add("det"'),'wczesny alarm w kolejce przed alarmem czujnika');
assert.ok(DESK_PAGE.indexOf('id="sfCard"')<DESK_PAGE.indexOf('id="xPipe"'),'Sfera na górze przebiegu');
console.log('PASS: early alarm: hipo30 trend rule (watch <70, alarm <54 forecast) 30 min before <54, no forecast on gaps or stale data, no glucagon call on forecast, case still starts at <54, Pokaz card and step 0');
// 6. Koncept na stronie Sfery: te same poziomy i odesłanie do Pokazu.
const {SPHERE_PAGE}=await import('../lib/sphere-page.mjs');
assert.ok(SPHERE_PAGE.includes('id="earlyConcept"')&&SPHERE_PAGE.includes('href="/pulpit?start=1"')&&SPHERE_PAGE.includes('Prognoza to nie pomiar'));
// Okno „Krok 0” jest krótkie (readMs najwyżej 7,5 s), żeby pokaz nie czekał na nie długo przed krokiem 1.
{const {readMs}=await import('../lib/read-time.mjs');assert.ok(readMs('Krok 0 · Sfera Wczesny alarm 97 mg/dl i spada. Prognoza (nie pomiar) za 30 min: 49 mg/dl.')<=7500);assert.ok(DESK_PAGE.includes('add("early","Krok 0 · Sfera","Wczesny alarm",ea.mgdl+" mg/dl i spada. Prognoza (nie pomiar) za 30 min: "+ea.forecast+" mg/dl.")'));}
// 7. Ta sama animowana sfera co na /sfera (lib/sphere-art.mjs), z żółtą paletą „Uwaga” i czerwoną „Alarm”.
{const {SPHERE_ART_JS}=await import('../lib/sphere-art.mjs');
assert.ok(DESK_PAGE.includes(SPHERE_ART_JS)&&SPHERE_PAGE.includes(SPHERE_ART_JS),'jedna sfera na obu stronach');
assert.match(DESK_PAGE,/<canvas class="sforb" id="sfOrb"/);
assert.match(SPHERE_ART_JS,/watch: \{ c0: \[255, 248, 200\]/);assert.match(SPHERE_ART_JS,/alarm: \{ c0: \[150, 0, 20\]/);
assert.doesNotMatch(SPHERE_ART_JS,/fetch\(|localStorage|Notification/);}
{const {SPHERE_ART_JS}=await import('../lib/sphere-art.mjs');assert.ok(DESK_PAGE.includes('/*pastel:keep*/'+SPHERE_ART_JS+'/*pastel:end*/'),'jasny wygląd nie przemalowuje kolorów sfery');}
