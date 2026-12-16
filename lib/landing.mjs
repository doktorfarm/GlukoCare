// The page /start: a landing page in the dashboards' dark style that leads into the working system. It explains the
// idea in one screen (one case, six places that see it), shows the path of a case as a line with a moving pulse, and
// sends the visitor on: "Wejdź do systemu" opens /pulpit and plays a fictional case, and each role card opens that
// role's dashboard. Fictional data only; the page calls no API and keeps nothing. Motion: the three screens turn in
// 3D (transform only, no clipping on turned elements), the pulse runs along the case line; all of it stops under
// prefers-reduced-motion. The script avoids backticks and dollar-brace so it can live in this template literal.

export const LANDING_PAGE = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare: jedna sprawa, wszystkie role</title>
<style>
:root{color-scheme:dark;--bg:#040814;--card:rgba(16,26,52,.66);--text:#e8eefc;--muted:#8d9bbd;--line:rgba(140,170,255,.14);--blue:#4d8dff;--k:#2dd4bf;--e:#fb7185;--m:#fb923c;--c:#a78bfa;--x:#fbbf24;--s:#7cc4ff;--pink:#ff7ad9}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth}
body{margin:0;background:radial-gradient(1200px 600px at 70% -10%,rgba(77,141,255,.18),transparent 60%),radial-gradient(900px 500px at 0% 30%,rgba(167,139,250,.10),transparent 60%),var(--bg);color:var(--text);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;overflow-x:clip}
a{color:#8fb4ff}
h1,h2,h3{margin:0;line-height:1.08;letter-spacing:-.015em}
h1{font-size:clamp(2.2rem,4.6vw,3.6rem)}h2{font-size:clamp(1.7rem,3vw,2.4rem)}h3{font-size:1.15rem}
p{margin:0}
.in{max-width:1240px;margin:0 auto;padding:0 max(4vw,16px)}
nav{position:sticky;top:0;z-index:5;background:rgba(4,8,20,.78);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
nav .in{display:flex;align-items:center;gap:8px 24px;flex-wrap:wrap;min-height:64px}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:1.1rem;margin-right:auto;color:var(--text);text-decoration:none}
.logo i{width:26px;height:26px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#7cb4ff 30%,#3b5bff 70%);box-shadow:0 0 18px #4d8dff}
nav a.l{color:var(--muted);text-decoration:none;font-weight:600;font-size:.94rem}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:14px;font-weight:700;text-decoration:none;color:#fff;background:linear-gradient(180deg,#4d8dff,#2f62e6);box-shadow:0 0 28px rgba(77,141,255,.45);position:relative;isolation:isolate}
.btn.glow{background:#0b0b14;box-shadow:0 0 26px rgba(192,77,255,.35)}
.btn.glow::before{content:"";position:absolute;inset:-2px;border-radius:16px;padding:2px;background:conic-gradient(from var(--ga,0deg),#ff7ad9,#8b7cff,#4dd0ff,#ffd36e,#ff7ad9);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:ga 2.6s linear infinite;z-index:-1}
@property --ga{syntax:"<angle>";inherits:false;initial-value:0deg}@keyframes ga{to{--ga:360deg}}
.btn.ghost{background:rgba(255,255,255,.04);box-shadow:none;border:1px solid var(--line);color:var(--text)}
a:focus-visible,button:focus-visible{outline:3px solid #93b4ff;outline-offset:3px}
section{padding:clamp(48px,7vw,104px) 0}
.lead{color:var(--muted);font-size:clamp(1.05rem,1.4vw,1.2rem);max-width:58ch;margin-top:16px}
/* hero */
.hero{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:clamp(24px,4vw,56px);align-items:center;padding-top:clamp(40px,6vw,80px)}
.acts{display:flex;gap:12px;flex-wrap:wrap;margin-top:28px}
.who{display:flex;gap:8px;align-items:center;color:var(--s);font-weight:700;font-size:.82rem;margin-bottom:14px}.who i{width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 10px currentColor}
.stage{height:460px;perspective:1400px;perspective-origin:50% 40%}
.rig{position:relative;width:100%;height:100%;transform-style:preserve-3d;animation:sway 14s ease-in-out infinite}
@keyframes sway{0%,100%{transform:rotateY(-14deg) rotateX(6deg)}50%{transform:rotateY(10deg) rotateX(3deg)}}
.scr{position:absolute;width:62%;aspect-ratio:16/10;border-radius:14px;padding:10px;background:linear-gradient(180deg,#2b2f37,#0e0f12);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 30px 60px -10px rgba(0,0,0,.7);transform-style:preserve-3d}
.scr .face{height:100%;border-radius:6px;background:#040814;box-shadow:0 0 0 2px #000;padding:12px 14px;display:grid;grid-template-rows:auto 1fr;gap:8px}
.scr .face b{font-size:.8rem;display:flex;gap:6px;align-items:center}.scr .face b i{width:7px;height:7px;border-radius:50%;background:var(--rc);box-shadow:0 0 8px var(--rc)}
.scr svg{width:100%;height:100%;display:block}
.s1{--rc:var(--k);left:2%;top:6%;transform:translateZ(-120px) rotateY(18deg)}
.s2{--rc:var(--e);right:0;top:20%;transform:translateZ(-40px) rotateY(-16deg)}
.s3{--rc:var(--m);left:16%;bottom:2%;transform:translateZ(90px) rotateY(4deg)}
.sh{position:absolute;left:10%;right:10%;bottom:-26px;height:40px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.6),transparent);transform:rotateX(80deg)}
/* figures */
.figs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:26px 0}
.figs b{display:block;font-size:clamp(1.8rem,3vw,2.5rem);font-weight:800;line-height:1.05}.figs span{color:var(--muted);font-size:.92rem}
/* line */
.line{position:relative;margin-top:40px;padding:0 6px}
.line svg{width:100%;height:auto;display:block;overflow:visible}
.line .trk{stroke:rgba(170,150,255,.25);stroke-width:2;fill:none}
.line .done{stroke:url(#lg);stroke-width:3;fill:none}
.line .st circle{fill:#0a0a10;stroke:rgba(255,255,255,.25);stroke-width:2}
.line .st.on circle{stroke:var(--pink);fill:#1a0f22}
.line .st text{fill:var(--text);font-size:15px;font-weight:700;text-anchor:middle}.line .st .sub{fill:var(--muted);font-size:13px;font-weight:400}
.line .st.out circle{stroke-dasharray:4 4}
.line .comet{fill:#fff}
.now{margin-top:18px;min-height:3em;color:var(--muted);text-align:center}.now b{color:var(--text)}
/* roles */
.roles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:36px;perspective:1200px}
.role{display:block;padding:22px;border-radius:18px;background:var(--card);border:1px solid var(--line);color:var(--text);text-decoration:none;transition:transform .35s cubic-bezier(.2,.7,.2,1),box-shadow .35s;transform-style:preserve-3d}
.role:hover,.role:focus-visible{transform:rotateX(6deg) rotateY(-8deg) translateZ(14px);box-shadow:0 20px 50px -10px rgba(0,0,0,.6),0 0 0 1px var(--rc)}
.role h3{display:flex;gap:10px;align-items:center}.role h3 i{width:10px;height:10px;border-radius:50%;background:var(--rc);box-shadow:0 0 10px var(--rc)}
.role p{color:var(--muted);margin-top:8px;font-size:.95rem}.role span{display:inline-block;margin-top:14px;font-weight:700;color:var(--rc)}
/* model */
.model{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,5fr);gap:clamp(24px,4vw,56px);margin-top:32px}
.bar{margin-top:16px}.bar .lab{display:flex;justify-content:space-between;gap:12px;font-weight:600}.bar .lab b{font-size:1.8rem}
.bar .tr{height:16px;border-radius:8px;background:rgba(255,255,255,.07);margin-top:6px}.bar .fi{height:100%;border-radius:8px;background:#64748b}
.bar.m .fi{background:linear-gradient(90deg,#8b7cff,#ff7ad9)}.bar.m .lab b{color:var(--pink)}
.cave{color:var(--muted);font-size:.92rem;margin-top:16px}
.end{text-align:center;background:radial-gradient(700px 300px at 50% 50%,rgba(139,124,255,.18),transparent 70%)}
.end .acts{justify-content:center}
footer{border-top:1px solid var(--line);padding:24px 0;color:var(--muted);font-size:.85rem}
@media(max-width:900px){.hero,.model{grid-template-columns:minmax(0,1fr)}.stage{height:360px}.roles{grid-template-columns:repeat(2,minmax(0,1fr))}.figs{grid-template-columns:repeat(2,minmax(0,1fr))}nav a.l{display:none}}
@media(max-width:560px){.roles{grid-template-columns:minmax(0,1fr)}.line .st text{display:none}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}html{scroll-behavior:auto}}
</style></head><body>
<nav><div class="in"><a class="logo" href="#top"><i></i>GlukoCare</a><a class="l" href="#droga">Jak działa</a><a class="l" href="#role">Role</a><a class="l" href="#model">Model</a><a class="btn" id="enterTop" href="/pulpit?start=1">Wejdź do systemu</a></div></nav>

<header class="in hero" id="top">
<div>
<p class="who"><i></i>Prototyp na danych fikcyjnych</p>
<h1>Jedna sprawa dziecka z cukrzycą. Sześć miejsc, które widzą ją w tej samej chwili.</h1>
<p class="lead">Czujnik, rodzic, szkoła, karetka, SOR i poradnia pracują na jednej wspólnej sprawie. Każdy widzi tylko swoją część, a sprawa zostaje otwarta, dopóki ktoś nie potwierdzi wyniku.</p>
<div class="acts"><a class="btn glow" id="enter" href="/pulpit?start=1">Wejdź do systemu i odtwórz sprawę</a><a class="btn ghost" id="story" href="/jak-to-dziala">Zobacz w 11 ekranach</a></div>
</div>
<div class="stage" aria-hidden="true"><div class="rig" id="rig">
<div class="scr s1"><div class="face"><b><i></i>Poradnia</b><svg viewBox="0 0 300 150"><rect x="0" y="40" width="300" height="60" fill="rgba(52,211,153,.10)" rx="4"/><polyline fill="none" stroke="#4d8dff" stroke-width="3" points="0,40 40,46 80,55 120,70 160,88 200,104 240,116 280,122"/><circle cx="280" cy="122" r="6" fill="#fff"/><text x="0" y="146" fill="#8d9bbd" font-size="13">czujnik co 5 min · alarm: poziom 2</text></svg></div></div>
<div class="scr s2"><div class="face"><b><i></i>SOR</b><svg viewBox="0 0 300 150"><g fill="rgba(255,255,255,.06)"><rect y="6" width="300" height="26" rx="6"/><rect y="40" width="300" height="26" rx="6"/><rect y="74" width="300" height="26" rx="6"/></g><g fill="#e8eefc" font-size="13"><text x="10" y="24">Przyjęcie</text><text x="10" y="58">Karta z poradni</text><text x="10" y="92">Triaż</text></g><g font-size="12" font-weight="700"><text x="232" y="24" fill="#34d399">przyjęty</text><text x="250" y="58" fill="#34d399">jest</text><text x="214" y="92" fill="#7cb4ff">z kartą</text></g><text x="0" y="132" fill="#8d9bbd" font-size="13">kryteria z wytycznych, decyzja lekarza</text></svg></div></div>
<div class="scr s3"><div class="face"><b><i></i>ZRM</b><svg viewBox="0 0 300 150"><rect width="300" height="150" fill="#0b1226" rx="4"/><g stroke="#2a355a" stroke-width="10" stroke-linecap="round"><line x1="0" y1="30" x2="300" y2="120"/><line x1="90" y1="0" x2="110" y2="150"/><line x1="200" y1="0" x2="230" y2="150"/></g><polyline fill="none" stroke="#fb923c" stroke-width="3" stroke-dasharray="6 5" points="220,140 215,70 105,40 98,28"/><circle cx="98" cy="28" r="7" fill="#a78bfa"/><rect x="190" y="58" width="40" height="20" rx="6" fill="#fb923c"/><text x="198" y="72" font-size="11" font-weight="800" fill="#111">ZRM</text></svg></div></div>
<div class="sh"></div>
</div></div>
</header>

<section class="in" style="padding-top:24px"><div class="figs">
<div><b>co 5 min</b><span>odczyt z czujnika glukozy</span></div>
<div><b>do 8 min</b><span>mediana dotarcia ZRM w mieście, norma z ustawy</span></div>
<div><b>93 na 100</b><span>spadków wychwytuje model badawczy</span></div>
<div><b>0 dawek</b><span>system nie dawkuje i nie wzywa służb</span></div>
</div></section>

<section class="in" id="droga">
<h2>Droga jednej sprawy</h2>
<p class="lead">Świecący impuls to sprawa Oli, uczennicy z cukrzycą typu 1 w szkole we Wrzeszczu. Przechodzi od stacji do stacji; stacja z przerywaną obwódką to krok człowieka poza systemem.</p>
<div class="line"><svg id="line" viewBox="0 0 1200 170" role="img" aria-label="Siedem stacji sprawy: czujnik i model, rodzic i opiekun, glukagon, telefon 112 i karetka, SOR, poradnia, szkoła"></svg></div>
<p class="now" id="now" aria-live="polite"></p>
</section>

<section class="in" id="role">
<h2>Wejdź do pulpitu swojej roli</h2>
<p class="lead">Każdy pulpit pyta serwer osobno i widzi tylko to, co tej roli wolno. Wszystkie pokazują tę samą fikcyjną sprawę.</p>
<div class="roles">
<a class="role" style="--rc:var(--s)" href="/pulpit?rola=centrum&start=1"><h3><i></i>Centrum</h3><p>Wszystkie role naraz: skąd przychodzą dane, kto przejął sprawę, co czeka.</p><span>Otwórz centrum</span></a>
<a class="role" style="--rc:var(--k)" href="/pulpit?rola=poradnia&start=1"><h3><i></i>Poradnia</h3><p>Pełny zapis czujnika, raport 14 dni, karta z SOR, zadania dla szkoły i rodziny.</p><span>Otwórz poradnię</span></a>
<a class="role" style="--rc:var(--e)" href="/pulpit?rola=sor&start=1"><h3><i></i>SOR</h3><p>Przyjęcie, karta z poradni, triaż i kryteria z wytycznych.</p><span>Otwórz SOR</span></a>
<a class="role" style="--rc:var(--m)" href="/pulpit?rola=zrm&start=1"><h3><i></i>ZRM</h3><p>Miejsce na schemacie dzielnicy, ostatni odczyt i jego wiek, najbliższy ważny glukagon.</p><span>Otwórz ZRM</span></a>
<a class="role" style="--rc:var(--c)" href="/pulpit?rola=pacjent&start=1"><h3><i></i>Pacjent i rodzic</h3><p>Czytnik glukozy i proste zdanie: kto się teraz zajmuje sprawą.</p><span>Otwórz widok pacjenta</span></a>
<a class="role" style="--rc:var(--x)" href="/pulpit?rola=szkola&start=1"><h3><i></i>Szkoła we Wrzeszczu</h3><p>Glukagon w gabinecie po terminie, najbliższy ważny, droga sprawy przez placówki.</p><span>Otwórz przykład szkoły</span></a>
</div>
</section>

<section class="in" id="model">
<h2>Model uczy się przewidywać spadki</h2>
<div class="model">
<div>
<p class="lead" style="margin-top:0">Na 100 spadków poniżej 70 mg/dl w ciągu najbliższych 30 minut, przy tej samej liczbie fałszywych alarmów (około 2–3 na dobę):</p>
<div class="bar m"><div class="lab"><span>model badawczy ostrzega przed</span><b>93</b></div><div class="tr"><div class="fi" style="width:93%"></div></div></div>
<div class="bar"><div class="lab"><span>prosta reguła z trendu ostrzega przed</span><b>85</b></div><div class="tr"><div class="fi" style="width:85%"></div></div></div>
</div>
<div><p class="cave">Trening badawczy na publicznych danych PEDAP i DCLP5: 199 dzieci w wieku 2–13 lat, wszystkie z pompą Tandem Control-IQ, sprawdzenie na dzieciach, których model nie widział. To nie wyrób medyczny. Brak jeszcze progu 54 mg/dl i walidacji na danych z innego ośrodka. Dane „po alarmie”, czyli kto zareagował i po jakim czasie, trzeba zebrać samemu.</p></div>
</div>
</section>

<section class="end"><div class="in">
<h2>Zobacz, jak to działa pod spodem</h2>
<p class="lead" style="margin:16px auto 0">Przycisk otwiera centrum systemu i odtwarza fikcyjną sprawę od alarmu czujnika do zamknięcia pętli opieki.</p>
<div class="acts"><a class="btn glow" id="enterEnd" href="/pulpit?start=1">Wejdź do systemu</a><a class="btn ghost" href="/przychodnia-sor">Widok techniczny: poradnia i SOR</a></div>
</div></section>
<footer><div class="in">Symulacja na danych fikcyjnych. Bez dawek i zleceń; karetkę wysyła dyspozytor 112, poza systemem. Wysłanie nie oznacza dostarczenia, a kontakt z rodziną nie jest dowodem udzielenia pomocy. Źródła liczb: odczyt co 5 minut (Dexcom G7); ustawa o PRM, art. 24; trening badawczy na danych PEDAP i DCLP5.</div></footer>
<script>
/* landing */
(function(){
"use strict";
var reduced=matchMedia("(prefers-reduced-motion: reduce)").matches,NS="http://www.w3.org/2000/svg";
function el(t,a,p){var n=document.createElementNS(NS,t);for(var k in a)n.setAttribute(k,a[k]);if(p)p.append(n);return n;}
var ST=[["Czujnik i model","okno 30 min","Czujnik mierzy cukier co 5 minut. Model wypatruje spadku w najbliższych 30 minutach."],
 ["Rodzic i opiekun","alarm","Alarm trafia do rodzica i opiekuna w szkole. Bez potwierdzenia idzie do następnej osoby."],
 ["Glukagon","najbliższy ważny","Szkoła widzi plan opieki i najbliższy ważny glukagon; ten z gabinetu jest po terminie."],
 ["112 i karetka","krok człowieka","Ktoś ze szkoły dzwoni na 112. Karetkę wysyła dyspozytor, poza systemem.",1],
 ["SOR","karta z poradni","SOR przy przyjęciu prosi o kartę z poradni i dostaje ją."],
 ["Poradnia","nowy plan","Po wypisie poradnia dostaje kartę z SOR, zmienia plan i wysyła zadania."],
 ["Szkoła","ćwiczenie","Szkoła wymienia glukagon i ćwiczy z opiekunami. Po potwierdzeniu sprawa się zamyka."]];
var svg=document.getElementById("line"),X0=70,X1=1130,Y=70,defs=el("defs",{},svg),lg=el("linearGradient",{id:"lg"},defs);
el("stop",{offset:"0","stop-color":"#8b7cff"},lg);el("stop",{offset:"1","stop-color":"#ff7ad9"},lg);
el("line",{class:"trk",x1:X0,y1:Y,x2:X1,y2:Y},svg);var done=el("line",{class:"done",x1:X0,y1:Y,x2:X0,y2:Y},svg);
var xs=ST.map(function(s,i){return X0+(X1-X0)*i/(ST.length-1);});
var gs=ST.map(function(s,i){var g=el("g",{class:"st"+(s[3]?" out":"")},svg);el("circle",{cx:xs[i],cy:Y,r:16},g);var t=el("text",{x:xs[i],y:Y+46},g);t.textContent=s[0];var u=el("text",{x:xs[i],y:Y+66,class:"sub"},g);u.textContent=s[1];return g;});
var tail=[];for(var j=0;j<8;j++)tail.push(el("circle",{class:"comet",r:(6-j*.6).toFixed(1),cy:Y,cx:X0,opacity:(1-j*.11).toFixed(2),fill:j?"#ff7ad9":"#fff"},svg));
var now=document.getElementById("now"),last=-1;
function place(x){tail.forEach(function(c,j){c.setAttribute("cx",String(Math.max(X0,x-j*9)));});done.setAttribute("x2",String(x));var at=0;xs.forEach(function(v,i){if(x>=v-1)at=i;});
 gs.forEach(function(g,i){g.classList.toggle("on",i<=at);});if(at!==last){last=at;now.textContent="";var b=document.createElement("b");b.textContent=(at+1)+". "+ST[at][0]+". ";now.append(b,ST[at][2]);}}
if(reduced){place(X0);}else{var T=21000,t0=null,ease=function(x){return x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;};
 (function run(ts){if(t0===null)t0=ts;var u=Math.max(0,(ts-t0)%T)/T,seg=u*ST.length,i=Math.floor(seg),k=seg-i,from=xs[i],to=i<ST.length-1?xs[i+1]:xs[i],m=k<.6?0:ease((k-.6)/.4);place(from+(to-from)*m);requestAnimationFrame(run);})(performance.now());}
// The screens lean towards the pointer a little (transform only).
var rig=document.getElementById("rig");if(!reduced&&rig&&matchMedia("(pointer:fine)").matches){document.addEventListener("pointermove",function(e){var dx=e.clientX/innerWidth-.5,dy=e.clientY/innerHeight-.5;rig.style.translate=(dx*16).toFixed(1)+"px "+(dy*10).toFixed(1)+"px";});}
})();
</script>
</body></html>`;
