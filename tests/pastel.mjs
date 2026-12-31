// The site's look (lib/pastel.mjs): served dark high-tech since 2026-12-22; the pastel mapping is still checked so it can be switched back.
import assert from 'node:assert/strict';
import worker from '../worker/index.js';
import {mapColor,flipColors,pastelPage,themed,PASTEL_PAGES,THEME_COLOR,SKIP_OPEN,SKIP_CLOSE,LOOK,darkPage,DARK_PAGES,DARK_THEME_COLOR,warmPage,warmLight,WARM_KEYS,WARM_THEME_COLOR} from '../lib/pastel.mjs';
import {DESK_PAGE} from '../lib/desk.mjs';
import {TWO_SYSTEMS_PAGE} from '../lib/two-systems.mjs';
import {SITE_NAV_CSS} from '../lib/site-nav.mjs';

// Relative luminance (WCAG) of [r,g,b].
const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b);};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const PAGE=[245,248,255];

// 1. Roles. A dark surface becomes pale, light text becomes dark ink that reads on the pale page.
const [bg]=mapColor(hex('#0b0a18'),'surface');assert.ok(lum(bg)>.85,'dark page background → pale');
const [card]=mapColor(hex('#16132b'),'surface');assert.ok(lum(card)>.8,'dark card → pale card');
for(const t of ['#ece9fb','#e8eefc','#f5f5f7','#aca6cc','#8d9bbd']){
  const [ink]=mapColor(hex(t),'text');assert.ok(contrast(ink,PAGE)>=4.5,'text '+t+' readable on the page: '+contrast(ink,PAGE).toFixed(2));
}
for(const t of ['#a78bfa','#fecdd3','#99f6e4','#ddd6fe']){
  const [ink]=mapColor(hex(t),'text');assert.ok(contrast(ink,PAGE)>=4.5,'accent text '+t+' readable: '+contrast(ink,PAGE).toFixed(2));
}
// Alarm, warning and OK fills keep their colour: the states stay as distinct as on the dark page.
for(const c of ['#fb7185','#f43f5e','#fbbf24','#34d399','#7c3aed']){
  const [out]=mapColor(hex(c),'surface');assert.deepEqual(out,hex(c),'strong state colour '+c+' kept');
}
// A dark shadow stays a shadow (dark, lighter); white text on a strong button stays white.
const [sh,sa]=mapColor([0,0,0],'shadow',.6);assert.ok(lum(sh)<.2&&sa<.6,'shadow stays dark and gets softer');
assert.match(flipColors('.b{background:#7c3aed;color:#fff}'),/color:#ffffff/,'white on a strong fill stays white');
assert.doesNotMatch(flipColors('.h{color:#fff}'),/color:#fff/i,'white heading on the old dark page turns dark');
// A colour variable used for text is mixed with ink; used as a fill it stays the bright accent.
assert.match(flipColors('.chip{color:var(--ok)}'),/color:color-mix\(in oklab,var\(--ok\) 52%,#1b2a4e\)/);
assert.match(flipColors('.dot{background:var(--ok)}'),/background:var\(--ok\)/);
assert.match(flipColors(':root{--text:#e8eefc}'),/--text:#[0-3]/,'a variable named --text is ink');
// HTML entities and ids are not colours.
assert.equal(flipColors('&#039; #badacz #pacjent'),'&#039; #badacz #pacjent');
// Regions marked as light already stay as written.
const kept=SKIP_OPEN+'.x{background:#0b0a18}'+SKIP_CLOSE;assert.equal(flipColors(kept),kept);

// 2. Pages. A dark page comes out light, once; a light page is left alone.
const dark='<html><head><meta name="theme-color" content="#0b0a18"><style>:root{color-scheme:dark}body{background:#0b0a18;color:#ece9fb}</style></head><body></body></html>';
const once=pastelPage(dark);assert.match(once,/color-scheme:light/);assert.doesNotMatch(once,/color-scheme:dark/);
assert.match(once,new RegExp('<meta name="theme-color" content="'+THEME_COLOR+'">'));
assert.equal(pastelPage(once),once,'running it twice changes nothing');
const light='<html><head><style>:root{color-scheme:light}body{background:#fff}</style></head></html>';
assert.equal(pastelPage(light),light,'a light page (sphere, sign-in) is untouched');
assert.equal((once.match(/<style>/g)||[]).length,1,'the layer goes into the last style block, no new block');
// The shared top bar is light in its source and marked to stay so.
assert.ok(SITE_NAV_CSS.startsWith(SKIP_OPEN)&&SITE_NAV_CSS.endsWith(SKIP_CLOSE));

// 3. Look only: the scripts' logic, ids and texts are the same before and after.
for(const [name,page,key] of [['pulpit',DESK_PAGE,'desk'],['przychodnia-sor',TWO_SYSTEMS_PAGE,'tech']]){
  const out=pastelPage(page,PASTEL_PAGES[key]);
  const strip=s=>s.replace(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|color-mix\(in oklab,var\([^)]*\) 52%,#1b2a4e\)|var\(--[\w-]+\)|color-scheme:\w+/g,'');
  const ids=s=>[...s.matchAll(/id="([\w-]+)"/g)].map(m=>m[1]).join(',');
  assert.equal(ids(out),ids(page),name+': same element ids');
  const text=s=>s.replace(/<style>[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ');
  assert.equal(strip(text(out)).replace(/\s+/g,' '),strip(text(page)).replace(/\s+/g,' '),name+': same texts and script logic');
}

// 4. Warm light look everywhere (owner 2026-12-30: "jest ciemno, nieprzyjaźnie, smutno", then "nadal tło nie jest
// jasne"): every page, dashboards included, is served warm and light. The dark layer and the pastel mapping stay
// available (DARK_PAGES, pastelPage), unused.
assert.equal(LOOK,'dark');
assert.deepEqual([...WARM_KEYS].sort(),['ai','all','city','desk','gdansk','landing','login','mock','path','phone','sphere','tech']);
const get=async path=>{const r=await worker.fetch(new Request('https://demo.invalid'+path,{headers:{'oai-authenticated-user-id':'pastel-test'}}),{});assert.equal(r.status,200,path);return r.text();};
const lastScheme=html=>(html.match(/color-scheme:\s*\w+/g)||[]).at(-1)||'';
for(const path of ['/','/?widok=rodzic','/?widok=opiekun','/start','/makieta','/sfera','/logowanie','/pulpit','/przychodnia-sor','/razem','/glukagon','/gdansk','/sciezka']){
  const html=await get(path);
  assert.doesNotMatch(lastScheme(html),/dark/,path+' is light (its last colour scheme, if any, is not dark)');
  assert.equal(html.split('GlukoCare jasny ciepły').length,2,path+' carries the warm layer once');
  assert.doesNotMatch(html,/GlukoCare ciemny high-tech|GlukoCare jeden schemat|GlukoCare jasny pastel/,path+' no dark, one-look or pastel layer');
  assert.match(html,/html \.gcn\{background:#17213f;[^}]*color:#fff/,path+': the top bar is one navy band with white text (cool blue-white look, 2026-12-31)');
}
for(const path of ['/','/logowanie'])assert.match(await get(path),new RegExp('<meta name="theme-color" content="'+WARM_THEME_COLOR+'">'),path);
// Running the warm look twice changes nothing.
const phone=await get('/');assert.equal(warmPage('phone',phone),phone);assert.equal(warmLight('login',await get('/logowanie')),await get('/logowanie'));
// The ink of a dark page turned warm reads well on the cream page (≥ 7:1), the muted text too (≥ 4.5:1).
{const lum=([r,g,b])=>{const f=c=>{c/=255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4;};return .2126*f(r)+.7152*f(g)+.0722*f(b);};
 const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05);};
 const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
 const out=warmPage('x','<html><head><style>:root{color-scheme:dark}body{background:#0b0a18;color:#ece9fb}.m{color:#aca6cc}</style></head><body></body></html>');
 const ink=out.match(/body\{background:(#[0-9a-f]{6});color:(#[0-9a-f]{6})\}/),muted=out.match(/\.m\{color:(#[0-9a-f]{6})\}/);
 assert.ok(ink&&muted,'colours turned');const cream=hx(WARM_THEME_COLOR);
 assert.ok(ratio(hx(ink[2]),cream)>=7,'ink on cream '+ratio(hx(ink[2]),cream).toFixed(2));assert.ok(ratio(hx(ink[2]),hx(ink[1]))>=7,'ink on the turned surface');
 assert.ok(ratio(hx(muted[1]),cream)>=4.5,'muted on cream '+ratio(hx(muted[1]),cream).toFixed(2));
 // The alarm stays loud: a strong red border and dark red heading on the phone app, red kept where it was strong.
 assert.match(phone,/:root\{--red:#c0233f\}/);assert.match(phone,/\.alertcard\[data-phase="alert"\][^{]*\{border:2px solid #e11d48/);
 assert.ok(ratio(hx('#c0233f'),[255,240,242])>=4.5,'alarm heading on the alarm card');
 const red=mapColor([244,63,94],'surface');assert.deepEqual(red[0],[244,63,94],'strong alarm red is kept');}
// Crisper light look (owner 2026-12-31 "mdłe", then a cool blue-white reference): navy panels turn a cool near-white,
// neither cream nor lavender; the deep end of an accent
// gradient stays deep (white text no longer fades onto cream); state colours used as text keep their hue; every page but
// Start and the sphere carries the crisp layer once; the dashboard's rescue number has a dark text colour, not pale pink.
{const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),lum=([r,g,b])=>{const f=c=>{c/=255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4;};return .2126*f(r)+.7152*f(g)+.0722*f(b);},ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05);};const warm=s=>warmPage('x','<html><head><style>:root{color-scheme:dark}'+s+'</style></head><body></body></html>');
 const nv=warm('.p{background:rgba(24,38,76,.72)}.q{background:#16213e}'),navy=[nv.match(/\.p\{background:rgba\((\d+),(\d+),(\d+)/).slice(1).map(Number),hx(nv.match(/\.q\{background:(#[0-9a-f]{6})/)[1])];
 for(const [r,g,b] of navy)assert.ok(b>=g&&g>=r&&b-r<=12&&r>225,'navy panel → cool near-white, not cream or lavender: '+[r,g,b]);
 assert.match(warm('button{background:linear-gradient(140deg,#3b82f6,#1e3a8a);color:#fff}'),/linear-gradient\(140deg,#3b82f6,#1e3a8a\)/,'deep gradient stop kept');
 assert.match(warm('.x{color:var(--bad)}'),/color-mix\(in oklab,var\(--bad\) 55%,#0f1b3d\)/,'state text mixed with navy');
 for(const path of ['/','/pulpit','/przychodnia-sor','/makieta','/glukagon'])assert.equal((await get(path)).split('GlukoCare wyrazisty').length,2,path+' carries the crisp layer once');
 for(const path of ['/start','/sfera'])assert.doesNotMatch(await get(path),/GlukoCare wyrazisty/,path+' keeps its own drawing');
 assert.match(await get('/pulpit'),/--bad-ink:#b3163a/);assert.ok(ratio(hx('#b3163a'),[255,255,255])>=4.5&&ratio(hx('#2563eb'),[255,255,255])>=4.5,'dark red text and button blue');}
// Alarm and sensor palettes of the sphere stay as written: black screen, red or amber edge.
assert.match(await get('/sfera'),/html\[data-tone=alarm\]\{--text:#fff;[^}]*--screen:#000/);
// The print view of the case card stays black on white.
assert.ok(phone.includes('@media print{html,body{background:#fff!important;color:#000!important}'));
const man=JSON.parse(await (await worker.fetch(new Request('https://demo.invalid/manifest.webmanifest',{headers:{'oai-authenticated-user-id':'pastel-test'}}),{})).text());
assert.equal(man.theme_color,WARM_THEME_COLOR,'the installed phone app has the warm frame');

console.log('PASS: look: every page warm and light (readable ink, loud alarm); pastel mapping still correct when switched on');
