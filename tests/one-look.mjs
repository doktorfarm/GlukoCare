// One look for every page (lib/one-look.mjs, 2026-12-22): the pages drawn violet turn to the site's blue, every page
// but the main one gets the shared font and night background, the phone app loses its second logo. State colours stay.
import assert from 'node:assert/strict';
import worker from '../worker/index.js';
import {blueShift,toBlue,oneLook,VIOLET_PAGES,TOKENS,PHONE_TYPE,TYPE,SCREENS,typeScale} from '../lib/one-look.mjs';

const get=async path=>(await worker.fetch(new Request('https://demo.invalid'+path,{headers:{'oai-authenticated-user-id':'one-look'}}),{})).text();
const hsl=([r,g,b])=>{r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m,l=(M+m)/2;if(!d)return [0,0,l];const s=d/(1-Math.abs(2*l-1));
 const h=M===r?((g-b)/d)%6:M===g?(b-r)/d+2:(r-g)/d+4;return [(h*60+360)%360,s,l];};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const violet=c=>{const [h,s]=hsl(c);return h>=240&&h<=300&&s>=.1;};

// 1. The colour turn: violet and indigo become blue at the same lightness; states and pink stay.
for(const c of ['#a78bfa','#7c3aed','#c084fc','#0b0a18','#16132b','#2e1065']){const out=toBlue(...hex(c));assert.ok(out,c);
 const [h,,l]=hsl(out);assert.ok(Math.abs(h-222)<4,c+' → blue hue '+h);assert.ok(Math.abs(l-hsl(hex(c))[2])<.02,c+' keeps its lightness');}
for(const c of ['#fb7185','#f43f5e','#fbbf24','#34d399','#5eead4','#2dd4bf','#ffffff','#000000','#5b8cff','#f0a6e0'])assert.equal(toBlue(...hex(c)),null,c+' stays');
assert.equal(blueShift('a{color:#a78bfa55;fill:rgba(124,58,237,.4)}b{color:#fb7185}'),'a{color:#8bacfa55;fill:rgba(58,112,237,.4)}b{color:#fb7185}');
assert.equal(blueShift('#bad-x #abcdefg'),'#bad-x #abcdefg','only whole colour codes');

// 2. Every page but the main one carries the shared layer once, with the site's background and font.
// Since 2026-12-30 the screens for people (phone app, sign-in, Sfera AI, Start, mock-up) are served in the warm light
// look instead (tests/pastel.mjs); they keep the type scale and the phone app's single logo, without the night.
const pages={phone:'/',tech:'/przychodnia-sor',all:'/razem',desk:'/pulpit',path:'/sciezka',city:'/glukagon',gdansk:'/gdansk',sphere:'/sfera',login:'/logowanie'};
const WARM=new Set(Object.keys(pages));
const html={};for(const [k,p] of Object.entries(pages)){html[k]=await get(p);
 if(WARM.has(k)){assert.doesNotMatch(html[k],/GlukoCare jeden schemat/,k+': warm, not the night layer');continue;}
 assert.equal(html[k].split('GlukoCare jeden schemat').length,2,k+': the shared layer once');assert.ok(html[k].includes('html{background:'+TOKENS.bg+'}'),k+': the night of the main page');}
assert.doesNotMatch(await get('/start'),/GlukoCare jeden schemat/,'the main page is the reference, left as drawn');
// 3. The violet pages have no violet left in their styles; the dashboards keep the violet of the Centrum role and
// Sfera AI its violet "after" tone, because there the colour means something.
for(const k of VIOLET_PAGES){const css=[...html[k].matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('');
 const left=[...css.matchAll(/#([0-9a-f]{6})(?![0-9a-z])/gi)].map(m=>'#'+m[1]).filter(c=>violet(hex(c)));assert.deepEqual(left,[],k+': no violet in the styles');}
assert.match(html.desk,/--c:#a78bfa/,'the Centrum role keeps its colour');
// 4. The phone app: one logo (the top bar's); the line "Prototyp · dane fikcyjne" leads the page like on the others.
assert.match(html.phone,/main>header\{display:none\}/);assert.match(html.phone,/\.intro::before\{content:"Prototyp · dane fikcyjne"/);
// 5. One type scale on every screen, on every page but the main one: three screen classes (a phone held sideways is a
// phone), titles and headings per class, fields of 16 px on touch screens (no iOS zoom on focus), small print not under
// 12 px; the dashboards keep their small card labels.
assert.deepEqual({...PHONE_TYPE},{title:26,section:19,sub:16,field:16,minText:12});
assert.ok(TYPE.phone.title<TYPE.tablet.title&&TYPE.tablet.title<=TYPE.laptop.title);assert.match(SCREENS.phone,/max-height:500px/);
for(const [k,h] of Object.entries(html)){assert.ok(h.includes(typeScale(k)),k+': the type scale');}
assert.match(typeScale('phone'),/body h1:not\(\.gcn h1\)\{font-size:26px!important/);assert.match(typeScale('phone'),/font-size:36px!important/);
assert.doesNotMatch(typeScale('desk'),/body h2/,'dashboard card labels stay small');assert.match(typeScale('path'),/body h2:not\(\.gcn h2\)\{font-size:19px/);
assert.match(typeScale('tech'),/\.chip>time/);assert.doesNotMatch(typeScale('phone'),/\.chip>time/,'page-only small print stays on its page');
// 6. Twice is once.
{const once=oneLook('tech','<html><head><style>a{}</style></head></html>');assert.equal(oneLook('tech',once),once);}
console.log('PASS: one look: violet pages turned blue, states and meaningful violet kept, shared font and night on every page but the main one, one logo on the phone app, one type scale on every screen');
