// Installable app (PWA): manifest, icons, the generated service worker and what it does with and without a network.
// Offline only the page and the calculators work; readings, alerts, messages and ZRM never come from a cache.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import worker from '../worker/index.js';
import {swSource,generated} from '../pwa/build.mjs';
import {SW_SOURCE} from '../lib/sw-source.mjs';

const ORIGIN='https://demo.invalid';
// 1. The generated file matches its sources.
assert.equal(readFileSync(new URL('../lib/sw-source.mjs',import.meta.url),'utf8'),generated(swSource()),'lib/sw-source.mjs is out of date: run node pwa/build.mjs');
assert.match(SW_SOURCE,/const CACHE = "glukocare-shell-[0-9a-f]{12}";/);
assert.doesNotMatch(SW_SOURCE,/__VERSION__|\/\*__CALC__\*\/|^\s*(import|export)\b/m);

// 2. Files the browser fetches, without a login (no account data in them); the page allows them in its CSP.
const get=(path,o={})=>worker.fetch(new Request(ORIGIN+path,o),{});
let r=await get('/manifest.webmanifest');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/^application\/manifest\+json/);
const man=await r.json();
assert.deepEqual([man.short_name,man.lang,man.start_url,man.scope,man.display,man.theme_color],['GlukoCare','pl','/','/','standalone','#0b0a18']);
assert.match(man.name,/fikcyjne/);assert.match(man.description,/nie jest wyrobem medycznym/i);
assert.deepEqual(man.icons.map(i=>[i.src,i.sizes,i.purpose]),[['/icon-192.png','192x192','any'],['/icon-512.png','512x512','any'],['/icon-512.png','512x512','maskable']]);
for(const [path,size] of [['/icon-192.png',192],['/icon-512.png',512]]){
 r=await get(path);assert.equal(r.headers.get('content-type'),'image/png');
 const b=Buffer.from(await r.arrayBuffer());
 assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a','PNG signature');assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[size,size]);
}
r=await get('/sw.js');assert.match(r.headers.get('content-type'),/^text\/javascript/);assert.equal(r.headers.get('cache-control'),'no-cache');
assert.equal(await r.text(),SW_SOURCE);
assert.equal((await get('/sw.js',{method:'POST',body:'x'})).status,405);
assert.equal((await get('/',{})).status,401,'the page itself still needs the login');
const page=await get('/',{headers:{'oai-authenticated-user-id':'pwa'}});const html=await page.text();
const csp=page.headers.get('content-security-policy');
for(const d of ["img-src 'self'","manifest-src 'self'","worker-src 'self'","connect-src 'self'","default-src 'none'"])assert.ok(csp.includes(d),d);
assert.match(html,/<link rel="manifest" href="\/manifest\.webmanifest" crossorigin="use-credentials">/);assert.match(html,/<link rel="apple-touch-icon" href="\/icon-192\.png">/);
assert.match(html,/id="installCard"[^>]*hidden/);
execFileSync(process.execPath,['hosted/build.mjs'],{cwd:new URL('..',import.meta.url)});
const hosted=readFileSync(new URL('../hosted/dist/index.html',import.meta.url),'utf8');
assert.doesNotMatch(hosted,/rel="manifest"|icon-192/,'the hosted copy has no manifest or icons to serve');

