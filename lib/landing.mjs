// The page /start: a product-style landing page that leads into the working system. The opening is a Three.js scene
// (two LCD monitors, clinic and SOR, and the CGM reader) that a GSAP timeline flies through with the scroll, moving one
// fictional case state that all three screens paint in the same frame; then a watch dial "Każda minuta się liczy",
// the case line (seven stations), figures, roles and the research model with its caveats. Kept short on purpose:
// one way in (Wejdź do systemu), everything for experts sits in the top bar's "Więcej" menu (lib/site-nav.mjs). The
// script is landing/scene.js, bundled with Three.js and GSAP into lib/landing-scene.mjs (scripts/build-landing.mjs)
// and inlined here, because the CSP allows no script from elsewhere. Without WebGL the HTML devices below stay. "Wejdź
// do systemu" opens /pulpit and plays a fictional case. Fictional data only; no API calls, nothing kept.
// Right under the opening, "Przewodnik AI na żywo" (lib/guide.mjs): the Komunikator talks on the left and drives the real
// dashboards framed on the right (/pulpit?wbudowany=1, same origin, postMessage). The landing page itself still calls no
// API: the framed dashboards do, exactly as when opened on their own. The frame loads only when the visitor starts.

import {READER_SVG,READER_CSS} from "./reader-art.mjs";
import {LANDING_SCENE} from "./landing-scene.mjs";
import {siteNav,NAV_WORKER,SITE_NAV_CSS} from "./site-nav.mjs";
import {GUIDE_TOUR,GUIDE_CHIPS,GUIDE_HELLO,GUIDE_HELP,GUIDE_ROLES,GUIDE_ROLE_NAMES,guideCommand} from "./guide.mjs";
import {ASSISTANT_KB,answerFor} from "./assistant.mjs";
import {SOUND_CONTROLS,SOUND_CSS,SOUND_LOGIC} from "./alert-sound.mjs";
import {LANDING_CITY} from "./landing-city.mjs";
import {HIPO_VALIDATION,HIPO_CAVEATS} from "./hipo-validation.mjs";

/** Where the guide's links and its framed dashboards live: worker paths here, file names on Pages (hosted/build.mjs).
 * @param {{start:string,show:string,tech:string,phone:string,all:string,city:string,gdansk:string,path:string,sphere:string,ai:string}} p */
export const guideLinks = (p) => ({ desk: p.show.split("?")[0], start: p.start, show: p.show, step: p.show + "&tempo=krok", tech: p.tech, phone: p.phone, all: p.all, city: p.city, path: p.path, sphere: p.sphere, ai: p.ai, gdansk: p.gdansk });
/** The guide's data and code as the page carries them; hosted/build.mjs swaps GUIDE_LINKS_WORKER for the Pages one. */
export const GUIDE_LINKS_WORKER = "var LINKS=" + JSON.stringify(guideLinks(NAV_WORKER)) + ";";




/** "Glukagon jak AED": the city programme drawn from the Gdańsk plan (lib/landing-city.mjs, precomputed). */
const C = LANDING_CITY;
const KIND_COLOR = /** @type {Record<string,string>} */ ({ cabinet: "#ff7ad9", station: "#ffd166", allday: "#34d399", pharmacy: "#6cc4ff", school: "#a78bfa" });
const CITY_MAP = '<svg viewBox="0 0 1000 ' + C.height + '" role="img" aria-label="Gdańsk: granice dzielnic i proponowane miejsca zestawów glukagonu (plan demo)">' +
  '<path class="sea" d="' + C.sea + '"/>' + C.districts.map(d => '<path class="ds" d="' + d + '"/>').join("") +
  C.plans.map(p => '<g class="kits" data-n="' + p.count + '">' + p.kits.map((k, i) => '<circle cx="' + k[0] + '" cy="' + k[1] + '" r="9" fill="' + (KIND_COLOR[k[2]] || "#fff") + '" style="--i:' + i + '"/>').join("") + "</g>").join("") + "</svg>";
const pct = (/** @type {number} */ x) => String(x).replace(".", ",");
const CITY_FIGS = C.plans.map(p => '<div class="cfig" data-n="' + p.count + '"><div><b>' + pct(p.before) + '%</b><span>mieszkańców ma zestaw tam i z powrotem do 8 minut, czyli zanim zwykle dojedzie karetka (w nocy ' + pct(p.nightBefore) + '%)</span></div>' +
  '<div><b>' + pct(p.within15) + '%</b><span>ma zestaw tam i z powrotem do 15 minut</span></div><div><b>' + pct(p.meanMin).replace(/,0$/, "") + ' min</b><span>średnio w jedną stronę do najbliższego zestawu</span></div></div>').join("");

