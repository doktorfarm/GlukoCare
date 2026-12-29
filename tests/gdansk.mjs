// Glucagon in Gdańsk (lib/gdansk.mjs planKits/nearestKit, page lib/gdansk-page.mjs, worker /gdansk): where to put N
// public kits so that a bystander reaches an open one fast, at day, evening and night. Checks the map frame, the
// optimiser against brute force on a small case, that closed kits never count or get named, that the page computes
// what the module does, and that nothing reads the phone's position.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {GDANSK_DATA_SOURCE} from '../lib/gdansk-data.mjs';
import {DISTRICTS,districtPolygons,inside,detour,TARGETS,PLAN_HOURS,CAP,project,unproject,metresBetween,walkMin,isOpenAt,inSea,demandPoints,candidateSites,planKits,nearestKit} from '../lib/gdansk.mjs';
import {GDANSK_PAGE,GDANSK_SCRIPT_MARK} from '../lib/gdansk-page.mjs';
import {siteNav,NAV_WORKER,NAV_PAGES} from '../lib/site-nav.mjs';
import worker from '../worker/index.js';

const at=id=>{const d=DISTRICTS.find(x=>x.id===id);return project(d.lat,d.lon);};

// 1. Map frame: real distances within a few percent, round trip lat/lon ↔ map, districts on land, the sea is the sea.
const km=metresBetween(at('srodmiescie'),at('oliwa'))/1000;
assert.ok(km>8&&km<10,'Śródmieście–Oliwa about 9 km in a straight line, got '+km);
const back=unproject(...Object.values(project(54.35,18.65)));assert.ok(Math.abs(back.lat-54.35)<1e-4&&Math.abs(back.lon-18.65)<1e-4);
const polys=districtPolygons();
assert.equal(DISTRICTS.length,35,'all 35 districts of Gdańsk');
DISTRICTS.forEach((d,i)=>assert.ok(inside(project(d.lat,d.lon),polys[i]),d.name+': centre inside its boundary'));
assert.equal(DISTRICTS.reduce((a,d)=>a+d.pop,0),GDANSK_DATA_SOURCE.total,'residents add up to the city data');
assert.ok(inSea(project(54.44,18.75)),'the gulf is sea');
assert.equal(walkMin({x:0,y:0},{x:0,y:0}),0);
const D=demandPoints(),C=candidateSites();
assert.ok(D.every(p=>!inSea(p)),'nobody lives in the sea');assert.ok(C.every(c=>!inSea(c)),'no kit in the sea');
for(const d of DISTRICTS){const mine=D.filter(p=>p.district===d.id);assert.ok(mine.length>0,d.name+' has people');
  assert.ok(Math.abs(mine.reduce((a,p)=>a+p.w,0)-d.pop)<=mine.length,d.name+' keeps its residents on the grid');
  const i=DISTRICTS.indexOf(d);if(mine.length>1)assert.ok(mine.every(p=>inside(p,polys[i])),d.name+': its cells lie inside its boundary');}
assert.equal(detour('srodmiescie','nieznana'),detour(),'no measurement → the default factor');
assert.equal(detour('zaspa-m','wrzeszcz-d'),detour('wrzeszcz-d','zaspa-m'),'measured factor works both ways');
assert.equal(detour('stogi','stogi'),1.3,'east of the measured network: default 1.3');
assert.ok(detour('mlyniska','mlyniska')>2,'port and railway make Młyniska a detour');
const a={x:400,y:300,district:'mlyniska'},b={x:420,y:300,district:'mlyniska'};assert.ok(walkMin(a,b)>walkMin({x:400,y:300},{x:420,y:300}),'measured detour lengthens the walk');
assert.equal(new Set(C.map(c=>c.id)).size,C.length,'candidate ids are unique');

// 2. Opening hours: past midnight and all day.
assert.equal(isOpenAt(0.5,{open:4,close:1}),true);assert.equal(isOpenAt(2,{open:4,close:1}),false);assert.equal(isOpenAt(2,{open:0,close:24}),true);
assert.equal(isOpenAt(17,{open:7,close:17}),false);

// 3. The plan: no kits covers nobody, more kits never cover fewer, same input gives the same plan, swap never worse.
assert.equal(planKits({count:0}).coveredPct,0);
const p10=planKits({count:10}),p30=planKits({count:30}),p30b=planKits({count:30});
assert.deepEqual(p30.sites.map(s=>s.id),p30b.sites.map(s=>s.id),'deterministic');
assert.ok(p30.coveredPct>=p10.coveredPct);
for(let i=1;i<p30.curve.length;i++)assert.ok(p30.curve[i]>=p30.curve[i-1],'greedy curve never falls');
assert.ok(p30.score>=p30.greedyScore,'1-swap never makes the plan worse');
assert.equal(new Set(p30.sites.map(s=>s.id)).size,30,'no site twice');
const loose=planKits({count:30,oneWay:TARGETS[2].oneWay});assert.ok(loose.coveredPct>p30.coveredPct,'a looser target covers more');
assert.throws(()=>planKits({count:5,oneWay:0}),RangeError);assert.throws(()=>planKits({count:5,oneWay:CAP+1}),RangeError);

