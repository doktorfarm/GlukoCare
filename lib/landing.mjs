// The page /start: a product-style landing page that leads into the working system. The opening is a Three.js scene
// (two LCD monitors, clinic and SOR, and the CGM reader) that a GSAP timeline flies through with the scroll, moving one
// fictional case state that all three screens paint in the same frame; then a watch dial "Każda minuta się liczy",
// the case line (seven stations), figures, roles and the research model with its caveats. Kept short on purpose:
// one way in (Zacznij pokaz, the same words as the button on the show page), everything for experts sits in the top bar's "Więcej" menu (lib/site-nav.mjs). The
// script is landing/scene.js, bundled with Three.js and GSAP into lib/landing-scene.mjs (scripts/build-landing.mjs)
// and inlined here, because the CSP allows no script from elsewhere. Without WebGL the HTML devices below stay. "Wejdź
// do systemu" opens /pulpit and plays a fictional case. Fictional data only; no API calls, nothing kept.
// No AI guide here (2026-12-25, owner: "nie rozumiem potrzeby tego komunikatora na stronie"): the "Zapytaj AI" help
// lives on the clinic, SOR and ZRM dashboards of /pulpit, next to the work it explains (lib/desk.mjs).

import {READER_SVG,READER_CSS} from "./reader-art.mjs";
import {LANDING_SCENE} from "./landing-scene.mjs";
import {siteNav,NAV_WORKER,SITE_NAV_CSS} from "./site-nav.mjs";
import {LANDING_CITY} from "./landing-city.mjs";
import {HIPO_VALIDATION,HIPO_CAVEATS} from "./hipo-validation.mjs";

/** "Glukagon jak AED": the city programme drawn from the Gdańsk plan (lib/landing-city.mjs, precomputed). */
const C = LANDING_CITY;
const KIND_COLOR = /** @type {Record<string,string>} */ ({ cabinet: "#ff7ad9", station: "#ffd166", allday: "#34d399", pharmacy: "#6cc4ff", school: "#a78bfa" });
const CITY_MAP = '<svg viewBox="0 0 1000 ' + C.height + '" role="img" aria-label="Gdańsk: granice dzielnic i proponowane miejsca zestawów glukagonu (plan demo)">' +
  '<path class="sea" d="' + C.sea + '"/>' + C.districts.map(d => '<path class="ds" d="' + d + '"/>').join("") +
  C.plans.map(p => '<g class="kits" data-n="' + p.count + '">' + p.kits.map((k, i) => '<circle cx="' + k[0] + '" cy="' + k[1] + '" r="9" fill="' + (KIND_COLOR[k[2]] || "#fff") + '" style="--i:' + i + '"/>').join("") + "</g>").join("") + "</svg>";
const pct = (/** @type {number} */ x) => String(x).replace(".", ",");
const CITY_FIGS = C.plans.map(p => '<div class="cfig" data-n="' + p.count + '"><div><b>' + pct(p.before) + '%</b><span>mieszkańców ma zestaw tam i z powrotem do 8 minut, czyli zanim zwykle dojedzie karetka (w nocy ' + pct(p.nightBefore) + '%)</span></div>' +
  '<div><b>' + pct(p.within15) + '%</b><span>ma zestaw tam i z powrotem do 15 minut</span></div><div><b>' + pct(p.meanMin).replace(/,0$/, "") + ' min</b><span>średnio w jedną stronę do najbliższego zestawu</span></div></div>').join("");

const V = HIPO_VALIDATION, VX = V.external;
const vBar = (/** @type {string} */ label, /** @type {number} */ model, /** @type {number} */ trend, /** @type {string} */ id) =>
  '<div class="vrow" data-v="' + id + '"><h3>' + label + '</h3>' +
  '<div class="bar m"><div class="lab"><span>model badawczy</span><b>' + model + '</b></div><div class="tr"><div class="fi" style="--w:' + model + '%"></div></div></div>' +
  '<div class="bar"><div class="lab"><span>zwykły alarm z trendu</span><b>' + trend + '</b></div><div class="tr"><div class="fi" style="--w:' + trend + '%"></div></div></div></div>';
const VAL_BARS = VX.rows.map(r => vBar(r.label, r.model, r.trend, r.id)).join("");
const VAL_AGES = '<table class="vage"><caption>Spadki poniżej 54 mg/dl według wieku (na 100, ten sam punkt alarmów)</caption><thead><tr><th scope="col">Wiek</th><th scope="col">Osoby</th><th scope="col">Model</th><th scope="col">Trend</th></tr></thead><tbody>' +
  VX.ages.map(a => '<tr><th scope="row">' + a.ages + '</th><td>' + a.people + '</td><td><b>' + a.model + '</b></td><td>' + a.trend + '</td></tr>').join("") + '</tbody></table>';
const VAL_CAVEATS = '<ul class="vcave">' + HIPO_CAVEATS.map(c => '<li>' + c + '</li>').join("") + '</ul>';
/** The page's own small script: the city programme switches between 10, 30 and 60 kits on the Gdańsk map. */
const CITY_SCRIPT = String.raw`<script>
/* city */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
Array.prototype.forEach.call(document.querySelectorAll(".cnum button"),function(b){b.onclick=function(){var n=b.dataset.n;$("cityBox").dataset.n=n;$("cityMap").dataset.n=n;Array.prototype.forEach.call(document.querySelectorAll(".cnum button"),function(x){x.setAttribute("aria-pressed",String(x===b));});};});
})();
</script>
`;

// The film (media/, 2026-12-25): the silent loop runs edge to edge, uncropped (the film has its own big titles, so the
// button sits under it, not over it); it plays only while on screen, with the page visible, the window closed and
// motion allowed; "Obejrzyj film" opens the full version with sound in a window (a link to the file without a dialog).
// 2026-12-26 (owner: "film bardzo nieostry i coś z kolejnością filmu i hero"): the band opens the page, above the
// opening. The film is the story (night alarm → nobody answers → handover) and ends on "GlukoCare, nowa era szybkiej
// pomocy", which is the opening's own headline, so it leads into it instead of repeating it after 3 screens of scroll.
// Both files are now 1920×816 (the film's picture without its black bars), the loop ~1 Mb/s instead of 0.5 Mb/s at 1280.
const FILM_SCRIPT = String.raw`<script>
/* film */
(()=>{
const loop=document.getElementById("filmLoop"),dlg=document.getElementById("filmDlg"),full=document.getElementById("filmFull"),shut=document.getElementById("filmClose");
if(!loop||!dlg||!full||!shut)return;
const calm=matchMedia("(prefers-reduced-motion: reduce)");
let seen=false,open=false;
const quiet=p=>{if(p&&p.catch)p.catch(()=>{});};
const sync=()=>{if(calm.matches||open||!seen||document.hidden){if(!loop.paused)loop.pause();return;}if(loop.paused)quiet(loop.play());};
if("IntersectionObserver" in window)new IntersectionObserver(es=>{seen=es[es.length-1].isIntersecting;sync();},{threshold:.2}).observe(loop);
if(calm.addEventListener)calm.addEventListener("change",sync);
document.addEventListener("visibilitychange",sync);
if(typeof dlg.showModal!=="function")return;
document.querySelectorAll(".filmGo").forEach(a=>a.addEventListener("click",e=>{
  e.preventDefault();
  if(!full.getAttribute("src"))full.setAttribute("src",a.getAttribute("href"));
  open=true;sync();dlg.showModal();quiet(full.play());
}));
shut.addEventListener("click",()=>dlg.close());
dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close();});
dlg.addEventListener("close",()=>{full.pause();open=false;sync();});
})();
</script>`;

