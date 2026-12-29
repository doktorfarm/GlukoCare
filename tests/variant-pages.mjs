// Every variant on the pages people see: the dashboards (/pulpit, all five tabs) and the clinic ⇄ SOR view
// (/przychodnia-sor), each run by its own autopilot from the first reading to the end, and the step-by-step pathway the
// variant links to (/sciezka). Every line shown on the way is checked with tests/variant-words.mjs: an older adult at home
// sees no school, no child and no parents; a child outside school sees no PE lesson; glucagon nobody gave is never
// "given"; ages read "74 lata". Each variant gets its own local.mjs, because the demo keeps one case per account.
// Usage: node tests/variant-pages.mjs              (all variants, Chromium)
//        ONLY=senior,flight node tests/variant-pages.mjs
// Needs the dev package playwright and Chromium (CI: npx playwright install --with-deps chromium). Fictional data only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {VARIANTS} from '../lib/care-loop.mjs';
import {PATH_OF_VARIANT} from '../lib/pathway.mjs';
import {wordProblems} from './variant-words.mjs';

const root=new URL('../',import.meta.url);
const only=(process.env.ONLY||'').split(',').map(s=>s.trim()).filter(Boolean);
const all=Object.entries(VARIANTS).flatMap(([sc,vs])=>Object.keys(vs).map(id=>({sc,id}))).filter(v=>!only.length||only.includes(v.id));
const PARALLEL=Number(process.env.PARALLEL||4);
/** One line per variant: where the stations and the SOR card left the case (printed at the end). @type {string[]} */
const ends=[];

/** @param {number} port */
function server(port){
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
    child.stdout.on('data',d=>{if(String(d).includes('GlukoCare demo'))resolve(child);});
    child.on('exit',code=>{if(code)reject(new Error('local.mjs: '+code));});
  });
}

