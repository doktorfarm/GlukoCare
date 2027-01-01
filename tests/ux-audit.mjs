// The phone app after the UX audit (2026-12-29), checked in the served markup:
//  - the app part comes first: the alert card, the reading and the history, then the demo panel;
//  - every tool of the show sits in the demo panel: role switch, scenarios, simulated sensor and server loss, the
//    patient's trend controls, the case report, the flow picture, the decorative scanner and the demo room;
//  - the page no longer promises "different devices, the same account" (on Pages there are no accounts);
//  - the reading has one plain state line; the menu on the phone app starts with the phone's own places;
//  - the mock-up page draws no phone inside a phone on a phone screen (flat mode in its script and styles).
// Usage: node tests/ux-audit.mjs. Fictional data only.
import assert from 'node:assert/strict';
import worker from '../worker/index.js';
import {MOCKUP_PAGE} from '../lib/mockup.mjs';
import {siteNav,NAV_WORKER,NAV_PAGES} from '../lib/site-nav.mjs';

const res=await worker.fetch(new Request('https://glukocare.demo/',{headers:{'oai-authenticated-user-id':'ux-audit'}}),{});
assert.equal(res.status,200);
const html=await res.text();
const at=id=>{const i=html.indexOf('id="'+id+'"');assert.ok(i>0,id+' in the page');return i;};

// 1. Order: the alert, the reading and the history before the demo panel; the panel before the evidence and footer.
assert.ok(at('statusCard')<at('readingCard'),'alert before the reading');
assert.ok(at('readingCard')<at('historyCard'),'reading before the history');
assert.ok(at('historyCard')<at('demoPanel'),'history before the demo panel');
assert.ok(at('chatCard')<at('demoPanel'),'messages belong to the app, before the panel');
assert.ok(at('demoPanel')<at('evCard'),'demo panel before the sources');

// 2. The show's tools live inside the demo panel only.
const start=at('demoPanel'),end=html.indexOf('</section>\n<section class="card ev"',start);
assert.ok(end>start,'demo panel closes before the sources');
const panel=html.slice(start,end);
for(const id of ['patient','carer','backup','desk','researcher','showcase','goQuick','goDesk','moreScenarios','sensorLoss','serverLoss','restart','pilotCard','trendPick','caseCard','caseShow','flowGraph','scanner','roomCard','metricsCard'])
  assert.match(panel,new RegExp('id="'+id+'"'),id+' inside the demo panel');
const app=html.slice(0,start);
for(const id of ['sensorLoss','serverLoss','restart','goQuick','scanner','caseShow'])assert.doesNotMatch(app,new RegExp('id="'+id+'"'),id+' not in the app part');
assert.match(panel,/PANEL POKAZU · NIE JEST CZĘŚCIĄ APLIKACJI/,'the panel says it is not part of the app');
// The alert's own actions keep only what the person on the phone does.
const actions=html.match(/<div class="actions" id="actions">([\s\S]*?)<\/div>/)[1];
assert.deepEqual([...actions.matchAll(/id="(\w+)"/g)].map(m=>m[1]),['primary','failedContact']);

// 3. No promise of a shared account; the top names the screen, the role line links to the panel.
assert.doesNotMatch(html,/na tym samym koncie/);
assert.match(html,/<h1 id="introTitle">Moja glikemia<\/h1>/);
assert.match(html,/id="roleLine"><span id="roleName">Telefon pacjenta<\/span><a class="lablink" href="#demoPanel">Panel pokazu<\/a>/);

// 4. One state line for the reading, styled per state (alarm, sensor, server, contact, current).
assert.match(html,/<p class="read-state" id="readState" data-state="none" role="status">Brak odczytu<\/p>/);
for(const st of ['alarm','sensor','server','contact'])assert.match(html,new RegExp('\\.read-state\\[data-state="'+st+'"\\]'),st+' styled');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
assert.match(script,/Brak połączenia z serwerem/);assert.match(script,/Brak nowych danych z sensora/);
assert.match(script,/Kontakt potwierdzony · to nie jest potwierdzenie pomocy/,'contact is never told as help');
assert.match(script,/Alarm aktywny · sprawa otwarta/);
// The timeline: clock time, who and what as separate pieces (no "+0 sSystem:").
assert.match(script,/time\.textContent=tz\.format\(event\.at\)/);assert.match(script,/li\.append\(time,who,off,message\)/);
assert.doesNotMatch(script,/who\.textContent=event\.actor\+": "/);

// 5. The menu: the phone app starts with the phone's own places; other pages do not get them.
const phoneNav=siteNav(NAV_WORKER,'phone'),showNav=siteNav(NAV_WORKER,'show'),pagesNav=siteNav(NAV_PAGES,'phone');
for(const nav of [phoneNav,pagesNav]){
  // Second UX audit (2026-12-29, point 1): home, history, messages, contacts, settings and one way back to the site.
  const menu=nav.slice(nav.indexOf('class="gcn-menu"'));const links=[...menu.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(links.slice(0,5),['#top','#historyCard','#chatCard','#contactsCard','#settingsCard'],'own places');
  assert.equal(links.length,6,'six links in the menu, not 21: '+links.join(' '));assert.match(nav,/id="navBackSite"/);assert.doesNotMatch(menu,/id="navCity"|gcn-mob/);}
assert.doesNotMatch(showNav,/Ten telefon|navOwn/);
assert.match(html,/<body id="top">/);

// 6. The mock-up page: flat on a phone screen, no scale() there, no camera island, frames kept on wider screens.
// Flat on a phone held upright or sideways (844×390, second UX audit point 4).
assert.match(MOCKUP_PAGE,/matchMedia\("\(max-width:599px\),\(max-height:500px\)"\)\.matches\)\{document\.documentElement\.dataset\.flat="1"/);
// Second UX audit (2026-12-29): no start or demo hints on the patient's main screen, the demo panel on request, the
// patient's reading first, the watching parent apart from the carer who acts.
assert.match(script,/b\.hidden=!action\|\|\(action==="start"&&!carer\)/,'no start on the patient\'s main screen');
assert.match(script,/el\("testHint"\)\.hidden=true/);
for(const id of ['demoStart','demoClose','contactsCard','settingsCard','famSwitch','parentTab'])assert.ok(html.includes('id="'+id+'"'),id);
assert.ok(html.includes('html:not([data-demo]):not([data-embedded]) #demoPanel{display:none!important}'),'the demo panel only on request');assert.match(script,/const observer=view==="rodzic"/);
assert.match(script,/el\("famActs"\)\.hidden=observer/,'the watching parent has no buttons');
assert.match(MOCKUP_PAGE,/f\.style\.transform="none"/);
assert.match(MOCKUP_PAGE,/html\[data-flat\] \.dev\.phone \.body::after,html\[data-flat\] \.dev\.laptop \.base\{display:none\}/);
assert.match(MOCKUP_PAGE,/f\.style\.transform="scale\("\+k\+"\)"/,'wider screens keep the device frames');

console.log('PASS: UX audit: app part first, show tools in one demo panel, no shared-account promise, one reading state, readable timeline, own menu on the phone, no phone inside a phone');