// 3. The service worker, run with fake caches and a network that can be cut.
function sw(){
 const listeners={},stores=new Map();let online=true,login=true;const net=[];
 const key=k=>new URL(typeof k==='string'?k:k.url,ORIGIN).href;
 const store=name=>{if(!stores.has(name))stores.set(name,new Map());const m=stores.get(name);
  return {async put(k,res){m.set(key(k),res);},async add(req){const res=await ctx.fetch(req);if(!res.ok)throw new TypeError('add failed');m.set(key(req),res);},async match(k){return m.get(key(k))?.clone();}};};
 const ctx=vm.createContext({
  self:null,location:new URL(ORIGIN+'/sw.js'),Response,Headers,URL,JSON,Object,Array,Math,Number,String,Error,TypeError,Promise,
  Request:class extends Request{constructor(u,o){super(typeof u==='string'?new URL(u,ORIGIN):u,o);}},
  caches:{open:async n=>store(n),keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n),
   match:async(k,o={})=>{for(const [n,m] of stores){if(o.cacheName&&o.cacheName!==n)continue;const v=m.get(key(k));if(v)return v.clone();}}},
  fetch:async req=>{net.push(req.url);if(!online)throw new TypeError('Failed to fetch');
   const real=req instanceof Request?req:new Request(req.url,{method:req.method,headers:req.headers});
   const h=new Headers(real.headers);if(login)h.set('oai-authenticated-user-id','pwa');
   return worker.fetch(new Request(real.url,{method:real.method,headers:h,body:real.method==='POST'?await real.text():undefined}),{});},
 });
 ctx.self={addEventListener:(t,f)=>{listeners[t]=f;},location:ctx.location,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 vm.runInContext(SW_SOURCE,ctx);
 const run=async(type,extra={})=>{let wait=null,res;const e={...extra,waitUntil(p){wait=p;},respondWith(p){res=p;}};listeners[type](e);await wait;return res&&await res;};
 const calc=(name,body,view='P')=>run('fetch',{request:new ctx.Request('/api/calc/'+name,{method:'POST',headers:{'Content-Type':'application/json','Origin':ORIGIN,'X-GlukoCare-View':view},body:typeof body==='string'?body:JSON.stringify(body)})});
 const nav=path=>run('fetch',{request:{url:ORIGIN+path,method:'GET',mode:'navigate',headers:new Headers()}});
 return {run,calc,nav,stores,net,setOnline:v=>{online=v;},setLogin:v=>{login=v;},listeners};
}
const s=sw();
s.stores.set('glukocare-shell-old',new Map());s.stores.set('somebody-else',new Map());
await s.run('install');assert.ok([...s.stores.keys()].some(k=>/^glukocare-shell-[0-9a-f]{12}$/.test(k)),'the page is kept at install');
await s.run('activate');
assert.deepEqual([...s.stores.keys()].filter(k=>!/^glukocare-shell-[0-9a-f]{12}$/.test(k)),['somebody-else'],'old app caches go, others stay');
assert.equal([...s.stores.keys()].filter(k=>/^glukocare-shell-[0-9a-f]{12}$/.test(k)).length,1,'the current cache stays');
assert.equal((await [...s.stores.entries()].find(([k])=>k.startsWith('glukocare-shell-'))[1].get(ORIGIN+'/').text()).includes('GlukoCare'),true);
// The page: fresh online, the kept copy offline, a short notice when nothing was kept.
r=await s.nav('/?widok=opiekun');assert.equal(r.status,200);const fresh=await r.text();assert.match(fresh,/GlukoCare/);
// A server error page (here: logged out) is shown, but does not replace the kept copy.
s.setLogin(false);r=await s.nav('/');assert.equal(r.status,401);s.setLogin(true);
s.setOnline(false);r=await s.nav('/?widok=dyzur');assert.equal(r.status,200);assert.equal(await r.text(),fresh);
{const empty=sw();empty.setOnline(false);r=await empty.nav('/');assert.equal(r.status,503);assert.match(await r.text(),/Brak połączenia/);}
// Calculators: the same answer offline as from the server, marked as computed on the device.
const cases=[['a1c',{meanGlucose:154}],['a1c',{meanGlucose:8.5,unit:'mmol/L'}],['meal',{carbsG:60,proteinG:20,fatG:10}],
 ['bmi',{weightKg:50,heightCm:160,ageMonths:170,sex:'K'}],['bmi',{weightKg:80,heightCm:180}],['egfr',{creatinine:0.9,ageYears:40,sex:'M'}],
 ['egfr',{creatinine:0.6,ageYears:10,heightCm:140}],['kidney',{egfrValue:50,uacr:40}],['homa',{glucose:100,insulin:10,onInsulin:false}],
 ['homa',{glucose:100,insulin:10,onInsulin:true}],['a1c',{meanGlucose:-5}],['meal',{carbsG:'dużo'}]];
let okCount=0;
for(const [name,body] of cases){
 s.setOnline(true);const on=await s.calc(name,body);const onBody=await on.json();assert.equal(on.headers.get('X-GlukoCare-Offline'),null);
 s.setOnline(false);const off=await s.calc(name,body);const offBody=await off.json();
 assert.equal(off.status,on.status,name+' '+JSON.stringify(body));assert.equal(off.headers.get('X-GlukoCare-Offline'),'1');
 if(on.ok){assert.equal(offBody.offline,true);delete offBody.offline;}
 okCount+=on.ok?1:0;
 assert.deepEqual(offBody,onBody,name+' '+JSON.stringify(body));
}
assert.equal(okCount,9,'nine cases compare real results, three compare refusals');
s.setOnline(false);
assert.equal((await s.calc('dawka',{})).status,404);
r=await s.calc('a1c',{meanGlucose:154},'R');assert.equal(r.status,403);assert.match((await r.json()).error,/pacjenta, opiekunów i dyżuru/);
// Malformed or oversized bodies: the same refusal as the server's, word for word.
for(const raw of ['nie json','[1]','5','null','"tekst"',JSON.stringify({meanGlucose:154,pad:'x'.repeat(580)})]){
 s.setOnline(true);const on=await s.calc('a1c',raw);s.setOnline(false);const off=await s.calc('a1c',raw);
 assert.deepEqual([off.status,await off.json()],[on.status,await on.json()],raw.slice(0,20));assert.equal(on.status,400);
}
// A server answer wins, even an error: the device computes only when the server cannot be reached.
s.setOnline(true);r=await s.calc('a1c',{meanGlucose:154},'R');assert.equal(r.headers.get('X-GlukoCare-Offline'),null);assert.equal(r.status,403);
// Live data is never answered by the worker, online or offline, so a lost connection stays visible.
for(const online of [true,false]){s.setOnline(online);
 for(const [path,method] of [['/api/state','GET'],['/api/chat','GET'],['/api/zrm','GET'],['/api/places','GET'],['/api/start','POST'],['/api/accept','POST'],['/api/demo/fhir','GET'],['/manifest.webmanifest','GET']])
  assert.equal(await s.run('fetch',{request:new Request(ORIGIN+path,{method,body:method==='POST'?'{}':undefined})}),undefined,path);
 assert.equal(await s.run('fetch',{request:new Request('https://elsewhere.invalid/',{})}),undefined,'other origins');
 assert.equal(await s.run('fetch',{request:{url:'https://elsewhere.invalid/',method:'GET',mode:'navigate',headers:new Headers()}}),undefined,'other origins: pages');
 assert.equal(await s.run('fetch',{request:new Request('https://elsewhere.invalid/api/calc/a1c',{method:'POST',body:'{}'})}),undefined,'other origins: calculators');
 assert.equal(await s.run('fetch',{request:new Request(ORIGIN+'/api/calc/a1c',{method:'GET'})}),undefined,'only POST to calculators');
}
for(const store of s.stores.values())for(const k of store.keys())assert.equal(new URL(k).pathname,'/','only the page is ever cached');