/** Runs one variant on its own server; returns the problems found and the script errors. @param {{sc:"hypo"|"dka", id:string}} v @param {number} port @param {import('playwright').Browser} browser */
async function audit(v,port,browser){
  const child=await server(port),base='http://127.0.0.1:'+port,lines=new Set(),errors=[],label=VARIANTS[v.sc][v.id].label;
  const ctx=await browser.newContext({viewport:{width:1440,height:900}});
  const watch=p=>{p.on('pageerror',e=>errors.push(e.message));return p;};
  const keep=t=>t.split('\n').forEach(l=>{l=l.trim();if(l)lines.add(l);});
  try{
    // The dashboards: every tab, every few seconds, until the case ends.
    const d=watch(await ctx.newPage());await d.goto(base+'/pulpit');
    await d.waitForFunction(()=>document.querySelectorAll('#variant option').length>5,null,{timeout:15000});
    await d.evaluate(()=>{document.getElementById('opts').open=true;});await d.selectOption('#variant',v.sc+':'+v.id);await d.click('#newVariant');
    await d.waitForFunction(l=>new RegExp(l,'i').test(document.getElementById('sTitle').textContent),label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').toLowerCase(),{timeout:15000});
    const grab=async()=>{await d.evaluate(()=>{for(const x of document.querySelectorAll('#kMore,#eMore'))x.open=true;});for(const r of ['S','K','E','M','C']){await d.click('#t'+r);keep(await d.evaluate(()=>document.querySelector('main').innerText));}};
    await grab();await d.click('#auto');
    for(let t0=Date.now();Date.now()-t0<360000;){await d.waitForTimeout(4000);await grab();if(/Pętla zamknięta|sprawa otwarta/i.test(await d.textContent('#lead')))break;}
    await grab();await d.click('#auto').catch(()=>{});
    // At the end of the case: the stations and the SOR card say where the patient went. In DKA the parents bring the
    // child to SOR and the clinic takes over, so those two stations are not "–" (a child with diabetes not yet known has
    // no clinic card, so no hand-over to show); a crew that left the patient at home
    // is not "on the way" on the SOR card.
    const end=await d.evaluate(()=>({sor:document.getElementById('xv4').textContent,clinic:document.getElementById('xv5').textContent,zrm:document.getElementById('xv3').textContent,arrival:document.getElementById('eA').textContent,arrivalNote:document.getElementById('eAs').textContent}));
    if(v.sc==='dka'){assert.notEqual(end.sor,'–',v.id+': the SOR station shows the SOR stay');if(!VARIANTS[v.sc][v.id].newOnset)assert.notEqual(end.clinic,'–',v.id+': the clinic station shows the hand-over');}
    if(end.zrm==='zostaje'){assert.equal(end.arrival,'nie przyjeżdża',v.id+': the SOR card does not wait for a patient the crew left at home');assert.match(end.arrivalNote,/zostawił pacjenta na miejscu/);}
    ends.push(v.sc+':'+v.id+' → SOR '+end.sor+' · poradnia '+end.clinic+' · ZRM '+end.zrm+' · przyjęcie '+end.arrival);
    const path=PATH_OF_VARIANT[v.sc][v.id];if(path)assert.match(await d.getAttribute('#pathLink','href')||'',new RegExp('wariant='+path),v.id+': the dashboard links its own pathway');
    await d.close();
    // The clinic ⇄ SOR view on a fresh case of the same variant.
    const s=watch(await ctx.newPage());await s.goto(base+'/przychodnia-sor');
    await s.waitForFunction(()=>document.querySelectorAll('#variant option').length>5,null,{timeout:15000});
    await s.selectOption('#variant',v.sc+':'+v.id);await s.click('#barMore summary');await s.click('#newVariant');await s.waitForTimeout(1200);
    keep(await s.evaluate(()=>document.body.innerText));await s.click('#auto');
    for(let t0=Date.now();Date.now()-t0<360000;){await s.waitForTimeout(4000);keep(await s.evaluate(()=>document.body.innerText));if(/Pętla zamknięta|otwarta/i.test(await s.textContent('#who')))break;}
    keep(await s.evaluate(()=>document.body.innerText));
    assert.ok([...lines].some(l=>l.includes('Wariant: '+label)),v.id+': the clinic ⇄ SOR view shows this variant');
    await s.close();
    // The pathway of the variant, every step of the walk.
    if(path){const p=watch(await ctx.newPage());await p.goto(base+'/sciezka?wariant='+path);await p.waitForTimeout(600);
      // Step through the whole walk: each step card, then the run with its times and hand-overs.
      for(let i=0;i<60;i++){keep(await p.evaluate(()=>{const c=document.getElementById('stepCard');return [c.querySelector('h2'),...c.querySelectorAll('ul.do li'),...c.querySelectorAll('.choice[aria-current="true"]')].filter(Boolean).map(e=>e.innerText).join('\n');}));
        if(await p.isDisabled('#next')||!(await p.isVisible('#next')))break;await p.click('#next');}
      const run=await p.evaluate(()=>document.getElementById('run').innerText);assert.ok(run.split('\n').length>4,v.id+': the pathway shows its walk');keep(run);await p.close();}
  }finally{await ctx.close();await new Promise(r=>{child.once('exit',r);child.kill();});}
  return {problems:wordProblems(v.sc,v.id,[...lines].join('\n'),'page'),errors};
}

const browser=await chromium.launch();
const results=[];let next=0;
await Promise.all(Array.from({length:Math.min(PARALLEL,all.length)},async(_,w)=>{
  while(next<all.length){const i=next++,v=all[i],t0=Date.now();results.push({v,...await audit(v,Number(process.env.PORT_BASE||8900)+i,browser)});
    console.log('  ok '+v.sc+':'+v.id+' ('+((Date.now()-t0)/1000).toFixed(1)+' s)');}}));
await browser.close();
const bad=[];
for(const r of results){for(const x of r.problems)bad.push(r.v.sc+':'+r.v.id+' · '+x.rule+' · '+x.line);for(const e of r.errors)bad.push(r.v.sc+':'+r.v.id+' · błąd skryptu · '+e);}
if(process.env.ENDS)console.log(ends.join('\n'));
assert.deepEqual(bad,[],'\n'+bad.join('\n'));
console.log('PASS: '+results.length+' variants on the dashboards, the clinic ⇄ SOR view and the pathway: words fit the patient and the place, ages in Polish, no script errors');
