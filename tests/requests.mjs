// Request bodies: any JSON may arrive (a number, a string, null, an array, an empty object). Every POST endpoint must
// answer it with its own 4xx (or carry on, where nothing is required), never with the 503 of an exception.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {createMiniDb} from '../hosted/minisql.js';

const dir=new URL('../drizzle/',import.meta.url),store=createMiniDb();
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())store.exec(readFileSync(new URL(f,dir),'utf8'));
const env={DB:{prepare(q){const s=store.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}}};
const O='http://127.0.0.1';
const post=(path,view,body)=>worker.fetch(new Request(O+path,{method:'POST',body,
  headers:{'oai-authenticated-user-id':'requests-test',Origin:O,'Content-Type':'application/json','X-GlukoCare-View':view}}),env);

const ODD=['5','"tekst"','null','[]','true','{}','{"role":5,"run":[],"text":{},"scenario":7,"format":null,"place":{"x":"a"}}'];
const ENDPOINTS=[['/api/start','P'],['/api/sensor-loss','P'],['/api/accept','A'],['/api/contact','B'],['/api/desk-accept','D'],
  ['/api/chat/grupa/send','P'],['/api/chat/grupa/read','A'],['/api/chat/consent','A'],['/api/chat/decide','D'],
  ['/api/zrm/prepare','D'],['/api/zrm/handover','D'],['/api/research/export','R'],['/api/calc/bmi','P'],['/api/calc/egfr','D']];
let n=0;
for(const [path,view] of ENDPOINTS)for(const body of ODD){
  const r=await post(path,view,body),text=await r.text();n++;
  assert.ok(r.status<500,path+' '+body+' → '+r.status+' '+text);
  assert.ok(r.status===200||JSON.parse(text).error,path+' '+body+': a refusal says why');
}
// Starting with no scenario field is allowed (it starts the manual run); a wrong scenario type is refused.
assert.equal((await post('/api/start','P','{"scenario":7}')).status,400);
assert.equal((await post('/api/start','P','{"scenario":"brak"}')).status,400);
console.log('PASS: request bodies: '+n+' odd JSON bodies on '+ENDPOINTS.length+' POST endpoints, none ends in 5xx, every refusal says why');
