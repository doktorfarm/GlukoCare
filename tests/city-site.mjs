// "Glukagon w mieście" as its own small site (lib/city-site.mjs; worker /miasto, /miasto/planer, /miasto/zestaw; Pages
// miasto/). The site has its own header and no GlukoCare bar; its links stay inside the site and one leads back to
// GlukoCare; the planner and the kit page are the same tools as /gdansk and /glukagon (same logic, same results); the
// legal status is shown as open, 112 comes first, no GPS, no doses, nothing loaded from elsewhere.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {SITE_WORKER,SITE_PAGES,siteHome,sitePage,siteHeader,LEGAL_QUESTIONS,PILOT_STEPS} from '../lib/city-site.mjs';
import {LANDING_CITY} from '../lib/landing-city.mjs';
import {GDANSK_PAGE,GDANSK_SCRIPT_MARK,GDANSK_SOURCES} from '../lib/gdansk-page.mjs';
import {CITY_PAGE,CITY_SCRIPT_MARK} from '../lib/city-glucagon.mjs';
import {siteNav,NAV_WORKER,NAV_PAGES} from '../lib/site-nav.mjs';
import worker from '../worker/index.js';

const get=(path,method='GET')=>worker.fetch(new Request('https://x.test'+path,{method,headers:{'oai-authenticated-user-id':'site'}}),{});
const scriptOf=(html,mark)=>html.slice(html.indexOf(mark));

