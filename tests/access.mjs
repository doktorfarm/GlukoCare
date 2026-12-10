// Sign-in through Cloudflare Access (lib/access.mjs), as the worker uses it when wrangler.toml sets AUTH="access".
// Keys and tokens are made here with Web Crypto; fetch of the team's keys is replaced, so nothing leaves the machine.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../worker/index.js';

const dir=new URL('../drizzle/',import.meta.url),sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(f,dir),'utf8'));
const DB={prepare(q){const s=sqlite.prepare(q);return {bind(...a){return {first:async()=>s.get(...a)??null,run:async()=>({meta:s.run(...a)})};}};}};

const AUD='a'.repeat(64),TEAM='glukodemo',ISS='https://glukodemo.cloudflareaccess.com';
const env={DB,AUTH:'access',ACCESS_TEAM:TEAM,ACCESS_AUD:AUD};
const alg={name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
const pair=await crypto.subtle.generateKey(alg,true,['sign','verify']);
const other=await crypto.subtle.generateKey(alg,true,['sign','verify']);
const rotated=await crypto.subtle.generateKey(alg,true,['sign','verify']);
const jwk=async(k,kid)=>({...(await crypto.subtle.exportKey('jwk',k.publicKey)),kid,alg:'RS256',use:'sig'});
let published=[await jwk(pair,'k1')],certsUp=true;const fetched=[];
const realFetch=globalThis.fetch;
globalThis.fetch=async url=>{fetched.push(String(url));
  if(!certsUp)throw new TypeError('network down');
  return new Response(JSON.stringify({keys:published}),{headers:{'Content-Type':'application/json'}});};
const realNow=Date.now;let now=realNow();Date.now=()=>now;

const b64=b=>Buffer.from(b).toString('base64url');
const enc=o=>b64(JSON.stringify(o));
async function token(claims={},{key=pair,kid='k1',head={}}={}){
  const h=enc({alg:'RS256',kid,typ:'JWT',...head});
  const p=enc({iss:ISS,aud:[AUD],sub:'user-1',email:'ola@example.invalid',iat:Math.floor(now/1000),exp:Math.floor(now/1000)+3600,...claims});
  const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key.privateKey,new TextEncoder().encode(h+'.'+p));
  return h+'.'+p+'.'+b64(sig);
}
const O='https://glukocare.example.invalid';
const call=async(path,{jwt,extra={},body,e=env}={})=>{
  const r=await worker.fetch(new Request(O+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
    headers:{'X-GlukoCare-View':'P',...(jwt?{'Cf-Access-Jwt-Assertion':jwt}:{}),...(body?{Origin:O,'Content-Type':'application/json'}:{}),...extra}}),e);
  const t=await r.text();return {status:r.status,payload:r.headers.get('content-type')?.includes('json')?JSON.parse(t):t};
};
const refused=async(jwt,why)=>{const r=await call('/api/state',{jwt});assert.equal(r.status,401,why);assert.equal(r.payload.error,'Zaloguj się do prywatnego demo.',why);};

