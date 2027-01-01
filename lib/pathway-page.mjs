// The page /sciezka: "Ścieżka postępowania krok po kroku". The visitor picks a whole variant (from the first minute to the
// end) and steps through it, or starts from the beginning and decides at every step; at any step another choice can be
// taken, so a variant becomes the start of a new branch. Each step shows who acts, what to do, how long it takes in real
// life, the running time since the event, the sources, and the choices: those a finding rules out stay visible but blocked,
// with the reason. The logic is lib/pathway.mjs, copied into the page as source, so the page needs no server and works the
// same on GitHub Pages. Educational demo, not medical advice; no dose, nothing sent or kept.

import {DISCLAIMER,PHASES,ROLES,DISPOSITIONS,DISPOSITION_ORDER,ENDINGS,SOURCES,REAL,FLAGS,TREES,PATHS,PATHWAY_AS_OF,choicesAt,walk,fmtRange} from "./pathway.mjs";
import {siteNav,NAV_WORKER,SITE_NAV_CSS} from "./site-nav.mjs";

/** Marks the page's own script, so tests and the static build can find it. */
export const PATHWAY_SCRIPT_MARK = "<script>\n/* pathway */";

const esc = (/** @type {string} */ s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const LOGIC = [
  "var PHASES=" + JSON.stringify(PHASES) + ";",
  "var ROLES=" + JSON.stringify(ROLES) + ";",
  "var DISPOSITIONS=" + JSON.stringify(DISPOSITIONS) + ";",
  "var DISPOSITION_ORDER=" + JSON.stringify(DISPOSITION_ORDER) + ";",
  "var ENDINGS=" + JSON.stringify(ENDINGS) + ";",
  "var SOURCES=" + JSON.stringify(SOURCES) + ";",
  "var REAL=" + JSON.stringify(REAL) + ";",
  "var FLAGS=" + JSON.stringify(FLAGS) + ";",
  "var TREES=" + JSON.stringify(TREES) + ";",
  "var PATHS=" + JSON.stringify(PATHS) + ";",
  choicesAt.toString(), walk.toString(), fmtRange.toString(),
].join("\n");
if (/<\/script|<!--/i.test(LOGIC)) throw new Error("pathway: logic must not contain </script or <!--");

const CERT = { PT: "przeczytane w pełnym tekście", S: "przeczytane częściowo", M: "nieprzeczytane, z wiedzy ogólnej" };

export const PATHWAY_PAGE = `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare • Ścieżka postępowania krok po kroku</title>
<style>
${SITE_NAV_CSS}
:root{color-scheme:dark;--bg:#05070f;--card:#0d1324;--edge:#1d2742;--text:#eef1fa;--muted:#9aa5c4;--ok:#34d399;--soon:#fbbf24;--bad:#fb7185;--off:#6b7593;--blue:#4d8dff;--violet:#a78bfa}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:radial-gradient(ellipse at 80% -10%,#1e3a8a44,transparent 55%),var(--bg);color:var(--text);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1180px;margin:0 auto;padding:14px 16px 40px}
h1{margin:0;font-size:clamp(1.35rem,4vw,2rem);letter-spacing:-.03em}
h2{margin:0 0 8px;font-size:1.05rem}h3{margin:12px 0 6px;font-size:.95rem}
.tag{display:inline-block;font-size:.72rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fde68a;border:1px solid #fde68a55;border-radius:999px;padding:2px 9px;margin-bottom:6px}
.warn{margin:8px 0 10px;padding:8px 11px;border:1px solid #fbbf2466;background:#451a0333;border-radius:12px;color:#fde68a;font-size:.82rem;max-width:70em}
.ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}
.seg{display:inline-flex;background:#0a1126;border:1px solid var(--edge);border-radius:999px;padding:3px}
.seg button{font:inherit;font-size:.85rem;color:var(--muted);background:none;border:0;border-radius:999px;padding:7px 12px;min-height:36px;cursor:pointer}
.seg button[aria-pressed="true"]{background:var(--blue);color:#fff;font-weight:650}
select{font:inherit;font-size:.9rem;color:var(--text);background:#141c33;border:1px solid var(--edge);border-radius:12px;padding:8px 10px;min-height:40px;max-width:100%;flex:1 1 280px}
button:focus-visible,select:focus-visible,a:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
.status{position:sticky;top:48px;z-index:20;display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;padding:8px 12px;margin:0 0 12px;border-radius:12px;background:rgba(13,19,36,.94);border:1px solid var(--edge);font-size:.85rem;color:var(--muted);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.status b{color:var(--text)}.status .own b{color:var(--ok)}
.grid{display:grid;gap:14px;grid-template-columns:minmax(0,1fr);align-items:start}
@media(min-width:900px){.grid{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr)}}
.card{background:var(--card);border:1px solid var(--edge);border-radius:18px;padding:14px;scroll-margin-top:110px}
.wide{grid-column:1/-1}
.phase{display:inline-block;font-size:.75rem;font-weight:700;color:#c7d2fe;background:#1e1b4b;border:1px solid #4338ca;border-radius:999px;padding:2px 9px}
.who{color:var(--muted);font-size:.85rem;margin:6px 0 2px}
.step h2{font-size:1.22rem;margin:4px 0 6px}
.times{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.85rem;color:var(--muted);margin:4px 0 8px}.times b{color:var(--text)}
ul.do{margin:6px 0 8px;padding-left:1.2em}ul.do li{margin:3px 0}
.note{color:var(--muted);font-size:.85rem;margin:6px 0}
.srcs{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0}.srcs a,.srcs span{font-size:.75rem;color:#93c5fd;border:1px solid #1d4ed8;border-radius:999px;padding:1px 8px;text-decoration:none;display:inline-flex;align-items:center;min-height:28px}.srcs span.none{color:var(--off);border-color:var(--off)}
.golink{display:inline-block;margin:4px 0;font-weight:650}
.q{margin:12px 0 4px;font-size:.8rem;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}
.choices{display:grid;gap:8px}
.choice{font:inherit;text-align:left;color:var(--text);background:#13203d;border:1px solid #2b4b8a;border-radius:14px;padding:10px 12px;min-height:44px;cursor:pointer}
.choice:hover{border-color:var(--blue)}.choice[data-back="1"]{border-color:var(--violet);background:#1e1638}
.choice .t{display:block;font-size:.78rem;color:var(--muted);margin-top:2px}
.choice[disabled]{cursor:not-allowed;background:#1a1218;border-color:#7f1d1d;color:#fca5a5}.choice[disabled] .t{color:#fca5a5}
.choice[aria-current="true"]{outline:2px solid var(--ok)}
.nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.btn{font:inherit;font-size:.875rem;color:var(--text);background:#141c33;border:1px solid var(--edge);border-radius:999px;padding:7px 14px;min-height:40px;cursor:pointer}
.btn.main{background:var(--blue);border-color:var(--blue);color:#fff;font-weight:650}.btn[disabled]{opacity:.45;cursor:default}
ol.run{margin:0;padding:0;list-style:none}
ol.run li{display:grid;grid-template-columns:5.6em 1fr;gap:8px;padding:7px 0;border-top:1px solid var(--edge);font-size:.875rem}
ol.run li .at{color:var(--muted);font-variant-numeric:tabular-nums;font-size:.8rem}
ol.run li.cur{background:#0f2a1f;border-radius:8px}
ol.run li.ho{background:#0b2233;border-radius:8px}ol.run li.ho span:last-child{color:#7dd3fc;font-weight:650}
ol.run li .ch{color:var(--muted);display:block}ol.run li .bk{color:var(--violet);font-weight:650}
.marks{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.marks span{font-size:.8rem;background:#0b2a3a;border:1px solid #155e75;border-radius:10px;padding:4px 8px}
.end{margin-top:10px;padding:12px;border-radius:14px;border:1px solid var(--ok);background:#052e1f}.end.open{border-color:var(--soon);background:#3a2504}
.end b{display:block;font-size:1.05rem}
.err{color:var(--bad);font-weight:650}
details.map>summary{cursor:pointer;font-weight:700;font-size:1.05rem}
.tree{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-top:10px}
.tree .col h3{margin:0 0 6px;font-size:.8rem;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}
.tree .n{display:block;font-size:.8rem;padding:6px 8px;margin:0 0 6px;border-radius:10px;border:1px solid var(--edge);background:#0a1126;color:var(--muted)}
.tree .n b{display:block;color:#cbd5e1;font-weight:600}
.tree .n i{display:block;font-style:normal;font-size:.74rem;padding-left:.8em;text-indent:-.8em}
.tree .n i[data-took="1"]{color:var(--ok)}.tree .n i[data-back="1"]{color:var(--violet)}
.tree .n[data-s="seen"]{border-color:#065f46}.tree .n[data-s="cur"]{border-color:#fff;background:#06392b}.tree .n[data-s="cur"] b{color:#fff}
ul.plain{list-style:none;margin:6px 0 0;padding:0}ul.plain li{padding:7px 0;border-top:1px solid var(--edge);font-size:.875rem}
.sub{color:var(--muted);font-size:.85rem}
a{color:#93c5fd}
footer{color:var(--muted);font-size:.8rem;margin-top:18px;max-width:60em}
@media(max-width:640px){main{padding:10px 10px 30px}.status{top:48px;font-size:.8rem}}
</style></head><body>
${siteNav(NAV_WORKER, "path")}
<main>
<span class="tag">Prototyp · dane fikcyjne</span>
<h1>Ścieżka postępowania krok po kroku</h1>
<p class="warn" id="disclaimer"><b>Uwaga:</b> ${esc(DISCLAIMER)}</p>
<div class="ctl">
<span class="seg" id="scen" role="group" aria-label="Scenariusz">${Object.entries(TREES).map(([k, t]) => '<button type="button" data-scen="' + k + '" aria-pressed="false">' + esc(t.label) + "</button>").join("")}</span>
<label class="sub" for="pick" style="flex:0 0 auto">Wariant</label><select id="pick" aria-label="Wariant albo własna ścieżka"></select>
</div>
<div class="status" id="status" aria-live="polite"></div>
<div class="grid">
<section class="card step" id="stepCard" aria-label="Bieżący krok">
<span class="phase" id="phase">–</span>
<p class="who" id="who"></p>
<h2 id="title">–</h2>
<div class="times" id="times"></div>
<ul class="do" id="do"></ul>
<p class="note" id="note"></p>
<div id="go"></div>
<div class="srcs" id="srcs"></div>
<details id="realBox" hidden><summary class="sub">Z relacji rodziców: dlaczego ta gałąź istnieje</summary><ul class="plain" id="real"></ul></details>
<p class="q" id="qLabel">Co się dzieje dalej?</p>
<div class="choices" id="choices"></div>
<div id="endBox"></div>
<p class="err" id="err" role="alert"></p>
<div class="nav"><button type="button" class="btn" id="back">← Wstecz</button><button type="button" class="btn main" id="next">Dalej w wariancie →</button><button type="button" class="btn" id="restart">Od początku</button></div>
</section>
<section class="card" aria-label="Przebieg">
<h2>Przebieg, czasy i przejęcia</h2>
<div class="marks" id="marks"></div>
<ol class="run" id="run"></ol>
<p class="note">Czasy od zdarzenia, w rzeczywistości. Dojazd ZRM (ustawa o PRM) i czasy SOR według kategorii pilności mają źródło; pozostałe to szacunek demo. Prowadzenie sprawy przechodzi dopiero, gdy następny zespół potwierdzi przyjęcie.</p>
</section>
<section class="card wide" aria-label="Mapa decyzji">
<details class="map" id="mapBox" open><summary>Mapa decyzji: wszystkie kroki i dokąd prowadzą</summary>
<p class="sub">Zielone: przebyta droga. Białe obramowanie: krok, w którym jesteś. Fioletowe: powrót do wcześniejszego kroku.</p>
<div class="tree" id="tree"></div></details>
</section>
<section class="card wide" aria-label="Źródła">
<h2>Na czym to się opiera</h2>
<ul class="plain">${Object.entries(SOURCES).map(([, s]) => "<li><b>" + (s.url ? '<a href="' + esc(s.url) + '" rel="noopener noreferrer" target="_blank">' + esc(s.title) + "</a>" : esc(s.title)) + "</b><br>" + esc(s.says) + ' <span class="sub">' + CERT[/** @type {keyof typeof CERT} */ (s.certainty)] + ", sprawdzono " + s.checked + ".</span></li>").join("")}</ul>
<h3>Z relacji rodziców i pacjentów (nie są dowodem naukowym)</h3>
<ul class="plain">${Object.values(REAL).map(r => '<li><a href="' + esc(r.url) + '" rel="noopener noreferrer" target="_blank">' + esc(r.title) + "</a><br>" + esc(r.says) + "</li>").join("")}</ul>
<h3>Czego nie sprawdzono</h3>
<ul class="plain"><li>Pełnego tekstu zaleceń PTD nie czytaliśmy. Rozdziały „Interny” Medycyny Praktycznej (hipoglikemia, kwasica ketonowa, stan hiperosmolalny, aktualizacja 2026, oparte na PTD 2026) opisują dorosłych; u dzieci pierwszeństwo mają ISPAD i ISPED, a różnice są zaznaczone przy krokach.</li><li>Z wytycznych ERC 2025 przeczytaliśmy rozdział BLS, strony 1–16 rozdziału „Pierwsza pomoc” oraz kluczowe informacje i algorytmy EPALS. Pełnego rozdziału o resuscytacji dzieci w polskim wydaniu jeszcze nie ma. Rozdziału ISPAD 2022 o dniu choroby nie czytaliśmy: system nie podaje progów ketonów, ilości węglowodanów ani techniki resuscytacji dziecka.</li><li>Kryteria pozostawienia dziecka na miejscu przez ZRM nie są zwalidowane; pochodzą z protokołów dla dorosłych.</li><li>Kolejność przekazania pacjenta między zespołami, czasy obserwacji na SOR, oczekiwania na miejsce i pobytu na oddziale to model i szacunek demo.</li></ul>
<p class="note">Stan ścieżki: ${PATHWAY_AS_OF}.</p>
</section>
</div>
<footer>Symulacja na danych fikcyjnych. Bez dawek, bez zleceń, bez GPS i bez wysyłania czegokolwiek. Decyzje podejmują ludzie: osoba na miejscu, dyspozytor 112, kierownik zespołu ZRM i lekarz.</footer>
</main>
${PATHWAY_SCRIPT_MARK}
${LOGIC}
(function(){
var $=function(id){return document.getElementById(id);};
function mk(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
var q=new URL(location.href).searchParams;
var pages=String(location.pathname||"").slice(-5)===".html";
var state={scen:"hypo",start:TREES.hypo.starts[0],keys:[],pos:0,path:null};
function pathById(id){for(var i=0;i<PATHS.length;i++)if(PATHS[i].id===id)return PATHS[i];return null;}
function load(p){state.scen=p.scenario;state.start=p.start;state.keys=p.keys.slice();state.pos=0;state.path=p.id;}
var first=pathById(q.get("wariant")||"");
if(first)load(first);else if(q.get("scenariusz")==="dka"){state.scen="dka";state.start=TREES.dka.starts[0];}
if(q.get("krok")==="koniec"&&first)state.pos=first.keys.length;
var narrow=window.matchMedia&&matchMedia("(max-width:640px)").matches;if(narrow)$("mapBox").open=false;
function srcChips(box,ids){box.textContent="";if(!ids||!ids.length){box.append(mk("span","none","brak źródła w rejestrze: logika demo"));return;}
  ids.forEach(function(id){var s=SOURCES[id];if(!s)return;var a;if(s.url){a=mk("a",null,s.title.split(":")[0].split(" (")[0]);a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";}else a=mk("span",null,s.title.split(":")[0].split(" (")[0]);a.title=s.says;box.append(a);});}
function fillPick(){var sel=$("pick");sel.textContent="";var tree=TREES[state.scen];
  var g1=mk("optgroup");g1.label="Gotowe warianty od początku do końca";
  PATHS.filter(function(p){return p.scenario===state.scen;}).forEach(function(p){var full=walk(tree,p.start,p.keys,FLAGS,DISPOSITION_ORDER);
    var o=mk("option",null,p.label+" — "+(full.disp?DISPOSITIONS[full.disp].toLowerCase():"")+(full.end==="open"?", sprawa otwarta":""));o.value="p:"+p.id;g1.append(o);});
  var g2=mk("optgroup");g2.label="Decyduj sam od początku";
  tree.starts.forEach(function(id){var o=mk("option",null,"Własna ścieżka: "+tree.steps[id].title);o.value="s:"+id;g2.append(o);});
  var g3=mk("optgroup");g3.label="Twoja gałąź";var o3=mk("option",null,"Twoja gałąź (zmieniony wybór)");o3.value="own";g3.append(o3);
  sel.append(g1,g2,g3);}
function render(){
  var tree=TREES[state.scen];
  var w=walk(tree,state.start,state.keys.slice(0,state.pos),FLAGS,DISPOSITION_ORDER);
  var cur=tree.steps[w.at];
  Array.prototype.forEach.call($("scen").querySelectorAll("button"),function(b){b.setAttribute("aria-pressed",String(b.dataset.scen===state.scen));});
  if(!$("pick").options.length||$("pick").dataset.scen!==state.scen){fillPick();$("pick").dataset.scen=state.scen;}
  $("pick").value=state.path?"p:"+state.path:state.keys.length?"own":"s:"+state.start;
  var ph=PHASES.filter(function(p){return p.id===cur.phase;})[0];
  $("phase").textContent=(ph?ph.label:cur.phase)+" · krok "+w.steps.length;
  $("who").textContent="Kto działa: "+ROLES[cur.who];
  $("title").textContent=cur.title;
  var last=w.steps[w.steps.length-1];
  var since=last.from?fmtRange(last.from)||"0 min":"czas nieznany";
  var help=null;w.marks.forEach(function(m){if(!help&&(m.label==="ZRM przy pacjencie"||m.label==="SOR: segregacja i badania"))help=m;});
  var st=$("status");st.textContent="";
  var s1=mk("span","own","Prowadzi: ");s1.append(mk("b",null,w.owner||"–"));
  var s2=mk("span",null,"Od zdarzenia: ");s2.append(mk("b",null,since));
  var s3=mk("span",null,"Pomoc medyczna przy pacjencie: ");s3.append(mk("b",null,help?(help.at?fmtRange(help.at)||"0 min":"czas nieznany"):"jeszcze nie"));
  st.append(s1,s2,s3);
  var tm=$("times");tm.textContent="";
  var t1=mk("span",null,"Ten krok trwa: ");t1.append(mk("b",null,cur.dur?fmtRange(cur.dur):"zależy od wyboru"));tm.append(t1);
  var d=$("do");d.textContent="";cur.do.forEach(function(x){d.append(mk("li",null,x));});
  $("note").textContent=cur.note||"";
  var go=$("go");go.textContent="";if(cur.link==="glukagon"){var a=mk("a","golink","Otwórz mapę „Glukagon w mieście” →");a.href=pages?"glukagon.html":"/glukagon";go.append(a);}
  srcChips($("srcs"),cur.src);
  var rl=$("real");rl.textContent="";(cur.real||[]).forEach(function(id){var r=REAL[id];var li=mk("li");var a=mk("a",null,r.title);a.href=r.url;a.target="_blank";a.rel="noopener noreferrer";li.append(a,mk("br"),document.createTextNode(r.says));rl.append(li);});
  $("realBox").hidden=!(cur.real&&cur.real.length);
  var cb=$("choices");cb.textContent="";
  var nextKey=state.keys[state.pos];
  choicesAt(tree,w.at,w.flags,FLAGS).forEach(function(c){
    var b=mk("button","choice",(c.back?"↩ ":"")+c.label);b.type="button";b.dataset.k=c.k;if(c.back)b.dataset.back="1";
    var extra=[];if(c.time!==undefined)extra.push((c.time===null?"czas nieznany":"+"+fmtRange(c.time))+(c.timeNote?": "+c.timeNote:""));
    if(c.blocked){b.disabled=true;extra.unshift("Niemożliwe: "+c.reasons.map(function(r){return r.text+(r.src.length?"":" (logika demo)");}).join("; "));}
    if(extra.length)b.append(mk("span","t",extra.join(" · ")));
    if(nextKey===c.k)b.setAttribute("aria-current","true");
    cb.append(b);});
  $("qLabel").hidden=!!cur.end;
  var eb=$("endBox");eb.textContent="";
  if(w.end){var e=mk("div","end"+(w.end==="open"?" open":""));e.append(mk("b",null,(w.disp?DISPOSITIONS[w.disp]+" · ":"")+ENDINGS[w.end]),mk("span",null,"Łącznie od zdarzenia: "+(w.unknown?"co najmniej ":"")+fmtRange(w.total)+" · przejęcia: "+w.handovers.length+(w.returns?" · powroty: "+w.returns:"")));eb.append(e);}
  $("err").textContent=w.error||"";
  $("back").disabled=state.pos===0;
  $("next").disabled=!(state.path&&state.pos<state.keys.length);
  $("next").hidden=!state.path;
  var mb=$("marks");mb.textContent="";w.marks.forEach(function(m){mb.append(mk("span",null,m.label+": "+(m.at?fmtRange(m.at)||"0 min":"?")));});
  var run=$("run");run.textContent="";var prevOwner=null;
  w.steps.forEach(function(s,i){var stp=tree.steps[s.id];
    if(s.owner&&prevOwner&&s.owner!==prevOwner){var ho=mk("li","ho");ho.append(mk("span","at",s.from?fmtRange(s.from)||"0 min":"?"),mk("span",null,"Przejęcie: "+prevOwner+" → "+s.owner+" (potwierdzone)"));run.append(ho);}
    prevOwner=s.owner;
    var li=mk("li",i===w.steps.length-1?"cur":"");
    li.append(mk("span","at",s.from?fmtRange(s.from)||"0 min":"?"));var body=mk("span");
    if(s.back)body.append(mk("span","bk","↩ powrót: "));body.append(document.createTextNode(stp.title));
    if(s.choice)body.append(mk("span","ch","→ "+s.choice.label));li.append(body);run.append(li);});
  var tr=$("tree");tr.textContent="";var seen={},took={};w.steps.forEach(function(s){seen[s.id]=1;if(s.choice)took[s.id+">"+s.choice.k]=1;});
  PHASES.forEach(function(p){var col=mk("div","col");col.append(mk("h3",null,p.label));var any=false;
    Object.keys(tree.steps).forEach(function(id){var stp=tree.steps[id];if(stp.phase!==p.id)return;any=true;
      var n=mk("div","n");n.dataset.s=id===w.at?"cur":seen[id]?"seen":"";n.append(mk("b",null,stp.title));
      stp.choices.forEach(function(c){var i=mk("i",null,"→ "+c.label+(c.to===id?"":" ⟶ "+tree.steps[c.to].title));if(took[id+">"+c.k])i.dataset.took="1";if(c.back)i.dataset.back="1";n.append(i);});
      col.append(n);});
    if(any)tr.append(col);});
}
function show(){var c=$("stepCard");if(c.getBoundingClientRect().top<60&&c.scrollIntoView)c.scrollIntoView({block:"start",behavior:matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});}
$("scen").addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;state.scen=b.dataset.scen;state.start=TREES[state.scen].starts[0];state.keys=[];state.pos=0;state.path=null;render();});
$("pick").addEventListener("change",function(){var v=$("pick").value;if(v.slice(0,2)==="p:")load(pathById(v.slice(2)));else if(v.slice(0,2)==="s:"){state.start=v.slice(2);state.keys=[];state.pos=0;state.path=null;}render();});
$("choices").addEventListener("click",function(e){var b=e.target.closest("button");if(!b||b.disabled)return;
  if(state.keys[state.pos]!==b.dataset.k){state.keys=state.keys.slice(0,state.pos);state.keys.push(b.dataset.k);state.path=null;}
  state.pos++;render();show();});
$("back").addEventListener("click",function(){if(state.pos>0){state.pos--;render();show();}});
$("next").addEventListener("click",function(){if(state.pos<state.keys.length){state.pos++;render();show();}});
$("restart").addEventListener("click",function(){state.pos=0;render();show();});
render();
})();
</script>
</body></html>`;
