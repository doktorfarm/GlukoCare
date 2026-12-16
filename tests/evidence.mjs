// Evidence register (lib/evidence.mjs): every threshold, formula and source string in the code has an entry; entries
// are well-formed and agree with docs/badania/wytyczne.md; the API, calculator results and the card show them.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {EVIDENCE,EVIDENCE_AS_OF,CERTAINTY,KINDS,CALC_EVIDENCE,evidenceFor,reviewDue,evidenceList} from '../lib/evidence.mjs';
import {DEFINITIONS} from '../lib/cgm-metrics.mjs';
import {SOURCES,CALCULATORS} from '../lib/diabetes-calc.mjs';
import {CGM_TARGETS,DKA,HYPO} from '../lib/ebm.mjs';
import worker from '../worker/index.js';

// 1. Coverage: every leaf of the CGM definitions and every calculator source is covered, and nothing else is claimed.
const leaves=(o,prefix)=>Object.entries(o).flatMap(([k,v])=>v&&typeof v==='object'&&!Array.isArray(v)?leaves(v,prefix+'.'+k):[prefix+'.'+k]);
const code=[...leaves({thresholds:DEFINITIONS.thresholds,sufficiency:DEFINITIONS.sufficiency,gmi:DEFINITIONS.gmi,mgdlPerMmol:DEFINITIONS.mgdlPerMmol},'cgm'),
 ...Object.keys(SOURCES).map(k=>'calc.SOURCES.'+k),...leaves({CGM_TARGETS,DKA,HYPO},'ebm')];
const covered=EVIDENCE.flatMap(e=>e.covers);
for(const c of code)assert.ok(covered.includes(c),'no evidence entry for '+c);
for(const c of covered)assert.ok(code.includes(c),'entry covers something the code does not have: '+c);
assert.deepEqual(Object.keys(DEFINITIONS).sort(),['gmi','id','mgdlPerMmol','sources','sufficiency','thresholds'],'a new kind of definition needs a register entry and this list');

// 2. Every DOI and PMC id quoted in the code's source strings is in the register.
const ids=s=>[...s.matchAll(/doi:\s*(10\.\d{4,9}\/[^\s,;:)]+)|(PMC\d+)/g)].map(m=>m[1]||m[2]);
const known=new Set(EVIDENCE.flatMap(e=>[e.doi,e.pmc].filter(Boolean)));
for(const s of [...DEFINITIONS.sources,...Object.values(SOURCES)])for(const id of ids(s))assert.ok(known.has(id),'source '+id+' missing from the register');

// 3. Entries are well-formed.
assert.equal(new Set(EVIDENCE.map(e=>e.id)).size,EVIDENCE.length,'unique ids');
for(const e of EVIDENCE){
 assert.match(e.id,/^[a-z0-9-]+$/);assert.ok(e.title&&e.statement&&e.citation,e.id);
 assert.ok(Object.hasOwn(CERTAINTY,e.certainty),e.id+' certainty');assert.ok(Object.hasOwn(KINDS,e.kind),e.id+' kind');
 assert.match(e.checked,/^\d{4}-\d{2}-\d{2}$/);assert.ok(e.checked<=EVIDENCE_AS_OF,e.id+' checked after the register date');
 assert.ok(e.grade===null||['A','B','C','E'].includes(e.grade),e.id+' grade');
 if(e.doi)assert.match(e.doi,/^10\.\d{4,9}\/\S+$/);if(e.pmc)assert.match(e.pmc,/^PMC\d+$/);
 assert.ok(Number.isInteger(e.reviewMonths)&&e.reviewMonths>=12&&e.reviewMonths<=120,e.id+' review interval');
 assert.ok(e.usedIn.length>0,e.id+' is used somewhere');
 assert.doesNotMatch(e.statement+e.title,/dawk|jednost(ek|ki) insuliny|bolus|przelicznik/i,'no dosing in the register');
 assert.ok(Object.isFrozen(e)&&Object.isFrozen(e.covers),e.id+' frozen');
}
// Where an entry says it is used, that name exists.
for(const e of EVIDENCE)for(const u of e.usedIn){const [file,name]=u.split(':');const mod=await import('../'+file);assert.ok(name in mod,u);}
// Each calculator has evidence, and its evidence covers that calculator's sources.
assert.deepEqual(Object.keys(CALC_EVIDENCE).sort(),Object.keys(CALCULATORS).sort());
for(const [calc,list] of Object.entries(CALC_EVIDENCE))for(const id of list)assert.ok(EVIDENCE.some(e=>e.id===id),calc+': '+id);
assert.ok(EVIDENCE.find(e=>e.id==='attd-2019-active').certainty==='M','an unconfirmed requirement stays marked as unconfirmed');