try{
  // A signed-in person gets the page and their own demo; keys are read from the team's address only.
  const ola=await token();
  assert.equal((await call('/',{jwt:ola})).status,200);
  const started=await call('/api/start',{jwt:ola,body:{}});assert.equal(started.status,200);
  assert.equal((await call('/api/state',{jwt:ola})).payload.phase,'monitoring');
  assert.deepEqual([...new Set(fetched)],[ISS+'/cdn-cgi/access/certs']);
  // Another person has a separate account; the stored owner is the Access user id, not the e-mail address.
  assert.equal((await call('/api/state',{jwt:await token({sub:'user-2'})})).payload.phase,'idle');
  const owners=sqlite.prepare('SELECT owner FROM demo').all().map(r=>r.owner);
  assert.deepEqual(owners,['access:user-1']);assert.doesNotMatch(JSON.stringify(owners),/@/);
  // One shared case needs one login (docs/cloudflare.md): the same person on a second phone (a new token, same user id)
  // sees the same run in every view, and another invited person can neither see it nor act on it with its run id.
  const run=started.payload.run;assert.match(run,/^[0-9a-f-]{36}$/);
  now+=1000;const olaPhone2=await token();assert.notEqual(olaPhone2,ola);
  for(const view of ['P','A','B','D']){
    const r=await call('/api/state',{jwt:olaPhone2,extra:{'X-GlukoCare-View':view}});
    assert.equal(r.status,200,view);assert.equal(r.payload.run,run,'same account, same run in view '+view);
  }
  {const r=await call('/api/accept',{jwt:await token({sub:'user-2'}),body:{run,role:'A'},extra:{'X-GlukoCare-View':'A'}});
   assert.notEqual(r.status,200,'another account cannot act on this run');}
  assert.equal(sqlite.prepare('SELECT accepted FROM demo WHERE owner=?').get('access:user-1').accepted,null);
  assert.deepEqual(sqlite.prepare('SELECT owner FROM demo').all().map(r=>r.owner),['access:user-1'],'no row for the other account');

  // The header of the private demo host signs no one in here, with or without a token.
  await refused(undefined,'no token');
  {const r=await call('/api/state',{extra:{'oai-authenticated-user-id':'access:user-1'}});assert.equal(r.status,401);}
  {const r=await call('/api/state',{jwt:await token({sub:'user-2'}),extra:{'oai-authenticated-user-id':'access:user-1'}});
   assert.equal(r.payload.phase,'idle','the token decides, not the header');}

  // Refused tokens: each breaks one rule.
  const [h,p]=ola.split('.');
  await refused('nie-token','not a JWT');
  await refused(h+'.'+p,'two parts');
  await refused(enc({alg:'none',kid:'k1'})+'.'+p+'.','alg none');
  await refused(await token({},{head:{alg:'HS256'}}),'HS256');
  await refused(await token({},{key:other}),'signed by another key under the same kid');
  await refused(h+'.'+enc({...JSON.parse(Buffer.from(p,'base64url')),sub:'user-2'})+'.'+ola.split('.')[2],'payload changed after signing');
  await refused(await token({iss:'https://inny.cloudflareaccess.com'}),'another team');
  await refused(await token({aud:['b'.repeat(64)]}),'another application');
  await refused(await token({aud:AUD.toUpperCase()}),'audience compared exactly');
  await refused(await token({exp:Math.floor(now/1000)-61}),'expired');
  await refused(await token({exp:undefined}),'no expiry');
  await refused(await token({nbf:Math.floor(now/1000)+120}),'not valid yet');
  await refused(await token({sub:''}),'service token without a user');
  assert.equal((await call('/api/state',{jwt:await token({aud:AUD,exp:Math.floor(now/1000)-30})})).status,200,'aud as a string, 30 s clock difference');

  // Key rotation: an unknown key id re-reads the keys, but not more than once in five minutes.
  published=[await jwk(pair,'k1'),await jwk(rotated,'k2')];
  fetched.length=0;
  await refused(await token({},{key:rotated,kid:'k2'}),'new key within five minutes of the last read');
  assert.equal(fetched.length,0);
  now+=5*60*1000;
  assert.equal((await call('/api/state',{jwt:await token({},{key:rotated,kid:'k2'})})).status,200);
  assert.equal(fetched.length,1);
  await refused(await token({},{kid:'k9'}),'unknown key id');
  assert.equal(fetched.length,1,'a second unknown id soon after does not read again');

  // Keys unreachable: a temporary outage of sign-in (503), not a refusal of the person.
  certsUp=false;now+=60*60*1000;
  {const r=await call('/api/state',{jwt:await token()});assert.equal(r.status,503);assert.equal(r.payload.error,'Logowanie jest chwilowo niedostępne. Spróbuj za chwilę.');}
  certsUp=true;
  assert.equal((await call('/api/state',{jwt:await token()})).status,200);

  // Configuration: missing or wrong values close the demo instead of falling back to the header.
  for(const e of [{DB,AUTH:'access'},{DB,AUTH:'access',ACCESS_TEAM:TEAM},{DB,AUTH:'access',ACCESS_TEAM:'https://x.example',ACCESS_AUD:AUD},
    {DB,AUTH:'access',ACCESS_TEAM:TEAM,ACCESS_AUD:'abc'},{DB,AUTH:'acces',ACCESS_TEAM:TEAM,ACCESS_AUD:AUD},{DB,AUTH:''}]){
    const r=await call('/api/state',{jwt:await token(),extra:{'oai-authenticated-user-id':'x'},e});
    assert.equal(r.status,503,JSON.stringify(e.AUTH)+' '+e.ACCESS_TEAM+' '+e.ACCESS_AUD);assert.equal(r.payload.error,'Logowanie nie jest skonfigurowane.');
  }
  // Install files need no sign-in in the worker (Access itself sends the cookie, see crossorigin on the manifest link).
  assert.equal((await call('/manifest.webmanifest')).status,200);
  assert.match((await call('/',{jwt:await token()})).payload,/<link rel="manifest" href="\/manifest\.webmanifest" crossorigin="use-credentials">/);
  // The Cloudflare configuration signs in through Access only, and deploying stays a manual step of the owner.
  const toml=readFileSync(new URL('../wrangler.toml',import.meta.url),'utf8');
  assert.match(toml,/^\[vars\]\n(?:#[^\n]*\n)*AUTH = "access"$/m);assert.match(toml,/^main = "worker\/index\.js"$/m);
  assert.match(toml,/^migrations_dir = "drizzle"$/m);assert.match(toml,/^binding = "DB"$/m);
  assert.match(toml,/^database_id = "00000000-0000-0000-0000-000000000000"$/m,'no real database id in the repository');
  assert.doesNotMatch(toml,/ACCESS_(TEAM|AUD) =/,'team and AUD come from the repository variables');
  const flow=readFileSync(new URL('../.github/workflows/cloudflare.yml',import.meta.url),'utf8');
  assert.match(flow,/^on:\n  workflow_dispatch:\n\n/m,'deploy runs only by hand');
  assert.ok(flow.indexOf('migrations apply')<flow.lastIndexOf('deploy --var'),'migrations before the new code');
  assert.doesNotMatch(flow,/run:.*\$\{\{/,'settings reach commands through env, not pasted into the script');
}finally{globalThis.fetch=realFetch;Date.now=realNow;}
console.log('PASS: Cloudflare Access sign-in: signed token required, own account by user id, one login shares a case across phones and views, host header ignored, 13 kinds of bad token refused, key rotation, keys outage 503, bad configuration closes the demo');
