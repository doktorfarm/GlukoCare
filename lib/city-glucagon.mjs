// The page /glukagon: "Glukagon w mieście", a concept of a GlukoCare programme that keeps glucagon kits at public points
// like an AED (school lodge, pharmacies, railway station, shopping centre, sports hall) on the fictional district
// schematic. The visitor picks where someone collapsed (or taps the map) and at what hour; the page names the nearest
// kit that is in date, open at that hour and not flagged by its thermometer, one more as a fallback, and why closer
// points were skipped. The logic is lib/rescue.mjs (cityGlucagonView), copied into the page as source so the page needs
// no server and works the same on GitHub Pages. No GPS, no doses, no instruction to give the drug: 112 first, and the
// person at the scene decides. Fictional data only; nothing is sent or kept.

import {SUPPLY_WARN_DAYS,SUPPLY_STATUS_TEXT,supplyStatus,PUBLIC_POINTS,CITY_SPOTS,CITY_TIMES,CITY_SOURCES,CITY_SCALE,isOpen,cityGlucagonView} from "./rescue.mjs";
import {DISTRICT} from "./district.mjs";
import {mapArt,MAP_ART_CSS} from "./map-art.mjs";
import {siteNav,NAV_WORKER,SITE_NAV_CSS} from "./site-nav.mjs";

/** Marks the page's own script, so the static build can find it. */
export const CITY_SCRIPT_MARK = "<script>\n/* city-glucagon */";