// 4. Night: a school or a day pharmacy covers nobody at 2:00. Only those kinds → nobody covered at night.
const day=planKits({count:20,kinds:['pharmacy','school']});
assert.equal(day.perHour.find(h=>h.id==='noc').coveredPct,0,'closed at night: nobody covered');
assert.ok(day.perHour.find(h=>h.id==='dzien').coveredPct>0);
const indoor=planKits({count:30,kinds:['pharmacy','school','station','allday']}),all=planKits({count:30});
assert.ok(all.perHour.find(h=>h.id==='noc').coveredPct>indoor.perHour.find(h=>h.id==='noc').coveredPct,'outdoor 24 h cabinets cover more at night');
assert.ok(indoor.sites.every(s=>s.kind!=='cabinet'));

// 5. Optimal on a small case (brute force over all pairs), for the coverage it promises.
const smallC=C.filter(c=>['wrzeszcz-d','zaspa-r','przymorze-w','oliwa'].includes(c.district)&&c.kind!=='cabinet');
const smallD=D.filter(d=>['wrzeszcz-d','zaspa-r','przymorze-w','oliwa'].includes(d.district));
const cov=ids=>planKits({count:ids.length,candidates:smallC.filter(c=>ids.includes(c.id)),demand:smallD,swap:false}).coveredPct;
let bestPair=0;for(let i=0;i<smallC.length;i++)for(let j=i+1;j<smallC.length;j++)bestPair=Math.max(bestPair,cov([smallC[i].id,smallC[j].id]));
const opt=planKits({count:2,candidates:smallC,demand:smallD,oneWay:TARGETS[0].oneWay});
assert.ok(opt.coveredPct>=bestPair-0.1,'greedy + swap reaches the best pair: '+opt.coveredPct+' vs '+bestPair);

// 6. Alarm at a point: the open kit nearest is named, never a closed one; nothing open → none; sea flagged.
const kits=[{id:'a',name:'szkoła',x:500,y:300,open:7,close:17},{id:'b',name:'całodobowy',x:540,y:300,open:0,close:24}];
assert.equal(nearestKit({x:498,y:300},12,kits).nearest.id,'a');
const night=nearestKit({x:498,y:300},2,kits);assert.equal(night.nearest.id,'b');assert.equal(night.closedCloser[0].id,'a','closer but closed is listed, not named');
assert.equal(nearestKit({x:498,y:300},2,[kits[0]]).nearest,null);
assert.equal(nearestKit(project(54.44,18.75),12,kits).inSea,true);
assert.throws(()=>nearestKit({x:NaN,y:1},12,kits),RangeError);assert.throws(()=>nearestKit({x:1,y:1},24,kits),RangeError);

// 7. The page computes the same plan as the module and never asks for the phone's position or gives a dose.
const start=GDANSK_PAGE.indexOf(GDANSK_SCRIPT_MARK),logic=GDANSK_PAGE.slice(start+GDANSK_SCRIPT_MARK.length,GDANSK_PAGE.indexOf('(function(){',start));
const ctx={};vm.createContext(ctx);vm.runInContext(logic+'\nthis.r=planKits({count:25,oneWay:5});this.n=nearestKit(project(54.38,18.62),2,this.r.sites);',ctx);
const mine=planKits({count:25,oneWay:5});
assert.deepEqual(JSON.parse(JSON.stringify(ctx.r.sites.map(s=>s.id))),mine.sites.map(s=>s.id),'page = module');
assert.equal(ctx.n.nearest?.id,nearestKit(project(54.38,18.62),2,mine.sites).nearest?.id);
assert.doesNotMatch(GDANSK_PAGE,/geolocation|watchPosition|getCurrentPosition/,'no phone GPS');
assert.doesNotMatch(GDANSK_PAGE,/\b\d+(?:[.,]\d+)?\s*(?:mg|ml)\b/i,'no doses');
assert.match(GDANSK_PAGE,/Zadzwoń pod 112/);assert.match(GDANSK_PAGE,/pozycja symulowana/);

// 8. Served by the worker (GET only), in the menu, linked to the single-point page.
const r=await worker.fetch(new Request('https://x.test/gdansk',{headers:{'oai-authenticated-user-id':'gdansk'}}),{});
assert.equal(r.status,200);const html=await r.text();
assert.match(html,/<h1>Glukagon w Gdańsku<\/h1>/);assert.match(html,/id="navGdansk" href="\/gdansk" aria-current="page"/);assert.match(html,/GlukoCare ciemny high-tech/);
assert.equal((await worker.fetch(new Request('https://x.test/gdansk',{method:'POST',headers:{'oai-authenticated-user-id':'gdansk'}}),{})).status,405);
assert.match(siteNav(NAV_PAGES,'start'),/id="navGdansk" href="gdansk.html"/);assert.match(siteNav(NAV_WORKER,'gdansk'),/summary data-here="1"/);
assert.ok(PLAN_HOURS.some(h=>h.hour<5),'night is part of the plan');

console.log('PASS: Gdańsk glucagon plan: map frame, people on land, monotone and deterministic greedy + swap, best pair on a small case, closed kits never named, page = module, no phone GPS, no doses, worker route');
