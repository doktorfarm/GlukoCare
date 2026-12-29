// The mock-up page /makieta (2026-12-26, owner: "widok makiety w sensie 3 telefonów… osoba chora, rodzic/opiekun,
// ZRM/SOR jako np. widok z tabletu"): one case of the dashboards (/api/loop) on three drawn devices side by side, for a
// presenter on a laptop, without scrolling.
//   • phone 1, the sick person: the patient's own dashboard screen (/pulpit?rola=pacjent) in a frame;
//   • phone 2, the parent or carer: drawn here, from the same read-only view the child has (view C) and the family's
//     words the server adds (familyText): no more data than the child sees, nothing to press;
//   • tablet, ZRM then SOR: the crew's and the SOR's dashboards (/pulpit?rola=zrm&karty=M,E) in a frame; it follows the
//     case (crew until the SOR admits the patient), and it is the one that plays the case, with the same autopilot as
//     "▶ Odtwórz przebieg". It tells this page what is true now and each step window's words (postMessage, same origin).
// Every device asks the server itself, so each shows only what its role may see. Fictional data only; no doses, nothing
// is sent anywhere. Late answers never repaint an older moment of the case (sequence and case version checks), and a
// lost server is told as a lost server (last known state kept), never as lost sensor data.
// The script avoids backticks and dollar-brace so it can live in this template literal unchanged.

import { siteNav, NAV_WORKER, SITE_NAV_CSS } from "./site-nav.mjs";

export const MOCKUP_SCRIPT_MARK = "<script>\n/* mockup */";

/** Scenarios offered on the page: cases with a child and a parent (the adult variants have no parent's phone). */
export const MOCKUP_SCENARIOS = Object.freeze([
  Object.freeze(["hypo:wf", "Szkoła po WF", "opiekun w szkole podaje glukagon, ZRM, SOR"]),
  Object.freeze(["hypo:night", "Noc po treningu", "rodzic podaje glukagon; ZRM może zostawić dziecko w domu"]),
  Object.freeze(["hypo:school", "Rodzic nieosiągalny", "szkoła nie może się dodzwonić, sprawa zostaje otwarta"]),
  Object.freeze(["dka:sick", "Kwasica w chorobie", "rodzice jadą na SOR, bez ZRM"]),
]);

/** The three devices: id, what is drawn, who, the frame address (null: drawn on this page). */
export const MOCKUP_DEVICES = Object.freeze([
  Object.freeze(["patient", "phone", "Osoba chora", "/pulpit?rola=pacjent&osadzony=1"]),
  Object.freeze(["parent", "phone", "Rodzic / opiekun", null]),
  Object.freeze(["crew", "tablet", "ZRM / SOR", "/pulpit?rola=zrm&osadzony=1&karty=M,E"]),
]);

const chips = MOCKUP_SCENARIOS.map(([v, name, sub], i) =>
  '<button type="button" class="chip" data-v="' + v + '" aria-pressed="' + (i ? "false" : "true") + '" title="' + sub + '">' + name + "</button>").join("");

/** @param {readonly (string|null)[]} d */
const device = ([id, kind, who, src]) => '<figure class="dev ' + kind + '" id="dev-' + id + '"><div class="body"><div class="screen" id="scr-' + id + '">' +
  (src ? '<iframe src="' + String(src).replace(/&/g, "&amp;") + '" title="Ekran: ' + who + '" id="fr-' + id + '"></iframe>' : '<div class="app" id="app-parent" role="region" aria-label="Telefon: ' + who + '" aria-live="polite"></div>') +
  "</div></div><figcaption><b>" + who + "</b><span id=\"cap-" + id + "\"></span></figcaption></figure>";