const SLIDES_SCRIPT = String.raw`<script>
/* slides */
(()=>{
const t=document.getElementById("appSlides"),dots=[...document.querySelectorAll("#appDots button")],prev=document.getElementById("appPrev"),next=document.getElementById("appNext");
if(!t)return;
const items=[...t.children],tabs=[...document.querySelectorAll("#appTabs button")],play=document.getElementById("appPlay");let at=-1,timer=0;
const stop=()=>{if(!timer)return;clearInterval(timer);timer=0;if(play){play.setAttribute("aria-pressed","false");play.textContent="▶ Pokaż, jak działa";}};
const mark=i=>{if(i===at)return;at=i;items.forEach((li,k)=>{if(k===i)li.dataset.on="";else delete li.dataset.on;});
  dots.forEach((d,k)=>{if(k===i)d.setAttribute("aria-current","true");else d.removeAttribute("aria-current");});
  if(prev)prev.disabled=i===0;if(next)next.disabled=i===items.length-1;
  let tab=null;tabs.forEach(b=>{if(Number(b.dataset.from)<=i)tab=b;});tabs.forEach(b=>b.setAttribute("aria-selected",String(b===tab)));
  tabs.forEach(b=>{const h=document.getElementById(b.getAttribute("aria-controls")||"");if(h)h.hidden=b!==tab;});
  const li=items[i];li.classList.remove("turn");void li.offsetWidth;li.classList.add("turn");};
const near=()=>{const c=t.scrollLeft+t.clientWidth/2;let best=0,bd=1e9;items.forEach((li,k)=>{const d=Math.abs(li.offsetLeft+li.offsetWidth/2-c);if(d<bd){bd=d;best=k;}});return best;};
const go=i=>{const li=items[Math.max(0,Math.min(items.length-1,i))];t.scrollTo({left:li.offsetLeft+li.offsetWidth/2-t.clientWidth/2});};
let raf=0;t.addEventListener("scroll",()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>mark(near()));},{passive:true});
if(prev)prev.addEventListener("click",()=>go(at-1));if(next)next.addEventListener("click",()=>go(at+1));
dots.forEach((d,k)=>d.addEventListener("click",()=>{stop();go(k);}));
tabs.forEach(b=>b.addEventListener("click",()=>{stop();go(Number(b.dataset.from));}));
if(prev)prev.addEventListener("click",stop);if(next)next.addEventListener("click",stop);
t.addEventListener("pointerdown",stop);t.addEventListener("wheel",stop,{passive:true});
// "Pokaż, jak działa": the phone turns in and the screens follow one another from the first; any touch stops it.
if(play)play.addEventListener("click",()=>{if(timer){stop();return;}
  play.setAttribute("aria-pressed","true");play.textContent="❚❚ Zatrzymaj";go(0);
  timer=setInterval(()=>{if(at>=items.length-1){stop();return;}go(at+1);},3800);});
t.addEventListener("keydown",e=>{stop();if(e.key==="ArrowRight"){e.preventDefault();go(at+1);}else if(e.key==="ArrowLeft"){e.preventDefault();go(at-1);}});
mark(0);
})();
</script>`;