// 4. Agreement with docs/badania/wytyczne.md: each entry has its row, with the same check date.
const md=readFileSync(new URL('../docs/badania/wytyczne.md',import.meta.url),'utf8').split('\n').filter(l=>l.startsWith('| '));
const KEY={'attd-2019-ranges':'dci19-0028','attd-2019-active':'dci19-0028','ispad-2022-cgm':'PMC10107615','ispad-2024-targets':'PMC11854972','gmi-2018':'dc18-1581',
 'adag-2008':'dc08-0545','ww-wbt':'Wymienniki WW i WBT','who-adult-bmi':'WHO Growth Reference 2007','who-2007-bmi':'WHO Growth Reference 2007','ckd-epi-2021':'CKD-EPI 2021',
 'schwartz-2009':'PMC2653687','kdigo-2024':'KDIGO 2024','homa-1985':'HOMA1-IR','glucose-molar':null,
 'ispad-2022-dka':'pedi.13406','isped-2024-hypo':'fendo.2024.1387537)','isped-2024-after':'ISPED 2024: po glukagonie','isped-2024-exercise':'ISPED 2024: wysiłek','isped-2024-alcohol':'ISPED 2024: alkohol','isped-2024-school':'ISPED 2024: szkoła','ispad-2022-hypo':'ISPAD 2022: hipoglikemia (Abraham','nasemso-2017-release':'NASEMSO National Model'};
assert.deepEqual(Object.keys(KEY).sort(),EVIDENCE.map(e=>e.id).sort(),'every entry has a row key here');
for(const e of EVIDENCE){if(!KEY[e.id])continue;
 const row=md.find(l=>l.includes(KEY[e.id]));assert.ok(row,e.id+': row in wytyczne.md');
 assert.ok(row.includes(e.checked),e.id+': check date '+e.checked+' as in wytyczne.md');
 const mdCert=row.split('|').at(-3).trim();assert.ok(mdCert.split(/\s*\/\s*|\s+/).includes(e.certainty),e.id+': certainty '+e.certainty+' vs "'+mdCert+'"');
}

// 5. Review dates and the list.
assert.equal(reviewDue({checked:'2026-12-06',reviewMonths:12}),'2027-12-06');assert.equal(reviewDue({checked:'2026-12-08',reviewMonths:36}),'2029-12-08');assert.equal(reviewDue({checked:'2026-12-08',reviewMonths:18}),'2028-06-08');
let list=evidenceList('2027-12-05');assert.equal(list.entries.filter(e=>e.overdue).length,0);
list=evidenceList('2027-12-06');assert.deepEqual(list.entries.filter(e=>e.overdue).map(e=>e.id),['attd-2019-ranges','attd-2019-active','ispad-2022-cgm','ispad-2024-targets']);
assert.equal(list.entries[0].due,'2027-12-06');assert.equal(list.entries[0].kindText,KINDS.consensus);assert.match(list.note,/Nie jest zaleceniem/);
assert.deepEqual(evidenceFor('a1c').map(e=>e.id),['adag-2008','gmi-2018','glucose-molar']);assert.deepEqual(evidenceFor('nic'),[]);
assert.deepEqual(Object.keys(evidenceFor('homa')[0]).sort(),['certainty','certaintyText','checked','grade','id','kind','title']);