export const MOCKUP_PAGE = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#070b16">
<title>GlukoCare • Makieta: trzy urządzenia</title>
<style>
${SITE_NAV_CSS}
:root{color-scheme:dark;--bg:#070b16;--text:#e8eefc;--muted:#97a4c6;--line:rgba(140,170,255,.16);--blue:#5b8cff;--ok:#34d399;--warn:#fbbf24;--bad:#fb7185}
*{box-sizing:border-box}html{background:var(--bg)}
body{margin:0;color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;
 background:radial-gradient(1100px 520px at 50% -8%,rgba(40,90,255,.20),transparent 60%),radial-gradient(800px 480px at 100% 70%,rgba(140,80,255,.10),transparent 60%),
 linear-gradient(rgba(120,150,255,.03) 1px,transparent 1px) 0 0/40px 40px,linear-gradient(90deg,rgba(120,150,255,.03) 1px,transparent 1px) 0 0/40px 40px,var(--bg)}
.wrap{display:flex;flex-direction:column;height:calc(100vh - 57px);height:calc(100dvh - 57px)}
.head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;padding:10px 24px 6px;max-width:1480px;width:100%;margin:0 auto}
.head h1{margin:0;font-size:22px;line-height:1.2;letter-spacing:-.02em;font-weight:700}
.head h1 small{display:block;font-size:13px;font-weight:500;color:var(--muted);letter-spacing:0;margin-top:2px}
.sp{flex:1}
.acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip,.play{font:inherit;cursor:pointer;border-radius:999px;min-height:38px;padding:6px 14px;border:1px solid var(--line);background:rgba(22,32,58,.7);color:var(--text);font-size:14px;font-weight:600}
.chip[aria-pressed="true"]{border-color:rgba(143,176,255,.7);background:#1a2647;color:#cfe0ff}
.play{background:linear-gradient(135deg,#5b8cff,#7f74f2 55%,#c56fd8);border:0;color:#fff;padding:6px 18px;box-shadow:0 0 22px rgba(110,120,255,.35)}
.play[data-on="1"]{background:#1a2647;box-shadow:none;border:1px solid rgba(143,176,255,.55)}
:is(.chip,.play):focus-visible{outline:3px solid #8fb0ff;outline-offset:2px}
.now{max-width:1480px;width:100%;margin:0 auto;padding:4px 24px 6px;display:flex;gap:12px;align-items:baseline;min-height:50px}
.now .tag{flex:none;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a9c2ff;padding:3px 9px;border-radius:999px;border:1px solid rgba(91,140,255,.35);background:rgba(91,140,255,.12)}
.now p{margin:0;font-size:15px;line-height:1.4}.now p b{color:#fff}.now .prog{flex:none;margin-left:auto;color:var(--muted);font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap}
.now[data-step="1"] .tag{color:#fde68a;border-color:rgba(251,191,36,.45);background:rgba(251,191,36,.12)}
.stage{flex:1;min-height:0;overflow:hidden;width:100%;max-width:1600px;margin:0 auto;display:flex;justify-content:center;align-items:flex-end;gap:clamp(14px,2.2vw,36px);padding:4px 24px 12px}
.dev{margin:0;display:flex;flex-direction:column;align-items:center;gap:8px;flex:none}
.dev .body{position:relative;width:var(--w,300px);height:var(--h,620px);border-radius:calc(var(--w,300px)*.15);padding:calc(var(--w,300px)*.035);
 background:linear-gradient(145deg,#3a3f4b,#15171c 40%,#22252c);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.14),inset 0 0 0 5px #08090c,0 30px 60px -20px rgba(0,0,0,.8),0 0 50px -12px rgba(91,140,255,.35)}
.dev.tablet .body{border-radius:calc(var(--h,500px)*.06);padding:calc(var(--h,500px)*.035)}
.dev.phone .body::after{content:"";position:absolute;top:calc(var(--w,300px)*.06);left:50%;width:28%;height:calc(var(--w,300px)*.07);margin-left:-14%;border-radius:999px;background:#000;z-index:2}
.screen{position:relative;width:100%;height:100%;overflow:hidden;border-radius:calc(var(--w,300px)*.115);background:#040814}
.dev.tablet .screen{border-radius:calc(var(--h,500px)*.03)}
.screen iframe,.screen .app{position:absolute;left:0;top:0;border:0;transform-origin:0 0;background:#040814}
figcaption{display:flex;flex-direction:column;align-items:center;gap:1px;font-size:14px;line-height:1.25;text-align:center;max-width:var(--w,300px)}
figcaption span{color:var(--muted);font-size:13px}
.note{max-width:1480px;width:100%;margin:0 auto;padding:0 24px 10px;color:var(--muted);font-size:13px;line-height:1.45}
.off{display:none;margin:0 24px 6px;color:#fde68a;font-size:14px}.off[data-on="1"]{display:block}
/* The parent's phone, drawn at 390 px and scaled like the frames. */
.app{width:390px;padding:58px 18px 22px;display:flex;flex-direction:column;gap:12px;font-size:16px;line-height:1.4;color:var(--text);
 background:radial-gradient(500px 300px at 50% 0,rgba(91,140,255,.18),transparent 70%),#050a18}
.app .top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.app .brand{display:flex;align-items:center;gap:8px;font-weight:700}.app .brand i{width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#bfe3ff 32%,#9aa6ff 62%,#e7a6e6)}
.app .pill{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#a9c2ff;border:1px solid rgba(91,140,255,.35);border-radius:999px;padding:3px 8px}
.app .who{margin:0;color:var(--muted);font-size:14px}
.app .card{border:1px solid var(--line);border-radius:20px;padding:14px 16px;background:rgba(16,26,52,.66)}
.app .glu{display:flex;align-items:baseline;gap:8px}.app .glu b{font-size:58px;line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.app .glu small{color:var(--muted);font-size:15px}
.app .glu[data-old="1"] b{color:#8d9bbd}
.app .kind{margin:6px 0 0;font-weight:700;font-size:15px}.app .kind[data-k="bad"]{color:#fda4af}.app .kind[data-k="warn"]{color:#fcd34d}.app .kind[data-k="ok"]{color:#86efac}
.app .src{margin:4px 0 0;color:var(--muted);font-size:13px}
.app .msg{border-radius:20px;padding:14px 16px;font-size:17px;line-height:1.4;font-weight:600;border:1px solid var(--line);background:rgba(16,26,52,.66)}
.app .msg[data-tone="bad"]{background:rgba(251,113,133,.16);border-color:rgba(251,113,133,.5)}
.app .msg[data-tone="warn"]{background:rgba(251,191,36,.12);border-color:rgba(251,191,36,.45)}
.app .msg[data-tone="info"]{background:rgba(77,141,255,.14);border-color:rgba(77,141,255,.45)}
.app .msg[data-tone="ok"]{background:rgba(52,211,153,.12);border-color:rgba(52,211,153,.45)}
.app .msg small{display:block;margin-top:6px;font-weight:500;font-size:13px;color:var(--muted)}
.app ol{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.app li{display:flex;align-items:center;gap:10px;padding:7px 4px;font-size:15px;color:var(--muted)}
.app li i{flex:none;width:14px;height:14px;border-radius:50%;border:2px solid rgba(140,170,255,.35)}
.app li[data-s="done"]{color:var(--text)}.app li[data-s="done"] i{background:var(--ok);border-color:var(--ok)}
.app li[data-s="skip"]{text-decoration:line-through;opacity:.6}.app li[data-s="now"]{color:#fff;font-weight:700}.app li[data-s="now"] i{background:#5b8cff;border-color:#bcd0ff;box-shadow:0 0 0 5px rgba(91,140,255,.25)}
.app .foot{margin-top:auto;color:var(--muted);font-size:13px;line-height:1.4}
.app .lost{margin:0;color:#fde68a;font-size:14px}
/* On a phone: flat screens at full width, no device frame, no camera island, no scaling. */
html[data-flat] .stage{padding:4px 12px 12px;gap:18px}html[data-flat] .dev{width:100%}
html[data-flat] .dev .body,html[data-flat] .dev.tablet .body{border-radius:18px;padding:0;background:none;box-shadow:none;border:1px solid var(--line)}
html[data-flat] .dev.phone .body::after{display:none}html[data-flat] .screen,html[data-flat] .dev.tablet .screen{border-radius:17px}
html[data-flat] .app{width:100%;padding:18px 16px 18px;min-height:100%}html[data-flat] figcaption{max-width:none;order:-1;align-items:flex-start;text-align:left}
/* Narrow screens: the devices one under another; the page scrolls. */
@media(max-width:999px),(max-height:619px){.wrap{height:auto}.stage{overflow:visible;flex-direction:column;align-items:center}.now{flex-wrap:wrap}.now .prog{margin-left:0}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>${siteNav(NAV_WORKER, "mock")}
<div class="wrap">
<header class="head"><h1>Makieta: jedna sprawa na trzech urządzeniach<small>Osoba chora, rodzic albo opiekun i tablet ZRM/SOR. Dane fikcyjne, czasy przyspieszone.</small></h1><span class="sp"></span>
<div class="acts"><div class="chips" id="chips" role="group" aria-label="Scenariusz">${chips}</div>
<button type="button" class="play" id="play">▶ Odtwórz scenariusz</button></div></header>
<div class="now" id="now" aria-live="polite"><span class="tag" id="nowTag">Teraz</span><p id="nowText">Wybierz scenariusz i naciśnij „▶ Odtwórz scenariusz”. Każde urządzenie pyta serwer osobno i widzi tylko to, co jego roli wolno.</p><span class="prog" id="prog"></span></div>
<p class="off" id="off" role="status">Brak połączenia z serwerem pokazu. Telefon rodzica pokazuje ostatni znany stan; dane z czujnika nie zniknęły.</p>
<main class="stage" id="stage">
${MOCKUP_DEVICES.map(device).join("\n")}
</main>
<p class="note">Tablet prowadzi sprawę: najpierw pulpit zespołu ZRM, po przyjęciu na SOR pulpit SOR (można przełączyć ręcznie). Telefon rodzica czyta ten sam widok sprawy co telefon dziecka, tylko do odczytu. Karetkę wysyła dyspozytor 112, poza systemem; system nie podaje dawek, a kontakt z rodziną nie jest dowodem udzielenia pomocy.</p>
</div>
<script>
/* mockup */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var V={phone:[390,844],tablet:[1180,820]},picked="hypo:wf",auto=false,stepUntil=0,stepTimer=null,story="",online=true;
// ---- Sizes: devices fill the space under the header on a laptop; one under another on a narrow screen ----
// On a phone itself (2026-12-29 UX audit, UX-01) no phone is drawn inside the phone: each screen fills the width at its
// own size (no scale(), no frame, no fake camera island), one under another; the frames stay on wider screens.
function fit(){var st=$("stage");
 if(matchMedia("(max-width:599px)").matches){document.documentElement.dataset.flat="1";var fw=st.clientWidth-parseFloat(getComputedStyle(st).paddingLeft)-parseFloat(getComputedStyle(st).paddingRight),fh=Math.max(520,Math.round(innerHeight*0.82));
  ["patient","parent","crew"].forEach(function(id){var b=$("dev-"+id).querySelector(".body");b.style.setProperty("--w",Math.round(fw)+"px");b.style.setProperty("--h",fh+"px");
   var inner=$("scr-"+id).firstElementChild;inner.style.width="100%";inner.style.height="100%";inner.style.transform="none";});return;}
 delete document.documentElement.dataset.flat;
 var narrow=matchMedia("(max-width:999px),(max-height:619px)").matches,cs=getComputedStyle(st),gap=parseFloat(cs.columnGap||cs.gap)||24;
 var H,pw,ph,tw,th;
 if(narrow){pw=Math.min(330,innerWidth-48);ph=pw*V.phone[1]/V.phone[0]*1.07;tw=Math.min(innerWidth-32,900);th=tw*V.tablet[1]/V.tablet[0];}
 else{H=st.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)-44;var W=st.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-2*gap;
  ph=Math.min(H,720);pw=ph/(V.phone[1]/V.phone[0]*1.07);tw=Math.min(W-2*pw,ph*V.tablet[0]/V.tablet[1]*1.08);th=tw/(V.tablet[0]/V.tablet[1]*1.08);
  if(tw<pw*1.6){pw=(W)/(2+1.6*1.12);ph=pw*V.phone[1]/V.phone[0]*1.07;tw=W-2*pw;th=tw/(V.tablet[0]/V.tablet[1]*1.08);}}
 [["patient","phone",pw,ph],["parent","phone",pw,ph],["crew","tablet",tw,th]].forEach(function(d){var b=$("dev-"+d[0]).querySelector(".body");b.style.setProperty("--w",Math.round(d[2])+"px");b.style.setProperty("--h",Math.round(d[3])+"px");
  var s=$("scr-"+d[0]),k=s.clientWidth/V[d[1]][0],inner=s.firstElementChild;inner.style.width=V[d[1]][0]+"px";inner.style.height=Math.round(s.clientHeight/k)+"px";inner.style.transform="scale("+k+")";});}
addEventListener("resize",fit);if(window.ResizeObserver)new ResizeObserver(fit).observe($("stage"));fit();
// ---- Scenario and play ----
var chipEls=document.querySelectorAll("#chips .chip");
function paintChips(){for(var i=0;i<chipEls.length;i++)chipEls[i].setAttribute("aria-pressed",String(chipEls[i].getAttribute("data-v")===picked));}
for(var i=0;i<chipEls.length;i++)chipEls[i].onclick=function(){picked=this.getAttribute("data-v");paintChips();};
function tablet(){var f=$("fr-crew");return f&&f.contentWindow;}
function send(msg){var w=tablet();if(w)w.postMessage(msg,location.origin);}
$("play").onclick=function(){if(auto){send({type:"glukocare-stop"});return;}stepUntil=0;send({type:"glukocare-play",variant:picked});$("play").disabled=true;setTimeout(function(){$("play").disabled=false;},1500);};
function paintPlay(){$("play").textContent=auto?"■ Zatrzymaj":"▶ Odtwórz scenariusz";$("play").setAttribute("data-on",auto?"1":"0");}
// ---- What the tablet tells: what is true now, and each step window's words for as long as it takes to read ----
function paintNow(){if(Date.now()<stepUntil)return;$("now").setAttribute("data-step","0");$("nowTag").textContent="Teraz";if(story)$("nowText").textContent=story;}
addEventListener("message",function(ev){if(ev.origin!==location.origin||ev.source!==tablet())return;var d=ev.data||{};
 if(d.type==="glukocare-desk"){auto=!!d.auto;paintPlay();story=d.story||"";if(d.variant){var v=d.variant;for(var i=0;i<chipEls.length;i++)if(chipEls[i].getAttribute("data-v")===v&&picked!==v&&d.auto){picked=v;paintChips();}}
  $("prog").textContent=d.total?(d.open?"Etap "+Math.min(d.done+1,d.total)+" z "+d.total+(d.next?": "+d.next:""):"Wszystkie etapy zrobione"):"";
  $("cap-crew").textContent=d.view==="E"?"pulpit SOR":d.view==="M"?"pulpit zespołu ZRM":"";paintNow();}
 else if(d.type==="glukocare-step"){var ms=Math.max(2500,Number(d.ms)||0);stepUntil=Date.now()+ms;$("now").setAttribute("data-step","1");$("nowTag").textContent=String(d.w||"Krok");
  var p=$("nowText");p.replaceChildren();var b=document.createElement("b");b.textContent=String(d.t||"");p.append(b," ",String(d.x||""));clearTimeout(stepTimer);stepTimer=setTimeout(paintNow,ms+50);}});
$("cap-patient").textContent="własny ekran pacjenta";$("cap-parent").textContent="powiadomienia o sprawie, tylko odczyt";
// ---- The parent's phone: the child's read-only view of the case (C), told for the family ----
var STEPS={hypo:[["onway","Alarm z czujnika"],["scene","Ratownicy na miejscu"],["transport","Karetka jedzie na SOR"],["hospital","Na SOR"],["home","W domu"],["closed","Sprawa zamknięta"]],
 dka:[["onway","Bardzo wysoka glikemia"],["hospital","Na SOR"],["home","W domu"],["closed","Sprawa zamknięta"]]};
var TONE={watch:"",onway:"bad",scene:"warn",transport:"warn",hospital:"info",home:"ok",closed:"ok"};
var KIND={hypo2:"bad",hypo1:"warn",hyper2:"bad",hyper1:"warn",range:"ok"};
var seq=0,applied=0,shown=null;
function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
function paintParent(v){var app=$("app-parent"),k=v&&v.case,kids=[];
 var top=el("div","top"),brand=el("span","brand");brand.append(el("i"),"GlukoCare");top.append(brand,el("span","pill","Rodzic"));kids.push(top);
 if(!online)kids.push(el("p","lost","Brak połączenia z serwerem: ostatni znany stan. To nie jest utrata danych z czujnika."));
 if(!k){kids.push(el("p","who","Brak sprawy"),el("div","msg","Gdy czujnik dziecka wykryje zagrożenie, zobaczysz tu, co się dzieje i kto się nim zajmuje."));app.replaceChildren.apply(app,kids);return;}
 kids.push(el("p","who",k.patient&&k.patient.name?k.patient.name+" · Twoje dziecko (dane fikcyjne)":"Twoje dziecko (dane fikcyjne)"));
 var r=k.reading,card=el("div","card"),g=el("div","glu"),past=k.stage==="home"||k.stage==="closed",onSite=k.stage==="scene"||k.stage==="transport"||k.stage==="hospital";
 g.append(el("b",null,r?String(r.mgdl):"–"),el("small",null,"mg/dl"));if(!r||r.stale||past||onSite)g.setAttribute("data-old","1");card.append(g);
 if(r&&r.kindText){var kd=el("p","kind",r.kindText);kd.setAttribute("data-k",KIND[r.kind]||"");card.append(kd);}
 card.append(el("p","src",!r?"brak odczytu z czujnika":past?"ostatni odczyt z czasu epizodu":onSite?"odczyt z czasu alarmu; teraz glikemię mierzą "+(k.stage==="hospital"?"lekarze SOR":"ratownicy"):r.lost?(r.stale?"stary odczyt: brak danych z czujnika":"brak sygnału czujnika"):"z czujnika, świeży odczyt"));kids.push(card);
 var m=el("div","msg",k.familyText||"");m.setAttribute("data-tone",TONE[k.stage]||"");if(k.open)m.append(el("small",null,k.stage==="watch"?"":"Sprawa otwarta, dopóki poradnia nie potwierdzi wyniku."));kids.push(m);
 // Who took the family alarm of this case (2026-12-29, one case for every screen): the same alert the carers' phones run.
 if(v.family){var fc=el("div","msg");fc.setAttribute("data-tone",v.family.tone||"");fc.append(el("small",null,"Kto reaguje"));fc.append(document.createTextNode(v.family.text));kids.push(fc);}
 var list=STEPS[k.scenario==="dka"?"dka":"hypo"],at=-1;for(var i=0;i<list.length;i++)if(list[i][0]===k.stage)at=i;if(k.stage==="watch")at=-1;
 // The crew left the child at home with an adult: the ride and the SOR did not happen, so they are crossed out, not ticked.
 var ol=el("ol");ol.setAttribute("aria-label","Przebieg sprawy");list.forEach(function(s,i){var li=el("li"),skip=k.stayed&&(s[0]==="transport"||s[0]==="hospital");
  li.setAttribute("data-s",skip?"skip":i<at||(i===at&&k.stage==="closed")?"done":i===at?"now":"todo");li.append(el("i"),skip?s[1]+" (nie było potrzeby)":s[1]);ol.append(li);});kids.push(ol);
 kids.push(el("p","foot","Ten telefon tylko czyta sprawę: nie wysyła SMS-ów ani powiadomień poza pokazem i nie podaje dawek."));
 app.replaceChildren.apply(app,kids);}
function poll(){var my=++seq;return fetch("/api/loop",{headers:{"X-GlukoCare-View":"C"}}).then(function(r){if(!r.ok)throw new Error("http");return r.json();}).then(function(j){
  // A late answer never repaints an older moment: an older request, or an older version of the same case, is dropped.
  if(my<applied)return;var c=j&&j.case;if(c&&shown&&shown.id===c.id&&c.version<shown.version)return;applied=my;online=true;shown=c?{id:c.id,version:c.version}:null;$("off").setAttribute("data-on","0");paintParent(j);paintParent.last=j;})
 .catch(function(){if(my<applied)return;online=false;$("off").setAttribute("data-on","1");paintParent(paintParent.last||null);});}
paintParent(null);poll();setInterval(function(){if(!document.hidden)poll();},1000);
})();
</script>
</body></html>`;
