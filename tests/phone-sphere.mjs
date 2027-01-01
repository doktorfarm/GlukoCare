// Sfera w telefonach rodzica i dziecka (Aplikacja, Makieta). Sprawdza na workerze z bazą w pamięci:
//  - zanim czujnik sprawy z Pokazu wykryje <54, telefony dostają podgląd sprawy (linked.preview) z poziomem Sfery:
//    spokój, potem „uwaga” (prognoza <70) i „alarm” (prognoza <54), a alarm rodziny się NIE zaczyna (faza idle);
//  - przy odczycie <54 telefon przechodzi w zwykły alarm rodziny (faza alert, bez podglądu), jak przed zmianą;
//  - bieg zaczęty w telefonie po sprawie (stanowisko testowe) nie dostaje podglądu;
//  - strona ma płótno sfery i pasek wczesnego alarmu, sfera w osobnym skrypcie chronionym przed jasnym wyglądem.
// Użycie: node tests/phone-sphere.mjs. Tylko dane fikcyjne.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {SPHERE_ART_JS} from '../lib/sphere-art.mjs';
import {CLIENT_SCRIPT} from '../lib/client-script.mjs';

const sqlite=new DatabaseSync(':memory:');const dir=new URL('../drizzle/',import.meta.url);
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){return {bind(...a){const s=sqlite.prepare(q);return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const real=Date.now;let now=real();Date.now=()=>now;
const O='https://demo.invalid';
const call=async(path,{view='P',body,who='sfera'}={})=>{
  const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
    headers:{'oai-authenticated-user-id':who,'X-GlukoCare-View':view,...(body?{'Origin':O,'Content-Type':'application/json'}:{})}}),env);
  return {status:r.status,payload:await r.json(),text:''};};
const state=(view='P',who)=>call('/api/state',{view,who}).then(r=>r.payload);
const loop=(view='K',who)=>call('/api/loop',{view,who}).then(r=>r.payload);
try{
  // 1. Sprawa hipo w Pokazie: telefony pokazują Sferę przed alarmem rodziny.
  const started=await call('/api/loop/start',{view:'K',body:{role:'K',scenario:'hypo'}});
  assert.equal(started.status,200);
  const seen=[];let detected=null;
  for(let i=0;i<80&&!detected;i++){
    now+=700;
    const k=(await loop('M')).case;if(k&&k.detected){detected=k.detected;break;}
    const p=await state('P'),a=await state('A');
    assert.equal(p.phase,'idle','przed odczytem <54 alarm rodziny się nie zaczyna');assert.equal(a.phase,'idle');
    assert.ok(p.linked&&p.linked.preview===true,'telefon dziecka widzi podgląd sprawy');
    assert.ok(a.linked&&a.linked.preview===true,'telefon rodzica widzi podgląd sprawy');
    const lv=p.linked.sphere?p.linked.sphere.level:'none';
    assert.equal(lv,a.linked.sphere?a.linked.sphere.level:'none','ten sam poziom u dziecka i rodzica');
    if(seen.at(-1)!==lv)seen.push(lv);
    if(lv==='watch'||lv==='alarm'){assert.ok(p.linked.sphere.forecast<70,'uwaga/alarm tylko przy prognozie <70');
      assert.ok(p.linked.sphere.mgdl>=54,'wczesny alarm przed odczytem <54');}
  }
  assert.ok(detected,'czujnik sprawy wykrył epizod');
  assert.ok(seen.includes('calm')&&seen.includes('watch')&&seen.includes('alarm'),'spokój → uwaga → alarm: '+seen.join(','));
  assert.ok(seen.indexOf('watch')<seen.indexOf('alarm'),'uwaga przed alarmem');
  // 2. Przy odczycie <54 zwykły alarm rodziny, bez podglądu.
  const a2=await state('A');
  assert.equal(a2.phase,'alert');assert.equal(a2.received,detected);
  assert.ok(a2.linked&&!a2.linked.preview,'po wykryciu to już sprawa, nie podgląd');
  assert.equal(a2.linked.sphere.level,'low');
  // 3. Bieg zaczęty w telefonie po sprawie: bez podglądu.
  const other='sfera2';
  await call('/api/loop/start',{view:'K',who:other,body:{role:'K',scenario:'hypo'}});
  now+=700*6;await loop('M',other);
  now+=10;assert.equal((await call('/api/start',{who:other,body:{scenario:'quick'}})).status,200);
  now+=700;await loop('M',other);const p3=await state('P',other);
  assert.ok(!p3.linked||!p3.linked.preview,'bieg z telefonu nie jest nadpisany podglądem');
  // 4. Strona.
  const page=await (await worker.fetch(new Request(O+'/',{headers:{'oai-authenticated-user-id':'sfera'}}),env)).text();
  assert.match(page,/<canvas class="fsphere" id="famOrb"/);assert.match(page,/id="famEarly" role="status" hidden/);
  assert.ok(page.includes('<script data-sphere>/*pastel:keep*/'+SPHERE_ART_JS+'/*pastel:end*/</script>'),'sfera w osobnym skrypcie');
  assert.match(CLIENT_SCRIPT,/function famSphere/);assert.match(CLIENT_SCRIPT,/to prognoza, nie pomiar/);
  assert.match(CLIENT_SCRIPT,/Alarm do bliskich ruszy, jeśli odczyt spadnie poniżej 54/);
  console.log('phone-sphere: ok ('+seen.join(' → ')+')');
}finally{Date.now=real;}