/** The guide's script: lib/guide.mjs and the Komunikator's answers copied in as source, then the conversation and the
 * frame control. Self-contained ES5 like the other page scripts. */
const V = HIPO_VALIDATION, VX = V.external;
const vBar = (/** @type {string} */ label, /** @type {number} */ model, /** @type {number} */ trend, /** @type {string} */ id) =>
  '<div class="vrow" data-v="' + id + '"><h3>' + label + '</h3>' +
  '<div class="bar m"><div class="lab"><span>model badawczy</span><b>' + model + '</b></div><div class="tr"><div class="fi" style="--w:' + model + '%"></div></div></div>' +
  '<div class="bar"><div class="lab"><span>zwykły alarm z trendu</span><b>' + trend + '</b></div><div class="tr"><div class="fi" style="--w:' + trend + '%"></div></div></div></div>';
const VAL_BARS = VX.rows.map(r => vBar(r.label, r.model, r.trend, r.id)).join("");
const VAL_AGES = '<table class="vage"><caption>Spadki poniżej 54 mg/dl według wieku (na 100, ten sam punkt alarmów)</caption><thead><tr><th scope="col">Wiek</th><th scope="col">Osoby</th><th scope="col">Model</th><th scope="col">Trend</th></tr></thead><tbody>' +
  VX.ages.map(a => '<tr><th scope="row">' + a.ages + '</th><td>' + a.people + '</td><td><b>' + a.model + '</b></td><td>' + a.trend + '</td></tr>').join("") + '</tbody></table>';
