// Keeps docs/proces.md in step with worker/index.js: every phase, desk phase, action address and demo timing the
// code can produce must be in the diagrams, and the diagrams must not name states the code does not have.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const doc=readFileSync(new URL('../docs/proces.md',import.meta.url),'utf8');
const src=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8');
const blocks=[...doc.matchAll(/```mermaid\n([\s\S]*?)```/g)].map(m=>m[1]);
assert.deepEqual(blocks.map(b=>b.split('\n')[0].trim()),['stateDiagram-v2','stateDiagram-v2','sequenceDiagram','sequenceDiagram','flowchart LR','flowchart TD','stateDiagram-v2']);
for(const b of blocks)assert.doesNotMatch(b,/;/,'no statement separators inside a diagram');

// Phases the code can produce: the strings in the expression that computes `phase`, plus "idle" for no run.
const phaseExpr=src.match(/const phase=([\s\S]*?);\n/)[1];
const codePhases=new Set(['idle',...[...phaseExpr.matchAll(/"([a-z_]+)"/g)].map(m=>m[1])].filter(p=>!['A','B'].includes(p)));
// States in diagram 1 (accepted is drawn twice, as accepted_A and accepted_B; the desk queue is a reference).
const states=b=>[...b.matchAll(/state "[^"]*" as (\w+)/g)].map(m=>m[1]);
const docPhases=new Set(states(blocks[0]).map(s=>s.replace(/_[AB]$/,'')).filter(s=>s!=='desk'));
assert.deepEqual([...docPhases].sort(),[...codePhases].sort(),'diagram 1 states = phases in stateOf');
for(const s of states(blocks[0]))assert.match(blocks[0],new RegExp('(-->|\\[\\*\\] -->) '+s+'\\b'),s+' is reachable');

const deskExpr=src.match(/const deskPhase=([\s\S]*?);\n/)[1];
const codeDesk=new Set([...deskExpr.matchAll(/"([a-z_]+)"/g)].map(m=>m[1]).filter(p=>p!=='failed')); // "failed" is the stored desk_result, shown as unresolved
const docDesk=new Set(states(blocks[1]));
assert.deepEqual([...docDesk].sort(),[...codeDesk].sort(),'diagram 2 states = desk phases in stateOf');
// Desk step gates in the code match the arrows of diagram 2.
const gates=JSON.parse(src.match(/const gate=\((\{[^}]*\})\)/)[1].replace(/ /g,''));
assert.deepEqual(gates,{"desk-accept":"waiting","desk-attempt":"owned","desk-confirm":"attempted","desk-fail":"attempted"});
assert.match(blocks[1],/waiting --> owned/);assert.match(blocks[1],/owned --> attempted/);
assert.match(blocks[1],/attempted --> confirmed/);assert.match(blocks[1],/attempted --> unresolved/);

// Every action address appears in the use-case diagram.
const actions=JSON.parse(src.match(/!\[("start"[^\]]*)\]\.includes\(action\)/)[1].replace(/^/,'[').replace(/$/,']'));
assert.equal(actions.length,12);
for(const a of actions)assert.ok(blocks[4].includes('/api/'+a),a+' in diagram 5');

// The timing table matches the constants.
const ms=name=>Number(src.match(new RegExp('const '+name+'=(\\d+);'))[1]);
for(const name of ['DELAY','DEMO_WINDOW','FAMILY_CONTACT_WINDOW','DESK_WINDOW','STALE_AFTER','ZRM_WINDOW']){
  const row=doc.match(new RegExp('\\| `'+name+'` \\| ([\\d,]+) s \\|'));
  assert.ok(row,name+' in the table');
  assert.equal(Number(row[1].replace(',','.'))*1000,ms(name),name);
}
// The timings the diagrams quote are the same numbers.
const s=x=>String(x/1000).replace('.',',')+' s';
assert.ok(blocks[0].includes(s(ms('DELAY')))&&blocks[0].includes(s(ms('DEMO_WINDOW')))&&blocks[0].includes(s(ms('FAMILY_CONTACT_WINDOW')))&&blocks[0].includes(s(ms('STALE_AFTER'))));
assert.ok(blocks[1].includes(s(ms('DESK_WINDOW'))));

// Diagram 3 follows the scripted "delivery" scenario step by step, with the same times.
const delivery=src.match(/delivery:\[([\s\S]*?)\n  \],/)[1];
const times=[...delivery.matchAll(/\[(\d+),/g)].map(m=>Number(m[1])).filter(t=>t>0);
for(const t of times)assert.ok(blocks[2].includes(String(t/1000).replace('.',',')+' s'),'diagram 3 has the step at '+t+' ms');

// Access table in the code matches diagram 5.
assert.match(src,/const ACCESS=\{live:\["P","A","B","D"\],zrm:\["P","A","B","D"\],research:\["R"\],calc:\["P","A","B","D"\],chat:\["P","A","B","D"\],loop:\["K","E","M","C","Q","Z","W","N"\]\};/);
assert.match(blocks[4],/subgraph chat\["Wiadomości: P, A, B, D"\]/);assert.match(blocks[4],/A & B --- UC16\n/);assert.match(blocks[4],/D --- UC17\n/);
assert.match(blocks[4],/subgraph calc\["Kalkulatory bez dawek: P, A, B, D"\]/);assert.match(blocks[4],/P & A & B & D --- UC14\n/);
const calcNames=Object.keys(await import('../lib/diabetes-calc.mjs').then(m=>m.CALCULATORS));
assert.ok(blocks[4].includes('/api/calc/'+calcNames.join(', ')),'diagram 5 lists every calculator');
assert.match(blocks[4],/subgraph live\["Symulacja na żywo: P, A, B, D"\]/);assert.match(blocks[4],/subgraph research\["Dane badawcze: tylko R"\]/);
assert.match(blocks[4],/R --- UC11 & UC12 & UC13\n/);
assert.doesNotMatch(blocks[4],/R --- [^\n]*UC([1-9]|10)\b(?![0-9])/,'researcher has no live use cases');

// Diagram 7: the ZRM states are exactly the case phases in lib/zrm.mjs, with the gate on the desk's "no contact".
{
 const {ZRM_PHASES}=await import('../lib/zrm.mjs');
 assert.deepEqual(states(blocks[6]).sort(),[...ZRM_PHASES].sort(),'diagram 7 states = ZRM_PHASES');
 for(const s of ZRM_PHASES)assert.match(blocks[6],new RegExp('(-->|\\[\\*\\] -->) '+s+'\\b'),s+' is reachable');
 const zrmSrc=readFileSync(new URL('../lib/zrm.mjs',import.meta.url),'utf8');
 assert.match(zrmSrc,/return deskPhase === "unresolved" \? "available" : "none";/);
 assert.ok(blocks[6].includes(s(ms('ZRM_WINDOW'))),'diagram 7 quotes the window');
 assert.match(blocks[4],/D --- UC19 & UC20\n/);
}
// Wording rules from CLAUDE.md that the diagrams must keep.
assert.match(doc,/Kontakt nie jest dowodem udzielenia pomocy/);
assert.match(doc,/sprawa pozostaje otwarta/i);
assert.doesNotMatch(doc,/rozwiązan|sukces|pomoc udzielon/i);
console.log('PASS: process diagrams match the code: '+codePhases.size+' phases, '+codeDesk.size+' desk phases, '+actions.length+' actions, 6 timings, delivery scenario, ZRM states');
