// The page /start: a product-style landing page that leads into the working system. It opens on "a new era of fast
// help", then tells the idea in scroll scenes: every minute counts (a sticky scene where five steps light up in turn
// around a ring), the same rule for younger and older people (today children at school, later older people: marked as
// a direction, not as something the prototype does), the path of one case as a line with a moving pulse, figures that
// count up, the role dashboards and the research model with its caveats. "Wejdź do systemu" opens /pulpit and plays a
// fictional case; each role card opens that role's dashboard. Fictional data only; the page calls no API and keeps
// nothing. Type: the Apple system stack (SF Pro on Apple devices), no web fonts. Motion uses transform and opacity
// only (no layout shift); three screens turn in 3D without clipping on turned elements (WebKit crashed on that before);
// content is hidden for the reveal only once the script runs, and everything stops under prefers-reduced-motion.
// The script avoids backticks and dollar-brace so it can live in this template literal.

import {READER_SVG,READER_CSS} from "./reader-art.mjs";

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
/* nav */
nav{position:sticky;top:0;z-index:5;background:rgba(0,0,0,.72);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid var(--line)}
nav .in{display:flex;align-items:center;gap:8px 28px;min-height:52px}
.logo{display:flex;align-items:center;gap:9px;font-weight:600;font-size:1.05rem;margin-right:auto;color:var(--text)}
.logo i{width:20px;height:20px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#7cb4ff 30%,#3b5bff 70%);box-shadow:0 0 14px #2997ff}
nav a.l{color:var(--muted);font-size:.8rem;font-weight:500;letter-spacing:-.01em}nav a.l:hover{color:var(--text)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 26px;border-radius:999px;font-weight:600;font-size:1.05rem;color:#fff;background:var(--blue);position:relative;isolation:isolate;transition:transform .4s var(--ease),background .3s}
.btn:hover{transform:scale(1.04);background:#0a84ff}
.btn.sm{min-height:32px;padding:0 15px;font-size:.8rem}
.btn.glow{background:#000}
.btn.glow::before{content:"";position:absolute;inset:-2px;border-radius:999px;padding:2px;background:conic-gradient(from var(--ga,0deg),#ff7ad9,#8b7cff,#2997ff,#6cf0ff,#ff7ad9);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:ga 3s linear infinite;z-index:-1}
.btn.glow::after{content:"";position:absolute;inset:-10px;border-radius:999px;background:conic-gradient(from var(--ga,0deg),#ff7ad9,#8b7cff,#2997ff,#6cf0ff,#ff7ad9);filter:blur(18px);opacity:.35;z-index:-2;animation:ga 3s linear infinite}
@property --ga{syntax:"<angle>";inherits:false;initial-value:0deg}@keyframes ga{to{--ga:360deg}}
.btn.ghost{background:transparent;color:var(--blue);padding:0 10px}.btn.ghost:hover{background:transparent;text-decoration:underline}
a:focus-visible{outline:3px solid #8cc8ff;outline-offset:4px;border-radius:12px}
section{padding:clamp(120px,16vw,220px) 0}
/* hero */
.heroS{height:190vh;position:relative}
.hp{position:sticky;top:0;height:100vh;display:flex;flex-direction:column}
.hero{padding-top:clamp(56px,9vh,120px);text-align:center;will-change:transform,opacity}
.tag{display:inline-flex;gap:8px;align-items:center;color:var(--muted);font-size:.9rem;font-weight:500;padding:6px 14px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.03)}.tag i{width:7px;height:7px;border-radius:50%;background:#34d399;box-shadow:0 0 10px #34d399}
.hero h1{font-size:clamp(3.2rem,8.6vw,7.8rem);line-height:.96;letter-spacing:-.055em;margin-top:24px}
.hero h1 .ln{display:block}
.w{display:inline-block;padding-bottom:.08em}
.hero .lead{margin:26px auto 0;max-width:26em}
.acts{display:flex;gap:14px 18px;flex-wrap:wrap;justify-content:center;align-items:center;margin-top:36px}
.js .w{opacity:0;transform:translateY(.45em);filter:blur(10px);animation:wIn 1.1s var(--ease) forwards;animation-delay:var(--d)}
@keyframes wIn{to{opacity:1;transform:none;filter:blur(0)}}
.js .fade{opacity:0;animation:fIn 1.2s var(--ease) forwards;animation-delay:var(--d)}
@keyframes fIn{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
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
.js .rv{opacity:0;transform:translateY(40px);transition:opacity 1.1s var(--ease),transform 1.1s var(--ease);transition-delay:var(--d,0s)}
.js .rv.seen{opacity:1;transform:none}
/* every minute counts: sticky scroll scene */
.time{height:420vh;padding-top:0;padding-bottom:0;position:relative}
.time .pin{position:sticky;top:0;height:100vh;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(24px,5vw,72px);align-items:center}
.time h2{font-size:clamp(2.6rem,6.4vw,5.4rem)}
.steps{list-style:none;margin:34px 0 0;padding:0;display:grid;gap:18px}
.steps li{display:grid;grid-template-columns:72px minmax(0,1fr);gap:16px;align-items:baseline;color:var(--dim);font-size:clamp(1.05rem,1.5vw,1.3rem);font-weight:600;transition:color .5s,transform .6s var(--ease);transform-origin:left center}
.steps li b{font-variant-numeric:tabular-nums;font-weight:600;color:var(--dim);transition:color .5s}
.steps li.on{color:var(--text);transform:scale(1.03)}.steps li.on b{color:var(--pink)}
.steps li.out span::after{content:" (krok człowieka)";color:var(--dim);font-weight:500}
.ringw{position:relative;aspect-ratio:1;max-height:70vh;margin:auto;width:100%}
.ringw svg{width:100%;height:100%;display:block;transform:rotate(-90deg)}
.ringw .bg{stroke:rgba(255,255,255,.08)}.ringw .fg{stroke:url(#rg);stroke-linecap:round}
.ringc{position:absolute;inset:0;display:grid;place-content:center;text-align:center}
.ringc b{font-size:clamp(3.6rem,9vw,7.4rem);font-weight:700;letter-spacing:-.05em;font-variant-numeric:tabular-nums;line-height:1}
.ringc span{color:var(--muted);font-size:.95rem;margin-top:8px}
.note{color:var(--dim);font-size:.85rem;margin-top:26px}
/* younger and older */
.ages{margin-top:clamp(48px,7vw,90px)}
.agel{position:relative;height:6px;border-radius:3px;background:rgba(255,255,255,.08)}
.agel .a1{position:absolute;left:0;top:0;bottom:0;width:22%;border-radius:3px;background:linear-gradient(90deg,#6cc4ff,#a78bfa);transform-origin:left;box-shadow:0 0 20px rgba(108,196,255,.6)}
.agel .a2{position:absolute;left:22%;right:0;top:0;bottom:0;background:repeating-linear-gradient(90deg,rgba(255,122,217,.6) 0 10px,transparent 10px 18px);transform-origin:left}
.js .agel .a1,.js .agel .a2{transform:scaleX(0);transition:transform 1.6s var(--ease)}
.js .agel .a2{transition-delay:.9s}
.js .ages.seen .agel .a1,.js .ages.seen .agel .a2{transform:none}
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
.roles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:56px;perspective:1200px}
.role{display:block;padding:26px;border-radius:24px;background:linear-gradient(180deg,#15151c,#0b0b10);border:1px solid var(--line);color:var(--text);transition:transform .5s var(--ease),box-shadow .5s,border-color .5s,opacity 1.1s var(--ease);transform-style:preserve-3d}
.role:hover,.role:focus-visible{transform:rotateX(5deg) rotateY(-7deg) translateZ(14px);box-shadow:0 30px 60px -20px rgba(0,0,0,.9);border-color:var(--rc)}
.role h3{display:flex;gap:10px;align-items:center}.role h3 i{width:9px;height:9px;border-radius:50%;background:var(--rc);box-shadow:0 0 10px var(--rc)}
.role p{color:var(--muted);margin-top:10px;font-size:.98rem}.role span{display:inline-block;margin-top:16px;font-weight:600;color:var(--rc)}
/* model */
.model{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,5fr);gap:clamp(24px,5vw,72px);margin-top:56px;align-items:start}
.bar{margin-top:22px}.bar .lab{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-weight:500;color:var(--muted)}.bar .lab b{font-size:2.6rem;letter-spacing:-.04em;color:var(--text)}
.bar .tr{height:10px;border-radius:5px;background:rgba(255,255,255,.08);margin-top:8px}.bar .fi{height:100%;border-radius:5px;background:#5b5b66;width:var(--w);transform-origin:left}
.bar.m .fi{background:linear-gradient(90deg,#6cc4ff,#a78bfa,#ff7ad9)}.bar.m .lab b{color:var(--pink)}
.js .bar .fi{transform:scaleX(0);transition:transform 1.4s var(--ease) .3s}.js .model.seen .bar .fi{transform:none}.js .model.seen .bar+.bar .fi{transition-delay:.55s}
.cave{color:var(--dim);font-size:.95rem}
/* end */
.end{text-align:center;padding-bottom:clamp(100px,14vw,180px)}
.end h2{font-size:clamp(2.8rem,8vw,6.4rem)}
footer{border-top:1px solid var(--line);padding:26px 0 40px;color:var(--dim);font-size:.78rem;line-height:1.5}
@media(max-width:900px){.time .pin,.model{grid-template-columns:minmax(0,1fr)}.time .pin{align-content:center;gap:20px}.ringw{max-height:30vh}.steps{margin-top:18px;gap:10px}.roles{grid-template-columns:repeat(2,minmax(0,1fr))}.figs{grid-template-columns:repeat(2,minmax(0,1fr))}.duo{grid-template-columns:minmax(0,1fr)}nav a.l{display:none}.mon{width:46%}.rdr{width:20%}.time .lead,.time .note{display:none}}
@media(max-width:560px){.roles{grid-template-columns:minmax(0,1fr)}.line .st text{display:none}.steps li{grid-template-columns:56px minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}html{scroll-behavior:auto}.heroS,.stmt{height:auto}.hp,.stmt .pin{position:static;height:auto}.stmt .pin{padding:120px 0}.lift{transform:none}.js .big span{opacity:1}.js .w,.js .fade,.js .rv{opacity:1;transform:none;filter:none}.js .agel .a1,.js .agel .a2,.js .bar .fi{transform:none}}
${READER_CSS}
</style></head><body>
<div class="aur" aria-hidden="true"><i></i><i></i></div>
<nav><div class="in"><a class="logo" href="#top"><i></i>GlukoCare</a><a class="l" href="#czas">Szybkość</a><a class="l" href="#wiek">Dla kogo</a><a class="l" href="#droga">Jak działa</a><a class="l" href="#role">Role</a><a class="l" href="#model">Model</a><a class="btn sm" id="enterTop" href="/pulpit?start=1">Wejdź do systemu</a></div></nav>

<header class="heroS" id="top"><div class="hp">
<div class="in hero" id="heroTxt">
<p class="tag fade" style="--d:.05s"><i></i>Prototyp na danych fikcyjnych</p>
<h1><span class="ln"><span class="w" style="--d:.15s">Nowa</span> <span class="w" style="--d:.3s">era</span></span><span class="ln"><span class="w grad" style="--d:.5s">szybkiej</span> <span class="w grad" style="--d:.65s">pomocy.</span></span></h1>
<p class="lead fade" style="--d:1s">Gdy cukier spada, liczą się minuty. Jedna wspólna sprawa dla rodziny, szkoły, karetki, SOR i poradni.</p>
<div class="acts fade" style="--d:1.2s"><a class="btn glow" id="enter" href="/pulpit?start=1">Wejdź do systemu i odtwórz sprawę</a><a class="btn ghost" id="story" href="/jak-to-dziala">Zobacz w 11 ekranach</a></div>
</div>
<div class="in stagew fade" style="--d:1.4s" aria-hidden="true"><div class="lift" id="lift"><div class="stage"><div class="rig" id="rig">
<div class="mon m1" style="--rc:var(--k)"><div class="bez"><div class="pan">
<div class="ph"><small><i></i>PORADNIA DIABETOLOGICZNA</small><b>Ola (fikcyjna), 12 lat</b><span>Szkoła we Wrzeszczu. Czujnik co 5 minut.</span></div>
<div class="cds"><div class="cd"><em>Glukoza</em><b class="lo">58 ↘</b></div><div class="cd"><em>Alarm</em><b class="wt">poziom 2</b></div><div class="cd"><em>Ma sprawę</em><b>opiekun</b></div><div class="cd"><em>Glukagon</em><b class="ok">ważny</b></div></div>
<div class="chart"><span style="color:#8d9bbd;font-weight:600">Ostatnie 3 godziny</span><svg viewBox="0 0 300 80" preserveAspectRatio="none"><rect x="0" y="22" width="300" height="34" fill="rgba(52,211,153,.10)"/><polyline fill="none" stroke="#2997ff" stroke-width="2.4" points="0,30 30,28 60,31 90,29 120,33 150,36 180,42 210,50 240,58 270,66 296,72"/><circle cx="296" cy="72" r="4" fill="#ff6b81"/></svg></div>
</div><i class="gl"></i></div><div class="chn">Poradnia, gabinet 2<i></i></div><div class="stn"><i></i><i></i></div></div>
<div class="mon m2" style="--rc:var(--e)"><div class="bez"><div class="pan">
<div class="ph"><small><i></i>SOR, SZPITAL DEMO</small><b>Ola (fikcyjna), 12 lat</b><span>Przyjazd zapowiada zespół ZRM.</span></div>
<div class="cds"><div class="cd"><em>Przyjęcie</em><b class="wt">w drodze</b></div><div class="cd"><em>Karta z poradni</em><b class="ok">jest</b></div><div class="cd"><em>Triaż</em><b>z kartą</b></div><div class="cd"><em>Kryteria</em><b>ISPAD</b></div></div>
<div class="rows"><p><span>Ostatni odczyt</span><b>58 mg/dl, teraz</b></p><p><span>Plan opieki</span><b>z karty poradni</b></p><p><span>Decyzja</span><b>lekarz SOR</b></p></div>
</div><i class="gl"></i></div><div class="chn">SOR, stanowisko triażu<i></i></div><div class="stn"><i></i><i></i></div></div>
<div class="rdr">${READER_SVG}</div>
<div class="sh"></div>
</div></div></div></div>
</div></header>

<section class="in stmt" id="zdanie"><div class="pin"><p class="big" id="big">Gdy cukier spada, nie ma czasu na pytanie, kto odebrał alarm. GlukoCare pokazuje to od razu i nie zamyka sprawy, dopóki ktoś nie potwierdzi pomocy.</p></div></section>

<section class="in time" id="czas"><div class="pin">
<div>
<h2 class="rv">Każda minuta <span class="grad">się liczy.</span></h2>
<p class="lead rv" style="--d:.1s">Sprawa przechodzi z rąk do rąk. Zawsze wiadomo, kto ma ją teraz.</p>
<ol class="steps" id="steps">
<li><b>0:00</b><span>Czujnik widzi szybki spadek.</span></li>
<li><b>0:01</b><span>Alarm trafia do rodzica i opiekuna w szkole.</span></li>
<li><b>0:05</b><span>Bez potwierdzenia przechodzi do następnej osoby.</span></li>
<li class="out"><b>0:08</b><span>Ktoś podaje glukagon i dzwoni na 112.</span></li>
<li><b>wynik</b><span>Sprawa zostaje otwarta, dopóki ktoś nie potwierdzi pomocy.</span></li>
</ol>
<p class="note">Czasy przykładowe, z pokazu. System nie podaje leków i nie wzywa służb.</p>
</div>
<div class="ringw" aria-hidden="true"><svg viewBox="0 0 200 200"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6cc4ff"/><stop offset=".5" stop-color="#a78bfa"/><stop offset="1" stop-color="#ff7ad9"/></linearGradient></defs><circle class="bg" cx="100" cy="100" r="86" fill="none" stroke-width="10"/><circle class="fg" id="ring" cx="100" cy="100" r="86" fill="none" stroke-width="10" stroke-dasharray="540.4" stroke-dashoffset="540.4"/></svg>
<div class="ringc"><b id="clock">0:00</b><span id="clockL">od alarmu</span></div></div>
</div></section>

<section class="in center" id="wiek">
<h2 class="rv">Dbajmy o młodszych <span class="grad">i starszych.</span></h2>
<p class="lead rv" style="--d:.1s">W każdym wieku zasada jest ta sama: ktoś musi zobaczyć alarm i potwierdzić, że pomógł.</p>
<div class="ages rv" style="--d:.2s"><div class="agel"><i class="a1"></i><i class="a2"></i><em style="left:0;transform:none">2 lata</em><em style="left:22%">18 lat</em><em style="right:0;left:auto;transform:none">90 lat</em></div></div>
<div class="duo">
<div class="tile rv" style="--rc:var(--s)"><p class="k">Dziś, w prototypie</p><h3>Dzieci w szkole i w domu</h3><p>Alarm idzie do rodzica i opiekuna w szkole. Szkoła widzi plan opieki i najbliższy ważny glukagon.</p><i class="halo"></i></div>
<div class="tile rv" style="--rc:var(--pink);--d:.15s"><p class="k">Kierunek rozwoju</p><h3>Seniorzy i ich bliscy</h3><p>Ta sama droga alarmu dla osoby starszej: rodzina, opiekun, pielęgniarka środowiskowa. Tego prototyp jeszcze nie pokazuje.</p><i class="halo"></i></div>
</div>
</section>

<section class="in" id="droga">
<h2 class="rv">Jedna sprawa. <span class="grad">Siedem stacji.</span></h2>
<p class="lead rv" style="--d:.1s">Sprawa Oli ze szkoły we Wrzeszczu, od czujnika do nowego planu. Przerywana obwódka to krok człowieka.</p>
<div class="line rv" style="--d:.2s"><svg id="line" viewBox="0 0 1200 170" role="img" aria-label="Siedem stacji sprawy: czujnik i model, rodzic i opiekun, glukagon, telefon 112 i karetka, SOR, poradnia, szkoła"></svg></div>
<p class="cap" id="now" aria-live="polite"></p>
<div class="figs">
<div class="rv"><b data-to="5">5</b><span>minut między odczytami czujnika</span></div>
<div class="rv" style="--d:.1s"><b data-to="8">8</b><span>minut: mediana dotarcia ZRM w mieście według ustawy</span></div>
<div class="rv" style="--d:.2s"><b data-to="93">93</b><span>spadków na 100 wychwytuje model badawczy</span></div>
<div class="rv" style="--d:.3s"><b>0</b><span>dawek: system nie dawkuje i nie wzywa służb</span></div>
</div>
</section>

<section class="in" id="role">
<h2 class="rv">Każdy widzi <span class="grad">swoją część.</span></h2>
<p class="lead rv" style="--d:.1s">Ta sama sprawa, sześć pulpitów. Każda rola widzi tylko to, co jej wolno.</p>
<div class="roles">
<a class="role" style="--rc:var(--s)" href="/pulpit?rola=centrum&start=1"><h3><i></i>Centrum</h3><p>Wszystkie role naraz i kto ma sprawę.</p><span>Otwórz centrum</span></a>
<a class="role" style="--rc:var(--k)" href="/pulpit?rola=poradnia&start=1"><h3><i></i>Poradnia</h3><p>Zapis czujnika, karta z SOR, nowy plan.</p><span>Otwórz poradnię</span></a>
<a class="role" style="--rc:var(--e)" href="/pulpit?rola=sor&start=1"><h3><i></i>SOR</h3><p>Przyjęcie, karta z poradni, kryteria.</p><span>Otwórz SOR</span></a>
<a class="role" style="--rc:var(--m)" href="/pulpit?rola=zrm&start=1"><h3><i></i>ZRM</h3><p>Mapa, ostatni odczyt, najbliższy glukagon.</p><span>Otwórz ZRM</span></a>
<a class="role" style="--rc:var(--c)" href="/pulpit?rola=pacjent&start=1"><h3><i></i>Pacjent i rodzic</h3><p>Czytnik i jedno zdanie: kto pomaga.</p><span>Otwórz widok pacjenta</span></a>
<a class="role" style="--rc:var(--x)" href="/pulpit?rola=szkola&start=1"><h3><i></i>Szkoła we Wrzeszczu</h3><p>Glukagon po terminie i droga sprawy.</p><span>Otwórz przykład szkoły</span></a>
</div>
</section>

<section class="in" id="model">
<h2 class="rv">Model uczy się <span class="grad">ostrzegać wcześniej.</span></h2>
<div class="model rv" style="--d:.1s">
<div>
<p class="lead" style="margin-top:0">Ile ze 100 spadków poniżej 70 mg/dl widać 30 minut wcześniej, przy 2–3 fałszywych alarmach na dobę:</p>
<div class="bar m"><div class="lab"><span>model badawczy ostrzega przed</span><b>93</b></div><div class="tr"><div class="fi" style="--w:93%"></div></div></div>
<div class="bar"><div class="lab"><span>prosta reguła z trendu ostrzega przed</span><b>85</b></div><div class="tr"><div class="fi" style="--w:85%"></div></div></div>
</div>
<p class="cave">Trening badawczy: 199 dzieci w wieku 2–13 lat z publicznych danych PEDAP i DCLP5, wszystkie z jednym typem pompy (Tandem Control-IQ), sprawdzony na dzieciach spoza treningu. To nie wyrób medyczny: brak jeszcze progu 54 mg/dl, walidacji w innym ośrodku i danych o tym, kto i kiedy zareagował po alarmie.</p>
</div>
</section>

<section class="end"><div class="in">
<h2 class="rv">Zacznijmy od <span class="grad">jednej sprawy.</span></h2>
<p class="lead rv" style="margin:22px auto 0;--d:.1s">Przycisk otwiera centrum systemu i odtwarza fikcyjną sprawę od alarmu czujnika do zamknięcia pętli opieki.</p>
<div class="acts rv" style="--d:.2s"><a class="btn glow" id="enterEnd" href="/pulpit?start=1">Wejdź do systemu</a><a class="btn ghost" href="/przychodnia-sor">Widok techniczny: poradnia i SOR</a></div>
</div></section>
<footer><div class="in">Symulacja na danych fikcyjnych. Bez dawek i zleceń; karetkę wysyła dyspozytor 112, poza systemem. Wysłanie nie oznacza dostarczenia, a kontakt z rodziną nie jest dowodem udzielenia pomocy. Źródła liczb: odczyt co 5 minut w typowym czujniku CGM; ustawa o Państwowym Ratownictwie Medycznym, art. 24; trening badawczy na danych PEDAP i DCLP5.</div></footer>
<script>
/* landing */
(function(){
"use strict";
document.documentElement.classList.add("js");
var reduced=matchMedia("(prefers-reduced-motion: reduce)").matches,NS="http://www.w3.org/2000/svg";
function el(t,a,p){var n=document.createElementNS(NS,t);for(var k in a)n.setAttribute(k,a[k]);if(p)p.append(n);return n;}
// Reveal on scroll, and count the figures up once they are seen.
function count(b){var to=+b.getAttribute("data-to");if(!to||reduced)return;var t0=null;b.textContent="0";
 (function f(ts){if(t0===null)t0=ts;var k=Math.min(1,Math.max(0,ts-t0)/1400),e=1-Math.pow(1-k,3);b.textContent=String(Math.round(to*e));if(k<1)requestAnimationFrame(f);})(performance.now());}
var rvs=document.querySelectorAll(".rv");
if(reduced||!("IntersectionObserver" in window)){rvs.forEach(function(n){n.classList.add("seen");});}
else{var io=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;e.target.classList.add("seen");e.target.querySelectorAll("b[data-to]").forEach(count);io.unobserve(e.target);});},{rootMargin:"0px 0px -12% 0px"});rvs.forEach(function(n){io.observe(n);});}
// The opening: as the visitor scrolls, the words step back and the screens rise and straighten.
var heroS=document.getElementById("top"),heroTxt=document.getElementById("heroTxt"),lift=document.getElementById("lift");
function prog(n){var r=n.getBoundingClientRect(),span=r.height-innerHeight;return span>0?Math.min(1,Math.max(0,-r.top/span)):1;}
function hero(){if(reduced||!heroS)return;var p=prog(heroS);heroTxt.style.opacity=String(Math.max(0,1-p*1.7).toFixed(3));heroTxt.style.transform="translateY("+(-p*90).toFixed(1)+"px) scale("+(1-p*.06).toFixed(4)+")";
 lift.style.transform="translateY("+(-p*innerHeight*.42).toFixed(1)+"px) rotateX("+(22*(1-p)).toFixed(2)+"deg) scale("+(.86+.2*p).toFixed(4)+")";}
// One sentence lights up word by word with the scroll.
var big=document.getElementById("big"),stmt=document.getElementById("zdanie"),words=[];
if(big){var txt=big.textContent;big.textContent="";txt.split(" ").forEach(function(w,i){var sp=document.createElement("span");sp.textContent=w;if(/^(od|razu|potwierdzi|pomocy\.)$/.test(w))sp.className="hl";big.append(sp,document.createTextNode(" "));words.push(sp);});}
function light(){if(!words.length)return;var n=reduced?words.length:Math.round(Math.min(1,prog(stmt)*1.25)*words.length);words.forEach(function(w,i){w.classList.toggle("lit",i<n);});}
addEventListener("scroll",function(){requestAnimationFrame(function(){hero();light();});},{passive:true});addEventListener("resize",function(){hero();light();});hero();light();
// Every minute counts: the scroll position inside the tall section lights the steps in turn and fills the ring.
var time=document.getElementById("czas"),lis=[].slice.call(document.querySelectorAll("#steps li")),ring=document.getElementById("ring"),clock=document.getElementById("clock"),clockL=document.getElementById("clockL"),C=540.4,lastI=-2,ticking=false;
function scene(){ticking=false;var r=time.getBoundingClientRect(),span=r.height-innerHeight,p=span>0?Math.min(1,Math.max(0,-r.top/span)):1;
 ring.setAttribute("stroke-dashoffset",String((C*(1-p)).toFixed(1)));var i=Math.min(lis.length-1,Math.floor(p*lis.length));
 if(i!==lastI){lastI=i;lis.forEach(function(li,j){li.classList.toggle("on",j===i);});var t=lis[i].querySelector("b").textContent;clock.textContent=t;clockL.textContent=t==="wynik"?"potwierdzony":"od alarmu";}}
if(time&&ring){addEventListener("scroll",function(){if(!ticking){ticking=true;requestAnimationFrame(scene);}},{passive:true});addEventListener("resize",scene);scene();}
// The case line: a pink pulse moves from station to station.
var ST=[["Czujnik i model","okno 30 min","Czujnik mierzy cukier co 5 minut. Model wypatruje spadku w najbliższych 30 minutach."],
 ["Rodzic i opiekun","alarm","Alarm trafia do rodzica i opiekuna w szkole. Bez potwierdzenia idzie do następnej osoby."],
 ["Glukagon","najbliższy ważny","Szkoła widzi plan opieki i najbliższy ważny glukagon; ten z gabinetu jest po terminie."],
 ["112 i karetka","krok człowieka","Ktoś ze szkoły dzwoni na 112. Karetkę wysyła dyspozytor, poza systemem.",1],
 ["SOR","karta z poradni","SOR przy przyjęciu prosi o kartę z poradni i dostaje ją."],
 ["Poradnia","nowy plan","Po wypisie poradnia dostaje kartę z SOR, zmienia plan i wysyła zadania."],
 ["Szkoła","ćwiczenie","Szkoła wymienia glukagon i ćwiczy z opiekunami. Po potwierdzeniu sprawa się zamyka."]];
var svg=document.getElementById("line"),X0=70,X1=1130,Y=70,defs=el("defs",{},svg),lg=el("linearGradient",{id:"lg"},defs);
el("stop",{offset:"0","stop-color":"#6cc4ff"},lg);el("stop",{offset:".5","stop-color":"#a78bfa"},lg);el("stop",{offset:"1","stop-color":"#ff7ad9"},lg);
el("line",{class:"trk",x1:X0,y1:Y,x2:X1,y2:Y},svg);var done=el("line",{class:"done",x1:X0,y1:Y,x2:X0,y2:Y},svg);
var xs=ST.map(function(s,i){return X0+(X1-X0)*i/(ST.length-1);});
var gs=ST.map(function(s,i){var g=el("g",{class:"st"+(s[3]?" out":"")},svg);el("circle",{cx:xs[i],cy:Y,r:16},g);var t=el("text",{x:xs[i],y:Y+46},g);t.textContent=s[0];var u=el("text",{x:xs[i],y:Y+66,class:"sub"},g);u.textContent=s[1];return g;});
var tail=[];for(var j=0;j<8;j++)tail.push(el("circle",{class:"comet",r:(6-j*.6).toFixed(1),cy:Y,cx:X0,opacity:(1-j*.11).toFixed(2),fill:j?"#ff7ad9":"#fff"},svg));
var now=document.getElementById("now"),last=-1;
function place(x){tail.forEach(function(c,j){c.setAttribute("cx",String(Math.max(X0,x-j*9)));});done.setAttribute("x2",String(x));var at=0;xs.forEach(function(v,i){if(x>=v-1)at=i;});
 gs.forEach(function(g,i){g.classList.toggle("on",i<=at);});if(at!==last){last=at;now.textContent="";var b=document.createElement("b");b.textContent=(at+1)+". "+ST[at][0]+". ";now.append(b,ST[at][2]);}}
if(reduced){place(X0);}else{var T=21000,t0=null,ease=function(x){return x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;};
 (function run(ts){if(t0===null)t0=ts;var u=Math.max(0,(ts-t0)%T)/T,seg=u*ST.length,i=Math.min(ST.length-1,Math.floor(seg)),k=seg-i,from=xs[i],to=i<ST.length-1?xs[i+1]:xs[i],m=k<.6?0:ease((k-.6)/.4);place(from+(to-from)*m);requestAnimationFrame(run);})(performance.now());}
// The reader shows the same fictional reading as the monitors: 58 mg/dl, falling.
(function(){function set(id,v){var n=document.getElementById(id);if(n)n.textContent=v;}set("rdV","58");set("rdT","teraz");set("rdS","niski");
 var ar=document.getElementById("rdAr");if(ar)ar.setAttribute("transform","rotate(45)");var bar=document.getElementById("rdBar");if(bar)bar.setAttribute("fill","#ff6b81");
 var g=document.getElementById("rdGraph"),pl=document.getElementById("rdG");if(g&&pl){var x=+g.getAttribute("data-x"),y=+g.getAttribute("data-y"),w=+g.getAttribute("data-w"),h=+g.getAttribute("data-h"),lo=+g.getAttribute("data-min"),hi=+g.getAttribute("data-max");
 var vs=[132,130,128,131,126,122,118,110,101,92,84,76,69,63,58],pts=vs.map(function(v,i){return (x+w*i/(vs.length-1)).toFixed(1)+","+(y+h*(hi-v)/(hi-lo)).toFixed(1);});pl.setAttribute("points",pts.join(" "));}})();
// The screens lean towards the pointer a little (transform only).
var rig=document.getElementById("rig");if(!reduced&&rig&&matchMedia("(pointer:fine)").matches){document.addEventListener("pointermove",function(e){var dx=e.clientX/innerWidth-.5,dy=e.clientY/innerHeight-.5;rig.style.translate=(dx*18).toFixed(1)+"px "+(dy*10).toFixed(1)+"px";});}
})();
</script>
</body></html>`;