// 6. API: every view reads the register; calculator results carry their evidence.
const call=(path,o={})=>worker.fetch(new Request('https://demo.invalid'+path,{...o,headers:{'oai-authenticated-user-id':'ev','Origin':'https://demo.invalid','Content-Type':'application/json',...o.headers}}),{});
for(const v of ['P','A','B','D','R']){const r=await call('/api/evidence',{headers:{'X-GlukoCare-View':v}});assert.equal(r.status,200);assert.equal((await r.json()).entries.length,EVIDENCE.length);}
assert.equal((await call('/api/evidence')).status,400);assert.equal((await call('/api/evidence',{method:'POST',body:'{}',headers:{'X-GlukoCare-View':'P'}})).status,405);
assert.equal((await worker.fetch(new Request('https://demo.invalid/api/evidence',{headers:{'X-GlukoCare-View':'P'}}),{})).status,401);
let r=await call('/api/calc/egfr',{method:'POST',body:JSON.stringify({creatinine:0.9,ageYears:40,sex:'M'}),headers:{'X-GlukoCare-View':'A'}});assert.equal(r.status,200);
assert.deepEqual((await r.json()).evidence,evidenceFor('egfr'));

// 7. Client: the calculator shows its basis; the card loads the register once, on first opening, and marks overdue reviews.
const page=await (await worker.fetch(new Request('https://demo.invalid/',{headers:{'oai-authenticated-user-id':'ev'}}),{})).text();
assert.match(page,/<details id="evDetails"><summary>Na czym to się opiera/);
const script=page.match(/<script>([\s\S]*?)<\/script>/)[1];
const els=new Map(),asked=[];
const make=tag=>({tag,dataset:{},kids:[],value:'',attributes:{},className:'',textContent:'',setAttribute(k,v){this.attributes[k]=v;},append(...n){this.kids.push(...n);},
 replaceChildren(...n){this.kids=n;this.children=n;},querySelectorAll(){return [];},classList:{add(){},remove(){},toggle(){}},getBoundingClientRect(){},addEventListener(){},style:{}});
const g=id=>{if(!els.has(id))els.set(id,make('div'));return els.get(id);};
let today='2027-12-06';
const ctx=vm.createContext({document:{hidden:false,getElementById:g,createElementNS:(n,t)=>make(t),createElement:make,addEventListener(){}},
 addEventListener(){},setInterval(){},matchMedia:()=>({matches:true,addEventListener(){}}),performance:{now:()=>0},requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,Intl,
 location:{href:'https://demo.invalid/?widok=opiekun'},
 fetch:async(u,o={})=>{asked.push(u);
  if(u==='/api/evidence')return Response.json(evidenceList(today));
  if(u.startsWith('/api/calc/'))return Response.json({calculator:'homa',result:{homaIr:2.5,source:'x'},evidence:evidenceFor('homa')});
  return Response.json({phase:'idle',samples:[]});}});
vm.runInContext(script,ctx);const settle=async()=>{for(let i=0;i<6;i++)await new Promise(setImmediate);};await settle();
assert.ok(!asked.includes('/api/evidence'),'not read before the card is opened');
g('evDetails').open=true;g('evDetails').ontoggle();await settle();g('evDetails').ontoggle();await settle();
assert.equal(asked.filter(u=>u==='/api/evidence').length,1,'read once');
const items=g('evList').children;assert.equal(items.length,EVIDENCE.length);
const first=items[0];assert.equal(first.kids[0].textContent,'Zakresy glikemii w CGM i 14 dni noszenia');
assert.match(first.kids[2].textContent,/doi:10\.2337\/dci19-0028 · konsensus ekspertów · pewność S · sprawdzono 2026-12-06 · przegląd do 2027-12-06$/);
assert.equal(first.kids[3]?.textContent,' · przegląd po terminie');
assert.equal(items.find(li=>li.kids[0].textContent.startsWith('eGFR u dorosłych')).kids.length,3,'not overdue: no mark');
assert.match(g('evNote').textContent,/Nie jest zaleceniem.*Stan rejestru: 2026-12-16/);
g('calcTabs').children.at(-1).onclick();await g('calcGo').onclick();await settle();
assert.deepEqual(g('calcEv').children.map(li=>li.textContent),['Podstawa: HOMA1-IR (insulinooporność) · wzór z badania (walidacja w populacji badania) · pewność M (z wiedzy modelu, do sprawdzenia), sprawdzono 2026-12-08.']);
console.log('PASS: evidence register: every threshold and source covered, well-formed, matches wytyczne.md, review dates, API, calculator basis, card');
