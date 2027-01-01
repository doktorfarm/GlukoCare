// Pokaz (/makieta, 2027-01-01, owner: "pokaz to powinien być prosty… z użyciem załączonych mockupów; co się dzieje,
// integracje, przekierowaniem na podstronie"): one case of the dashboards (/api/loop) on three drawn devices, for a
// presenter on a laptop, without scrolling. Above them only the situation, one "▶ Zacznij pokaz" and one line "Teraz";
// below them links to the pages that tell what happens in the system (the seven stations, clinic ⇄ SOR, the Sfera rule).
//   • phone: Ola's screen of the phone app (/?widok=pacjent&ekran=1), or, by the switch above it, the family app's
//     parent screen (/?widok=rodzic); both frames keep running, only one is seen;
//   • laptop: the clinic's dashboard (/pulpit?rola=poradnia), the doctor's monitor in the clinic;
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

/** The devices: id, drawn as, who, the frame address. Patient and parent share one drawn phone (a switch above it picks
 * whose screen it shows, 2027-01-01); the laptop is the clinic's dashboard; the tablet the crew's, then the SOR's. */
export const MOCKUP_DEVICES = Object.freeze([
  Object.freeze(["patient", "phone", "Ola, 9 lat", "/?widok=pacjent&osadzony=1&ekran=1"]),
  Object.freeze(["parent", "phone", "Rodzic", "/?widok=rodzic&osadzony=1"]),
  Object.freeze(["clinic", "laptop", "Poradnia diabetologiczna", "/pulpit?rola=poradnia&osadzony=1"]),
  Object.freeze(["crew", "tablet", "ZRM / SOR", "/pulpit?rola=zrm&osadzony=1&karty=M,E"]),
]);

/** Where "what happens in the system" lives now (2027-01-01, owner: "integracje… przekierowaniem na podstronie"):
 * key of the site bar's paths, title, one line. */
export const MOCKUP_DEEPER = Object.freeze([
  Object.freeze(["flow", "Pulpity i integracje", "7 stacji sprawy, poradnia ⇄ SOR, liczniki, historia"]),
  Object.freeze(["sphere", "Sfera: wczesny alarm", "progi i reguła prognozy za 30 minut"]),
  Object.freeze(["path", "Ścieżka postępowania", "drzewo decyzji krok po kroku, czasy, warianty"]),
]);

const chips = MOCKUP_SCENARIOS.map(([v, name, sub], i) =>
  '<button type="button" class="chip" data-v="' + v + '" aria-pressed="' + (i ? "false" : "true") + '" title="' + sub + '">' + name + "</button>").join("");

const amp = (/** @type {string|null} */ src) => String(src).replace(/&/g, "&amp;");
const frame = (/** @type {readonly (string|null)[]} */ [id, , who, src]) => '<iframe src="' + amp(src) + '" title="Ekran: ' + who + '" id="fr-' + id + '"' + (id === "parent" ? " hidden" : "") + "></iframe>";
const [PAT, PAR, CLI, CREW] = MOCKUP_DEVICES;
const DEVICES_HTML =
  '<figure class="dev phone" id="dev-phone"><div class="who" id="who" role="group" aria-label="Czyj telefon">' +
  '<button type="button" data-who="patient" aria-pressed="true">Ola</button><button type="button" data-who="parent" aria-pressed="false">Rodzic</button></div>' +
  '<div class="body"><div class="screen" id="scr-phone">' + frame(PAT) + frame(PAR) + '</div></div>' +
  '<figcaption><b id="cap-phone-who">Telefon Oli (9 lat)</b><span id="cap-phone">ekran dziecka z Aplikacji rodziny</span></figcaption></figure>\n' +
  '<figure class="dev laptop" id="dev-clinic"><div class="body"><div class="screen" id="scr-clinic">' + frame(CLI) + '</div></div><div class="base" aria-hidden="true"></div>' +
  '<figcaption><b>Laptop w poradni</b><span id="cap-clinic">pulpit lekarza poradni diabetologicznej</span></figcaption></figure>\n' +
  '<figure class="dev tablet" id="dev-crew"><div class="body"><div class="screen" id="scr-crew">' + frame(CREW) + '</div></div>' +
  '<figcaption><b>Tablet ZRM / SOR</b><span id="cap-crew">pulpit zespołu ZRM</span></figcaption></figure>';

/** @param {Record<string,string>} paths the site bar's paths (worker or static copy) */
export const mockupDeeper = (paths) => MOCKUP_DEEPER.map(([k, t, sub]) =>
  '<a class="deep" id="deep-' + k + '" href="' + paths[k] + '"><b>' + t + ' →</b><span>' + sub + "</span></a>").join("");

