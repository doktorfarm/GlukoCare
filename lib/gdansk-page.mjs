// The page /gdansk: "Glukagon w Gdańsku", a plan for public glucagon kits on a map of Gdańsk. The visitor chooses how
// many kits, the target (fetch and return before the ambulance, or within 10 or 15 minutes) and which kinds of places
// may hold one; the page runs the optimiser of lib/gdansk.mjs and shows the chosen sites, coverage at day, evening and
// night, a heat layer of walking time and the districts left furthest away. Tapping the map sets a simulated alarm
// position (latitude/longitude picked on the map, never the phone's GPS) and names the kit of the plan to fetch.
// The logic is copied into the page as source, so the page needs no server and works the same on GitHub Pages.
// No doses, no instruction to give the drug: 112 first, the person at the scene decides. Nothing is sent or kept.

import {CAP,SEA,DETOUR,detour,DISTRICTS,districtPolygons,EPS,GDANSK_BOX,GDANSK_HEIGHT,M_PER_DEG_LAT,M_PER_DEG_LON,M_PER_UNIT,PLAN_HOURS,SITE_KINDS,TARGETS,WALK,candidateSites,demandPoints,hhmm,inSea,inside,isOpenAt,metresBetween,nearestKit,planKits,project,seaPolygon,unproject,walkMin} from "./gdansk.mjs";
import {GDANSK_DATA_SOURCE} from "./gdansk-data.mjs";
import {siteNav,NAV_WORKER,SITE_NAV_CSS} from "./site-nav.mjs";

/** Marks the page's own script, so the static build and the tests can find it. */
export const GDANSK_SCRIPT_MARK = "<script>\n/* gdansk */";

