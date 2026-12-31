// Phone type scale and the stage strip, in a real browser (Chromium, iPhone 13 size): on every page but the main one
// the page title is 26 px, form fields are 16 px (iOS zooms below that) and no text of the page is under 12 px (map
// labels inside drawings excluded: they scale with the drawing). On the dashboards the sideways stage strip keeps
// the current stage in view instead of stage 1. Owner, 2026-12-22: "czcionki są niedopasowane do strony do
// telefonu; jest duży problem z przepływem informacji". Usage: node tests/phone-type-browser.mjs. Fictional data only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium,devices} from 'playwright';
import {TYPE} from '../lib/one-look.mjs';

const root=new URL('../',import.meta.url),port=8797,base='http://127.0.0.1:'+port;
const child=await new Promise((resolve,reject)=>{const c=spawn(process.execPath,['local.mjs'],{cwd:root,env:{...process.env,PORT:String(port),NODE_NO_WARNINGS:'1'},stdio:['ignore','pipe','inherit']});
  c.stdout.on('data',d=>{if(String(d).includes('GlukoCare demo'))resolve(c);});c.on('exit',code=>{if(code)reject(new Error('local.mjs: '+code));});});
const browser=await chromium.launch(),errors=[];
try{
  // Four screens, three classes: a phone upright and held sideways (both "phone"), a tablet, a laptop.
  const screens=[['telefon pionowo',{...devices['iPhone 13']},TYPE.phone,true],['telefon poziomo',{...devices['iPhone 13 landscape']},TYPE.phone,true],
    ['tablet',{viewport:{width:820,height:1180},isMobile:true,hasTouch:true},TYPE.tablet,true],['laptop',{viewport:{width:1440,height:900}},TYPE.laptop,false]];
  const pages=['/pulpit','/','/?widok=opiekun','/przychodnia-sor','/razem','/glukagon','/gdansk','/sciezka','/sfera','/logowanie'];
  for(const [sn,opts,t,touch] of screens){const ctx=await browser.newContext(opts);
  for(const path of pages){const p=await ctx.newPage();p.on('pageerror',e=>errors.push(sn+' '+path+': '+e.message));await p.goto(base+path);await p.waitForTimeout(400);
    const r=await p.evaluate(()=>{const tiny=[],titles=[],fields=[];
      for(const el of document.querySelectorAll('h1'))if(!el.closest('.gcn'))titles.push(parseFloat(getComputedStyle(el).fontSize));
      for(const el of document.querySelectorAll('body *')){if(el.closest('.gcn,svg'))continue;const cs=getComputedStyle(el),box=el.getBoundingClientRect();if(!box.width||cs.visibility==='hidden')continue;
        const s=parseFloat(cs.fontSize);
        if(el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=hidden]),select,textarea'))fields.push((el.id||el.name||el.tagName)+':'+s);
        if(s<12&&[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>1))tiny.push(el.tagName+'.'+el.className+' '+s+' '+el.textContent.trim().slice(0,24));}
      return {tiny,titles,fields,wide:document.documentElement.scrollWidth-document.documentElement.clientWidth};});
    assert.deepEqual(r.tiny,[],sn+' '+path+': no text under 12 px');
    assert.ok(r.titles.length&&r.titles.every(s=>s===t.title),sn+' '+path+': page title '+t.title+' px: '+r.titles);
    if(touch)assert.deepEqual(r.fields.filter(f=>+f.split(':').pop()<16),[],sn+' '+path+': fields at least 16 px');
    assert.ok(r.wide<=0,sn+' '+path+': no sideways scroll ('+r.wide+' px)');
    await p.close();}
  await ctx.close();}
  const ctx=await browser.newContext({...devices['iPhone 13']});
  // The stage strip: once the case is past its first stages, the stage shown in the strip is the current one.
  const d=await ctx.newPage();d.on('pageerror',e=>errors.push('strip: '+e.message));await d.goto(base+'/pulpit?start=1');await d.click('#showGo');
  await d.waitForFunction(()=>!document.getElementById('pop').hidden,null,{timeout:60000});
  {const g=await d.evaluate(()=>{const c=document.querySelector('.popc').getBoundingClientRect();return {top:c.top,h:innerHeight};});
   assert.ok(g.top>g.h*0.3,'phone: the window of a step is a sheet at the bottom, the dashboard stays in view (top '+Math.round(g.top)+' of '+g.h+')');}
  await d.waitForFunction(()=>document.querySelectorAll('#steps li[data-done="1"]').length>=3,null,{timeout:200000});await d.waitForTimeout(1200);
  const seen=await d.evaluate(()=>{const ol=document.getElementById('steps'),li=[...ol.children],on=ol.querySelector('[data-now="1"]')||li.filter(x=>x.dataset.done==='1').pop();
    const a=ol.getBoundingClientRect(),b=on.getBoundingClientRect();return {scrolls:ol.scrollWidth>ol.clientWidth,inView:b.left>=a.left-1&&b.left<a.right-20,label:on.textContent};});
  assert.ok(seen.scrolls,'strip scrolls sideways on a phone');assert.ok(seen.inView,'current stage in view: '+seen.label);
  assert.match(await d.textContent('#lead'),/^Prowadzi: /,'an open case names who leads');
}finally{await browser.close();child.kill();}
assert.deepEqual(errors,[],'no script errors');
console.log('PASS: one type scale on 11 pages × 4 screens (titles per screen class, touch fields 16 px, nothing under 12 px, no sideways scroll); on a phone the step window is a bottom sheet and the stage strip keeps the current stage in view');