export const MOCKUP_PAGE = String.raw`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#070b16">
<title>GlukoCare • Pokaz: jedna sprawa na trzech urządzeniach</title>
<style>
${SITE_NAV_CSS}
:root{color-scheme:dark;--bg:#070b16;--text:#e8eefc;--muted:#97a4c6;--line:rgba(140,170,255,.16);--blue:#5b8cff;--ok:#34d399;--warn:#fbbf24;--bad:#fb7185}
*{box-sizing:border-box}html{background:var(--bg)}
body{margin:0;color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;background:var(--bg)}
.wrap{display:flex;flex-direction:column;height:calc(100vh - 57px);height:calc(100dvh - 57px)}
.head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;padding:12px 24px 4px;max-width:1480px;width:100%;margin:0 auto}
.head h1{margin:0;font-size:24px;line-height:1.2;letter-spacing:-.02em;font-weight:700}
.head h1 small{display:block;font-size:13px;font-weight:500;color:var(--muted);letter-spacing:0;margin-top:2px}
.sp{flex:1}
.acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip,.play,.who button{font:inherit;cursor:pointer;border-radius:999px;min-height:40px;padding:6px 14px;border:1px solid var(--line);background:rgba(22,32,58,.7);color:var(--text);font-size:14px;font-weight:600}
.chip[aria-pressed="true"],.who button[aria-pressed="true"]{border-color:rgba(143,176,255,.7);background:#1a2647;color:#cfe0ff}
.play{background:#2563eb;border:0;color:#fff;padding:6px 20px;font-size:15px;min-height:44px}
.play[data-on="1"]{background:#e11d48}
:is(.chip,.play,.who button,.deep):focus-visible{outline:3px solid #8fb0ff;outline-offset:2px}
.now{max-width:1480px;width:100%;margin:0 auto;padding:6px 24px 4px;display:flex;gap:12px;align-items:baseline;min-height:46px}
.now .tag{flex:none;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a9c2ff;padding:3px 9px;border-radius:999px;border:1px solid rgba(91,140,255,.35);background:rgba(91,140,255,.12)}
.now p{margin:0;font-size:16px;line-height:1.4}.now p b{color:#fff}.now .prog{flex:none;margin-left:auto;color:var(--muted);font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap}
.now[data-step="1"] .tag{color:#fde68a;border-color:rgba(251,191,36,.45);background:rgba(251,191,36,.12)}
.stage{flex:1;min-height:0;overflow:hidden;width:100%;max-width:1600px;margin:0 auto;display:flex;justify-content:center;align-items:flex-end;gap:var(--gap,32px);padding:6px 24px 8px}
.dev{margin:0;display:flex;flex-direction:column;align-items:center;gap:8px;flex:none}
.dev .body{position:relative;width:var(--w,300px);height:var(--h,620px);border-radius:calc(var(--w,300px)*.15);padding:calc(var(--w,300px)*.035);
 background:#15171c;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.14),inset 0 0 0 5px #08090c,0 24px 48px -22px rgba(0,0,0,.55)}
/*pastel:keep*/.dev .body{background:#15171c}.dev.laptop .base{background:linear-gradient(#d9dce3,#aeb3bd)}/*pastel:end*/
.dev.tablet .body{border-radius:calc(var(--h,500px)*.06);padding:calc(var(--h,500px)*.035)}
.dev.laptop .body{border-radius:calc(var(--w,600px)*.022) calc(var(--w,600px)*.022) 0 0;padding:calc(var(--w,600px)*.018)}
.dev.laptop .base{width:calc(var(--w,600px)*1.16);height:calc(var(--w,600px)*.03);margin-top:-8px;border-radius:0 0 calc(var(--w,600px)*.03) calc(var(--w,600px)*.03);position:relative}
.dev.laptop .base::before{content:"";position:absolute;left:50%;top:0;width:16%;margin-left:-8%;height:40%;border-radius:0 0 8px 8px;background:rgba(0,0,0,.18)}
.dev.phone .body::after{content:"";position:absolute;top:calc(var(--w,300px)*.06);left:50%;width:28%;height:calc(var(--w,300px)*.07);margin-left:-14%;border-radius:999px;background:#000;z-index:2}
.screen{position:relative;width:100%;height:100%;overflow:hidden;border-radius:calc(var(--w,300px)*.115);background:#040814}
.dev.tablet .screen{border-radius:calc(var(--h,500px)*.03)}.dev.laptop .screen{border-radius:3px}
.screen iframe{position:absolute;left:0;top:0;border:0;transform-origin:0 0;background:#040814}.screen iframe[hidden]{display:block;visibility:hidden}
.who{display:flex;gap:6px}.who button{min-height:36px;padding:4px 14px;font-size:13.5px}
figcaption{display:flex;flex-direction:column;align-items:center;gap:1px;font-size:14px;line-height:1.25;text-align:center;max-width:calc(var(--w,300px)*1.2)}
figcaption span{color:var(--muted);font-size:13px}
.deeper{max-width:1480px;width:100%;margin:0 auto;padding:4px 24px 12px;display:flex;flex-wrap:wrap;align-items:stretch;gap:10px}
.deeper .lbl{flex:none;align-self:center;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-right:4px}
.deep{flex:1 1 220px;display:flex;flex-direction:column;gap:2px;padding:9px 14px;border-radius:12px;border:1px solid var(--line);background:rgba(22,32,58,.5);color:var(--text);text-decoration:none;font-size:14px;min-height:44px}
.deep b{color:#8fb0ff}.deep span{color:var(--muted);font-size:12.5px}.deep:hover{border-color:rgba(143,176,255,.6)}
.note{max-width:1480px;width:100%;margin:0 auto;padding:0 24px 10px;color:var(--muted);font-size:12.5px;line-height:1.45}
/* On a phone: flat screens at full width, no device frame, no camera island, no scaling. */
html[data-flat] .stage{padding:4px 12px 12px;gap:18px}html[data-flat] .dev{width:100%}
html[data-flat] .dev .body,html[data-flat] .dev.tablet .body,html[data-flat] .dev.laptop .body{border-radius:18px;padding:0;background:none;box-shadow:none;border:1px solid var(--line)}
html[data-flat] .dev.phone .body::after,html[data-flat] .dev.laptop .base{display:none}html[data-flat] .screen,html[data-flat] .dev.tablet .screen,html[data-flat] .dev.laptop .screen{border-radius:17px}
html[data-flat] figcaption{max-width:none;order:-2;align-items:flex-start;text-align:left;width:100%}html[data-flat] .who{order:-1;align-self:flex-start}
/* Narrow screens: the devices one under another; the page scrolls. */
@media(max-width:999px),(max-height:619px){.wrap{height:auto}.stage{overflow:visible;flex-direction:column;align-items:center}.now{flex-wrap:wrap}.now .prog{margin-left:0}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>${siteNav(NAV_WORKER, "show")}
<div class="wrap">
<header class="head"><h1>Pokaz: jedna sprawa, trzy urządzenia<small>Telefon rodziny, laptop w poradni, tablet ZRM i SOR. Dane fikcyjne, czasy przyspieszone.</small></h1><span class="sp"></span>
<div class="acts"><div class="chips" id="chips" role="group" aria-label="Sytuacja">${chips}</div>
<button type="button" class="play" id="play">▶ Zacznij pokaz</button></div></header>
<div class="now" id="now" aria-live="polite"><span class="tag" id="nowTag">Teraz</span><p id="nowText">Wybierz sytuację i naciśnij „▶ Zacznij pokaz”. Każde urządzenie widzi tylko to, co jego roli wolno.</p><span class="prog" id="prog"></span></div>
<main class="stage" id="stage">
${DEVICES_HTML}
</main>
<nav class="deeper" id="deeper" aria-label="Co dzieje się w systemie"><span class="lbl">Co dzieje się w systemie</span>${mockupDeeper(NAV_WORKER)}</nav>
<p class="note">Karetkę wysyła dyspozytor 112, poza systemem. System nie podaje dawek, a kontakt z rodziną nie jest dowodem udzielenia pomocy.</p>
</div>
<script>
/* mockup */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var V={phone:[390,844],laptop:[1200,750],tablet:[1180,820]},picked="hypo:wf",auto=false,stepUntil=0,stepTimer=null,story="";
var DEV=[["patient","phone"],["parent","phone"],["clinic","laptop"],["crew","tablet"]],BODY={phone:"dev-phone",laptop:"dev-clinic",tablet:"dev-crew"};
function setSize(kind,w,h){var b=$(BODY[kind]);b.style.setProperty("--w",Math.round(w)+"px");b.style.setProperty("--h",Math.round(h)+"px");}
function scaleFrames(){DEV.forEach(function(d){var f=$("fr-"+d[0]),s=f.parentNode,k=s.clientWidth/V[d[1]][0];f.style.width=V[d[1]][0]+"px";f.style.height=Math.round(s.clientHeight/k)+"px";f.style.transform="scale("+k+")";});}
// ---- Sizes: the three devices side by side under the header on a laptop; one under another on a narrower screen ----
// On a phone itself no phone is drawn inside the phone (2026-12-29 UX audit): each screen fills the width at its own size.
function fit(){var st=$("stage"),cs=getComputedStyle(st);
 if(matchMedia("(max-width:599px),(max-height:500px)").matches){document.documentElement.dataset.flat="1";var fw=st.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),fh=innerWidth>innerHeight?Math.max(300,innerHeight-16):Math.max(520,Math.round(innerHeight*0.82));
  ["phone","laptop","tablet"].forEach(function(k){setSize(k,fw,fh);});DEV.forEach(function(d){var f=$("fr-"+d[0]);f.style.width="100%";f.style.height="100%";f.style.transform="none";});return;}
 delete document.documentElement.dataset.flat;
 var narrow=matchMedia("(max-width:999px),(max-height:619px)").matches,s;
 if(narrow){s=Math.min((innerWidth-64)/1.16,700);}
 else{var gap=Math.round(Math.max(18,Math.min(40,innerWidth*0.022)));st.style.setProperty("--gap",gap+"px");
  var W=st.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-2*gap-24,H=st.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)-96;
  // s = laptop lid width: laptop 1.16 s wide (base), tablet 0.84 s, phone 0.33 s; the phone is the tallest, 0.76 s.
  s=Math.min(W/2.33,H/0.76);}
 var lh=s*V.laptop[1]/V.laptop[0]+2*s*0.018,tw=s*0.84,th=(tw-2*0.035*tw/1.5)/(V.tablet[0]/V.tablet[1])+0.07*tw/1.5,ph=narrow?Math.min(700,innerHeight*0.8):s*0.76,pw=ph/(V.phone[1]/V.phone[0]*1.07);
 if(narrow){tw=s;th=tw/1.38;}
 setSize("laptop",s,lh);setSize("tablet",tw,th);setSize("phone",pw,ph);scaleFrames();}
addEventListener("resize",fit);if(window.ResizeObserver)new ResizeObserver(fit).observe($("stage"));fit();
// ---- Whose phone: Ola's screen or the parent's (both frames keep running, only one is seen) ----
var whoEls=document.querySelectorAll("#who button"),WHO={patient:["Telefon Oli (9 lat)","ekran dziecka z Aplikacji rodziny"],parent:["Telefon rodzica","podgląd sprawy z Aplikacji rodziny"]};
function pickWho(w){for(var i=0;i<whoEls.length;i++)whoEls[i].setAttribute("aria-pressed",String(whoEls[i].getAttribute("data-who")===w));
 $("fr-patient").hidden=w!=="patient";$("fr-parent").hidden=w!=="parent";$("cap-phone-who").textContent=WHO[w][0];$("cap-phone").textContent=WHO[w][1];}
for(var j=0;j<whoEls.length;j++)whoEls[j].onclick=function(){pickWho(this.getAttribute("data-who"));};
// ---- Situation and play ----
var chipEls=document.querySelectorAll("#chips .chip");
function paintChips(){for(var i=0;i<chipEls.length;i++)chipEls[i].setAttribute("aria-pressed",String(chipEls[i].getAttribute("data-v")===picked));}
for(var i=0;i<chipEls.length;i++)chipEls[i].onclick=function(){picked=this.getAttribute("data-v");paintChips();};
function tablet(){var f=$("fr-crew");return f&&f.contentWindow;}
function send(msg){var w=tablet();if(w)w.postMessage(msg,location.origin);}
$("play").onclick=function(){if(auto){send({type:"glukocare-stop"});return;}stepUntil=0;send({type:"glukocare-play",variant:picked});$("play").disabled=true;setTimeout(function(){$("play").disabled=false;},1500);};
function paintPlay(){$("play").textContent=auto?"■ Zatrzymaj":"▶ Zacznij pokaz";$("play").setAttribute("data-on",auto?"1":"0");}
// ---- What the tablet tells: what is true now, and each step window's words for as long as it takes to read ----
function paintNow(){if(Date.now()<stepUntil)return;$("now").setAttribute("data-step","0");$("nowTag").textContent="Teraz";if(story)$("nowText").textContent=story;}
addEventListener("message",function(ev){if(ev.origin!==location.origin||ev.source!==tablet())return;var d=ev.data||{};
 if(d.type==="glukocare-desk"){auto=!!d.auto;paintPlay();story=d.story||"";if(d.variant){var v=d.variant;for(var i=0;i<chipEls.length;i++)if(chipEls[i].getAttribute("data-v")===v&&picked!==v&&d.auto){picked=v;paintChips();}}
  $("prog").textContent=d.total?(d.open?"Etap "+Math.min(d.done+1,d.total)+" z "+d.total+(d.next?": "+d.next:""):"Wszystkie etapy zrobione"):"";
  $("cap-crew").textContent=d.view==="E"?"pulpit SOR (pacjent przyjęty)":d.view==="M"?"pulpit zespołu ZRM":"";paintNow();}
 else if(d.type==="glukocare-step"){var ms=Math.max(2500,Number(d.ms)||0);stepUntil=Date.now()+ms;$("now").setAttribute("data-step","1");$("nowTag").textContent=String(d.w||"Krok");
  var p=$("nowText");p.replaceChildren();var b=document.createElement("b");b.textContent=String(d.t||"");p.append(b," ",String(d.x||""));clearTimeout(stepTimer);stepTimer=setTimeout(paintNow,ms+50);}});
})();
</script>
</body></html>`;