const VAL_CAVEATS = '<ul class="vcave">' + HIPO_CAVEATS.map(c => '<li>' + c + '</li>').join("") + '</ul>';
const GUIDE_SCRIPT = "<script>\n/* guide */\n(function(){\n\"use strict\";\n" + GUIDE_LINKS_WORKER + "\n" +
  "var TOUR=" + JSON.stringify(GUIDE_TOUR) + ",CHIPS=" + JSON.stringify(GUIDE_CHIPS) + ",HELLO=" + JSON.stringify(GUIDE_HELLO) +
  ",HELP=" + JSON.stringify(GUIDE_HELP) + ",ROLES=" + JSON.stringify(GUIDE_ROLES) + ",NAMES=" + JSON.stringify(GUIDE_ROLE_NAMES) +
  ",KB=" + JSON.stringify(ASSISTANT_KB) + ",CITY30=" + JSON.stringify(String(C.plans[1].before).replace(".", ",") + "%") + ";\n" + "var guideCommand=" + guideCommand.toString() + ";\nvar answerFor=" + answerFor.toString() + ";\n" + SOUND_LOGIC + "\n" + String.raw`
var $=function(id){return document.getElementById(id);};
var log=$("gLog"),frame=$("gFrame"),cover=$("gCover"),orb=$("gOrb"),at=-1,desk=null,loaded=false,queue=[],lastPop="",lastCase="",ended="";
var reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
// Voice and sound (the same player as the old Komunikator page): off until the visitor turns it on; then answers and
// the windows of the case are read aloud, an emergency answer gets the alarm sound.
var SND=soundSetup({page:"przewodnik",repeatMs:ALERT_REPEAT_MS,repeats:ALERT_REPEATS,onEnable:function(){return {key:"on",sound:"soft",title:"",say:"Dźwięk i głos włączone. Przewodnik będzie czytał odpowiedzi i kroki sprawy na głos. Dane fikcyjne.",notify:false,vibrate:[60],repeat:false};}});
function voice(a){SND.play(assistantCue(a));}
$("gOpen").href=LINKS.desk;
function say(text,cls,links){var li=document.createElement("li");li.className=cls||"ai";li.textContent=text;
 (links||[]).forEach(function(l){var a=document.createElement("a");a.href=l.href;a.textContent=l.label;if(l.blank){a.target="_blank";a.rel="noopener";}li.append(document.createElement("br"),a);});
 log.append(li);log.scrollTop=log.scrollHeight;return li;}
function think(){orb.dataset.state="think";setTimeout(function(){if(orb.dataset.state==="think")orb.dataset.state="idle";},reduced?0:600);}
// The frame: loaded on the first start, then every command goes to it; commands before it answers wait in a queue.
function ensure(){if(frame.getAttribute("src"))return;cover.hidden=true;frame.src=LINKS.desk+(LINKS.desk.indexOf("?")<0?"?":"&")+"wbudowany=1&rola=centrum";}
function post(m){ensure();m.gc="guide";if(!loaded){queue.push(m);return;}frame.contentWindow.postMessage(m,location.origin);}
window.addEventListener("message",function(ev){if(ev.source!==frame.contentWindow||ev.origin!==location.origin)return;var d=ev.data;if(!d||d.gc!=="desk")return;
 if(!loaded&&d.ready){loaded=true;var w=queue.splice(0);w.forEach(function(m){frame.contentWindow.postMessage(m,location.origin);});}
 desk=d;onDesk(d);});
function lk(to){return {label:to.label,href:LINKS[to.to]||LINKS.show};}
function stage(i,quiet){at=Math.max(0,Math.min(TOUR.length-1,i));var s=TOUR[at];post({cmd:"role",arg:s.role});paintTour();if(!quiet)say((at+1)+"/"+TOUR.length+" · "+s.title+"\n"+s.text);}
function paintTour(){var b=document.querySelectorAll("#gTour button");for(var i=0;i<b.length;i++){if(i===at)b[i].setAttribute("aria-current","step");else b[i].removeAttribute("aria-current");}}
function status(){if(!desk||!desk.kase)return "Sprawa jeszcze nie ruszyła. Napisz „start”.";var k=desk.kase;
 return (k.open?"Etap "+Math.min(k.at,k.of)+" z "+k.of+(k.stage?": "+k.stage:"")+". Prowadzi: "+k.owner+".":"Pętla zamknięta.")+(k.story?"\n"+k.story:"")+(desk.auto?"":"\nPokaz stoi: napisz „wznów” albo „krok”.");}
var VARIANTS={"hypo:wf":"Szkoła po WF","hypo:night":"Noc po treningu","hypo:senior":"Osoba starsza sama","dka:sick":"Kwasica w chorobie"};
function run(c){switch(c.cmd){
 case "start":ended="";lastPop="";post({cmd:"start",arg:c.arg});stage(0,true);say("Uruchamiam sprawę „"+(VARIANTS[c.arg]||"Szkoła po WF")+"” na serwerze demo.\n"+TOUR[0].text);break;
 case "tour":if(!desk||!desk.kase)run({cmd:"start",arg:"hypo:wf"});else stage(at+1);break;
 case "next":if(!frame.getAttribute("src")){run({cmd:"start",arg:"hypo:wf"});break;}if(at>=TOUR.length-1){say("To ostatni etap. Napisz „start”, aby zacząć od nowa, albo „pokaż SOR”, aby wrócić do jednego systemu.");break;}stage(at+1);break;
 case "back":if(at<=0){say("Jesteśmy na początku. Napisz „dalej”, aby przejść do pacjenta.");break;}stage(at-1,true);say("Wracam do: "+TOUR[at].title+". Sprawy nie cofam: serwer nie cofa kroków, a spóźniona wiadomość nie zmienia, kto prowadzi.");break;
 case "pause":if(!desk||!desk.kase){say("Nic jeszcze nie gra. Napisz „start”.");break;}post({cmd:"pause"});say("Pauza. Sprawa stoi na serwerze w tym miejscu. Napisz „wznów” albo „krok”.");break;
 case "resume":if(!desk||!desk.kase){run({cmd:"start",arg:"hypo:wf"});break;}post({cmd:"live"});post({cmd:"resume"});say("Wznawiam na żywo.");break;
 case "step":if(!desk||!desk.kase){run({cmd:"start",arg:"hypo:wf"});post({cmd:"stepMode"});break;}if(desk.auto&&desk.step&&!desk.waiting){say("Poprzedni krok jeszcze trwa, na przykład karetka jest w drodze. Gdy system skończy, pulpit poczeka na kolejne „krok”.");break;}post({cmd:"step"});say("Jeden krok. Tryb krok po kroku: każdy następny krok po słowie „krok”.");break;
 case "stepMode":post({cmd:"stepMode"});say("Tryb krok po kroku: sprawa czeka na „krok”.");break;
 case "live":post({cmd:"live"});say("Na żywo: sprawa idzie sama, okna wyjaśniają każdy krok.");break;
 case "role":post({cmd:"role",arg:c.arg});for(var i=0;i<TOUR.length;i++)if(TOUR[i].role===c.arg&&!(c.arg==="S"&&i>0)){at=i;paintTour();say(NAMES[c.arg]+": "+TOUR[i].text);return;}say("Pokazuję: "+NAMES[c.arg]+".");break;
 case "open":var o={phone:["Aplikacja rodzica i opiekunów",LINKS.phone],sphere:["Sfera AI",LINKS.sphere],path:["Ścieżka krok po kroku",LINKS.path]}[c.arg];say("Ten system otwieram obok, w nowej karcie. Ta sama sprawa demo, inny ekran.","ai",[{label:o[0]+" ↗",href:o[1],blank:true}]);break;
 case "city":var sec2=$("miasto");if(sec2)sec2.scrollIntoView({behavior:reduced?"auto":"smooth",block:"start"});
  say("Glukagon jak AED: zestawy w szafkach, szkołach, aptekach i na stacjach, oznaczone na mapie. To część aplikacji i program społeczny dla miasta. Przewinąłem do planu dla Gdańska: przy 30 zestawach "+CITY30+" mieszkańców zdąży po zestaw i z powrotem w 8 minut. W hipoglikemii najpierw zawsze 112.","ai",[{label:"Plan dla Gdańska ↗",href:LINKS.gdansk,blank:true},{label:"Najbliższy zestaw ↗",href:LINKS.city,blank:true}]);break;
 case "status":say(status());break;
 case "help":say(HELP);break;}}
// One line from the visitor or a button: the Komunikator's guards first (emergency, dose, send), then commands, then answers.
function ask(text){text=String(text||"").trim();if(!text)return;say(text,"me");think();var a=answerFor(text,KB);
 if(a.id==="emergency"){orb.dataset.state="alarm";say(a.text,"alarm",a.links.map(lk));voice(a);return;}
 if(a.id==="dose"||a.id==="send"){say(a.text,a.id==="dose"?"refuse":"ai",a.links.map(lk));voice(a);return;}
 if(orb.dataset.state==="alarm")orb.dataset.state="idle";
 var c=guideCommand(text);if(c){run(c);return;}say(a.text,"ai",a.links.map(lk));voice(a);}
// What the dashboards say back: each window of the case ("Krok 2 · ZRM …") becomes a line here, then the end.
function onDesk(d){var k=d.kase;
 $("gLive").dataset.on=!k?"off":d.auto?"play":"pause";
 $("gNow").textContent=!k?"Pulpit gotowy":(NAMES[d.role]||"")+" · "+(k.open?"etap "+Math.min(k.at,k.of)+"/"+k.of+(d.auto?(d.step?(d.waiting?" · czeka na „krok”":" · krok…"):" · na żywo"):" · pauza"):"pętla zamknięta");
 chipsFor(!k||!k.open?"idle":d.auto?(d.step?"step":"play"):"pause");
 $("gState").textContent=!k?"Gotowy. Sprawa jeszcze nie ruszyła.":!k.open?"Sprawa zamknięta.":d.auto?(d.step?"Krok po kroku":"Prowadzę na żywo"):"Pauza";
 if(k&&k.id!==lastCase){lastCase=k.id;lastPop="";}
 if(d.pop&&d.pop.t!==lastPop){lastPop=d.pop.t;var li=say("","ev");var b=document.createElement("b");b.textContent=d.pop.w+": "+d.pop.t;li.append(b,document.createTextNode("\n"+d.pop.x));voice({id:"pop",tone:"calm",text:d.pop.w+". "+d.pop.t+". "+d.pop.x});}
 if(k&&!k.open&&ended!==k.id){ended=k.id;if(at<TOUR.length-1)stage(TOUR.length-1,true);say("Sprawa przeszła całą drogę i pętla jest zamknięta. Chcesz zobaczyć ten sam pomysł z innej strony?","ai",[{label:"Aplikacja rodzica ↗",href:LINKS.phone,blank:true},{label:"Sfera AI ↗",href:LINKS.sphere,blank:true},{label:"Ścieżka krok po kroku ↗",href:LINKS.path,blank:true},{label:"Glukagon w mieście ↗",href:LINKS.gdansk,blank:true}]);}}
CHIPS.forEach(function(t){var b=document.createElement("button");b.type="button";b.textContent=t;b.onclick=function(){ask(t);};$("gChips").append(b);});
// Only the commands that make sense now: before the case only "Start", while it plays "Pauza" (no "Wznów"),
// while it stands "Wznów". Typed commands still work at any time.
var WHEN={idle:["Start","Co się dzieje?","Glukagon w mieście"],play:["Pauza","Dalej","Wróć","Co się dzieje?","Pokaż SOR","Glukagon w mieście"],step:["Krok","Pauza","Dalej","Wróć","Co się dzieje?","Pokaż SOR"],pause:["Wznów","Krok","Dalej","Wróć","Co się dzieje?","Pokaż SOR"]};
function chipsFor(s){$("gChips").dataset.s=s;Array.prototype.forEach.call($("gChips").children,function(b){b.hidden=WHEN[s].indexOf(b.textContent)<0;});}
chipsFor("idle");
Array.prototype.forEach.call(document.querySelectorAll("#gTour button"),function(b){b.onclick=function(){var i=+b.dataset.i;if(!frame.getAttribute("src")){run({cmd:"start",arg:"hypo:wf"});}stage(i);};});
$("gForm").onsubmit=function(e){e.preventDefault();var v=$("gQ").value;$("gQ").value="";ask(v);};
$("gGo").onclick=function(){ask("Start");};
say(HELLO);
// Old links to the Komunikator ("Zapytaj AI" on the dashboards and the phone app) bring their question here.
// The page above the guide (pinned scenes) settles after load, so a jump to #przewodnik could land on the frame below
// the chat (live check on an iPhone, 2026-12-23). The chat head is brought into view again until the page settles,
// unless the visitor touches or scrolls first.
function toChat(){var h=document.querySelector("#przewodnik .ghead");if(!h)return;var moved=false,mark=function(){moved=true;};
 ["touchstart","wheel","keydown"].forEach(function(t){addEventListener(t,mark,{passive:true,once:true});});
 var go=function(){if(!moved)h.scrollIntoView({block:"start"});};go();[150,500,1200,2500].forEach(function(ms){setTimeout(go,ms);});addEventListener("load",go);
 // The scroll scenes measure the page again once fonts and pictures are in (they jump to the top, measure, add room for
 // the pinned scenes, jump back by pixels). On a slow machine that comes after the timers above (CI, 2026-12-23), so the
 // page height is watched too for 8 s and the chat head is put back after each change.
 // CI 2026-12-23 (PR 78): one more jump came after the last height change, without any scroll call of the page (the
 // scenes restoring their own position). So for the same 8 s, a scroll that leaves the chat head far from the top bar
 // while the visitor has not touched the page puts it back.
 if(window.ResizeObserver){var ro=new ResizeObserver(function(){setTimeout(go,60);});ro.observe(document.body);}
 var off=function(){if(moved)return;var t=h.getBoundingClientRect().top;if(t<0||t>innerHeight*0.5)setTimeout(go,60);};addEventListener("scroll",off,{passive:true});
 addEventListener("pointerdown",mark,{passive:true,once:true});
 setTimeout(function(){if(ro)ro.disconnect();removeEventListener("scroll",off);},8000);}
var first=new URL(location.href).searchParams.get("pytanie");if(first||location.hash==="#przewodnik")toChat();if(first)ask(first.slice(0,300));
// The city programme: 10, 30 or 60 kits on the Gdańsk map.
Array.prototype.forEach.call(document.querySelectorAll(".cnum button"),function(b){b.onclick=function(){var n=b.dataset.n;$("cityBox").dataset.n=n;$("cityMap").dataset.n=n;Array.prototype.forEach.call(document.querySelectorAll(".cnum button"),function(x){x.setAttribute("aria-pressed",String(x===b));});};});
// The dock in the corner leads here and hides while the guide is on screen.
var dock=$("gDock"),sec=$("przewodnik");if(window.IntersectionObserver)new IntersectionObserver(function(es){es.forEach(function(e){dock.dataset.off=e.isIntersecting?"1":"0";});},{threshold:.15}).observe(sec);
window.__guide={ask:ask,state:function(){return {at:at,desk:desk,loaded:loaded};}};
})();
</script>
`;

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
/* live guide: conversation on the left, the real dashboards framed on the right */
.guide{padding-top:clamp(90px,10vw,140px)}
.gd{display:grid;grid-template-columns:minmax(300px,4fr) minmax(0,7fr);gap:20px;margin-top:44px;align-items:stretch}
.gchat{display:flex;flex-direction:column;min-height:640px;max-height:82vh;border-radius:28px;background:linear-gradient(180deg,#12131b,#0a0a10);border:1px solid var(--line);padding:18px;gap:12px}
.ghead{scroll-margin-top:72px;display:flex;gap:12px;align-items:center}.ghead b{display:block;font-size:1.05rem}.ghead span{display:block;color:var(--muted);font-size:.85rem}
.gorb{flex:none;width:44px;height:44px;border-radius:42% 58% 63% 37%/45% 41% 59% 55%;background:radial-gradient(circle at 33% 27%,#fff 0 8%,transparent 30%),radial-gradient(circle at 72% 76%,#ff7ad9,transparent 60%),radial-gradient(circle at 26% 72%,#6cc4ff,transparent 60%),#8b7cff;box-shadow:0 0 22px rgba(139,124,255,.55);animation:gm 7s ease-in-out infinite}
.gorb[data-state="think"]{animation-duration:1.8s}.gorb[data-state="alarm"]{background:radial-gradient(circle at 33% 27%,#fff 0 8%,transparent 30%),#ff3b5c;box-shadow:0 0 0 3px #fff,0 0 0 6px #b00020,0 0 26px rgba(255,59,92,.7);animation-duration:1s}
@keyframes gm{0%,100%{border-radius:42% 58% 63% 37%/45% 41% 59% 55%}50%{border-radius:58% 42% 40% 60%/55% 60% 40% 45%}}
.gtour{list-style:none;margin:0;padding:0;display:flex;gap:6px;flex-wrap:wrap}
.gtour button{min-height:30px;padding:4px 10px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--muted);font:600 .78rem var(--font);cursor:pointer}
.gtour button[aria-current="step"]{color:#fff;border-color:var(--pink);background:rgba(255,122,217,.14)}
.glog{list-style:none;margin:0;padding:2px 4px 2px 0;flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
.glog li{max-width:92%;padding:10px 13px;border-radius:16px;font-size:.95rem;line-height:1.42;white-space:pre-line}
.glog .ai{background:rgba(255,255,255,.06);border-top-left-radius:6px}
.glog .me{align-self:flex-end;background:#1d4ed8;color:#fff;border-top-right-radius:6px}
.glog .ev{background:rgba(108,196,255,.08);border:1px solid rgba(108,196,255,.22);font-size:.88rem;color:#cfe3ff}
.glog .ev b{color:#fff}
.glog .alarm{background:#b00020;color:#fff;font-weight:600}
.glog .refuse{background:rgba(255,183,3,.12);border:1px solid rgba(255,183,3,.4)}
.glog li a{color:#8cc8ff;text-decoration:underline;margin-right:12px;display:inline-block;margin-top:6px}
.gchips{display:flex;gap:6px;flex-wrap:wrap}
.gchips button{min-height:36px;padding:6px 12px;border-radius:999px;border:1px solid rgba(140,170,255,.28);background:rgba(41,151,255,.1);color:#d7e6ff;font:600 .85rem var(--font);cursor:pointer}
.gchips button:hover{background:rgba(41,151,255,.22)}
.gform{display:flex;gap:8px}.gform input{flex:1;min-height:46px;border-radius:14px;border:1px solid var(--line);background:#07070b;color:var(--text);font:16px var(--font);padding:0 14px}
.gform button{min-height:46px;padding:0 16px;border-radius:14px;border:0;background:#0a5fcc;color:#fff;font:600 .95rem var(--font);cursor:pointer}
.gform input:focus-visible,.gform button:focus-visible,.gchips button:focus-visible,.gtour button:focus-visible{outline:3px solid #8cc8ff;outline-offset:2px}
.gnote{color:var(--dim);font-size:.78rem;line-height:1.4}
.gscreen{position:relative;border-radius:28px;overflow:hidden;border:1px solid var(--line);background:#05070f;min-height:640px;display:flex;flex-direction:column}
.gbar{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--line);font-size:.85rem;color:var(--muted)}
.gbar b{color:var(--text)}.gbar a{white-space:nowrap}
.glive{display:inline-flex;gap:7px;align-items:center}.glive i{width:8px;height:8px;border-radius:50%;background:#6e6e73}.glive[data-on="play"] i{background:#34d399;box-shadow:0 0 8px #34d399}.glive[data-on="pause"] i{background:#ffd166}
#gFrame{flex:1;width:100%;border:0;background:#05070f;min-height:600px}
.gcover{position:absolute;inset:44px 0 0;display:grid;place-items:center;align-content:center;gap:14px;text-align:center;padding:20px;background:radial-gradient(ellipse at 50% 40%,rgba(41,80,180,.35),transparent 70%),#05070f}
.gcover p{color:var(--muted);max-width:28em}
.gcover[hidden]{display:none}
.gdock{position:fixed;right:18px;bottom:18px;z-index:40;display:inline-flex;gap:10px;align-items:center;min-height:48px;padding:0 18px 0 8px;border-radius:999px;background:rgba(20,20,30,.86);border:1px solid rgba(140,170,255,.3);color:#fff;font-weight:600;font-size:.95rem;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:opacity .4s,transform .4s var(--ease)}
.gdock .gorb{width:34px;height:34px}
.gdock[data-off="1"]{opacity:0;transform:translateY(20px);pointer-events:none}
@media(max-width:900px){.gd{grid-template-columns:minmax(0,1fr)}.gchat{min-height:0;max-height:none}.glog{max-height:46vh;min-height:220px}.gscreen,#gFrame{min-height:520px}}
/* Phone (2026-12-23, "komunikator pokazuje błędy na telefonie"): the whole chat, from its head to the input box, fits on
   one screen, also after the case starts and more commands appear; stages and commands scroll sideways in one row
   instead of pushing the input box below the screen. */
@media(max-width:900px){.gchat{padding:14px;gap:10px}
.gtour,.gchips{flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;margin:0 -14px;padding:2px 14px}
.gtour::-webkit-scrollbar,.gchips::-webkit-scrollbar{display:none}
.gtour li,.gchips button{flex:none}.gtour button,.gchips button{white-space:nowrap}
.glog{flex:none;min-height:150px;max-height:46vh;height:calc(100vh - 360px);height:calc(100svh - 360px)}}
/* city programme: glucagon like an AED */
#miasto,#przewodnik{scroll-margin-top:64px}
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
   above the scene onto the guide's dashboard (2026-12-23). On a short phone the decorative watch gives way to the steps. */
@media(max-width:900px) and (max-height:760px){.time .watch{display:none}}
@media(max-width:560px){.roles{grid-template-columns:minmax(0,1fr)}.line .st text{display:none}.steps li{grid-template-columns:56px minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}html{scroll-behavior:auto}.heroS,.gl .heroS,.stmt{height:auto}.gl .hp{height:100vh}.hp,.stmt .pin{position:static;height:auto}.stmt .pin{padding:120px 0}.lift{transform:none}.js .big span{opacity:1}.js .w,.js .fade,.js .rv{opacity:1;transform:none;filter:none}.js .agel .a1,.js .agel .a2,.js .bar .fi{transform:none}}
${READER_CSS}
${SOUND_CSS}
.gsnd{margin:10px 0 0;font-size:13px;color:var(--muted,#97a4c6)}.gsnd summary{cursor:pointer;font-weight:600;min-height:32px;display:flex;align-items:center}.gsnd button{font:inherit;min-height:34px;padding:0 12px;border-radius:999px;border:1px solid rgba(120,150,220,.3);background:rgba(22,32,58,.7);color:#e8eefc;cursor:pointer}.gsnd button:disabled{opacity:.5}
</style></head><body>
<div class="aur" aria-hidden="true"><i></i><i></i></div>
${siteNav(NAV_WORKER, "start")}

<header class="heroS" id="top"><div class="hp">
<canvas id="gl" aria-hidden="true"></canvas>
<div class="in hero" id="heroTxt">
<p class="tag fade" style="--d:.05s"><i></i>Prototyp na danych fikcyjnych</p>
<h1><span class="ln"><span class="w" style="--d:.15s">Nowa</span> <span class="w" style="--d:.3s">era</span></span><span class="ln"><span class="w grad" style="--d:.5s">szybkiej</span> <span class="w grad" style="--d:.65s">pomocy.</span></span></h1>
<p class="lead fade" style="--d:1s">W hipoglikemii liczą się minuty. Jedna wspólna sprawa dla rodziny, szkoły, karetki, SOR i poradni.</p>
<div class="acts fade" style="--d:1.2s"><a class="btn glow" id="enter" href="/pulpit?start=1">Wejdź do systemu i odtwórz sprawę</a><a class="btn ghost" id="toGuide" href="#przewodnik">Zacznij z przewodnikiem AI</a></div>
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

<section class="in guide" id="przewodnik" aria-labelledby="gH">
<h2 class="rv" id="gH">Przewodnik AI <span class="grad">na żywo.</span></h2>
<p class="lead rv" style="--d:.1s">Jeden komunikator do wszystkiego: odpowiada na pytania i opowiada sprawę. Uruchamia prawdziwą, fikcyjną sprawę na serwerze demo i prowadzi przez systemy: pacjent, poradnia, ZRM, SOR. Mów do niego: start, pauza, dalej, pokaż SOR, albo zadaj pytanie.</p>
<div class="gd">
<div class="gchat" role="region" aria-label="Rozmowa z przewodnikiem">
<div class="ghead"><i class="gorb" id="gOrb" data-state="idle" aria-hidden="true"></i><div><b>Przewodnik AI · jeden komunikator</b><span id="gState">Gotowy. Sprawa jeszcze nie ruszyła.</span></div></div>
<ol class="gtour" id="gTour" aria-label="Etapy przewodnika"><li><button type="button" data-i="0">1. Start</button></li><li><button type="button" data-i="1">2. Pacjent</button></li><li><button type="button" data-i="2">3. Poradnia</button></li><li><button type="button" data-i="3">4. ZRM</button></li><li><button type="button" data-i="4">5. SOR</button></li><li><button type="button" data-i="5">6. Koniec</button></li></ol>
<ul class="glog" id="gLog" aria-live="polite"></ul>
<div class="gchips" id="gChips" role="group" aria-label="Polecenia"></div>
<form class="gform" id="gForm" autocomplete="off"><label for="gQ" class="sr" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Polecenie albo pytanie</label><input id="gQ" placeholder="Napisz: start, pauza, dalej, pokaż SOR…" maxlength="200"><button id="gSend" type="submit">Wyślij</button></form>
<details class="gsnd" id="gSnd"><summary>Głos i dźwięk</summary>${SOUND_CONTROLS}</details>
<p class="gnote">Reguły i słowa kluczowe, bez modelu językowego i bez klucza. Nic nie wychodzi na zewnątrz: bez SMS, połączeń i zgłoszeń. W nagłym stanie naprawdę dzwoń pod 112.</p>
</div>
<div class="gscreen">
<div class="gbar"><span class="glive" id="gLive" data-on="off"><i></i><span id="gNow">Pulpit czeka na start</span></span><a id="gOpen" href="/pulpit" target="_blank" rel="noopener">Otwórz pełny pulpit ↗</a></div>
<iframe id="gFrame" title="Pulpit GlukoCare sterowany przez przewodnika"></iframe>
<div class="gcover" id="gCover"><button class="btn glow" id="gGo" type="button">▶ Uruchom przewodnika</button><p>Ruszy fikcyjna sprawa „Szkoła po WF”. Pulpit poniżej to ten sam system co w Pokazie, a nie nagranie.</p></div>
</div>
</div>
</section>
<a class="gdock" id="gDock" href="#przewodnik" data-off="0"><i class="gorb" aria-hidden="true"></i>Przewodnik AI</a>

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
<a class="role" style="--rc:var(--s)" href="/pulpit?rola=centrum&start=1"><h3><i></i>Centrum</h3><p>Siedem stacji sprawy i kto ją teraz prowadzi.</p><span>Otwórz centrum</span></a>
<a class="role" style="--rc:var(--k)" href="/pulpit?rola=poradnia&start=1"><h3><i></i>Poradnia</h3><p>Zapis czujnika, karta z SOR, nowy plan.</p><span>Otwórz poradnię</span></a>
<a class="role" style="--rc:var(--e)" href="/pulpit?rola=sor&start=1"><h3><i></i>SOR</h3><p>Przyjęcie, karta z poradni, kryteria.</p><span>Otwórz SOR</span></a>
<a class="role" style="--rc:var(--m)" href="/pulpit?rola=zrm&start=1"><h3><i></i>ZRM</h3><p>Mapa, ocena po glukagonie, decyzja o transporcie.</p><span>Otwórz ZRM</span></a>
<a class="role" style="--rc:var(--c)" href="/pulpit?rola=pacjent&start=1"><h3><i></i>Pacjent i rodzic</h3><p>Czytnik i jedno zdanie: kto pomaga.</p><span>Otwórz widok pacjenta</span></a>
</div>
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
<div class="acts rv" style="--d:.2s"><a class="btn glow" id="enterEnd" href="/pulpit?start=1">Wejdź do systemu</a><a class="btn ghost" id="enterStep" href="/pulpit?start=1&amp;tempo=krok">Krok po kroku</a></div>
</div></section>
<footer><div class="in">Symulacja na danych fikcyjnych. Bez dawek i zleceń; karetkę wysyła dyspozytor 112, poza systemem. Wysłanie nie oznacza dostarczenia, a kontakt z rodziną nie jest dowodem udzielenia pomocy. Źródła liczb: odczyt co 5 minut w typowym czujniku CGM; ustawa o Państwowym Ratownictwie Medycznym, art. 24; trening badawczy na danych PEDAP i DCLP5, sprawdzian na danych DiaData (CC BY-NC 4.0).</div></footer>
${GUIDE_SCRIPT}
<script>
/* landing */
/*pastel:keep*/${LANDING_SCENE}/*pastel:end*/
</script>
</body></html>`;