// 4. The page script: registration, install prompt, iPhone hint, offline calculator note.
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
async function client({ua='Mozilla/5.0 (Linux; Android 14)',hosted=false,standalone=false}={}){
 const els=new Map(),on={},registered=[];
 const make=tag=>({tag,dataset:{},kids:[],value:'',attributes:{},className:'',textContent:'',setAttribute(k,v){this.attributes[k]=v;},append(...n){this.kids.push(...n);},
  replaceChildren(...n){this.kids=n;this.children=n;},querySelectorAll(){return [];},classList:{add(){},remove(){},toggle(){}},getBoundingClientRect(){},addEventListener(){},style:{}});
 const g=id=>{if(!els.has(id))els.set(id,make('div'));return els.get(id);};
 const c=vm.createContext({document:{hidden:false,getElementById:g,createElementNS:(ns,t)=>make(t),createElement:make,addEventListener(){}},
  addEventListener:(t,f)=>{on[t]=f;},setInterval(){},matchMedia:q=>({matches:q.includes('display-mode')?standalone:true,addEventListener(){}}),performance:{now:()=>0},
  requestAnimationFrame(){},cancelAnimationFrame(){},Blob,AbortSignal,URL,Intl,location:{href:ORIGIN+'/'},
  navigator:{userAgent:ua,serviceWorker:{register:async u=>{registered.push(u);}}},glukoWorker:hosted?{}:undefined,
  fetch:async u=>u.startsWith('/api/calc/')?Response.json({calculator:'a1c',offline:true,result:{eA1c:{percent:7,mmolMol:53,source:'ADAG'},gmi:{percent:7,mmolMol:53}}}):Response.json({phase:'idle',samples:[]})});
 vm.runInContext(script,c);for(let i=0;i<6;i++)await new Promise(setImmediate);
 return {g,on,registered};
}
let p=await client();
assert.deepEqual(p.registered,['/sw.js']);assert.equal(p.g('installCard').hidden,undefined,'card untouched until the browser offers install');
let prompted=0,prevented=0;
p.on.beforeinstallprompt({preventDefault(){prevented++;},prompt:async()=>{prompted++;}});
assert.equal(prevented,1);assert.equal(p.g('installCard').hidden,false);assert.equal(p.g('installBtn').hidden,false);
await p.g('installBtn').onclick();await p.g('installBtn').onclick();assert.equal(prompted,1,'one prompt per offer');assert.equal(p.g('installBtn').hidden,true);
p.on.appinstalled();assert.equal(p.g('installCard').hidden,true);
// Offline calculator answer says where it was computed.
p.g('calcTabs').children[0].onclick();
for(const f of p.g('calcFields').kids)for(const k of f.kids||[])if(k.tag==='input')k.value='154';
await p.g('calcGo').onclick();assert.match(p.g('calcSrc').textContent,/^Policzone na tym urządzeniu, bez połączenia z serwerem\. /);
p=await client({hosted:true});assert.deepEqual(p.registered,[],'the hosted copy registers no service worker');
p=await client({ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'});
assert.equal(p.g('installCard').hidden,false);assert.match(p.g('installText').textContent,/Udostępnij.*Do ekranu początkowego.*tylko kalkulatory/);
p=await client({ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',standalone:true});assert.equal(p.g('installCard').hidden,undefined,'already installed: no hint');
console.log('PASS: PWA: generated worker up to date, manifest and icons, CSP, page kept offline, calculators equal offline, live data never cached, install prompt');