const esc = (/** @type {string} */ s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** Sources shown on the page, with the date we read them. */
export const GDANSK_SOURCES = Object.freeze([
  { title: "OpenStreetMap: sieć dróg i chodników (Overpass API), © autorzy OpenStreetMap, licencja ODbL",
    says: "Na tej sieci zmierzyliśmy, ile dłuższa od linii prostej jest droga pieszo między dzielnicami (mediana 1,33). Pobrano zachodnią i środkową część miasta; wschodnia nie dała się pobrać.",
    url: "https://www.openstreetmap.org/copyright", checked: "2026-12-22" },
  { title: GDANSK_DATA_SOURCE.title, says: "Granice dzielnic (warstwa „Granice dzielnic w Gdańsku”) i liczba ludności wg jednostek pomocniczych, rok 2018. Licencja CC BY: Urząd Miejski w Gdańsku.",
    url: GDANSK_DATA_SOURCE.url, checked: GDANSK_DATA_SOURCE.checked },
  { title: "Ustawa o Państwowym Ratownictwie Medycznym, art. 24 (tekst jedn. Dz.U. 2024 poz. 652)",
    says: "W mieście powyżej 10 tys. mieszkańców mediana dojazdu zespołu ratownictwa ma być nie dłuższa niż 8 min, maksymalnie 15 min. Stąd cel „przed karetką”: tam i z powrotem do 8 min.",
    url: "https://api.sejm.gov.pl/eli/acts/DU/2024/652/text.pdf", checked: "2026-12-15" },
  { title: "Ustawa o PRM po zmianie z 24 kwietnia 2025 r. (Dz.U. 2025 poz. 637)",
    says: "Od 30 maja 2025 r. pierwsza pomoc obejmuje użycie produktów leczniczych dostępnych na miejscu zdarzenia (art. 3 pkt 7). Ustawa nie mówi, kto może trzymać glukagon w miejscu publicznym.",
    url: "https://api.sejm.gov.pl/eli/acts/DU/2025/637/text.pdf", checked: "2026-12-16" },
  { title: "Glukagon donosowy (Baqsimi): charakterystyka produktu leczniczego, EMA",
    says: "Przechowywać do 30 °C. Dlatego szafka zewnętrzna musi mieć grzanie i chłodzenie z termometrem, jak szafki AED.",
    url: null, checked: "2026-12-15" },
]);

const LOGIC = [
  "var GDANSK_BOX=" + JSON.stringify(GDANSK_BOX) + ";",
  "var M_PER_DEG_LAT=" + M_PER_DEG_LAT + ",M_PER_DEG_LON=" + M_PER_DEG_LON + ",M_PER_UNIT=" + M_PER_UNIT + ",GDANSK_HEIGHT=" + GDANSK_HEIGHT + ";",
  "var WALK=" + JSON.stringify(WALK) + ",CAP=" + CAP + ",EPS=" + EPS + ";",
  "var DISTRICTS=" + JSON.stringify(DISTRICTS) + ";",
  "var SEA=" + JSON.stringify(SEA) + ";",
  "var DETOUR=" + JSON.stringify(DETOUR) + ";",
  "var SITE_KINDS=" + JSON.stringify(SITE_KINDS) + ";",
  "var PLAN_HOURS=" + JSON.stringify(PLAN_HOURS) + ";",
  "var TARGETS=" + JSON.stringify(TARGETS) + ";",
  ...[project, unproject, metresBetween, detour, walkMin, isOpenAt, inside, seaPolygon, districtPolygons, inSea, demandPoints, candidateSites, planKits, hhmm, nearestKit].map(f => f.toString()),
].join("\n");
if (/<\/script|<!--/i.test(LOGIC)) throw new Error("gdansk: logic must not contain </script or <!--");

const W = GDANSK_BOX.width, H = GDANSK_HEIGHT;
const sea = seaPolygon().map(p => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ");
const labels = DISTRICTS.map(d => { const p = project(d.lat, d.lon); return '<text class="dl" x="' + p.x + '" y="' + (p.y - 12) + '">' + esc(d.name.length > 16 ? d.name.split("-")[0] : d.name) + "</text>"; }).join("");
const seaAt = project(54.44, 18.74);
const shapes = districtPolygons().map((r, i) => '<polygon class="dz" data-d="' + DISTRICTS[i].id + '" points="' + r.map(p => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ") + '"/>').join("");
const MAP = '<rect width="' + W + '" height="' + H + '" class="land"/><polygon class="sea" points="' + sea + '"/><g class="dzs">' + shapes + '</g>' +
  '<text class="seaname" x="' + seaAt.x + '" y="' + seaAt.y + '">Zatoka Gdańska</text><g id="heat"></g><g class="dzl">' + shapes + '</g><g class="labels">' + labels + '</g><g id="kits"></g><g id="alarm"></g>';

export const GDANSK_PAGE = `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare • Glukagon w Gdańsku</title>
<style>
${SITE_NAV_CSS}
:root{color-scheme:dark;--bg:#05070f;--card:#0d1324;--edge:#1d2742;--text:#eef1fa;--muted:#9aa5c4;--ok:#34d399;--soon:#fbbf24;--bad:#fb7185;--off:#6b7593;--blue:#4d8dff}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:radial-gradient(ellipse at 80% -10%,#1e3a8a44,transparent 55%),var(--bg);color:var(--text);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1240px;margin:0 auto;padding:18px 16px 40px}
h1{margin:0;font-size:clamp(1.6rem,4vw,2.3rem);letter-spacing:-.03em}
h2{margin:0 0 8px;font-size:1.05rem}
.lead{color:var(--muted);margin:6px 0 14px;max-width:50em}
.tag{display:inline-block;font-size:.75rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fde68a;border:1px solid #fde68a55;border-radius:999px;padding:2px 9px;margin-bottom:8px}
.grid{display:grid;gap:14px;grid-template-columns:minmax(0,1fr);align-items:start}
@media(min-width:960px){.grid{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}}
.card{background:var(--card);border:1px solid var(--edge);border-radius:18px;padding:14px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.chips button{font:inherit;font-size:.875rem;color:var(--text);background:#141c33;border:1px solid var(--edge);border-radius:999px;padding:7px 12px;min-height:36px;cursor:pointer}
.chips button[aria-pressed="true"]{background:var(--blue);border-color:var(--blue);color:#fff;font-weight:650}
.chips button:focus-visible,input:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
.lbl{font-size:.8rem;color:var(--muted);margin:2px 0 6px;font-weight:600}
.count{display:flex;align-items:center;gap:10px;margin:0 0 10px}.count input{flex:1;accent-color:var(--blue);min-height:36px}.count output{font-weight:700;min-width:5.5em}
svg.map{width:100%;height:auto;display:block;border-radius:12px;cursor:crosshair;touch-action:manipulation}
.land{fill:#0a1020}.dzs .dz{fill:#14203d}.dzl .dz{fill:none;stroke:#5a6c99;stroke-width:1;pointer-events:none}.sea{fill:#0a2a4a;stroke:#2e5f94;stroke-width:1.5}.seaname{font:italic 600 18px system-ui,sans-serif;fill:#6ea3d8}
.dl{font:600 11px system-ui,sans-serif;fill:#c8d1ea;text-anchor:middle;pointer-events:none;paint-order:stroke;stroke:#05070f;stroke-width:3px;stroke-linejoin:round}
.cell{stroke:none}
.kit rect{stroke-width:1.5}.kit text{font:800 10px system-ui,sans-serif;text-anchor:middle;pointer-events:none}
.kit[data-s="open"] rect{fill:#10b981;stroke:#d1fae5}.kit[data-s="open"] text{fill:#022c22}
.kit[data-s="closed"] rect{fill:#1a2036;stroke:var(--off)}.kit[data-s="closed"] text{fill:var(--off)}
.kit[data-s="near"] rect{fill:#fde047;stroke:#fff}.kit[data-s="near"] text{fill:#422006}
.go{stroke:#fde047;stroke-width:2.5;stroke-dasharray:6 5;fill:none}
.me circle{fill:var(--bad);stroke:#fff;stroke-width:2}.me .ring{fill:none;stroke:var(--bad);stroke-width:2;opacity:.6}
.mapwrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:12px}.hint{display:none;color:var(--muted);font-size:.8rem;margin:4px 0 0}
@media(max-width:640px){.mapwrap svg.map{width:820px;max-width:none}.hint{display:block}main{padding:14px 10px 30px}}
.legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:.8rem;color:var(--muted);margin-top:8px}.legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}
.kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:6px 0 10px}.kpi{background:#111a31;border:1px solid var(--edge);border-radius:12px;padding:8px}.kpi b{display:block;font-size:1.35rem}.kpi small{color:var(--muted);font-size:.78rem;display:block}
.big{font-size:1.2rem;font-weight:700;margin:2px 0}.big.ok{color:var(--ok)}.big.none{color:var(--soon)}
.sub{color:var(--muted);font-size:.9rem}
ol.steps{margin:10px 0 0;padding-left:1.3em}ol.steps li{margin:4px 0}
ul.plain{list-style:none;margin:6px 0 0;padding:0}ul.plain li{padding:6px 0;border-top:1px solid var(--edge);font-size:.9rem}
table{width:100%;border-collapse:collapse;font-size:.875rem}th,td{text-align:left;padding:7px 6px;border-top:1px solid var(--edge);vertical-align:top}th{color:var(--muted);font-weight:600;border-top:0}
.wide{grid-column:1/-1}.scroll{overflow-x:auto;max-height:420px;overflow-y:auto}
svg.curve{width:100%;height:auto;display:block}.curve .ax{stroke:#2b375a;stroke-width:1}.curve .ln{fill:none;stroke:var(--blue);stroke-width:2.5}.curve .now{fill:#fde047;stroke:#fff}.curve text{font:11px system-ui,sans-serif;fill:var(--muted)}
.note{color:var(--muted);font-size:.85rem;margin-top:10px}
a{color:#93c5fd}
footer{color:var(--muted);font-size:.8rem;margin-top:18px;max-width:62em}
</style></head><body>
${siteNav(NAV_WORKER, "gdansk")}
<main>
<span class="tag">Koncepcja · granice i ludność: dane miasta · bez GPS telefonu</span>
<h1>Glukagon w Gdańsku</h1>
<p class="lead">Gdzie postawić zestawy z glukagonem, żeby świadek jak najszybciej po nie doszedł i wrócił? Algorytm wybiera miejsca tak, by jak najwięcej mieszkańców miało otwarty zestaw w wybranym czasie, w dzień, wieczorem i w nocy. Dotknij mapy, żeby zasymulować alarm w danym miejscu.</p>
<div class="grid">
<section class="card" aria-label="Mapa Gdańska">
<div class="count"><label class="lbl" for="count" style="margin:0">Liczba zestawów</label><input type="range" id="count" min="5" max="80" step="5" value="30"><output id="countOut" for="count">30</output></div>
<p class="lbl">Cel</p>
<div class="chips" id="targets">${TARGETS.map(t => '<button type="button" data-target="' + t.id + '" aria-pressed="false">' + esc(t.name) + "</button>").join("")}</div>
<p class="lbl">Jakie miejsca</p>
<div class="chips" id="kinds"><button type="button" data-kinds="all" aria-pressed="false">wszystkie, z szafkami zewnętrznymi 24 h</button><button type="button" data-kinds="indoor" aria-pressed="false">tylko apteki, szkoły, stacje, punkty całodobowe</button></div>
<p class="lbl">Pora na mapie</p>
<div class="chips" id="hours">${PLAN_HOURS.map(h => '<button type="button" data-hour="' + h.id + '" aria-pressed="false">' + esc(h.name) + "</button>").join("")}</div>
<div class="mapwrap" id="mapWrap"><svg class="map" id="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa Gdańska z planowanymi zestawami glukagonu i czasem dojścia">${MAP}</svg></div><p class="hint">Na telefonie przesuń mapę palcem w bok.</p>
<div class="legend"><span>Czas dojścia w jedną stronę:</span><span><i style="background:#22c55e"></i>w celu</span><span><i style="background:#eab308"></i>do 2× celu</span><span><i style="background:#f97316"></i>do 15 min</span><span><i style="background:#dc2626"></i>ponad 15 min</span><span><i style="background:#10b981;outline:1.5px solid #d1fae5"></i>zestaw otwarty</span><span><i style="background:#1a2036;outline:1.5px solid #6b7593"></i>zamknięty o tej porze</span></div>
<p class="note">Granice dzielnic i liczby mieszkańców (2018): Otwarte Dane Gdańsk, licencja CC BY. Czas = odległość w linii prostej × współczynnik objazdu zmierzony na sieci chodników i ulic OpenStreetMap dla par dzielnic (zwykle 1,2–1,5; przy porcie i torach do 2,3). Na wschodzie miasta (Stogi, Przeróbka, Olszynka, Rudniki, Krakowiec, Wyspa Sobieszewska) pomiaru brak: przyjęto ${WALK.detour}. Marsz ${WALK.metresPerMin} m/min. To szacunek, nie trasa.</p>
</section>
<section class="card" aria-live="polite" aria-label="Plan">
<h2>Plan: <span id="planTitle">–</span></h2>
<div class="kpis" id="kpis"></div>
<p class="sub" id="planSub"></p>
<p class="lbl" style="margin-top:10px">Ilu mieszkańców w celu, gdy zestawów przybywa (średnio z trzech pór)</p>
<svg class="curve" id="curve" viewBox="0 0 340 150" role="img" aria-label="Krzywa pokrycia"></svg>
<h2 style="margin-top:12px">Alarm: <span id="where">dotknij mapy</span></h2>
<p class="big" id="best">–</p><p class="sub" id="bestSub"></p><p class="sub" id="fallback"></p>
<ol class="steps" id="steps"></ol>
</section>
<section class="card wide" aria-label="Wybrane miejsca">
<h2>Wybrane miejsca, w kolejności dodawania</h2>
<div class="scroll"><table><thead><tr><th>#</th><th>Miejsce</th><th>Godziny</th><th>Ilu mieszkańców wypada z celu bez niego</th></tr></thead><tbody id="rows"></tbody></table></div>
</section>
<section class="card" aria-label="Luki">
<h2>Gdzie najdalej (najtrudniejsza pora)</h2>
<ul class="plain" id="gaps"></ul>
</section>
<section class="card" aria-label="Jak to liczymy">
<h2>Jak to liczymy</h2>
<ul class="plain">
<li><b>Gdzie są ludzie.</b> Siatka co 500 m wewnątrz prawdziwych granic ${DISTRICTS.length} dzielnic; mieszkańcy dzielnicy (dane miasta z 2018 r., razem ${GDANSK_DATA_SOURCE.total.toLocaleString("pl-PL")}) rozłożeni po równo na jej kratki. Lasy, parki i port liczą się jak osiedla, więc rozkład jest zgrubny. Dane miasta podają Chełm razem z Orunią Górną–Gdańskiem Południe; dzielimy je po połowie (założenie).</li>
<li><b>Gdzie może stać zestaw.</b> W każdej dzielnicy: apteka (8–20), portiernia szkoły (7–17), stacja SKM/PKM, jeśli jest (4–1), punkt całodobowy tam, gdzie zakładamy jego istnienie, i szafki zewnętrzne 24 h. Miejsca są ogólne, bez adresów.</li>
<li><b>Algorytm.</b> Zachłanne maksymalne pokrycie: po kolei dodaje miejsce, które obejmuje najwięcej jeszcze nieobjętych mieszkańców, licząc razem dzień, wieczór i noc (gwarancja co najmniej 1−1/e optimum). Potem wymiana 1 na 1, dopóki poprawia wynik. Przy równym pokryciu wybiera krótszy czas.</li>
<li><b>Pozycja alarmu.</b> Wybrana palcem na mapie i przeliczona na szerokość i długość geograficzną. Strona nie pyta telefonu o lokalizację.</li>
</ul>
</section>
<section class="card wide" aria-label="Źródła">
<h2>Na czym to się opiera</h2>
<ul class="plain">${GDANSK_SOURCES.map(s => "<li><b>" + (s.url ? '<a href="' + esc(s.url) + '" rel="noopener noreferrer" target="_blank">' + esc(s.title) + "</a>" : esc(s.title)) + "</b><br>" + esc(s.says) + ' <span class="sub">Sprawdzono ' + s.checked + ".</span></li>").join("")}</ul>
<p class="note">Nie znaleźliśmy w Polsce programu publicznych punktów z glukagonem. Glukagon jest lekiem na receptę: kto może go trzymać w punkcie publicznym i na czyje zlecenie, to pytanie prawne, którego ten prototyp nie rozstrzyga. Ciężka hipoglikemia zdarza się najczęściej w domu; zestaw publiczny uzupełnia glukagon, który osoba z cukrzycą i jej bliscy mają przy sobie, nie zastępuje go.</p>
</section>
</div>
<footer>Symulacja. Bez GPS telefonu, bez dawek, bez wysyłania czegokolwiek. Wskazanie zestawu nie jest poleceniem podania leku; zespół ratownictwa wysyła dyspozytor 112, poza systemem. <a href="${NAV_WORKER.city}" id="toCity">Jak działa pojedynczy punkt: terminy, przegląd, szafka przegrzana →</a></footer>
</main>
${GDANSK_SCRIPT_MARK}
${LOGIC}
(function(){
var $=function(id){return document.getElementById(id);};
var NS="http://www.w3.org/2000/svg";
function el(tag,attrs,text){var n=document.createElementNS(NS,tag);for(var k in attrs)n.setAttribute(k,attrs[k]);if(text!=null)n.textContent=text;return n;}
function li(text){var n=document.createElement("li");n.textContent=text;return n;}
var DEMAND=demandPoints(),CANDS=candidateSites();
var INDOOR=["pharmacy","school","station","allday"];
var q=new URL(location.href).searchParams;
var state={count:30,target:TARGETS[1],kinds:"all",hour:PLAN_HOURS[2],at:null};
var n0=+q.get("zestawy");if(n0>=5&&n0<=80)state.count=Math.round(n0/5)*5;
TARGETS.forEach(function(t){if(q.get("cel")===t.id)state.target=t;});
if(q.get("miejsca")==="indoor")state.kinds="indoor";
PLAN_HOURS.forEach(function(h){if(q.get("pora")===h.id)state.hour=h;});
var plan=null,curveCache={};
function press(box,attr,id){Array.prototype.forEach.call($(box).querySelectorAll("button"),function(b){b.setAttribute("aria-pressed",String(b.getAttribute(attr)===id));});}
function kindsList(){return state.kinds==="indoor"?INDOOR:null;}
function color(m,goal){return m<=goal?"#22c55e":m<=2*goal?"#eab308":m<=15?"#f97316":"#dc2626";}
function compute(){
  plan=planKits({count:state.count,oneWay:state.target.oneWay,kinds:kindsList(),candidates:CANDS,demand:DEMAND});
  var key=state.target.id+"|"+state.kinds;
  if(!curveCache[key])curveCache[key]=planKits({count:80,oneWay:state.target.oneWay,kinds:kindsList(),candidates:CANDS,demand:DEMAND,swap:false}).curve;
}
function drawCurve(){
  var c=curveCache[state.target.id+"|"+state.kinds],svg=$("curve");svg.textContent="";
  var X=function(i){return 34+(i+1)/80*296;},Y=function(p){return 130-p/100*120;};
  svg.append(el("line",{class:"ax",x1:34,y1:130,x2:330,y2:130}),el("line",{class:"ax",x1:34,y1:10,x2:34,y2:130}));
  [0,50,100].forEach(function(p){svg.append(el("text",{x:2,y:Y(p)+4},p+"%"));});
  [20,40,60,80].forEach(function(k){svg.append(el("text",{x:X(k-1)-8,y:146},String(k)));});
  svg.append(el("polyline",{class:"ln",points:c.map(function(p,i){return X(i).toFixed(1)+","+Y(p).toFixed(1);}).join(" ")}));
  var i=Math.min(c.length,state.count)-1;if(i>=0)svg.append(el("circle",{class:"now",cx:X(i),cy:Y(c[i]),r:5}));
}
function render(){
  press("targets","data-target",state.target.id);press("kinds","data-kinds",state.kinds);press("hours","data-hour",state.hour.id);
  $("count").value=String(state.count);$("countOut").textContent=state.count+" szt.";
  var hi=PLAN_HOURS.indexOf(state.hour);
  $("planTitle").textContent=state.count+" zestawów, "+state.target.name;
  var k=$("kpis");k.textContent="";
  plan.perHour.forEach(function(p){var d=document.createElement("div");d.className="kpi";d.dataset.hour=p.id;
    var b=document.createElement("b");b.textContent=p.coveredPct+"%";var s=document.createElement("small");s.textContent="w celu "+p.name+" · średnio "+(p.meanMin>=CAP?"ponad "+CAP:p.meanMin)+" min";d.append(b,s);k.append(d);});
  $("planSub").textContent="Średnio z trzech pór "+plan.coveredPct+"% mieszkańców ma otwarty zestaw najdalej "+state.target.oneWay+" min pieszo w jedną stronę."+(plan.swaps?" Wymiana 1 na 1 poprawiła plan zachłanny "+plan.swaps+"×.":"");
  drawCurve();
  // Heat.
  var hz=$("heat");hz.textContent="";var step=500/M_PER_UNIT;
  plan.heat.forEach(function(c){var r=el("rect",{class:"cell",x:(c.x-step/2).toFixed(1),y:(c.y-step/2).toFixed(1),width:step.toFixed(1),height:step.toFixed(1),fill:color(c.min[hi],state.target.oneWay),"fill-opacity":Math.min(.85,.25+c.w/2500).toFixed(2)});hz.append(r);});
  // Kits.
  var alarm=state.at?nearestKit(state.at,state.hour.hour,plan.sites):null;
  var kz=$("kits");kz.textContent="";
  plan.sites.forEach(function(s){var open=isOpenAt(state.hour.hour,s);var st=alarm&&alarm.nearest&&alarm.nearest.id===s.id?"near":open?"open":"closed";
    var g=el("g",{class:"kit","data-s":st,"data-id":s.id,transform:"translate("+s.x+" "+s.y+")"});
    g.append(el("title",{},s.name+" ("+s.hours+")"),el("rect",{x:-8,y:-7,width:16,height:14,rx:4}),el("text",{y:3.5},"G"));kz.append(g);});
  // Alarm.
  var az=$("alarm");az.textContent="";
  var steps=$("steps");steps.textContent="";
  if(!alarm){$("where").textContent="dotknij mapy";$("best").textContent="–";$("best").className="big";$("bestSub").textContent="Wybierz miejsce na mapie: system wskaże zestaw z planu otwarty o wybranej porze.";$("fallback").textContent="";}
  else{
    $("where").textContent=alarm.at.lat.toFixed(4)+"° N, "+alarm.at.lon.toFixed(4)+"° E · "+state.hour.name+" (pozycja symulowana)";
    var n=alarm.nearest;
    if(alarm.inSea){$("best").textContent="To miejsce leży w morzu";$("best").className="big none";$("bestSub").textContent="Wybierz punkt na lądzie.";$("fallback").textContent="";}
    else{
      $("best").textContent=n?"Zestaw: "+n.name:"Brak otwartego zestawu w planie o tej porze";$("best").className="big "+(n?"ok":"none");
      $("bestSub").textContent=n?"ok. "+n.metres+" m, "+n.oneWayMin+" min w jedną stronę, tam i z powrotem ok. "+alarm.roundTripMin+" min. Karetka w mieście: mediana do 8 min, maks. 15 min (art. 24 ustawy o PRM).":"Zostań przy osobie i czekaj na zespół ratownictwa.";
      $("fallback").textContent=(alarm.fallback?"Gdyby tam nie było zestawu: "+alarm.fallback.name+", ok. "+alarm.fallback.oneWayMin+" min. ":"")+(alarm.closedCloser.length?"Bliżej, ale zamknięte o tej porze: "+alarm.closedCloser.map(function(c){return c.name+" ("+c.metres+" m)";}).join(", ")+".":"");
      if(n)az.append(el("line",{class:"go",x1:state.at.x,y1:state.at.y,x2:n.x,y2:n.y}));
    }
    var me=el("g",{class:"me",transform:"translate("+state.at.x+" "+state.at.y+")"});me.append(el("circle",{class:"ring",r:14}),el("circle",{r:6}));az.append(me);
    ["Zadzwoń pod 112 i mów, co widzisz. Powiadomienie to obowiązek świadka (art. 4 ustawy o PRM).",
     n&&!alarm.inSea?"Druga osoba idzie po zestaw: "+n.name+".":"Brak zestawu w zasięgu: zostań przy osobie.",
     "Decyzję, czy użyć leku, podejmuje osoba na miejscu, według dyspozytora 112 i ulotki w zestawie. System nie podaje dawek."].forEach(function(s){steps.append(li(s));});
  }
  // On a phone the map scrolls sideways: keep the alarm (or the city centre) in view.
  var wrap=$("mapWrap");if(wrap&&wrap.scrollWidth>wrap.clientWidth+2){var cx=state.at?state.at.x:430;wrap.scrollLeft=Math.max(0,wrap.scrollWidth*cx/GDANSK_BOX.width-wrap.clientWidth/2);}
  // Tables.
  var rows=$("rows");rows.textContent="";
  plan.sites.forEach(function(s){var tr=document.createElement("tr");[String(s.order),s.name,s.hours,s.valuePeople>0?"ok. "+s.valuePeople.toLocaleString("pl-PL"):"0 (skraca czas, nie zmienia celu)"].forEach(function(t){var td=document.createElement("td");td.textContent=t;tr.append(td);});rows.append(tr);});
  var gz=$("gaps");gz.textContent="";
  var hard=PLAN_HOURS.filter(function(h){return h.id===plan.hardestHour;})[0];
  if(!plan.gaps.length)gz.append(li("Każda dzielnica średnio w celu."));
  plan.gaps.slice(0,8).forEach(function(g){gz.append(li(g.name+": średnio "+(g.meanMin>=CAP?"ponad "+CAP:g.meanMin)+" min ("+hard.name+")"));});
  if(plan.gaps.length>8)gz.append(li("…i "+(plan.gaps.length-8)+" kolejnych dzielnic poza celem."));
}
function update(){compute();render();}
$("count").addEventListener("input",function(){state.count=+$("count").value;update();});
$("targets").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;TARGETS.forEach(function(t){if(t.id===b.dataset.target)state.target=t;});update();});
$("kinds").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;state.kinds=b.dataset.kinds;update();});
$("hours").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;PLAN_HOURS.forEach(function(h){if(h.id===b.dataset.hour)state.hour=h;});render();});
$("map").addEventListener("click",function(e){var svg=$("map"),r=svg.getBoundingClientRect();if(!r.width)return;
  state.at={x:Math.round((e.clientX-r.left)/r.width*GDANSK_BOX.width),y:Math.round((e.clientY-r.top)/r.height*GDANSK_HEIGHT)};render();});
var lat=+q.get("lat"),lon=+q.get("lon");if(lat&&lon)state.at=project(lat,lon);
update();
})();
</script>
</body></html>`;