export const LANDING_PAGE = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare: nowa era szybkiej pomocy</title>
<style>
:root{color-scheme:dark;--bg:#000;--text:#f5f5f7;--muted:#a1a1a6;--dim:#6e6e73;--line:rgba(255,255,255,.12);--blue:#2997ff;--k:#2dd4bf;--e:#ff6b81;--m:#ff9f43;--c:#a78bfa;--x:#ffd166;--s:#6cc4ff;--pink:#ff7ad9;--ease:cubic-bezier(.16,1,.3,1);
--font:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","Inter","Helvetica Neue",system-ui,"Segoe UI",sans-serif}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.47 var(--font);letter-spacing:-.022em;-webkit-font-smoothing:antialiased;overflow-x:clip}
a{color:var(--blue);text-decoration:none}
h1,h2,h3{margin:0;font-weight:700;letter-spacing:-.035em;line-height:1.04}
h2{font-size:clamp(2.4rem,6vw,4.8rem)}h3{font-size:1.3rem;letter-spacing:-.02em}
p{margin:0}
.in{max-width:1180px;margin:0 auto;padding:0 max(5vw,20px)}
.grad{background:linear-gradient(90deg,#6cc4ff,#a78bfa 45%,#ff7ad9);-webkit-background-clip:text;background-clip:text;color:transparent}
.lead{color:var(--muted);font-size:clamp(1.15rem,1.7vw,1.45rem);line-height:1.38;max-width:34em;margin-top:22px;font-weight:500}
.center{text-align:center}.center .lead{margin-left:auto;margin-right:auto}
/* aurora behind everything: two soft lights drifting (transform only) */
.aur{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.aur i{position:absolute;width:70vmax;height:70vmax;border-radius:50%;filter:blur(90px);opacity:.28}
.aur i:nth-child(1){left:-20vmax;top:-30vmax;background:#1f4fff;animation:drift 22s ease-in-out infinite alternate}
.aur i:nth-child(2){right:-25vmax;top:10vh;background:#8a2be2;opacity:.2;animation:drift 28s ease-in-out infinite alternate-reverse}
@keyframes drift{to{transform:translate(12vmax,10vmax) scale(1.1)}}
/* top bar: lib/site-nav.mjs */
${SITE_NAV_CSS}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 26px;border-radius:999px;font-weight:600;font-size:1.05rem;color:#fff;background:var(--blue);position:relative;isolation:isolate;transition:transform .4s var(--ease),background .3s}
.btn:hover{transform:scale(1.04);background:#0a84ff}
.btn.sm{min-height:32px;padding:0 15px;font-size:.8rem}
.btn.glow{background:#000}
.btn.glow::before{content:"";position:absolute;inset:-2px;border-radius:999px;padding:2px;background:conic-gradient(from var(--ga,0deg),#ff7ad9,#8b7cff,#2997ff,#6cf0ff,#ff7ad9);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:ga 3s linear infinite;z-index:-1}
.btn.glow::after{content:"";position:absolute;inset:-10px;border-radius:999px;background:conic-gradient(from var(--ga,0deg),#ff7ad9,#8b7cff,#2997ff,#6cf0ff,#ff7ad9);filter:blur(18px);opacity:.35;z-index:-2;animation:ga 3s linear infinite}
@property --ga{syntax:"<angle>";inherits:false;initial-value:0deg}@keyframes ga{to{--ga:360deg}}
.btn.ghost{background:transparent;color:var(--blue);padding:0 10px}.btn.ghost:hover{background:transparent;text-decoration:underline}
@media(max-width:560px){.acts{flex-direction:column;align-items:stretch;gap:12px}.acts .btn.ghost{position:relative;z-index:2;background:rgba(7,11,22,.82);border:1px solid rgba(91,140,255,.5);color:#cfe0ff;padding:0 22px;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}.acts .btn.ghost:hover{background:rgba(7,11,22,.82);text-decoration:none}}
a:focus-visible{outline:3px solid #8cc8ff;outline-offset:4px;border-radius:12px}
section{padding:clamp(120px,16vw,220px) 0}
/* hero */
.heroS{height:190vh;position:relative}
.gl .heroS{height:330vh}
#gl{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.nogl #gl,.gl .stagew{display:none}
.gl .hero{position:relative;z-index:1}
.gl .hp::after{content:"";position:absolute;left:0;right:0;bottom:0;height:42%;background:linear-gradient(transparent,rgba(0,0,0,.82));pointer-events:none}
.chap{z-index:1}
.chap{position:absolute;left:0;right:0;bottom:clamp(28px,7vh,70px);margin:0 auto;padding:0 max(5vw,20px);max-width:1180px;list-style:none;display:grid;pointer-events:none}
.chap li{grid-area:1/1;max-width:30em;opacity:0;transform:translateY(16px);transition:opacity .6s var(--ease),transform .8s var(--ease)}
.gl .chap li.on{opacity:1;transform:none}
.nogl .chap{display:none}
.chap b{display:block;font-size:clamp(1.6rem,3.4vw,2.8rem);letter-spacing:-.04em;line-height:1.05}
.chap span{display:block;color:var(--muted);font-size:clamp(1rem,1.4vw,1.2rem);margin-top:10px;font-weight:500}
.chap li:first-child{opacity:0!important}
.hp{position:sticky;top:0;height:100vh;display:flex;flex-direction:column}
.hero{padding-top:clamp(56px,9vh,120px);text-align:center;will-change:transform,opacity}
.tag{display:inline-flex;gap:8px;align-items:center;color:var(--muted);font-size:.9rem;font-weight:500;padding:6px 14px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.03)}.tag i{width:7px;height:7px;border-radius:50%;background:#34d399;box-shadow:0 0 10px #34d399}
.hero h1{font-size:clamp(3.2rem,8.6vw,7.8rem);line-height:.96;letter-spacing:-.055em;margin-top:24px}
.hero h1 .ln{display:block}
.w{display:inline-block;padding-bottom:.08em}
.hero .lead{margin:26px auto 0;max-width:26em}
.acts{display:flex;gap:14px 18px;flex-wrap:wrap;justify-content:center;align-items:center;margin-top:36px}
/* 3D stage */
.stagew{width:100%;flex:1;min-height:0;margin-top:clamp(28px,5vh,60px);perspective:1600px;perspective-origin:50% 0}
.lift{transform-origin:50% 0;transform:rotateX(22deg) scale(.86);will-change:transform}
.stage{height:min(52vw,560px);perspective:1500px;perspective-origin:50% 30%}
.rig{position:relative;width:100%;height:100%;transform-style:preserve-3d;animation:sway 16s ease-in-out infinite}
@keyframes sway{0%,100%{transform:rotateY(-12deg) rotateX(10deg)}50%{transform:rotateY(12deg) rotateX(5deg)}}
/* two LCD monitors (clinic, SOR) like the dashboards, and the CGM reader in front */
.mon{position:absolute;top:0;width:44%;transform-style:preserve-3d}
.m1{left:0;transform:translateZ(-120px) rotateY(20deg)}
.m2{right:0;transform:translateZ(-120px) rotateY(-20deg)}
.bez{position:relative;padding:7px 7px 0;border-radius:12px 12px 4px 4px;background:linear-gradient(180deg,#2b2f37 0,#17191e 7%,#0e0f12 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 2px 0 #050608,0 40px 70px -20px rgba(0,0,0,.8)}
.pan{aspect-ratio:16/9.4;border-radius:4px;background:#040814;box-shadow:0 0 0 2px #000,0 0 0 3px #22252b,inset 0 0 40px rgba(0,0,0,.55);padding:3.2% 3.6%;display:grid;grid-template-rows:auto auto 1fr;gap:5%;text-align:left;font-size:clamp(6px,.82vw,11px);line-height:1.25;letter-spacing:-.01em}
.bez .gl{position:absolute;left:7px;right:7px;top:7px;bottom:0;border-radius:4px;pointer-events:none;background:linear-gradient(112deg,rgba(255,255,255,.08) 0%,rgba(255,255,255,.025) 24%,transparent 38%,transparent 80%,rgba(255,255,255,.03) 100%)}
.chn{position:relative;height:18px;display:flex;align-items:center;justify-content:center;color:#596173;font-size:9px}.chn i{position:absolute;right:16px;width:5px;height:5px;border-radius:50%;background:#34d399;box-shadow:0 0 6px #34d399}
.stn{display:flex;flex-direction:column;align-items:center}.stn i:first-child{width:22%;height:34px;background:linear-gradient(90deg,#15171b 0,#3b4049 38%,#4a505b 50%,#2a2e35 64%,#121418 100%);clip-path:polygon(22% 0,78% 0,92% 100%,8% 100%)}.stn i:last-child{width:60%;height:9px;border-radius:4px 4px 50% 50%/4px 4px 100% 100%;background:linear-gradient(180deg,#4a505b,#1c1f24 60%,#0d0e11);box-shadow:0 16px 24px rgba(0,0,0,.65)}
.ph small{display:flex;gap:.5em;align-items:center;font-weight:700;letter-spacing:.06em;color:var(--rc)}.ph small i{width:.6em;height:.6em;border-radius:50%;background:var(--rc);box-shadow:0 0 6px var(--rc)}
.ph b{display:block;font-size:1.7em;font-weight:700;letter-spacing:-.03em;margin-top:.2em}.ph span{color:#8d9bbd}
.cds{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3.5%}
.cd{border-radius:.7em;padding:.7em .8em;background:linear-gradient(180deg,rgba(40,60,120,.34),rgba(16,26,52,.7));border:1px solid rgba(140,170,255,.16)}
.cd em{display:block;font-style:normal;color:#8d9bbd;font-weight:600}.cd b{display:block;font-size:1.8em;font-weight:700;letter-spacing:-.03em;margin-top:.25em;white-space:nowrap}.cd b.lo{color:#ff6b81}.cd b.ok{color:#34d399}.cd b.wt{color:#ffd166}
.chart{border-radius:.7em;border:1px solid rgba(140,170,255,.14);background:rgba(16,26,52,.5);padding:.6em .8em;display:grid;grid-template-rows:auto 1fr}.chart svg{width:100%;height:100%;display:block}
.rows{display:grid;gap:.6em;align-content:start}.rows p{display:flex;justify-content:space-between;gap:1em;padding:.6em .8em;border-radius:.6em;background:rgba(255,255,255,.05)}.rows p b{font-weight:700}
.rdr{position:absolute;left:50%;top:22%;width:15.5%;transform:translateX(-50%) translateZ(140px);filter:drop-shadow(0 40px 40px rgba(0,0,0,.7))}
.rdr .reader{max-width:none}
.sh{position:absolute;left:12%;right:12%;bottom:-10px;height:60px;border-radius:50%;background:radial-gradient(closest-side,rgba(41,151,255,.35),transparent);filter:blur(10px)}
/* the sentence that lights word by word */
.stmt{height:230vh;padding-top:0;padding-bottom:0;position:relative}
.stmt .pin{position:sticky;top:0;height:100vh;display:grid;place-items:center}
.big{font-size:clamp(2rem,4.8vw,4.2rem);font-weight:700;letter-spacing:-.045em;line-height:1.1;max-width:19em}
.js .big span{opacity:.16;transition:opacity .35s}.js .big span.lit{opacity:1}
.big .hl.lit{color:#ff7ad9}
/* reveal on scroll */
/* every minute counts: sticky scroll scene */
.time{height:220vh;padding-top:0;padding-bottom:0;position:relative}
.time .pin{position:sticky;top:0;height:100vh;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(24px,5vw,72px);align-items:center}
.time h2{font-size:clamp(2.6rem,6.4vw,5.4rem)}
.steps{list-style:none;margin:34px 0 0;padding:0;display:grid;gap:18px}
.steps li{display:grid;grid-template-columns:84px minmax(0,1fr);gap:16px;align-items:baseline;color:var(--dim);font-size:clamp(1.05rem,1.5vw,1.3rem);font-weight:600;transition:color .5s,transform .6s var(--ease);transform-origin:left center}
.steps li b{font-variant-numeric:tabular-nums;font-weight:600;color:var(--dim);transition:color .5s}
.steps li.on{color:var(--text);transform:scale(1.03)}.steps li.on b{color:var(--pink)}
.steps li.out span::after{content:" (krok człowieka)";color:var(--dim);font-weight:500}
.watch{position:relative;aspect-ratio:1;max-height:76vh;margin:auto;width:100%;filter:drop-shadow(0 40px 60px rgba(0,0,0,.6))}
.watch svg{width:100%;height:100%;display:block}
.watch .tk{stroke:rgba(255,255,255,.16);stroke-width:2;stroke-linecap:round;transition:stroke .3s}.watch .tk.mj{stroke:rgba(255,255,255,.38);stroke-width:3.5}.watch .tk.on{stroke:#ff7ad9}
.watch .num{fill:#6e6e73;font:600 20px var(--font);text-anchor:middle}.watch .wl{fill:#6e6e73;font:500 12px var(--font);text-anchor:middle;letter-spacing:.02em}
.watch .mk{fill:#0c0d12;stroke:#6e6e73;stroke-width:2;transition:fill .3s,stroke .3s}.watch .mk.on{fill:#ff7ad9;stroke:#fff}
.dig{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center}
.dig b{display:block;font-size:clamp(2.4rem,5.4vw,4.4rem);font-weight:700;letter-spacing:-.04em;font-variant-numeric:tabular-nums;line-height:1}
.dig span{display:block;color:var(--muted);font-size:.9rem;margin-top:6px}
.note{color:var(--dim);font-size:.85rem;margin-top:26px}
/* younger and older */
.ages{margin-top:clamp(48px,7vw,90px)}
.agel{position:relative;height:6px;border-radius:3px;background:rgba(255,255,255,.08)}
.agel .a1{position:absolute;left:0;top:0;bottom:0;width:22%;border-radius:3px;background:linear-gradient(90deg,#6cc4ff,#a78bfa);transform-origin:left;box-shadow:0 0 20px rgba(108,196,255,.6)}
.agel .a2{position:absolute;left:22%;right:0;top:0;bottom:0;background:repeating-linear-gradient(90deg,rgba(255,122,217,.6) 0 10px,transparent 10px 18px);transform-origin:left}
.agel em{position:absolute;top:18px;font-style:normal;color:var(--muted);font-size:.85rem;transform:translateX(-50%);white-space:nowrap}
.duo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:64px;text-align:left}
.tile{border-radius:28px;padding:clamp(26px,3.4vw,44px);background:linear-gradient(180deg,#15151c,#0b0b10);border:1px solid var(--line);position:relative;overflow:hidden}
.tile .k{font-size:.9rem;font-weight:600;color:var(--rc)}
.tile h3{font-size:clamp(1.7rem,3vw,2.4rem);letter-spacing:-.035em;margin-top:10px}
.tile p{color:var(--muted);margin-top:14px;font-size:1.05rem}
.tile .halo{position:absolute;right:-60px;bottom:-60px;width:220px;height:220px;border-radius:50%;background:var(--rc);filter:blur(70px);opacity:.25}
/* figures */
.figs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;margin-top:56px}
.figs b{display:block;font-size:clamp(2.6rem,5vw,4.2rem);font-weight:700;letter-spacing:-.05em;line-height:1;font-variant-numeric:tabular-nums}
.figs span{display:block;color:var(--muted);font-size:.95rem;margin-top:10px}
/* case line */
.line{position:relative;margin-top:56px}
.line svg{width:100%;height:auto;display:block;overflow:visible}
.line .trk{stroke:rgba(255,255,255,.14);stroke-width:2;fill:none}
.line .done{stroke:url(#lg);stroke-width:3;fill:none}
.line .st circle{fill:#000;stroke:rgba(255,255,255,.25);stroke-width:2;transition:stroke .4s,fill .4s}
.line .st.on circle{stroke:var(--pink);fill:#1a0f22}
.line .st text{fill:var(--text);font-size:15px;font-weight:600;text-anchor:middle;font-family:var(--font)}.line .st .sub{fill:var(--dim);font-size:13px;font-weight:400}
.line .st.out circle{stroke-dasharray:4 4}
.cap{margin-top:22px;min-height:3em;color:var(--muted);text-align:center;font-size:1.05rem}.cap b{color:var(--text)}
/* roles */
.roles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:18px;margin-top:56px;perspective:1200px}
.role{display:block;padding:26px;border-radius:24px;background:linear-gradient(180deg,#15151c,#0b0b10);border:1px solid var(--line);color:var(--text);transition:transform .5s var(--ease),box-shadow .5s,border-color .5s,opacity 1.1s var(--ease);transform-style:preserve-3d}
.role:hover,.role:focus-visible{transform:rotateX(5deg) rotateY(-7deg) translateZ(14px);box-shadow:0 30px 60px -20px rgba(0,0,0,.9);border-color:var(--rc)}
.role h3{display:flex;gap:10px;align-items:center}.role h3 i{width:9px;height:9px;border-radius:50%;background:var(--rc);box-shadow:0 0 10px var(--rc)}
.role p{color:var(--muted);margin-top:10px;font-size:.98rem}.role span{display:inline-block;margin-top:16px;font-weight:600;color:var(--rc)}
/* model */
.model{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,5fr);gap:clamp(24px,5vw,72px);margin-top:56px;align-items:start}
.bar{margin-top:22px}.bar .lab{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-weight:500;color:var(--muted)}.bar .lab b{font-size:2.6rem;letter-spacing:-.04em;color:var(--text)}
.bar .tr{height:10px;border-radius:5px;background:rgba(255,255,255,.08);margin-top:8px}.bar .fi{height:100%;border-radius:5px;background:#5b5b66;width:var(--w);transform-origin:left}
.bar.m .fi{background:linear-gradient(90deg,#6cc4ff,#a78bfa,#ff7ad9)}.bar.m .lab b{color:var(--pink)}
.cave{color:var(--dim);font-size:.95rem}
.sense{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:56px}
.sense>div{padding:26px;border-radius:24px;background:linear-gradient(180deg,#15151c,#0b0b10);border:1px solid var(--line)}
.sense h3{font-size:1.2rem}.sense h3 small{display:block;color:var(--pink);font-size:.8rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-bottom:8px}.sense p{color:var(--muted);margin-top:10px;font-size:.98rem;line-height:1.45}
.sline{margin-top:40px;font-size:clamp(1.2rem,2vw,1.6rem);font-weight:600;max-width:36em;line-height:1.35}
.vrow{margin-top:28px}.vrow:first-child{margin-top:0}.vrow h3{font-size:1.05rem;color:var(--text)}.vrow .bar{margin-top:10px}.vrow .bar .lab b{font-size:2rem}
.vdata{display:grid;gap:18px}.vdata>div{padding:22px;border-radius:20px;background:linear-gradient(180deg,#15151c,#0b0b10);border:1px solid var(--line)}.vdata h3{font-size:1.05rem}.vdata p{color:var(--muted);font-size:.95rem;margin-top:8px;line-height:1.45}
.vage{width:100%;border-collapse:collapse;margin-top:10px;font-size:.92rem;font-variant-numeric:tabular-nums}.vage caption{text-align:left;color:var(--muted);font-size:.9rem;margin-bottom:6px}.vage th,.vage td{padding:6px 4px;border-bottom:1px solid var(--line);text-align:right}.vage th[scope=row],.vage thead th:first-child{text-align:left}.vage thead th{color:var(--dim);font-weight:600}.vage b{color:var(--pink)}
.vcave{margin:10px 0 0;padding-left:1.1em;color:var(--muted);font-size:.93rem;line-height:1.5}.vcave li{margin-top:4px}
@media(max-width:900px){.sense{grid-template-columns:minmax(0,1fr)}}
/* city programme: glucagon like an AED */
#miasto{scroll-margin-top:64px}
.city{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,5fr);gap:clamp(24px,4vw,56px);margin-top:56px;align-items:center}
.cmap{border-radius:28px;background:radial-gradient(ellipse at 40% 30%,#0e1a33,#05070f 70%);border:1px solid var(--line);padding:14px}
.cmap svg{width:100%;height:auto;display:block}
.cmap .sea{fill:rgba(41,151,255,.10);stroke:rgba(41,151,255,.25)}.cmap .ds{fill:rgba(255,255,255,.035);stroke:rgba(255,255,255,.22);stroke-width:1.4}
.cmap .kits{display:none}.cmap[data-n="10"] .kits[data-n="10"],.cmap[data-n="30"] .kits[data-n="30"],.cmap[data-n="60"] .kits[data-n="60"]{display:inline}
.cmap circle{stroke:#000;stroke-width:2;animation:kit .6s var(--ease) both;animation-delay:calc(var(--i)*30ms)}
@keyframes kit{from{opacity:0;r:0}}
.clegend{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:10px;color:var(--muted);font-size:.8rem}.clegend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:var(--kc)}
.cnum{display:inline-flex;gap:4px;padding:4px;border-radius:999px;border:1px solid var(--line);margin-top:6px}
.cnum button{min-height:36px;padding:0 16px;border-radius:999px;border:0;background:transparent;color:var(--muted);font:600 .9rem var(--font);cursor:pointer}.cnum button[aria-pressed="true"]{background:var(--pink);color:#140612}
.cfig{display:none;gap:18px;margin-top:22px}.city[data-n="10"] .cfig[data-n="10"],.city[data-n="30"] .cfig[data-n="30"],.city[data-n="60"] .cfig[data-n="60"]{display:grid}
.cfig b{display:block;font-size:clamp(2.2rem,4vw,3.4rem);font-weight:700;letter-spacing:-.05em;line-height:1;font-variant-numeric:tabular-nums}.cfig span{display:block;color:var(--muted);font-size:.95rem;margin-top:6px}
.join{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-top:48px}
.join .tile h3{font-size:1.25rem;margin-top:6px}.join .tile p{font-size:.95rem;margin-top:10px}
.cacts .btn:not(.ghost){background:#0a5fcc}.cacts{display:flex;gap:12px 18px;flex-wrap:wrap;margin-top:34px;align-items:center}
@media(max-width:900px){.city{grid-template-columns:minmax(0,1fr)}.join{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.join{grid-template-columns:minmax(0,1fr)}}
/* end */
.end{text-align:center;padding-bottom:clamp(100px,14vw,180px)}
.end h2{font-size:clamp(2.8rem,8vw,6.4rem)}
footer{border-top:1px solid var(--line);padding:26px 0 40px;color:var(--dim);font-size:.78rem;line-height:1.5}
@media(max-width:1100px){.roles{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:900px){.time .pin,.model{grid-template-columns:minmax(0,1fr)}.time .pin{align-content:start;gap:16px;padding:72px 0 12px}.watch{max-height:34vh}.steps{margin-top:18px;gap:10px}.roles{grid-template-columns:repeat(2,minmax(0,1fr))}.figs{grid-template-columns:repeat(2,minmax(0,1fr))}.duo{grid-template-columns:minmax(0,1fr)}nav a.l{display:none}.mon{width:46%}.rdr{width:20%}.time .lead,.time .note{display:none}}
/* Phone: the pinned "Każda minuta" scene starts under the top bar instead of being centred; centred, its heading stuck out
   above the scene onto the section above (2026-12-23). On a short phone the decorative watch gives way to the steps. */
@media(max-width:900px) and (max-height:760px){.time .watch{display:none}}
@media(max-width:560px){.roles{grid-template-columns:minmax(0,1fr)}.line .st text{display:none}.steps li{grid-template-columns:56px minmax(0,1fr)}}
/* Film (2026-12-25): a silent looping clip edge to edge under the hero (whole picture, heading below it), full version with sound in a window on request.
   The loop starts only when on screen and not with reduced motion; the poster stands in until then. */
.film{position:relative;padding:0 0 clamp(24px,4vw,48px);background:#05070d}
.filmV{position:relative;width:100%;aspect-ratio:1920/816;max-height:calc(100vh - 150px);overflow:hidden;isolation:isolate}
.filmLoop{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;display:block}
.filmV::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,#000 0,rgba(0,0,0,0) 14%,rgba(0,0,0,0) 84%,#05070d 100%);pointer-events:none}
.filmTxt{text-align:center;padding-top:clamp(16px,2.4vw,28px);display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 22px}
.filmTxt .note{margin:0;color:var(--muted)}
.filmDlg{padding:0;border:0;background:transparent;width:min(1100px,94vw);max-width:94vw;max-height:94vh;color:var(--text);overflow:visible}
.filmDlg::backdrop{background:rgba(2,4,10,.86);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.filmBox{position:relative;border-radius:18px;overflow:hidden;background:#000;box-shadow:0 30px 120px rgba(0,0,0,.7)}
.filmDlgH{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.filmBox video{display:block;width:100%;height:auto;max-height:88vh;background:#000}
.filmX{position:absolute;top:10px;right:10px;z-index:2;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.6);color:#fff;font:600 1.6rem/1 inherit;cursor:pointer;display:grid;place-items:center}
.filmX:focus-visible{outline:3px solid #8cc8ff;outline-offset:3px}
@media(max-width:560px){.filmTxt{flex-direction:column;align-items:stretch}.filmDlg{width:100vw;max-width:100vw}.filmBox{border-radius:0}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}html{scroll-behavior:auto}.heroS,.gl .heroS,.stmt{height:auto}.gl .hp{height:100vh}.hp,.stmt .pin{position:static;height:auto}.stmt .pin{padding:120px 0}.lift{transform:none}.js .big span{opacity:1}.js .w,.js .fade,.js .rv{opacity:1;transform:none;filter:none}.js .agel .a1,.js .agel .a2,.js .bar .fi{transform:none}}
${READER_CSS}
.sTabs{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin:0 auto 18px;padding:0 16px}
.sTabs button{border:1px solid var(--line);background:rgba(255,255,255,.04);color:var(--muted);border-radius:999px;padding:9px 18px;font:600 15px var(--font);cursor:pointer}
.sTabs button[aria-selected="true"]{background:linear-gradient(135deg,#7c3aed,#c026d3);color:#fff;border-color:transparent}
.sHelp{max-width:640px;margin:22px auto 0;padding:20px 24px;border:1px solid var(--line);border-radius:20px;background:rgba(255,255,255,.04)}
.sHelp h3{font-size:1.15rem;margin-bottom:8px}.sHelp ol{margin:0;padding-left:1.3em;color:var(--muted);font-size:16px;line-height:1.5}.sHelp li+li{margin-top:6px}.sHelp b{color:var(--text)}
.sHelp[hidden]{display:none}
.sPlay{display:flex;justify-content:center;margin-top:18px}
.sTrack{perspective:1400px}
.sTrack li.turn img{animation:sTurn .9s var(--ease)}
@keyframes sTurn{0%{transform:rotateY(-80deg) scale(.9);opacity:.2}60%{opacity:1}100%{transform:none}}
.slides{position:relative;margin:48px calc(50% - 50vw) 28px}
.sTrack{display:flex;gap:28px;overflow-x:auto;scroll-snap-type:x mandatory;list-style:none;margin:0;padding:8px calc(50% - 150px) 18px;scrollbar-width:none;scroll-behavior:smooth;outline:none}
.sTrack::-webkit-scrollbar{display:none}
.sTrack li{flex:0 0 300px;scroll-snap-align:center;text-align:center;opacity:.45;transform:scale(.92);transition:opacity .4s var(--ease),transform .4s var(--ease)}
.sTrack li[data-on]{opacity:1;transform:none}
.sTrack img{display:block;width:100%;height:auto;filter:drop-shadow(0 24px 40px rgba(120,80,255,.25))}
.sTrack p{margin:14px 0 0;color:var(--muted);font-size:15px;line-height:1.4}.sTrack p b{display:block;color:var(--text);font-size:17px}
.sArr{position:absolute;top:calc(50% - 60px);z-index:2;width:48px;height:48px;border-radius:50%;border:1px solid var(--line);background:rgba(20,20,30,.8);color:var(--text);font-size:28px;line-height:1;cursor:pointer}
.sArr:disabled{opacity:.3;cursor:default}.sPrev{left:max(16px,calc(50vw - 560px))}.sNext{right:max(16px,calc(50vw - 560px))}
.sDots{display:flex;justify-content:center;gap:2px;margin-top:6px}
.sDots button{width:24px;height:24px;padding:0;border:0;border-radius:12px;background:none;display:grid;place-items:center;cursor:pointer}.sDots button::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--dim)}
.sDots button[aria-current]{width:34px}.sDots button[aria-current]::before{background:var(--c);width:26px;border-radius:6px}
@media(prefers-reduced-motion:reduce){.sTrack{scroll-behavior:auto}.sTrack li{transition:none}.sTrack li.turn img{animation:none}}
@media(max-width:560px){.sHelp{margin-inline:16px;padding:16px 18px}.sHelp ol{font-size:15px}.sTabs{gap:6px}.sTabs button{padding:7px 11px;font-size:13.5px}.sTrack{padding-inline:calc(50% - 39vw);gap:16px}.sTrack li{flex-basis:78vw}.sArr{display:none}}
</style></head><body>
<div class="aur" aria-hidden="true"><i></i><i></i></div>
${siteNav(NAV_WORKER, "start")}

<section class="film" id="film" aria-label="Film GlukoCare, 28 sekund">
<div class="filmV"><video class="filmLoop" id="filmLoop" muted loop playsinline disablepictureinpicture preload="none" poster="media/start-film-plakat.jpg" aria-hidden="true" tabindex="-1"><source src="media/start-film-petla.mp4" type="video/mp4"></video></div>
<div class="in filmTxt">
<a class="btn glow filmGo" id="filmOpen" href="media/start-film.mp4">Obejrzyj cały film z dźwiękiem (28 s)</a>
<p class="note">Film pokazowy. Dane i osoby są fikcyjne.</p>
</div>
</section>

<header class="heroS" id="top"><div class="hp">
<canvas id="gl" aria-hidden="true"></canvas>
<div class="in hero" id="heroTxt">
<p class="tag fade" style="--d:.05s"><i></i>Prototyp na danych fikcyjnych</p>
<h1><span class="ln"><span class="w" style="--d:.15s">Nowa</span> <span class="w" style="--d:.3s">era</span></span><span class="ln"><span class="w grad" style="--d:.5s">szybkiej</span> <span class="w grad" style="--d:.65s">pomocy.</span></span></h1>
<p class="lead fade" style="--d:1s">W hipoglikemii liczą się minuty. Jedna wspólna sprawa dla rodziny, szkoły, karetki, SOR i poradni.</p>
<div class="acts fade" style="--d:1.2s"><a class="btn glow" id="enter" href="/pulpit?start=1">▶ Zacznij pokaz</a></div>
</div>
<div class="in stagew fade" style="--d:1.4s" aria-hidden="true"><div class="lift" id="lift"><div class="stage"><div class="rig" id="rig">
<div class="mon m1" style="--rc:var(--k)"><div class="bez"><div class="pan">
<div class="ph"><small><i></i>PORADNIA DIABETOLOGICZNA</small><b>Osoba, 12 lat</b><span>Szkoła we Wrzeszczu. Czujnik co 5 minut.</span></div>
<div class="cds"><div class="cd"><em>Glukoza</em><b class="lo">58 ↘</b></div><div class="cd"><em>Alarm</em><b class="wt">poziom 2</b></div><div class="cd"><em>Ma sprawę</em><b>opiekun</b></div><div class="cd"><em>Glukagon</em><b class="ok">ważny</b></div></div>
<div class="chart"><span style="color:#8d9bbd;font-weight:600">Ostatnie 3 godziny</span><svg viewBox="0 0 300 80" preserveAspectRatio="none"><rect x="0" y="22" width="300" height="34" fill="rgba(52,211,153,.10)"/><polyline fill="none" stroke="#2997ff" stroke-width="2.4" points="0,30 30,28 60,31 90,29 120,33 150,36 180,42 210,50 240,58 270,66 296,72"/><circle cx="296" cy="72" r="4" fill="#ff6b81"/></svg></div>
</div><i class="gl"></i></div><div class="chn">Poradnia, gabinet 2<i></i></div><div class="stn"><i></i><i></i></div></div>
<div class="mon m2" style="--rc:var(--e)"><div class="bez"><div class="pan">
<div class="ph"><small><i></i>SOR, SZPITAL DEMO</small><b>Osoba, 12 lat</b><span>Przyjazd zapowiada zespół ZRM.</span></div>
<div class="cds"><div class="cd"><em>Przyjęcie</em><b class="wt">w drodze</b></div><div class="cd"><em>Karta z poradni</em><b class="ok">jest</b></div><div class="cd"><em>Triaż</em><b>z kartą</b></div><div class="cd"><em>Kryteria</em><b>ISPAD</b></div></div>
<div class="rows"><p><span>Ostatni odczyt</span><b>58 mg/dl, teraz</b></p><p><span>Plan opieki</span><b>z karty poradni</b></p><p><span>Decyzja</span><b>lekarz SOR</b></p></div>
</div><i class="gl"></i></div><div class="chn">SOR, stanowisko triażu<i></i></div><div class="stn"><i></i><i></i></div></div>
<div class="rdr">${READER_SVG}</div>
<div class="sh"></div>
</div></div></div></div>
<ol class="chap" id="chap" aria-live="polite">
<li><b>Glikemia w zakresie docelowym.</b><span>Czujnik CGM przesyła pomiar glikemii co 5 minut.</span></li>
<li><b>Czujnik wykrywa hipoglikemię.</b><span>Glikemia 58 mg/dl, trend spadkowy. Alarm idzie do rodzica i opiekuna w szkole.</span></li>
<li><b>Poradnia widzi to samo.</b><span>Opiekun potwierdził alarm. W tej samej chwili poradnia wie, kto ma sprawę.</span></li>
<li><b>SOR dostaje kartę z poradni.</b><span>Zanim dojedzie karetka, wysłana przez dyspozytora 112 poza systemem.</span></li>
<li><b>Jedna sprawa, jeden stan.</b><span>Wszystkie ekrany pokazują tę samą wersję sprawy. Sprawa czeka na potwierdzenie pomocy.</span></li>
</ol>
</div></header>

<section class="in" id="sens" aria-labelledby="sH">
<h2 class="rv" id="sH">Po co to jest? <span class="grad">Alarm to dopiero początek.</span></h2>
<p class="lead rv" style="--d:.1s">Czujnik CGM piszczy na jednym telefonie. W nocy dziecko śpi, rodzic nie słyszy, w szkole telefon leży w plecaku. Dziś nikt nie wie, czy ktoś odebrał alarm i czy pomoc dotarła. GlukoCare zamienia alarm w sprawę, która ma właściciela i nie znika, dopóki ktoś nie potwierdzi kontaktu.</p>
<div class="sense">
<div class="rv"><h3><small>1. Wcześniej</small>Ostrzeżenie przed spadkiem</h3><p>Model badawczy patrzy na odczyty CGM i ostrzega do 30 minut przed spadkiem poniżej 70 mg/dl. Częściej niż zwykły alarm z trendu, przy tej samej liczbie fałszywych alarmów. Na razie to badanie, w aplikacji model nie działa.</p></div>
<div class="rv" style="--d:.1s"><h3><small>2. Do ludzi</small>Eskalacja, aż ktoś odpowie</h3><p>Alarm idzie do opiekuna A, potem do B, potem na dyżur. Wysłanie, odbiór, przejęcie i kontakt to osobne kroki. Bez kontaktu sprawa zostaje otwarta.</p></div>
<div class="rv" style="--d:.2s"><h3><small>3. Do końca</small>Jedna sprawa dla wszystkich</h3><p>Rodzic, szkoła, ZRM, SOR i poradnia widzą tę samą sprawę, każdy swoją część. Poradnia dostaje zapis i zmienia plan, żeby kolejny raz był rzadszy.</p></div>
</div>
<p class="sline rv" style="--d:.1s">Lepszy alarm wykrywa więcej spadków. Ale w nocy i przy nagłym spadku o bezpieczeństwie decyduje to, czy ktoś odpowie. Dlatego GlukoCare to system opieki, a nie sam alarm.</p>
</section>

<dialog class="filmDlg" id="filmDlg" aria-labelledby="filmDlgH">
<div class="filmBox"><h2 id="filmDlgH" class="filmDlgH">Film GlukoCare, 28 sekund</h2>
<button class="filmX" id="filmClose" type="button" aria-label="Zamknij film">×</button>
<video id="filmFull" controls playsinline preload="none" poster="media/start-film-plakat.jpg"></video></div>
</dialog>

<section class="in time" id="czas"><div class="pin">
<div>
<h2 class="rv">Każda minuta <span class="grad">się liczy.</span></h2>
<p class="lead rv" style="--d:.1s">Sprawa przechodzi z rąk do rąk. Zawsze wiadomo, kto ma ją teraz.</p>
<ol class="steps" id="steps">
<li data-min="0"><b>0 min</b><span>Czujnik wykrywa szybki spadek glikemii.</span></li>
<li data-min="1"><b>1 min</b><span>Alarm trafia do rodzica i opiekuna w szkole.</span></li>
<li data-min="5"><b>5 min</b><span>Bez potwierdzenia przechodzi do następnej osoby.</span></li>
<li data-min="8" class="out"><b>8 min</b><span>Ktoś podaje glukagon i dzwoni na 112.</span></li>
<li data-min="-1"><b>dalej</b><span>ZRM ocenia i decyduje o transporcie, SOR o wypisie albo przyjęciu. Sprawa zostaje otwarta, dopóki ktoś nie potwierdzi pomocy.</span></li>
</ol>
<p class="note">Czasy przykładowe, z pokazu. System nie podaje leków i nie wzywa służb.</p>
</div>
<div class="watch" aria-hidden="true"><svg viewBox="0 0 400 400"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6cc4ff"/><stop offset=".5" stop-color="#a78bfa"/><stop offset="1" stop-color="#ff7ad9"/></linearGradient><radialGradient id="face" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#1a1d27"/><stop offset="1" stop-color="#07080c"/></radialGradient></defs>
<circle cx="200" cy="200" r="198" fill="#0c0d12" stroke="#2a2d36" stroke-width="2"/><circle cx="200" cy="200" r="176" fill="url(#face)"/>
<circle cx="200" cy="200" r="186" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="6"/><circle id="arc" cx="200" cy="200" r="186" fill="none" stroke="url(#rg)" stroke-width="6" stroke-linecap="round" stroke-dasharray="1168.7" stroke-dashoffset="1168.7" transform="rotate(-90 200 200)"/>
<g id="ticks"></g><g id="marks"></g>
<g id="hand"><line x1="200" y1="96" x2="200" y2="36" stroke="#ff7ad9" stroke-width="4" stroke-linecap="round"/><circle cx="200" cy="14" r="13" fill="rgba(255,122,217,.25)"/><circle cx="200" cy="14" r="7" fill="#fff"/></g></svg>
<div class="dig"><b id="clock">0:00</b><span id="clockL">od alarmu</span></div></div>
</div></section>

<section class="in" id="droga">
<h2 class="rv">Jedna sprawa. <span class="grad">Siedem stacji.</span></h2>
<p class="lead rv" style="--d:.1s">Sprawa osoby, 12 lat, ze szkoły we Wrzeszczu, od czujnika do nowego planu. Przerywana obwódka to krok człowieka. Dziś prototyp pokazuje dzieci w szkole i w domu; ta sama droga alarmu dla seniorów to kierunek rozwoju.</p>
<div class="line rv" style="--d:.2s"><svg id="line" viewBox="0 0 1200 170" role="img" aria-label="Siedem stacji sprawy: czujnik i model, rodzic i opiekun, glukagon, ZRM: ocena i decyzja o transporcie, SOR: decyzja o wypisie albo przyjęciu, poradnia, szkoła"></svg></div>
<p class="cap" id="now" aria-live="polite"></p>
<div class="figs">
<div class="rv"><b data-to="5">5</b><span>minut między odczytami czujnika</span></div>
<div class="rv" style="--d:.1s"><b data-to="8">8</b><span>minut: mediana dotarcia ZRM w mieście według ustawy</span></div>
<div class="rv" style="--d:.2s"><b data-to="${VX.rows[0].model}">${VX.rows[0].model}</b><span>spadków na 100 wyprzedza model badawczy u osób spoza treningu</span></div>
<div class="rv" style="--d:.3s"><b>0</b><span>dawek: system nie dawkuje i nie wzywa służb</span></div>
</div>
</section>

<section class="in" id="miasto" aria-labelledby="cH">
<h2 class="rv" id="cH">Glukagon jak AED. <span class="grad">Program dla miasta.</span></h2>
<p class="lead rv" style="--d:.1s">Glukagon działa tylko wtedy, gdy jest blisko. Pomysł: zestawy w szafkach jak defibrylatory, w szkołach, aptekach i na stacjach, oznaczone na mapie w aplikacji. To część GlukoCare i zarazem program społeczny, do którego miasto, szkoła albo apteka może dołączyć.</p>
<div class="city" id="cityBox" data-n="30">
<div><div class="cmap" id="cityMap" data-n="30">${CITY_MAP}</div><div class="clegend"><span><i style="--kc:#ff7ad9"></i>szafka zewnętrzna 24 h</span><span><i style="--kc:#ffd166"></i>stacja SKM/PKM</span><span><i style="--kc:#34d399"></i>punkt całodobowy</span><span><i style="--kc:#6cc4ff"></i>apteka</span><span><i style="--kc:#a78bfa"></i>szkoła</span></div></div>
<div>
<p style="color:var(--muted);font-weight:600">Plan dla Gdańska: ile zestawów i gdzie, żeby jak najwięcej osób zdążyło</p>
<div class="cnum" role="group" aria-label="Liczba zestawów"><button type="button" data-n="10" aria-pressed="false">10</button><button type="button" data-n="30" aria-pressed="true">30</button><button type="button" data-n="60" aria-pressed="false">60</button></div>
${CITY_FIGS}
<p class="cave" style="margin-top:22px">Granice i liczba mieszkańców dzielnic: Otwarte Dane Gdańska (2018). Miejsca są ogólne („apteka”, „szkoła”), nie wskazują żadnej firmy, a godziny są typowe. Czas dojścia to odległość w linii prostej razy współczynnik objazdu, nie trasa. Zestawów jeszcze nigdzie nie ma.</p>
</div></div>
<div class="join">
<div class="tile" style="--rc:var(--c)"><span class="k">Szkoła</span><h3>Zestaw w portierni</h3><p>Wskazany i przeszkolony dorosły, plan od lekarza dziecka, termin ważności w kalendarzu szkoły.</p><i class="halo"></i></div>
<div class="tile" style="--rc:var(--s)"><span class="k">Apteka</span><h3>Punkt w godzinach otwarcia</h3><p>Zestaw przy ladzie, kontrola terminów i temperatury, apteka dyżurna jako punkt nocny.</p><i class="halo"></i></div>
<div class="tile" style="--rc:var(--pink)"><span class="k">Miasto i dzielnica</span><h3>Szafka 24 h jak AED</h3><p>Szafki przy stacjach i urzędach, mapa w aplikacji, opiekun każdej szafki sprawdza ją co miesiąc.</p><i class="halo"></i></div>
<div class="tile" style="--rc:var(--x)"><span class="k">Mieszkańcy</span><h3>Kurs i wolontariat</h3><p>Krótki kurs: rozpoznać hipoglikemię, zadzwonić pod 112, przynieść zestaw. Wolontariusze pilnują terminów.</p><i class="halo"></i></div>
</div>
<p class="cave" style="margin-top:22px">Stan prawny: od 30 maja 2025 pierwsza pomoc w ustawie o Państwowym Ratownictwie Medycznym obejmuje produkty lecznicze dostępne na miejscu zdarzenia, ale glukagon jest lekiem na receptę i to, kto może go przechowywać publicznie, pozostaje otwartym pytaniem prawnym. W razie hipoglikemii zawsze najpierw 112.</p>
<div class="cacts"><a class="btn" id="toGdansk" href="/gdansk">Plan dla Gdańska: mapa i algorytm</a><a class="btn ghost" id="toCity" href="/glukagon">Najbliższy zestaw w aplikacji</a></div>
</section>

<section class="in" id="role">
<h2 class="rv">Każdy widzi <span class="grad">swoją część.</span></h2>
<p class="lead rv" style="--d:.1s">Ta sama sprawa, pięć pulpitów. Każda rola widzi tylko to, co jej wolno.</p>
<div class="roles">
<a class="role" style="--rc:var(--s)" href="/pulpit?rola=centrum&start=1"><h3><i></i>Przebieg sprawy</h3><p>Siedem stacji sprawy i kto ją teraz prowadzi.</p><span>Otwórz przebieg</span></a>
<a class="role" style="--rc:var(--k)" href="/pulpit?rola=poradnia&start=1"><h3><i></i>Poradnia</h3><p>Zapis czujnika, karta z SOR, nowy plan.</p><span>Otwórz poradnię</span></a>
<a class="role" style="--rc:var(--e)" href="/pulpit?rola=sor&start=1"><h3><i></i>SOR</h3><p>Przyjęcie, karta z poradni, kryteria.</p><span>Otwórz SOR</span></a>
<a class="role" style="--rc:var(--m)" href="/pulpit?rola=zrm&start=1"><h3><i></i>ZRM</h3><p>Mapa, ocena po glukagonie, decyzja o transporcie.</p><span>Otwórz ZRM</span></a>
<a class="role" style="--rc:var(--c)" href="/pulpit?rola=pacjent&start=1"><h3><i></i>Pacjent i rodzic</h3><p>Czytnik i jedno zdanie: kto pomaga.</p><span>Otwórz widok pacjenta</span></a>
</div>
</section>

<section class="in" id="aplikacja" aria-labelledby="appH">
<h2 class="rv" id="appH">Aplikacja na telefon: <span class="grad">dziecko i rodzic.</span></h2>
<p class="lead rv" style="--d:.1s">Jedna aplikacja na iPhone'a, dwie role. Dziecko widzi swój odczyt i niczego nie musi potwierdzać. Rodzic widzi, co się dzieje i kto reaguje, a gdy chce, działa jako opiekun A.</p>
<div class="slides rv" style="--d:.2s" aria-roledescription="karuzela" aria-label="Ekrany aplikacji">
<div class="sTabs" id="appTabs" role="tablist" aria-label="Części aplikacji"><button type="button" role="tab" id="appTab0" aria-controls="appHelp0" data-from="0" aria-selected="true">Start</button><button type="button" role="tab" id="appTab1" aria-controls="appHelp1" data-from="1" aria-selected="false">Dziecko</button><button type="button" role="tab" id="appTab2" aria-controls="appHelp2" data-from="3" aria-selected="false">Rodzic</button><button type="button" role="tab" id="appTab3" aria-controls="appHelp3" data-from="8" aria-selected="false">Panel pokazu</button></div>
<button type="button" class="sArr sPrev" id="appPrev" aria-label="Poprzedni ekran">‹</button>
<ol class="sTrack" id="appSlides" tabindex="0"><li id="appS1" aria-roledescription="slajd" aria-label="1 z 9"><img src="media/aplikacja-1.webp" width="621" height="1302" alt="Ekran wyboru: Dziecko albo Rodzic" decoding="async"><p><b>Pierwsze uruchomienie</b>Aplikacja raz pyta, czyj to telefon: dziecka czy rodzica.</p></li><li id="appS2" aria-roledescription="slajd" aria-label="2 z 9"><img src="media/aplikacja-2.webp" width="621" height="1302" alt="Telefon dziecka: 98 mg/dl, czujnik działa, nic nie trzeba robić" loading="lazy" decoding="async"><p><b>Dziecko · czujnik działa</b>Odczyt na pierwszym ekranie i jedno zdanie.</p></li><li id="appS3" aria-roledescription="slajd" aria-label="3 z 9"><img src="media/aplikacja-3.webp" width="621" height="1302" alt="Telefon dziecka: 55 mg/dl, niski odczyt, przebieg alarmu" loading="lazy" decoding="async"><p><b>Dziecko · niski odczyt</b>Nic do potwierdzania. GlukoCare powiadamia bliskich.</p></li><li id="appS4" aria-roledescription="slajd" aria-label="4 z 9"><img src="media/aplikacja-4.webp" width="621" height="1302" alt="Telefon rodzica: alarm u opiekuna A, nikt go jeszcze nie przejął" loading="lazy" decoding="async"><p><b>Rodzic · podgląd</b>Co się dzieje i kto reaguje. Bez przycisków.</p></li><li id="appS5" aria-roledescription="slajd" aria-label="5 z 9"><img src="media/aplikacja-5.webp" width="621" height="1302" alt="Telefon rodzica działającego jako opiekun A z przyciskiem Przejmij alert" loading="lazy" decoding="async"><p><b>Rodzic jako opiekun A</b>Ten sam ekran i jeden następny krok: przejmij alert.</p></li><li id="appS6" aria-roledescription="slajd" aria-label="6 z 9"><img src="media/aplikacja-6.webp" width="621" height="1302" alt="Opiekun A przejął alarm, kontakt nie jest jeszcze potwierdzony" loading="lazy" decoding="async"><p><b>Rodzic przejął alarm</b>Przejęcie to jeszcze nie kontakt.</p></li><li id="appS7" aria-roledescription="slajd" aria-label="7 z 9"><img src="media/aplikacja-7.webp" width="621" height="1302" alt="Kontakt potwierdzony przez opiekuna A, sprawa zamknięta" loading="lazy" decoding="async"><p><b>Kontakt potwierdzony</b>Sprawa zamknięta. Kontakt nie jest dowodem pomocy.</p></li><li id="appS8" aria-roledescription="slajd" aria-label="8 z 9"><img src="media/aplikacja-8.webp" width="621" height="1302" alt="Opiekunowie bez kontaktu, sprawa u dyżuru, nadal otwarta" loading="lazy" decoding="async"><p><b>Bez reakcji bliskich</b>Sprawa idzie do dyżuru i zostaje otwarta.</p></li><li id="appS9" aria-roledescription="slajd" aria-label="9 z 9"><img src="media/aplikacja-9.webp" width="621" height="1302" alt="Panel pokazu: scenariusze, rola telefonu, inne telefony" loading="lazy" decoding="async"><p><b>Panel pokazu</b>Symulacja i inne telefony, poza ekranem rodziny.</p></li></ol>
<button type="button" class="sArr sNext" id="appNext" aria-label="Następny ekran">›</button>
<div class="sDots" id="appDots"><button type="button" aria-label="Slajd 1" aria-current="true"></button><button type="button" aria-label="Slajd 2"></button><button type="button" aria-label="Slajd 3"></button><button type="button" aria-label="Slajd 4"></button><button type="button" aria-label="Slajd 5"></button><button type="button" aria-label="Slajd 6"></button><button type="button" aria-label="Slajd 7"></button><button type="button" aria-label="Slajd 8"></button><button type="button" aria-label="Slajd 9"></button></div>
<div class="sHelp" role="tabpanel" id="appHelp0" aria-labelledby="appTab0"><h3>Jak zacząć</h3><ol><li>Otwórz aplikację GlukoCare na telefonie.</li><li>Wybierz, czyj to telefon: <b>Dziecko</b> albo <b>Rodzic</b>. Aplikacja pyta tylko raz.</li><li>Wybór zostaje w telefonie. Zmienisz go w Panelu pokazu (ikona w prawym górnym rogu).</li></ol></div><div class="sHelp" role="tabpanel" id="appHelp1" aria-labelledby="appTab1" hidden><h3>Telefon dziecka</h3><ol><li><b>Ekran główny</b>: odczyt z czujnika na samej górze i jedno zdanie, co się dzieje.</li><li>Przy niskim odczycie GlukoCare powiadamia bliskich. Dziecko <b>niczego nie musi potwierdzać</b>.</li><li><b>Przebieg alarmu</b>: kto dostał alarm i na jakim jest etapie.</li><li>Gdy czujnik przestaje wysyłać dane, odczyt jest oznaczony „nieaktualny” i nie powstaje z niego alarm.</li></ol></div><div class="sHelp" role="tabpanel" id="appHelp2" aria-labelledby="appTab2" hidden><h3>Telefon rodzica</h3><ol><li><b>Ekran główny</b>: odczyt dziecka i „Co się dzieje”.</li><li><b>Kto reaguje</b>: czy alarm jest u opiekuna A, B czy na dyżurze i czy ktoś go przejął.</li><li><b>Działam też jako opiekun A</b>: pojawia się przycisk „Przejmij alert”, a potem „Potwierdź kontakt” albo „Nie nawiązano kontaktu”.</li><li><b>Przebieg sprawy</b> (historia zdarzeń): kto, co i kiedy. Przejęcie to jeszcze nie kontakt, a kontakt nie jest dowodem pomocy.</li><li>Bez reakcji alarm idzie do opiekuna B, potem do dyżuru. Bez kontaktu sprawa zostaje otwarta.</li></ol></div><div class="sHelp" role="tabpanel" id="appHelp3" aria-labelledby="appTab3" hidden><h3>Panel pokazu</h3><ol><li>Otwiera się ikoną w prawym górnym rogu. Na ekranach rodziny nie ma narzędzi pokazu.</li><li><b>Symulacja</b>: tryb ręczny i gotowe scenariusze (szybka reakcja, alert nie dotarł, eskalacja do dyżuru, dyżur bez kontaktu, utrata danych z czujnika).</li><li>Aby sprawdzić brak reakcji, uruchom tryb ręczny i nie klikaj „Przejmij alert”.</li><li><b>Ten telefon</b>: zmiana roli i brak serwera przez 8 s. Telefon pokazuje wtedy ostatni odczyt z serwera, co nie oznacza utraty danych z czujnika.</li><li><b>Inne telefony w pokazie</b>: opiekun B, dyżur GlukoCare i wszyscy razem.</li></ol></div>
<div class="sPlay"><button type="button" class="btn ghost" id="appPlay" aria-pressed="false">▶ Pokaż, jak działa</button></div>
</div>
<p class="cave">Makieta ekranów narysowana według kodu aplikacji, nie zrzut z telefonu. Dane fikcyjne. Aplikacja niczego nie wysyła, nie używa GPS i nie podaje dawek.</p>
</section>

<section class="in" id="model" aria-labelledby="mH">
<h2 class="rv" id="mH">Na jakich danych <span class="grad">sprawdziliśmy model.</span></h2>
<p class="lead rv" style="--d:.1s">Model uczył się na dzieciach, a sprawdziliśmy go na ${VX.people} osobach z ${VX.dbCount} innych badań, których nigdy nie widział. Ile ze 100 spadków wyprzedził alarm, przy ${VX.falsePerDay} fałszywego alarmu na dobę dla obu metod:</p>
<div class="model rv" style="--d:.1s">
<div>${VAL_BARS}
<p class="cave" style="margin-top:22px">Co piąty spadek poniżej 54 (${VX.alreadyLowPct}%) zaczyna się, gdy glukoza już od godziny jest niska. Tego nie przewidzi żaden model. Wtedy liczy się zwykły alarm niskiej glukozy i to, czy ktoś odpowie, czyli eskalacja do ludzi.</p>
</div>
<div class="vdata">
<div><h3>Trening</h3><p>${V.internal.people} dzieci w wieku ${V.internal.ages} lat z publicznych badań ${V.internal.sets} (pompa ${V.internal.pump}). Na dzieciach spoza treningu model wyprzedził ${V.internal.model} na 100 spadków poniżej 70, trend ${V.internal.trend}, przy ${V.internal.falsePerDay} fałszywych alarmach na dobę.</p></div>
<div><h3>Sprawdzian na nowych osobach</h3><p>${VX.people} osoby, ${VX.days} dni zapisu CGM co 5 minut, ${VX.dbCount} badań: ${VX.dbs}. Źródło: ${VX.source}. Tu działa wariant tylko z CGM, uczony na ${VX.trainKids} dzieciach w wieku ${VX.trainAges} lat. Na szerszym zestawie (${V.wider.people} osób, ${V.wider.dbCount} badań) model wyprzedził ${V.wider.model} na 100 spadków poniżej 70, trend ${V.wider.trend}.</p>
${VAL_AGES}
<p>Model jest lepszy w każdej grupie wiekowej. Najsłabiej wypadają dzieci i nastolatki, dlatego dla nich ludzie wokół dziecka są najważniejsi.</p></div>
<div><h3>Czego te dane nie mówią</h3>${VAL_CAVEATS}</div>
</div>
</div>
</section>

<section class="end"><div class="in">
<h2 class="rv">Zacznijmy od <span class="grad">jednej sprawy.</span></h2>
<p class="lead rv" style="margin:22px auto 0;--d:.1s">Przycisk otwiera centrum systemu i odtwarza fikcyjną sprawę od alarmu czujnika do zamknięcia pętli opieki.</p>
<div class="acts rv" style="--d:.2s"><a class="btn glow" id="enterEnd" href="/pulpit?start=1">▶ Zacznij pokaz</a><a class="btn ghost" id="enterStep" href="/pulpit?start=1&amp;tempo=krok">Krok po kroku</a></div>
</div></section>
<footer><div class="in">Symulacja na danych fikcyjnych. Bez dawek i zleceń; karetkę wysyła dyspozytor 112, poza systemem. Wysłanie nie oznacza dostarczenia, a kontakt z rodziną nie jest dowodem udzielenia pomocy. Źródła liczb: odczyt co 5 minut w typowym czujniku CGM; ustawa o Państwowym Ratownictwie Medycznym, art. 24; trening badawczy na danych PEDAP i DCLP5, sprawdzian na danych DiaData (CC BY-NC 4.0).</div></footer>
${CITY_SCRIPT}
<script>
/* landing */
/*pastel:keep*/${LANDING_SCENE}/*pastel:end*/
</script>
${FILM_SCRIPT}
${SLIDES_SCRIPT}
</body></html>`;