const esc = (/** @type {string} */ s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// The functions travel as their own source: the page computes exactly what the module computes (tests/city.mjs checks).
const LOGIC = [
  "var DAY=86400000,SUPPLY_WARN_DAYS=" + SUPPLY_WARN_DAYS + ";",
  "var SUPPLY_STATUS_TEXT=" + JSON.stringify(SUPPLY_STATUS_TEXT) + ";",
  "var CITY_SCALE=" + JSON.stringify(CITY_SCALE) + ";",
  "var PUBLIC_POINTS=" + JSON.stringify(PUBLIC_POINTS) + ";",
  "var CITY_SPOTS=" + JSON.stringify(CITY_SPOTS) + ";",
  "var CITY_TIMES=" + JSON.stringify(CITY_TIMES) + ";",
  "var CITY_SOURCES=" + JSON.stringify(CITY_SOURCES) + ";",
  "var isoDay=function(ms){return new Date(ms).toISOString().slice(0,10);};",
  "var hhmm=function(h){return Math.floor(h)+\":\"+String(Math.round((h%1)*60)).padStart(2,\"0\");};",
  supplyStatus.toString(), isOpen.toString(), cityGlucagonView.toString(),
].join("\n");
if (/<\/script|<!--/i.test(LOGIC)) throw new Error("city-glucagon: logic must not contain </script or <!--");

const KIND_TEXT = { school: "szkoła", pharmacy: "apteka", station: "dworzec", mall: "centrum handlowe", sport: "hala sportowa" };

export const CITY_PAGE = `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare • Glukagon w mieście</title>
<style>
${SITE_NAV_CSS}
${MAP_ART_CSS}
:root{color-scheme:dark;--bg:#05070f;--card:#0d1324;--edge:#1d2742;--text:#eef1fa;--muted:#9aa5c4;--ok:#34d399;--soon:#fbbf24;--bad:#fb7185;--off:#6b7593;--blue:#4d8dff}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:radial-gradient(ellipse at 80% -10%,#1e3a8a44,transparent 55%),var(--bg);color:var(--text);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1180px;margin:0 auto;padding:18px 16px 40px}
h1{margin:0;font-size:clamp(1.6rem,4vw,2.3rem);letter-spacing:-.03em}
h2{margin:0 0 8px;font-size:1.05rem}
.lead{color:var(--muted);margin:6px 0 14px;max-width:46em}
.tag{display:inline-block;font-size:.75rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fde68a;border:1px solid #fde68a55;border-radius:999px;padding:2px 9px;margin-bottom:8px}
.grid{display:grid;gap:14px;grid-template-columns:minmax(0,1fr);align-items:start}
@media(min-width:900px){.grid{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)}}
.card{background:var(--card);border:1px solid var(--edge);border-radius:18px;padding:14px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.chips button{font:inherit;font-size:.875rem;color:var(--text);background:#141c33;border:1px solid var(--edge);border-radius:999px;padding:7px 12px;min-height:36px;cursor:pointer}
.chips button[aria-pressed="true"]{background:var(--blue);border-color:var(--blue);color:#fff;font-weight:650}
.chips button:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
.lbl{font-size:.8rem;color:var(--muted);margin:2px 0 6px;font-weight:600}
svg.map{width:100%;height:auto;display:block;border-radius:12px;background:#0a1126;cursor:crosshair;touch-action:manipulation}
.pt rect{stroke-width:2}.pt text{font:800 18px system-ui,sans-serif;text-anchor:middle}
.pt[data-s="use"] rect{fill:#064e3b;stroke:var(--ok)}.pt[data-s="use"] text{fill:#a7f3d0}
.pt[data-s="near"] rect{fill:#10b981;stroke:#d1fae5}.pt[data-s="near"] text{fill:#022c22}
.pt[data-s="closed"] rect{fill:#1a2036;stroke:var(--off)}.pt[data-s="closed"] text{fill:var(--off)}
.pt[data-s="expired"] rect{fill:#4c0519;stroke:var(--bad)}.pt[data-s="expired"] text{fill:#fecdd3}
.pt[data-s="hot"] rect{fill:#451a03;stroke:var(--soon)}.pt[data-s="hot"] text{fill:#fde68a}
.pt .nm{font:650 17px system-ui,sans-serif;fill:#e3e8f7;text-anchor:start;paint-order:stroke;stroke:#05070f;stroke-width:4px;stroke-linejoin:round}.pt[data-s="near"] .nm{fill:#6ee7b7}
.me circle{fill:var(--bad);stroke:#fff;stroke-width:2}.me .ring{fill:none;stroke:var(--bad);stroke-width:2;opacity:.6}
.mapwrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:12px}.hint{display:none;color:var(--muted);font-size:.8rem;margin:4px 0 0}
@media(max-width:640px){.mapwrap svg.map{width:720px;max-width:none}.hint{display:block}}
.go{stroke:var(--ok);stroke-width:3;stroke-dasharray:7 6;fill:none}
.legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:.8rem;color:var(--muted);margin-top:8px}.legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px;border:1.5px solid}
.big{font-size:1.25rem;font-weight:700;margin:2px 0}.big.ok{color:var(--ok)}.big.none{color:var(--soon)}
.sub{color:var(--muted);font-size:.9rem}
ol.steps{margin:10px 0 0;padding-left:1.3em}ol.steps li{margin:4px 0}
ul.plain{list-style:none;margin:6px 0 0;padding:0}ul.plain li{padding:6px 0;border-top:1px solid var(--edge);font-size:.9rem}
table{width:100%;border-collapse:collapse;font-size:.875rem}th,td{text-align:left;padding:7px 6px;border-top:1px solid var(--edge);vertical-align:top}th{color:var(--muted);font-weight:600;border-top:0}
.st{font-weight:650}.st.ok{color:var(--ok)}.st.soon{color:var(--soon)}.st.expired{color:var(--bad)}.st.off{color:var(--off)}
.wide{grid-column:1/-1}.scroll{overflow-x:auto}
@media(max-width:640px){th:nth-child(2),td:nth-child(2),th:nth-child(5),td:nth-child(5){display:none}main{padding:14px 10px 30px}}
.note{color:var(--muted);font-size:.85rem;margin-top:10px}
a{color:#93c5fd}
footer{color:var(--muted);font-size:.8rem;margin-top:18px;max-width:60em}
</style></head><body>
${siteNav(NAV_WORKER, "city")}
<main>
<span class="tag">Koncepcja · dane fikcyjne</span>
<h1>Glukagon w mieście</h1>
<p class="lead">Program GlukoCare: zestawy z glukagonem w miejscach publicznych, jak defibrylatory AED. Wybierz, gdzie ktoś zasłabł i o której. System wskaże najbliższy zestaw, który jest ważny, dostępny o tej porze i dobrze przechowywany. Najpierw 112; decyzję podejmuje człowiek na miejscu.</p>
<div class="grid">
<section class="card" aria-label="Mapa">
<p class="lbl">Gdzie ktoś zasłabł (albo dotknij mapy)</p>
<div class="chips" id="spots">${CITY_SPOTS.map(s => '<button type="button" data-spot="' + s.id + '" aria-pressed="false">' + esc(s.name) + "</button>").join("")}</div>
<p class="lbl">Kiedy</p>
<div class="chips" id="times">${CITY_TIMES.map(t => '<button type="button" data-time="' + t.id + '" aria-pressed="false">' + esc(t.name) + "</button>").join("")}</div>
<div class="mapwrap" id="mapWrap"><svg class="map" id="map" viewBox="0 0 1000 620" role="img" aria-label="Schemat dzielnicy z punktami glukagonu">${mapArt(DISTRICT)}<g id="layer"></g></svg></div><p class="hint">Na telefonie przesuń mapę palcem w bok.</p>
<div class="legend"><span><i style="background:#10b981;border-color:#d1fae5"></i>wskazany</span><span><i style="background:#064e3b;border-color:#34d399"></i>dostępny</span><span><i style="background:#1a2036;border-color:#6b7593"></i>zamknięty o tej porze</span><span><i style="background:#4c0519;border-color:#fb7185"></i>przeterminowany</span><span><i style="background:#451a03;border-color:#fbbf24"></i>szafka przegrzana</span></div>
<p class="note">${esc(DISTRICT.note)} Odległości to szacunek po linii prostej (1 jednostka schematu ≈ ${CITY_SCALE.metresPerUnit} m, marsz ${CITY_SCALE.walkMetresPerMin} m/min), nie trasa.</p>
</section>
<section class="card" aria-live="polite" aria-label="Wskazanie">
<h2>Alarm: <span id="where">–</span></h2>
<p class="big" id="best">–</p><p class="sub" id="bestSub"></p>
<p class="sub" id="fallback"></p>
<p class="sub">Dla porównania: karetka w mieście powyżej 10 tys. mieszkańców dojeżdża w medianie do 8 min, maksymalnie do 15 min (art. 24 ustawy o PRM). Punkt nie zastępuje wezwania.</p>
<ol class="steps" id="steps"></ol>
<h2 style="margin-top:14px">Bliżej, ale nie wskazany</h2>
<ul class="plain" id="skipped"></ul>
</section>
<section class="card wide" aria-label="Punkty programu">
<h2>Punkty programu</h2>
<div class="scroll"><table><thead><tr><th>Punkt</th><th>Rodzaj</th><th>Godziny</th><th>Termin ważności</th><th>Przegląd</th><th>Teraz</th></tr></thead><tbody id="rows"></tbody></table></div>
</section>
<section class="card" aria-label="Serwis">
<h2>Serwis programu: do zrobienia</h2>
<ul class="plain" id="service"></ul>
<p class="note">Przeterminowany, zamknięty albo przegrzany zestaw nigdy nie jest wskazywany. Termin „kończy się” liczony ${SUPPLY_WARN_DAYS} dni przed datą (parametr demo).</p>
</section>
<section class="card" aria-label="Źródła">
<h2>Na czym to się opiera</h2>
<ul class="plain">${CITY_SOURCES.map(s => "<li><b>" + (s.url ? '<a href="' + esc(s.url) + '" rel="noopener noreferrer" target="_blank">' + esc(s.title) + "</a>" : esc(s.title)) + "</b><br>" + esc(s.says) + ' <span class="sub">Sprawdzono ' + s.checked + ".</span></li>").join("")}</ul>
<p class="note">Nie znaleźliśmy w Polsce programu publicznych punktów z glukagonem. Glukagon jest lekiem na receptę: kto może go kupić do punktu publicznego i na czyje zlecenie, to pytanie prawne, którego ten prototyp nie rozstrzyga.</p>
</section>
</div>
<footer>Symulacja na danych fikcyjnych. Bez GPS, bez dawek, bez wysyłania czegokolwiek. Wskazanie punktu nie jest poleceniem podania leku; zespół ratownictwa wysyła dyspozytor 112, poza systemem.</footer>
</main>
${CITY_SCRIPT_MARK}
${LOGIC}
(function(){
var KIND=${JSON.stringify(KIND_TEXT)};
var $=function(id){return document.getElementById(id);};
var NS="http://www.w3.org/2000/svg";
function el(tag,attrs,text){var n=document.createElementNS(NS,tag);for(var k in attrs)n.setAttribute(k,attrs[k]);if(text!=null)n.textContent=text;return n;}
function li(text){var n=document.createElement("li");n.textContent=text;return n;}
var state={spot:CITY_SPOTS[1],time:CITY_TIMES[1]};
var q=new URL(location.href).searchParams;
CITY_SPOTS.forEach(function(s){if(q.get("miejsce")===s.id)state.spot=s;});
CITY_TIMES.forEach(function(t){if(q.get("pora")===t.id)state.time=t;});
function press(box,attr,id){Array.prototype.forEach.call($(box).querySelectorAll("button"),function(b){b.setAttribute("aria-pressed",String(b.getAttribute(attr)===id));});}
function render(){
  var v=cityGlucagonView(Date.now(),state.spot,state.time.hour);
  press("spots","data-spot",state.spot.id);press("times","data-time",state.time.id);
  $("where").textContent=state.spot.name+", "+state.time.name;
  var n=v.nearest;
  $("best").textContent=n?"Najbliższy zestaw: "+n.name:"Brak dostępnego zestawu w pobliżu";
  $("best").className="big "+(n?"ok":"none");
  $("bestSub").textContent=n?"ok. "+n.metres+" m, "+n.walkMin+" min pieszo w jedną stronę · "+n.keeper+" · ważny do "+n.expires:"o tej porze wszystkie punkty są zamknięte, przeterminowane albo czekają na sprawdzenie";
  $("fallback").textContent=v.fallback?"Gdyby tam nie było zestawu: "+v.fallback.name+", ok. "+v.fallback.walkMin+" min.":"";
  var st=$("steps");st.textContent="";v.steps.forEach(function(s){st.append(li(s));});
  var sk=$("skipped");sk.textContent="";
  if(!v.skipped.length)sk.append(li(n?"Brak: wskazany punkt jest najbliższy.":"–"));
  v.skipped.forEach(function(i){sk.append(li(i.name+" ("+i.metres+" m): "+i.why+"."));});
  var rows=$("rows");rows.textContent="";
  v.items.forEach(function(i){var tr=document.createElement("tr");
    var now=i.usable?["dostępny","ok"]:i.status==="expired"?["przeterminowany","expired"]:!i.open?["zamknięty","off"]:["do sprawdzenia","soon"];
    [[i.name],[KIND[i.kind]||i.kind],[i.hours],[i.expires+" · "+i.statusText,"st "+i.status],[i.checkedDaysAgo+" dni temu"],[now[0],"st "+now[1]]].forEach(function(c){var td=document.createElement("td");td.textContent=c[0];if(c[1])td.className=c[1];tr.append(td);});
    rows.append(tr);});
  var sv=$("service");sv.textContent="";
  if(!v.service.length)sv.append(li("Wszystkie zestawy ważne i sprawdzone."));
  v.service.forEach(function(s){sv.append(li(s));});
  var L=$("layer");L.textContent="";
  if(n)L.append(el("line",{class:"go",x1:state.spot.x,y1:state.spot.y,x2:n.x,y2:n.y}));
  v.items.forEach(function(i){
    var s=n&&i.id===n.id?"near":i.usable?"use":i.status==="expired"?"expired":!i.open?"closed":"hot";
    var g=el("g",{class:"pt","data-s":s,"data-id":i.id,transform:"translate("+i.x+" "+i.y+")"});
    g.append(el("title",{},i.name+": "+i.why),el("rect",{x:-21,y:-16,width:42,height:32,rx:9}),el("text",{y:6},s==="expired"?"G✕":"G"),el("text",{class:"nm",x:26,y:6},i.name.split(":")[0].split(" (")[0]));
    L.append(g);});
  var me=el("g",{class:"me",transform:"translate("+state.spot.x+" "+state.spot.y+")"});
  me.append(el("circle",{class:"ring",r:24}),el("circle",{r:11}));L.append(me);
  var wrap=$("mapWrap");if(wrap&&wrap.scrollWidth>wrap.clientWidth+2){var cx=n?(state.spot.x+n.x)/2+60:state.spot.x;var sx=wrap.scrollWidth*cx/1000-wrap.clientWidth/2;wrap.scrollLeft=Math.max(0,sx);}
}
$("spots").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;CITY_SPOTS.forEach(function(s){if(s.id===b.dataset.spot)state.spot=s;});render();});
$("times").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;CITY_TIMES.forEach(function(t){if(t.id===b.dataset.time)state.time=t;});render();});
$("map").addEventListener("click",function(e){var svg=$("map"),r=svg.getBoundingClientRect();if(!r.width)return;
  var x=Math.round((e.clientX-r.left)/r.width*1000),y=Math.round((e.clientY-r.top)/r.height*620);
  state.spot={id:"punkt",name:"Wybrane miejsce na schemacie",x:Math.max(10,Math.min(990,x)),y:Math.max(10,Math.min(610,y))};render();});
render();
})();
</script>
</body></html>`;
