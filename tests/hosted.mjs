// Runs the full smoke suite against hosted/minisql.js instead of node:sqlite,
// to prove the hosted (browser) build behaves exactly like the worker on D1/SQLite.
import {readFileSync,writeFileSync,rmSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createMiniDb} from '../hosted/minisql.js';

// Differential check: the same statements on real SQLite and on minisql must agree.
const schema="CREATE TABLE t (id TEXT PRIMARY KEY NOT NULL, a INTEGER, b INTEGER, s TEXT);ALTER TABLE t ADD COLUMN k TEXT NOT NULL DEFAULT 'manual';";
const real=new DatabaseSync(':memory:'),mini=createMiniDb();
real.exec(schema);mini.exec(schema);
const both=(sql,...args)=>{const r=real.prepare(sql).run(...args).changes,m=mini.prepare(sql).run(...args).changes;assert.equal(Number(m),Number(r),sql);return m;};
const rows=()=>{const r=real.prepare('SELECT * FROM t WHERE id=?'),m=mini.prepare('SELECT * FROM t WHERE id=?');
 for(const id of ['x','y','z']){const a=r.get(id),b=m.get(id);assert.deepEqual(b?{...b}:b,a?{...a}:a,'row '+id);}};
both("INSERT INTO t(id,a,b) VALUES(?,?,?)",'x',5,null);
both("INSERT INTO t(id,a,b,s) VALUES(?,?,?,?)",'y',null,7,'q');
both("INSERT INTO t(id,a) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET a=excluded.a,b=NULL,s='r'",'x',9);rows();
assert.equal(both("INSERT INTO t(id,a,s) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",'x',1,'no'),0);rows();   // existing row untouched
assert.equal(both("INSERT INTO t(id,a,s) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING",'z',3,'[]'),1);rows();
assert.equal(both("UPDATE t SET s=? WHERE id=? AND s=?",'["a"]','z','[]'),1);                               // compare-and-swap on text
assert.equal(both("UPDATE t SET s=? WHERE id=? AND s=?",'["b"]','z','[]'),0);rows();
for(const [sql,args] of [
 ["UPDATE t SET s='n' WHERE b<?",[100]],             // NULL < 100 must not match
 ["UPDATE t SET s='m' WHERE ?-a<?",[10,5]],           // NULL arithmetic must not match
 ["UPDATE t SET s='k' WHERE a<?",[9]],                // strict <, boundary
 ["UPDATE t SET s='j' WHERE a<=?",[9]],
 ["UPDATE t SET s='i' WHERE b IS ?",[null]],
 ["UPDATE t SET s='h' WHERE b IS NOT ? AND k='manual'",[null]],
 ["UPDATE t SET a=b,b=a WHERE id=?",['y']],           // SET reads old values
 ["UPDATE t SET b=?,a=NULL,s=COALESCE(s,'z') WHERE id=? AND a IS NOT NULL",[1,'x']],
 ["UPDATE t SET s='g' WHERE COALESCE(s,'A')=? AND ?<a+?",['j',1,2]],
])both(sql,...args);
rows();
assert.throws(()=>mini.prepare("UPDATE t SET a=1 WHERE a=1 OR b=2"),/OR is not supported/);
assert.throws(()=>mini.prepare("DELETE FROM t"),/unsupported statement/);
assert.throws(()=>mini.prepare("UPDATE t SET nope=1").run(),/no such column/);
console.log('PASS: minisql agrees with SQLite on NULLs, IS, <, SET order, COALESCE, upsert, DO NOTHING, compare-and-swap; rejects unsupported SQL');

const source=readFileSync(new URL('./smoke.mjs',import.meta.url),'utf8');
const swaps=[
 ["import {DatabaseSync} from 'node:sqlite';","import {createMiniDb} from '../hosted/minisql.js';"],
 ["new DatabaseSync(':memory:')","createMiniDb()"]
];
let patched=source;
for(const [from,to] of swaps){
 if(patched.split(from).length!==2)throw new Error('tests/hosted.mjs: expected exactly one "'+from+'" in smoke.mjs');
 patched=patched.replace(from,to);
}
// Every table the migrations create is per-account state; the hosted page must save it and restore it, or other tabs
// and devices would never see it (found when messages did not reach the second tab).
{
 const {readdirSync}=await import('node:fs');
 const host=readFileSync(new URL('../hosted/host.js',import.meta.url),'utf8');
 const tables=readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql'))
  .flatMap(f=>[...readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8').matchAll(/CREATE TABLE (\w+)/g)].map(m=>m[1]));
 assert.deepEqual(tables,['demo','research','chat','zrm','room','room_member','loop']);
 // Rooms join different accounts of one server; the hosted page has one viewer, so it neither keeps them nor shows them.
 assert.ok(!/Row\("room/.test(host),'host.js keeps no room tables');assert.ok(host.includes('getElementById("roomCard")?.remove()'),'host.js hides the room card');
 for(const t of tables.filter(t=>!t.startsWith('room'))){
  assert.ok(host.includes('store.getRow("'+t+'", owner)'),'host.js saves '+t);
  assert.ok(host.includes('store.putRow("'+t+'", body.'),'host.js restores '+t);
 }
}
const tmp=new URL('./.hosted-smoke.tmp.mjs',import.meta.url);
writeFileSync(tmp,patched);
try{await import(tmp.href);console.log('PASS: full smoke suite on the hosted SQL engine');}
finally{rmSync(tmp,{force:true});}