// 1. The worker serves three pages (GET only) under the site's header, with a strict CSP; /miasto/ goes to /miasto.
const pages={};
for(const [path,here] of [['/miasto','home'],['/miasto/planer','plan'],['/miasto/zestaw','kit']]){
  const r=await get(path);assert.equal(r.status,200,path);
  const csp=r.headers.get('content-security-policy');assert.match(csp,/default-src 'none'/);assert.doesNotMatch(csp,/connect-src|frame-src/,'the site asks no server and frames nothing');
  const html=await r.text();pages[here]=html;
  assert.equal((html.match(/<header class="gwm">/g)||[]).length,1,path+': one site header');
  assert.doesNotMatch(html,/class="gcn"|id="navMore"/,path+': no GlukoCare bar on the site');
  assert.match(html,new RegExp('id="gw'+{home:'About',plan:'Plan',kit:'Kit'}[here]+'" href="[^"]+" aria-current="page"'),path+': its own tab is marked');
  assert.match(html,/id="gwApp" href="\/start"/,path+': one way back to GlukoCare');
  assert.match(html,/<footer class="gwf">.*najpierw 112.*nie jest rozstrzygnięte/s,path+': footer says 112 first and the law is open');
  assert.doesNotMatch(html,/geolocation|watchPosition|getCurrentPosition/,path+': no phone GPS');
  assert.doesNotMatch(html,/\b\d+(?:[.,]\d+)?\s*(?:mg|ml|µg|mcg)\b/i,path+': no doses');
  assert.doesNotMatch(html,/<(?:script|link|img|iframe)[^>]+(?:src|href)="https?:/i,path+': nothing loaded from elsewhere');
  assert.equal((await get(path,'POST')).status,405,path+' GET only');
}
{const r=await get('/miasto/');assert.equal(r.status,302);assert.equal(r.headers.get('location'),'/miasto');}

// 2. Home: what it is, how a kit is used (112 first, pointing at a kit is not an order to give the drug), the plan
// preview from the same numbers as the GlukoCare landing page, the pilot, the open legal questions, the link to GlukoCare.
{const h=pages.home;
 assert.match(h,/<h1 id="h1">Glukagon w mieście<\/h1>/);
 assert.match(h,/<li class="first"><h3>Najpierw 112<\/h3>/);assert.match(h,/Wskazanie zestawu nie jest poleceniem podania leku/);
 for(const pl of LANDING_CITY.plans){assert.match(h,new RegExp('<g class="kits" data-n="'+pl.count+'">'));assert.equal((h.match(new RegExp('<g class="kits" data-n="'+pl.count+'">(.*?)</g>'))[1].match(/<circle/g)||[]).length,pl.count,pl.count+' kits drawn');
  assert.match(h,new RegExp('<div class="figs" data-n="'+pl.count+'"><div><b>'+String(pl.before).replace('.',',')+'%</b>'),'coverage as computed by the planner');}
 assert.match(h,/id="planBox" data-n="30"/);
 assert.equal((h.match(/<li><h3>/g)||[]).length,PILOT_STEPS.length+3,'four use steps (one marked first) and six pilot steps');
 assert.match(h,/<li><h3>Opinia prawna<\/h3>/,'the legal opinion comes first in the pilot');
 assert.match(h,/id="prawo"/);assert.match(h,/Stan prawny: nierozstrzygnięty/);assert.match(h,/Glukagon jest lekiem na receptę/);
 for(const q of LEGAL_QUESTIONS)assert.ok(h.includes(q.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')),'legal question listed');
 assert.match(h,/nie jest poradą prawną ani medyczną/);
 assert.match(h,/id="toPlan" href="\/miasto\/planer"/);assert.match(h,/id="toKit" href="\/miasto\/zestaw"/);assert.match(h,/href="\/start" id="toApp"/);
 assert.match(h,/jeszcze niepołączony/,'the GlukoCare link is said to be an idea, not a working feature');
 for(const s of GDANSK_SOURCES)assert.ok(h.includes(s.checked),'source with its date');}

// 3. The planner is the Gdańsk tool (same logic block), titled for the site; its link to the single point stays inside.
{const pl=pages.plan;
 // Same logic; the served page may carry its look's colours (the warm look deepens bright marker colours).
 const noColours=s=>s.replace(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g,'#');
 assert.equal(noColours(scriptOf(pl,GDANSK_SCRIPT_MARK)),noColours(scriptOf(GDANSK_PAGE,GDANSK_SCRIPT_MARK)),'same planner script as /gdansk');
 assert.match(pl,/<title>Planer rozmieszczenia • Glukagon w mieście<\/title>/);assert.match(pl,/<h1>Glukagon w Gdańsku<\/h1>/);
 assert.match(pl,/href="\/miasto\/zestaw" id="toCity"/);assert.doesNotMatch(pl,/href="\/glukagon"/);
 const k=pages.kit;
 assert.equal(scriptOf(k,CITY_SCRIPT_MARK),scriptOf(CITY_PAGE,CITY_SCRIPT_MARK),'same kit script as /glukagon');
 assert.match(k,/<title>Najbliższy zestaw • Glukagon w mieście<\/title>/);}

// 4. A page whose bar is not exactly where expected is refused, not half-swapped.
assert.throws(()=>sitePage(GDANSK_PAGE,siteNav(NAV_WORKER,'city'),'plan',SITE_WORKER),/city-site: expected one/);

// 5. GlukoCare's menu leads to the site, on both hosts.
assert.match(siteNav(NAV_WORKER,'show'),/id="navSite" href="\/miasto"/);assert.match(siteNav(NAV_PAGES,'show'),/id="navSite" href="miasto\/"/);
{const n=siteNav(NAV_WORKER,'show');assert.ok(n.indexOf('id="navSite"')>n.indexOf('class="gcn-menu"'),'in the menu, not the bar');}

// 6. Pages: the folder miasto/ holds the three pages; every link inside resolves to a file of the build or leaves the
// folder only towards GlukoCare (../) or a source; the static copy matches what the worker serves apart from the paths.
execFileSync(process.execPath,['hosted/build.mjs'],{cwd:new URL('../',import.meta.url),stdio:'ignore'});
const dist=new URL('../hosted/dist/',import.meta.url);
for(const f of ['index.html','planer.html','zestaw.html']){
  const html=readFileSync(new URL('miasto/'+f,dist),'utf8');
  assert.match(html,/id="gwApp" href="\.\.\/"/,f+': back to GlukoCare');assert.doesNotMatch(html,/class="gcn"/);
  for(const [,href] of html.matchAll(/<a [^>]*href="([^"]+)"/g)){
    if(/^https?:/.test(href))continue;
    const target=new URL(href,new URL('miasto/'+f,dist));target.hash='';target.search='';
    const file=target.pathname.endsWith('/')?new URL('index.html',target):target;
    assert.ok(existsSync(file),f+': link '+href+' resolves');
  }
}
assert.equal(readFileSync(new URL('miasto/index.html',dist),'utf8'),siteHome(SITE_PAGES,LANDING_CITY,GDANSK_SOURCES));
assert.match(siteHeader(SITE_PAGES,'plan'),/id="gwLaw" href="\.\/#prawo"/);

console.log('PASS: Glukagon w mieście site: three pages under its own header, no GlukoCare bar, way back to GlukoCare, same planner and kit logic, legal status open, 112 first, no GPS, no doses, nothing external, GlukoCare menu link, Pages folder links resolve');
