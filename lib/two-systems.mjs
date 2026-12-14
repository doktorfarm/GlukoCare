// The page /przychodnia-sor: two systems, one goal. The fictional clinic (view K) and the fictional emergency department
// (view E) each talk to the server on their own, with their own view header, so each column shows only what that system
// may see (the server decides, lib/care-loop.mjs and worker/index.js). The middle is the link between them: every packet
// is a real message of the case, drawn where its clock puts it (sent → delivered, or stopped and red when it failed).
// Nothing here is a recording: the autopilot presses the same buttons a person would, through the same API.
// ?system=przychodnia or ?system=sor shows one system, for two devices. Reduced motion: no moving packets.
// The script avoids backticks and dollar-brace so it can live in this template literal unchanged.

export const LOOP_SCRIPT_MARK = "<script>\n/* two-systems */";

export const TWO_SYSTEMS_PAGE = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare • Przychodnia i SOR</title>
<style>
:root{color-scheme:dark;--text:#ece9fb;--muted:#aca6cc;--edge:#a78bfa2e;--panel:#16132bcc;--k:#5eead4;--e:#fb7185;--ok:#86efac;--warn:#fde68a;--bad:#fca5a5;--accent:#a78bfa}
*{box-sizing:border-box}html{background:#0b0a18}
body{margin:0;min-height:100dvh;color:var(--text);font-family:system-ui,-apple-system,sans-serif;background:radial-gradient(ellipse at 12% -8%,#0f766e44,transparent 50%),radial-gradient(ellipse at 88% -8%,#be123c3d,transparent 50%),#0b0a18}
a{color:#c4b5fd}button{font:inherit;font-weight:720;border:0;border-radius:12px;padding:10px 14px;min-height:44px;cursor:pointer;background:#7c4ddb;color:#fff}
button.ghost{background:#ffffff12;color:var(--text);border:1px solid var(--edge)}button:disabled{opacity:.45;cursor:default}
button:focus-visible,a:focus-visible,summary:focus-visible,input:focus-visible{outline:3px solid #e879f9;outline-offset:2px}
header{padding:16px 18px 6px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline}
h1{margin:0;font-size:1.35rem;letter-spacing:-.02em}h1 b{background:linear-gradient(90deg,var(--k),var(--accent),var(--e));-webkit-background-clip:text;background-clip:text;color:transparent}
.tags{display:flex;flex-wrap:wrap;gap:6px}.tag{font-size:.75rem;padding:4px 9px;border-radius:999px;border:1px solid var(--edge);color:var(--muted)}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:6px 18px 10px}.bar .sep{flex:1}
.goal{margin:0 18px 12px;padding:12px 14px;border:1px solid var(--edge);border-radius:18px;background:var(--panel)}
.goal p{margin:0 0 10px;font-weight:700}.goal .who{float:right;font-size:.8125rem;color:var(--muted);font-weight:600}
.who b{padding:3px 9px;border-radius:999px;color:#0b0a18;transition:background .5s}.who b[data-o="K"]{background:var(--k)}.who b[data-o="E"]{background:var(--e)}
.ms{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;list-style:none;margin:0;padding:0;position:relative}
.ms li{font-size:.75rem;color:var(--muted);text-align:center;padding:26px 2px 0;position:relative;line-height:1.25}
.ms li::before{content:"";position:absolute;top:4px;left:50%;width:16px;height:16px;margin-left:-8px;border-radius:50%;border:2px solid #4c4672;background:#0b0a18;transition:all .5s}
.ms li[data-done="1"]{color:var(--text)}.ms li[data-done="1"]::before{background:var(--ok);border-color:var(--ok);box-shadow:0 0 14px var(--ok)}
.ms li:not(:last-child)::after{content:"";position:absolute;top:11px;left:calc(50% + 10px);right:calc(-50% + 10px);height:2px;background:#4c4672}
.ms li[data-done="1"]:not(:last-child)::after{background:linear-gradient(90deg,var(--ok),#4c4672)}
.grid{display:grid;gap:12px;padding:0 12px 12px;grid-template-columns:minmax(0,1fr)}
@media(min-width:1000px){.grid{grid-template-columns:minmax(0,1fr) 220px minmax(0,1fr)}}
body[data-only] .grid{grid-template-columns:minmax(0,1fr)}
.sys{border:1px solid var(--edge);border-radius:20px;background:var(--panel);padding:14px;min-width:0;position:relative;overflow:hidden}
.sys::before{content:"";position:absolute;inset:0 0 auto;height:3px;background:var(--c)}
.sys[data-sys="K"]{--c:var(--k)}.sys[data-sys="E"]{--c:var(--e)}
.sys[data-lead="1"]{box-shadow:0 0 0 1px var(--c),0 0 32px -8px var(--c)}
.sys h2{margin:0;font-size:1.1rem;display:flex;gap:8px;align-items:center}.sys h2 i{width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 10px var(--c)}
.sys .site{margin:2px 0 10px;color:var(--muted);font-size:.8125rem}
.card{border:1px solid var(--edge);border-radius:14px;padding:10px 12px;margin:0 0 10px;background:#0b0a1866}
.card h3{margin:0 0 6px;font-size:.9375rem}.card p{margin:0 0 6px;font-size:.875rem;line-height:1.45}.muted{color:var(--muted)}
.card.flash{animation:flash 1.4s ease-out}@keyframes flash{from{box-shadow:0 0 0 2px var(--c),0 0 30px var(--c)}to{box-shadow:none}}
.tir{display:flex;height:16px;border-radius:8px;overflow:hidden;margin:6px 0 4px}.tir span{display:block;height:100%}
.legend{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:.75rem;color:var(--muted)}
.recs{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.recs li{border-left:3px solid var(--p);padding:4px 0 4px 10px}.recs li[data-new="1"]{background:linear-gradient(90deg,#fde68a1f,transparent);animation:flash 1.6s}
.recs li[data-p="pilne"]{--p:var(--bad)}.recs li[data-p="ważne"]{--p:var(--warn)}.recs li[data-p="informacja"]{--p:var(--accent)}
.prio{font-size:.6875rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--p)}.newtag{margin-left:6px;font-size:.6875rem;font-weight:800;color:#0b0a18;background:var(--warn);padding:1px 6px;border-radius:6px}
.ev{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.ev details{font-size:.75rem}.ev summary{cursor:pointer;list-style:none;padding:2px 8px;border-radius:999px;background:#a78bfa22;border:1px solid #a78bfa55}
.ev summary::-webkit-details-marker{display:none}.ev details[open]{flex-basis:100%}.ev details div{margin-top:4px;padding:8px;border-radius:10px;background:#0b0a18;color:var(--muted);line-height:1.4}
.crit{list-style:none;margin:6px 0;padding:0;font-size:.8125rem;display:grid;gap:3px}.crit li::before{content:"✗ ";color:var(--muted)}.crit li[data-met="1"]::before{content:"✓ ";color:var(--ok)}
.sev{display:inline-block;margin:2px 0 6px;padding:3px 10px;border-radius:999px;font-weight:800;font-size:.8125rem;background:var(--bad);color:#3b0712}
.labs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:6px 0}.labs label{font-size:.75rem;color:var(--muted);display:grid;gap:2px}
.labs input{font:inherit;padding:7px 8px;border-radius:9px;border:1px solid var(--edge);background:#0b0a18;color:var(--text);min-width:0}
.acts{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}.acts:empty{display:none}
.note{font-size:.75rem;color:var(--muted);margin:6px 0 0}
.offline{margin:0 0 10px;padding:8px 10px;border-radius:12px;background:#fde68a22;border:1px solid #fde68a66;color:var(--warn);font-size:.8125rem}
.bus{border:1px solid var(--edge);border-radius:20px;background:var(--panel);padding:10px;display:flex;flex-direction:column;gap:8px;min-width:0}
body[data-only] .bus{order:-1}
.bus h2{margin:0;font-size:.875rem;text-align:center;color:var(--muted)}
.bus svg{width:100%;height:auto;display:block}
.lane{stroke:#4c4672;stroke-width:2;stroke-dasharray:4 6;fill:none}.bus[data-down="1"] .lane{stroke:#fca5a580;stroke-dasharray:2 10}
.end{font-size:11px;font-weight:800}.endK{fill:var(--k)}.endE{fill:var(--e)}
.pk circle{stroke:#0b0a18;stroke-width:2}.pk text{font-size:9px;font-weight:800;fill:#0b0a18;text-anchor:middle;dominant-baseline:central}
.pk[data-s="pending"] circle{fill:var(--accent);filter:drop-shadow(0 0 6px var(--accent))}.pk[data-s="failed"] circle{fill:var(--bad)}
.pk[data-s="delivered"] circle{fill:var(--warn)}.pk[data-s="read"] circle{fill:#93c5fd}.pk[data-s="accepted"] circle{fill:var(--ok)}
.msgs{list-style:none;margin:0;padding:0;display:grid;gap:6px;font-size:.75rem}
.msgs li{border:1px solid var(--edge);border-radius:10px;padding:6px 8px;line-height:1.35}.msgs b{display:block;font-size:.8125rem}
.msgs li[data-s="failed"]{border-color:#fca5a5aa}.msgs li[data-s="accepted"]{border-color:#86efac88}
.log{margin:0 12px 12px;border:1px solid var(--edge);border-radius:18px;background:var(--panel);padding:10px 14px}
.log h2{margin:0 0 6px;font-size:.9375rem}.log ol{margin:0;padding:0;list-style:none;display:grid;gap:4px;font-size:.8125rem;max-height:240px;overflow:auto}
.log li{display:grid;grid-template-columns:70px 88px 1fr;gap:6px}.log time{color:var(--muted);font-variant-numeric:tabular-nums}
.log .w{font-weight:800}.log .wK{color:var(--k)}.log .wE{color:var(--e)}.log .wsystem{color:var(--accent)}
footer{padding:0 18px 20px;font-size:.75rem;color:var(--muted);line-height:1.5}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>
<header><h1>GlukoCare · <b>Przychodnia ⇄ SOR</b></h1>
<div class="tags"><span class="tag">dwa systemy, jeden cel</span><span class="tag">dane fikcyjne</span><span class="tag">wsparcie decyzji, nie zlecenia</span><span class="tag">nic nie wychodzi poza demo</span></div></header>
<div class="bar" id="bar">
<button id="newHypo" class="ghost">Nowa sprawa: ciężka hipoglikemia</button><button id="newDka" class="ghost">Nowa sprawa: kwasica ketonowa</button>
<button id="auto">▶ Odtwórz cały przebieg</button><button id="link" class="ghost">Symuluj awarię łącza</button>
<span class="sep"></span><a href="/" id="back">Wróć do widoków alertu</a></div>
<section class="goal" aria-label="Wspólny cel"><span class="who" id="who"></span><p id="goal">Rozpocznij sprawę, aby zobaczyć, jak oba systemy pracują na jeden cel.</p><ol class="ms" id="ms"></ol></section>
<main class="grid">
<section class="sys" data-sys="K" id="sysK" aria-label="System przychodni"><h2><i></i>Przychodnia</h2><p class="site" id="siteK"></p><p class="offline" id="offK" role="status" hidden></p><div id="bodyK"></div><div class="acts" id="actsK"></div></section>
<section class="bus" id="bus" aria-label="Łącze między systemami"><h2>Łącze między systemami</h2>
<svg viewBox="0 0 200 150" role="img" aria-label="Przesyłki między przychodnią a SOR"><text class="end endK" x="4" y="14">Przychodnia</text><text class="end endE" x="196" y="14" text-anchor="end">SOR</text>
<path class="lane" d="M10 50 H190"/><path class="lane" d="M10 100 H190"/><text x="100" y="40" text-anchor="middle" fill="#aca6cc" font-size="9">przychodnia → SOR</text><text x="100" y="125" text-anchor="middle" fill="#aca6cc" font-size="9">SOR → przychodnia</text><g id="packets"></g></svg>
<ul class="msgs" id="msgs"></ul></section>
<section class="sys" data-sys="E" id="sysE" aria-label="System SOR"><h2><i></i>SOR</h2><p class="site" id="siteE"></p><p class="offline" id="offE" role="status" hidden></p><div id="bodyE"></div><div class="acts" id="actsE"></div></section>
</main>
<section class="log" aria-label="Wspólny przebieg sprawy"><h2>Wspólny przebieg (widzą go oba systemy)</h2><ol id="log"></ol></section>
<footer><p>Symulacja na fikcyjnych danych. Przychodnia i SOR to dwa osobne widoki: każdy pyta serwer sam i widzi tylko swoje dane oraz to, co do niego dotarło. Wysłanie nie oznacza dostarczenia, dostarczenie nie oznacza odczytu, a odczyt nie oznacza przejęcia; kontakt z rodziną nie jest dowodem udzielenia pomocy. Rekomendacje pokazują źródło, rodzaj dowodu i pewność odczytu źródła; nie zawierają dawek ani zleceń. Czasy przesyłek to parametry pokazu. Otwórz <a href="?system=przychodnia" id="onlyK">tylko przychodnię</a> i <a href="?system=sor" id="onlyE">tylko SOR</a> na dwóch urządzeniach tego samego konta.</p></footer>
<script>
/* two-systems */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var only=new URL(location.href).searchParams.get("system");
var ONLY=only==="przychodnia"?"K":only==="sor"?"E":null;
if(ONLY){document.body.dataset.only=ONLY;$(ONLY==="K"?"sysE":"sysK").hidden=true;}
var reduced=matchMedia("(prefers-reduced-motion: reduce)");
var tf=new Intl.DateTimeFormat("pl-PL",{timeStyle:"medium",timeZone:"Europe/Warsaw"});
var views={K:null,E:null},online={K:true,E:true},lastOk={K:null,E:null},offset=0,busy=false,auto=false,seen={};
var NAMES={K:"Przychodnia",E:"SOR",system:"System"};
var STEP={arrive:"Przyjmij pacjenta",triage:"Wykonaj triaż",assess:"Zapisz wyniki i oceń",discharge:"Wypisz i wyślij kartę",resend:"Wyślij ponownie",
 read:"Odczytaj kartę z SOR",accept:"Przejmij dalsze prowadzenie",contact:"Kontakt z rodziną: potwierdzony",schedule:"Umów wizytę kontrolną",close:"Zamknij pętlę opieki"};
function h(tag,attrs){var n=document.createElement(tag);if(attrs)for(var k in attrs){if(k==="text")n.textContent=attrs[k];else if(k==="cls")n.className=attrs[k];else n.setAttribute(k,attrs[k]);}
 for(var i=2;i<arguments.length;i++){var c=arguments[i];if(c==null||c===false)continue;n.append(c);}return n;}
function api(sys,path,body){return fetch(path,body?{method:"POST",headers:{"X-GlukoCare-View":sys,"Content-Type":"application/json"},body:JSON.stringify(body)}:{headers:{"X-GlukoCare-View":sys}});}
function evChips(ids,ev){var box=h("div",{cls:"ev"});(ids||[]).forEach(function(id){var e=ev&&ev[id];if(!e)return;
 box.append(h("details",null,h("summary",{text:e.short}),h("div",null,h("strong",{text:e.title}),document.createElement("br"),e.citation+(e.doi?" · doi:"+e.doi:"")+(e.pmc?" · "+e.pmc:"")+" · "+e.kind+(e.grade?" · stopień "+e.grade:"")+" · pewność "+e.certainty+" ("+e.certaintyText+") · sprawdzono "+e.checked)));});return box;}
function recList(recs,ev){return h.apply(null,["ul",{cls:"recs"}].concat(recs.map(function(r){return h("li",{"data-p":r.priority,"data-new":r.isNew?"1":"0"},
 h("span",{cls:"prio",text:r.priority}),r.isNew?h("span",{cls:"newtag",text:"NOWE po epizodzie"}):null,h("p",{text:r.finding}),h("p",{cls:"muted",text:"Do rozważenia: "+r.consider}),evChips(r.evidence,ev));})));}
function tir(m){var p=m.percent,parts=[["veryLow","#be123c","<54"],["low","#fb7185","54–69"],["inRange","#22c55e","70–180"],["high","#fbbf24","181–250"],["veryHigh","#f97316",">250"]];
 var bar=h("div",{cls:"tir",role:"img","aria-label":"Rozkład czasu w zakresach"});var lg=h("div",{cls:"legend"});
 parts.forEach(function(x){bar.append(h("span",{style:"width:"+p[x[0]]+"%;background:"+x[1]}));lg.append(h("span",{text:x[2]+": "+String(Math.round(p[x[0]]*10)/10).replace(".",",")+"%"}));});
 return h("div",null,bar,lg);}
function card(key,title){var c=h("div",{cls:"card"},h("h3",{text:title}));if(!seen[key]){seen[key]=1;if(!reduced.matches&&Object.keys(seen).length>2)c.classList.add("flash");}return c;}
function classification(c,ev){var x=card("cls"+c.summary,"Ocena według kryteriów wytycznych");
 if(c.kind==="dka"&&c.severity)x.append(h("span",{cls:"sev",text:"DKA: postać "+c.severity}));if(c.kind==="hypo"&&c.level)x.append(h("span",{cls:"sev",text:"Hipoglikemia: poziom "+c.level}));
 x.append(h("p",{text:c.summary}),h.apply(null,["ul",{cls:"crit"}].concat(c.criteria.map(function(r){return h("li",{"data-met":r.met?"1":"0",text:r.text+": "+r.value});}))),evChips(c.evidence,ev),h("p",{cls:"note",text:c.note}));return x;}
function renderK(v){var b=$("bodyK");b.replaceChildren();var k=v.case;if(!k){b.append(h("p",{cls:"muted",text:"Brak sprawy."}));return;}
 var c=card("pat"+k.id,k.patient.name+", "+k.patient.age+" lat · cukrzyca typu 1 · CGM");c.append(h("p",{cls:"muted",text:"Raport 14 dni (dane syntetyczne, profil "+k.patient.profile+")"}),tir(k.clinic.metrics),
  h("p",{cls:"muted",text:"GMI "+String(k.clinic.metrics.gmi).replace(".",",")+"% · CV "+String(k.clinic.metrics.cv).replace(".",",")+"% · dane wystarczające: "+(k.clinic.metrics.sufficient?"tak":"nie")}));b.append(c);
 var p=card("plan"+k.id+":"+k.clinic.plan.version,"Plan opieki · wersja "+k.clinic.plan.version);p.append(h("p",{cls:"muted",text:k.clinic.plan.basis}),recList(k.clinic.plan.recs,v.evidence));b.append(p);
 if(k.clinic.discharge){var d=card("dis"+k.id,"Karta informacyjna z SOR");d.append(h("p",{text:k.clinic.discharge.story+" Wypisany z SOR "+tf.format(k.clinic.discharge.discharged)+"."}),classification(k.clinic.discharge.classification,v.evidence));b.append(d);}
 else if(k.clinic.dischargeStatus)b.append(h("p",{cls:"card muted",text:"Karta informacyjna z SOR: "+k.clinic.dischargeStatus+"."}));
 if(k.clinic.contact.length)b.append(h("p",{cls:"card",text:"Kontakt z rodziną: "+k.clinic.contact.map(function(x){return tf.format(x.at)+" "+(x.result==="ok"?"potwierdzony":"brak kontaktu");}).join(", ")+(k.progress.noContact?". Sprawa otwarta.":".")}));}
function renderE(v){var b=$("bodyE");b.replaceChildren();var k=v.case;if(!k){b.append(h("p",{cls:"muted",text:"Brak sprawy."}));return;}
 var s=k.sor;var a=card("arr"+k.id,s.arrived?"Pacjent na SOR":"Zgłoszenie");a.append(h("p",{text:k.patient.name+", "+k.patient.age+" lat. "+k.patient.story}));
 if(s.arrived)a.append(h("p",{cls:"muted",text:"Przyjęty "+tf.format(s.arrived)+"."}));b.append(a);
 if(s.package){var pk=card("pkg"+k.id,"Karta przekazania z przychodni");pk.append(h("p",{text:"Rozpoznanie: cukrzyca typu 1, CGM. Plan w przychodni: wersja "+s.package.planVersion+"."}),tir(s.package.metrics));
  pk.append(h("p",{cls:"muted",text:"Sygnały dla triażu (decyzję o kategorii podejmuje osoba prowadząca triaż):"}));
  if(s.package.signals.length)s.package.signals.forEach(function(x){pk.append(h("p",{text:"• "+x.text}),evChips(x.evidence,v.evidence));});else pk.append(h("p",{text:"Brak sygnałów ostrzegawczych w raporcie."}));b.append(pk);}
 else if(s.arrived)b.append(h("p",{cls:"card muted",text:"Karta z przychodni: "+(s.packageStatus||"brak")+"."}));
 if(s.triaged)b.append(h("p",{cls:"card",text:"Triaż "+tf.format(s.triaged)+(s.triageWithClinicData?" z kartą z przychodni.":" bez danych z przychodni.")}));
 if(s.classification)b.append(classification(s.classification,v.evidence));
 if(k.next.indexOf("assess")>=0){var f=card("labs"+k.id,"Wyniki badań (fikcyjne, można zmienić)");var g=h("div",{cls:"labs",id:"labs"});
  Object.keys(v.demoLabs).forEach(function(key){var val=v.demoLabs[key];var inp=typeof val==="boolean"?h("input",{type:"checkbox","data-k":key}):h("input",{type:"number",step:"any","data-k":key,value:String(val)});if(typeof val==="boolean")inp.checked=val;
   g.append(h("label",null,v.labLabels[key],inp));});f.append(g);b.append(f);}}
function acts(sys,v){var box=$("acts"+sys);box.replaceChildren();var k=v&&v.case;if(!k)return;
 k.next.forEach(function(step){var btn=h("button",{text:STEP[step]||step,"data-step":step});btn.disabled=busy||auto||!online[sys];btn.onclick=function(){doStep(sys,step);};box.append(btn);
  if(step==="contact"){var no=h("button",{cls:"ghost",text:"Kontakt: brak kontaktu","data-step":"contact-none"});no.disabled=btn.disabled;no.onclick=function(){doStep(sys,"contact",{result:"none"});};box.append(no);}});}
function labsInput(v){var out={};var inputs=document.querySelectorAll("#labs input");if(!inputs.length)return v.demoLabs;
 inputs.forEach(function(i){var k=i.getAttribute("data-k");out[k]=i.type==="checkbox"?i.checked:Number(i.value);});return out;}
function body(sys,step,extra){var v=views[sys];var b={step:step,version:v.case.version,role:sys};
 if(step==="assess")b.labs=labsInput(v);if(step==="contact")b.result="ok";for(var k in extra)b[k]=extra[k];return b;}
function doStep(sys,step,extra){busy=true;paint();return api(sys,"/api/loop/step",body(sys,step,extra)).then(function(r){return r.json().then(function(j){if(!r.ok)say(sys,j.error||"Nie udało się.");});})
 .catch(function(){say(sys,"Brak połączenia z serwerem. Krok nie został zapisany.");}).then(function(){busy=false;return poll();});}
function say(sys,text){var o=$("off"+sys);o.textContent=text;o.hidden=false;setTimeout(function(){if(online[sys])o.hidden=true;},4000);}
function start(scenario){auto=false;seen={};busy=true;paint();return api(ONLY||"K","/api/loop/start",{scenario:scenario,role:ONLY||"K"}).catch(function(){say(ONLY||"K","Brak połączenia z serwerem. Nowa sprawa nie powstała.");}).then(function(){busy=false;return poll();});}
function fetchView(sys){return api(sys,"/api/loop").then(function(r){if(!r.ok)throw new Error("http");return r.json();}).then(function(j){views[sys]=j;online[sys]=true;lastOk[sys]=j.now;offset=j.now-Date.now();})
 .catch(function(){online[sys]=false;});}
function poll(){var list=ONLY?[ONLY]:["K","E"];return Promise.all(list.map(fetchView)).then(paint);}
function any(){return views[ONLY||"E"]||views.K;}
function paint(){var v=any();var k=v&&v.case;
 ["K","E"].forEach(function(s){var o=$("off"+s);if(!online[s]){o.hidden=false;o.textContent="Brak połączenia z serwerem demo"+(lastOk[s]?" od "+tf.format(lastOk[s]):"")+". Pokazuję ostatni znany stan; to brak łączności, nie utrata danych pacjenta. Przyciski są wyłączone.";}});
 if(v){$("siteK").textContent=v.sites.K;$("siteE").textContent=v.sites.E;}
 if(views.K)renderK(views.K);if(views.E)renderE(views.E);acts("K",views.K);acts("E",views.E);
 $("goal").textContent=k?v.goal:"Rozpocznij sprawę, aby zobaczyć, jak oba systemy pracują na jeden cel.";
 var ms=$("ms");ms.replaceChildren();(k?k.progress.milestones:(v?v.milestones:[])).forEach(function(m){ms.append(h("li",{"data-done":m.done?"1":"0",text:m.label}));});
 var who=$("who");who.replaceChildren();if(k){who.append(k.progress.open?"Prowadzi teraz: ":"Pętla zamknięta · ostatnio prowadziła: ",h("b",{"data-o":k.owner,text:k.progress.ownerText}));
  $("sysK").dataset.lead=k.owner==="K"?"1":"0";$("sysE").dataset.lead=k.owner==="E"?"1":"0";}
 $("bus").dataset.down=k&&k.linkDown?"1":"0";$("link").textContent=k&&k.linkDown?"Przywróć łącze":"Symuluj awarię łącza";
 ["newHypo","newDka","link"].forEach(function(id){$(id).disabled=busy||auto;});$("link").disabled=busy||auto||!k||!k.progress.open;
 $("auto").textContent=auto?"■ Zatrzymaj odtwarzanie":"▶ Odtwórz cały przebieg";
 var list=$("msgs");list.replaceChildren();(k?k.msgs:[]).forEach(function(m){list.append(h("li",{"data-s":m.status},h("b",{text:(m.from==="K"?"Przychodnia → SOR":"SOR → przychodnia")+" · "+m.title+(m.attempt>1?" (próba "+m.attempt+")":"")}),m.statusText));});
 var log=$("log");log.replaceChildren();(k?k.log.slice().reverse():[]).forEach(function(e){log.append(h("li",null,h("time",{text:tf.format(e.at)}),h("span",{cls:"w w"+e.who,text:NAMES[e.who]}),h("span",{text:e.what})));});
 draw();}
var NS="http://www.w3.org/2000/svg";
function draw(){var v=any();var k=v&&v.case;var g=$("packets");if(!k){g.replaceChildren();return;}var now=Date.now()+offset;var d=v.demo;
 var nodes=[];k.msgs.forEach(function(m,i){var toE=m.from==="K";var y=toE?50:100;var f;
  if(m.status==="pending")f=Math.min(1,(now-m.sent)/(m.linkDown?d.timeout:d.delivery))*(m.linkDown?.55:1);else if(m.status==="failed")f=.55;else f=1;
  if(reduced.matches&&m.status==="pending")f=.5;
  var x=toE?10+180*f:190-180*f;var gg=document.createElementNS(NS,"g");gg.setAttribute("class","pk");gg.setAttribute("data-s",m.status);
  gg.setAttribute("transform","translate("+x.toFixed(1)+" "+(y+(m.status==="pending"||m.status==="failed"?0:(i%3-1)*9))+")");
  var c=document.createElementNS(NS,"circle");c.setAttribute("r","8");var t=document.createElementNS(NS,"text");t.textContent=m.status==="failed"?"✕":m.status==="accepted"?"✓":m.kind==="request"?"?":m.kind==="summary"?"K":"W";
  var tt=document.createElementNS(NS,"title");tt.textContent=m.title+": "+m.statusText;gg.append(tt,c,t);nodes.push(gg);});g.replaceChildren.apply(g,nodes);}
function frame(){draw();requestAnimationFrame(frame);}
function wait(ms){return new Promise(function(r){setTimeout(r,ms);});}
function autopilot(){if(auto){auto=false;paint();return;}auto=true;paint();
 (function loop(){if(!auto)return;Promise.all([fetchView("K"),fetchView("E")]).then(paint).then(function(){var kv=views.K,ev=views.E;var k=ev&&ev.case;
  if(!k){return start("hypo").then(function(){auto=true;paint();return wait(900).then(loop);});}
  if(!k.progress.open){auto=false;paint();return;}
  var en=ev.case.next,kn=kv&&kv.case?kv.case.next:[],pick=null;
  if(k.linkDown&&k.progress.failed)pick=["K","link",{down:false}];
  else if(en.indexOf("resend")>=0)pick=["E","resend"];
  else if(kn.indexOf("resend")>=0)pick=["K","resend"];
  else if(en.length&&!(en[0]==="triage"&&k.progress.pending))pick=["E",en[0]];
  else if(kn.length)pick=["K",kn[0]];
  if(!pick)return wait(500).then(loop);
  busy=true;paint();var b={step:pick[1],version:k.version,role:pick[0]};if(pick[1]==="assess")b.labs=ev.demoLabs;if(pick[1]==="contact")b.result="ok";if(pick[2])for(var x in pick[2])b[x]=pick[2][x];
  return api(pick[0],"/api/loop/step",b).catch(function(){}).then(function(){busy=false;return wait(1500).then(loop);});});})();}
$("newHypo").onclick=function(){start("hypo");};$("newDka").onclick=function(){start("dka");};$("auto").onclick=autopilot;
$("link").onclick=function(){var s=ONLY||"K";var v=views[s];if(!v||!v.case)return;doStep(s,"link",{down:!v.case.linkDown});};
poll();setInterval(function(){if(!busy&&!document.hidden)poll();},800);if(!reduced.matches)requestAnimationFrame(frame);
})();
</script>
</body></html>`;
