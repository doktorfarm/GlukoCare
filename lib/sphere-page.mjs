// The page /sfera: "Sfera AI". A phone with a soft pastel sphere that follows the live demo case (GET /api/state, view
// P, the same simulation as the phone app and the dashboards). While nothing needs a person the page is calm and pastel;
// when the server raises an alert the sphere comes alive and the whole page switches to a high-contrast alarm palette,
// until a confirmed contact (then it says that contact is not proof of help). A lost sensor has its own amber palette; a
// lost server keeps the last tone, marked as old. The rules are lib/sphere.mjs, copied into the page as source.
// Fictional data only: no GPS, no SMS or push, no report to emergency services, no dosing.

import { FRESH_MS, newerState, sphereView } from "./sphere.mjs";
import { siteNav, NAV_WORKER, SITE_NAV_CSS } from "./site-nav.mjs";
import { SOUND_CONTROLS, SOUND_CSS, SOUND_LOGIC } from "./alert-sound.mjs";

/** Marks the page's own script, so tests and the static build can find it. */
export const SPHERE_SCRIPT_MARK = "<script>\n/* sphere */";

/** Scenarios the page can start: the server's own catalog (worker/index.js), same names as the phone app. */
export const SPHERE_SCENARIOS = Object.freeze([
  ["quick", "Szybka reakcja"], ["delivery", "Alert nie dotarł"], ["no_contact", "Przejęty bez kontaktu"],
  ["sensor_loss", "Utrata danych z sensora"], ["desk", "Eskalacja do dyżuru"], ["desk_fail", "Dyżur bez kontaktu"],
]);

/** Demo length of the simulated server loss on this device, in ms (demo parameter, not a clinical time). */
export const SPHERE_OUTAGE_MS = 8000;

const LOGIC = ["var FRESH_MS=" + FRESH_MS + ";", newerState.toString(), sphereView.toString()].join("\n");
if (/<\/script|<!--/i.test(LOGIC)) throw new Error("sphere: logic must not contain </script or <!--");

export const SPHERE_PAGE = `<!doctype html>
<html lang="pl" data-tone="calm"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare • Sfera AI</title>
<style>
${SITE_NAV_CSS}
${SOUND_CSS}
:root{--text:#18213a;--muted:#55607e;--card:rgba(255,255,255,.72);--edge:rgba(110,130,200,.22);--accent:#3557e0;--accent-ink:#fff;--screen:#f6f8ff;--chip:#eef2ff}
html[data-tone=alarm]{--text:#fff;--muted:#f2f2f2;--card:#0d0d0d;--edge:#ff3b3b;--accent:#d70015;--accent-ink:#fff;--screen:#000;--chip:#1a1a1a}
html[data-tone=sensor]{--text:#fff;--muted:#f2f2f2;--card:#0d0d0d;--edge:#ffb020;--accent:#ffb020;--accent-ink:#000;--screen:#000;--chip:#1a1a1a}
html[data-tone=after]{--text:#1d1a3a;--muted:#544f7a;--card:rgba(255,255,255,.74);--edge:rgba(120,100,220,.28);--accent:#5a46e0;--accent-ink:#fff;--screen:#f8f6ff;--chip:#efecff}
*{box-sizing:border-box;min-width:0}
body{margin:0;min-height:100vh;color:var(--text);font:16px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;background:#f4f7ff;transition:color .5s}
.bg{position:fixed;inset:0;z-index:-1;transition:opacity .6s ease;pointer-events:none}
.bg-calm{background:radial-gradient(ellipse 70% 55% at 22% 88%,#9cc2ff 0,#c9dcff 38%,transparent 70%),radial-gradient(ellipse 60% 40% at 80% 30%,#e8ddff 0,transparent 70%),linear-gradient(160deg,#ffffff 0,#eef3ff 45%,#dce7ff 100%)}
.bg-after{opacity:0;background:radial-gradient(ellipse 70% 55% at 22% 88%,#c4b8ff 0,#ddd5ff 40%,transparent 70%),radial-gradient(ellipse 60% 40% at 80% 30%,#d6f5ec 0,transparent 70%),linear-gradient(160deg,#ffffff 0,#f3f0ff 50%,#e6e0ff 100%)}
.bg-alarm{opacity:0;background:radial-gradient(ellipse 60% 50% at 50% 40%,#3a0008 0,#000 70%)}
.bg-sensor{opacity:0;background:radial-gradient(ellipse 60% 50% at 50% 40%,#2b1d00 0,#000 70%)}
html[data-tone=after] .bg-after,html[data-tone=alarm] .bg-alarm,html[data-tone=sensor] .bg-sensor{opacity:1}
html[data-tone=alarm] .bg-calm,html[data-tone=sensor] .bg-calm,html[data-tone=after] .bg-calm{opacity:0}
html[data-offline] .bg{filter:grayscale(.55)}
main{max-width:1180px;margin:0 auto;padding:28px 20px 40px;display:grid;grid-template-columns:minmax(300px,380px) 1fr;gap:40px;align-items:start}
@media(max-width:860px){main{grid-template-columns:1fr;gap:24px;padding-top:16px}.phone{margin:0 auto}}
.phone{position:relative;width:min(360px,100%);aspect-ratio:9/19;border-radius:56px;padding:12px;background:linear-gradient(145deg,#2b2f3a,#0d0f14);box-shadow:0 40px 80px rgba(20,30,70,.28),inset 0 0 0 2px #4a4f5c}
html[data-tone=alarm] .phone{box-shadow:0 0 0 2px #ff3b3b,0 0 60px rgba(255,40,60,.45)}
html[data-tone=sensor] .phone{box-shadow:0 0 0 2px #ffb020,0 0 60px rgba(255,176,32,.35)}
.screen{position:relative;height:100%;border-radius:44px;overflow:hidden;background:var(--screen);transition:background .6s;display:flex;flex-direction:column;padding:14px 20px 22px}
.island{position:absolute;top:10px;left:50%;transform:translateX(-50%);width:104px;height:30px;border-radius:20px;background:#000}
.sbar{display:flex;justify-content:space-between;font-size:14px;font-weight:600;padding:2px 10px 0;height:30px}
.app{display:flex;align-items:center;justify-content:space-between;margin-top:8px;font-weight:650;font-size:15px}
.tag{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:999px;background:var(--chip);color:var(--muted)}
.orbwrap{position:relative;flex:0 0 auto;display:grid;place-items:center;margin:6px auto 0;width:min(290px,86%);aspect-ratio:1}
#orb{width:100%;height:100%;display:block}
.state{text-align:center;margin-top:4px}
.badge{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:4px 11px;border-radius:999px;background:var(--accent);color:var(--accent-ink)}
html[data-tone=calm] .badge,html[data-tone=after] .badge{background:var(--chip);color:var(--accent)}
.state h1{margin:8px 0 4px;font-size:24px;line-height:1.15;letter-spacing:-.02em}
.state p{margin:0;color:var(--muted);font-size:14px}
html[data-tone=alarm] .state h1{color:#fff}html[data-tone=alarm] .badge{animation:ring 1.1s ease-out infinite}
@keyframes ring{0%{box-shadow:0 0 0 0 rgba(255,59,59,.8)}100%{box-shadow:0 0 0 12px rgba(255,59,59,0)}}
.read{margin-top:auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 10px;padding:12px 14px;border-radius:18px;background:var(--card);border:1px solid var(--edge)}
.read b{font-size:30px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.read small{color:var(--muted);font-size:12px}.read .lbl{display:block}.read .why{flex:1 0 100%;font-size:12px;color:var(--muted)}.read .why:empty{display:none}
.read i{font-style:normal;font-size:12px;font-weight:600;padding:3px 8px;border-radius:999px;background:var(--chip)}
.read i[data-fresh=false]{background:#6b6b6b;color:#fff}
.owner{margin-top:8px;text-align:center;font-size:13px;font-weight:600}
.side h2{margin:6px 0 6px;font-size:clamp(28px,4vw,42px);line-height:1.08;letter-spacing:-.03em}
.side .lead{color:var(--muted);margin:0 0 18px;max-width:58ch}
.card{background:var(--card);border:1px solid var(--edge);border-radius:20px;padding:16px 18px;margin-bottom:14px;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);transition:background .6s,border-color .6s}
.card h3{margin:0 0 10px;font-size:15px}
.btns{display:flex;flex-wrap:wrap;gap:8px}
button{font:inherit;font-size:14px;font-weight:600;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--edge);background:var(--chip);color:var(--text);cursor:pointer}
button:hover{border-color:var(--accent)}button:focus-visible{outline:3px solid var(--accent);outline-offset:2px}button:disabled{opacity:.5;cursor:default}
button.primary{background:var(--accent);color:var(--accent-ink);border-color:transparent}
.roles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}@media(max-width:520px){.roles{grid-template-columns:repeat(2,1fr)}}
.role{padding:10px;border-radius:14px;background:var(--chip);font-size:13px}.role b{display:block;font-size:12px;color:var(--muted);font-weight:600}
.role[data-hot]{outline:2px solid var(--accent)}
.legend{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;font-size:13px}@media(max-width:520px){.legend{grid-template-columns:1fr}}
.legend div{display:flex;gap:10px;align-items:center}.legend span{flex:0 0 26px;height:26px;border-radius:50%}
.sw-calm{background:radial-gradient(circle at 35% 30%,#fff,#a8c6ff 45%,#f5b8dc)}.sw-alarm{background:radial-gradient(circle at 35% 30%,#ffd60a,#ff1f3d 50%,#000)}
.sw-sensor{background:radial-gradient(circle at 35% 30%,#fff2b0,#ffb020 50%,#000)}.sw-after{background:radial-gradient(circle at 35% 30%,#fff,#b9a8ff 45%,#8fe3c8)}
ol.tl{margin:0;padding-left:20px;font-size:13.5px;color:var(--muted)}ol.tl li{margin:2px 0}
.note{font-size:12.5px;color:var(--muted)}
.snd-note{color:var(--text)}.snd-why{color:var(--muted);opacity:1}
html[data-tone=alarm],html[data-tone=sensor]{--snd-on:#fff}html[data-tone=alarm] #sndOn[aria-pressed=true],html[data-tone=sensor] #sndOn[aria-pressed=true]{color:#000}
@media(prefers-reduced-motion:reduce){.bg,.screen,.card,body{transition:none}html[data-tone=alarm] .badge{animation:none}}
</style></head>
<body>
${siteNav(NAV_WORKER, "sphere")}
<div class="bg bg-calm"></div><div class="bg bg-after"></div><div class="bg bg-alarm"></div><div class="bg bg-sensor"></div>
<main>
<section class="phone" aria-label="Telefon pacjenta (makieta)"><div class="screen">
 <div class="island" aria-hidden="true"></div>
 <div class="sbar" aria-hidden="true"><span id="clock">9:41</span><span>●●● 5G</span></div>
 <div class="app"><span>GlukoCare AI</span><span class="tag">dane fikcyjne</span></div>
 <div class="orbwrap"><canvas id="orb" width="500" height="500" role="img" aria-label="Sfera: spokój"></canvas></div>
 <div class="state" aria-live="polite"><span class="badge" id="badge">Spokój</span><h1 id="title">Wszystko spokojnie</h1><p id="detail">Uruchom symulację. Sfera nasłuchuje fikcyjnego sensora.</p></div>
 <div class="read"><div><small class="lbl">Glikemia (sensor demo)</small><b id="value">–</b> <small>mg/dl</small></div><i id="fresh" data-fresh="false">Brak</i><span class="why" id="why"></span></div>
 <div class="owner" id="owner">Nikt nie musi reagować</div>
</div></section>
<section class="side">
 <span class="tag">Wersja AI · prototyp</span>
 <h2>Sfera, która podnosi alarm kolorem</h2>
 <p class="lead">Na co dzień spokojna, pastelowa sfera. Gdy serwer zapisze alert, sfera ożywa, a cała strona przechodzi na kontrastową paletę alarmu, aż ktoś potwierdzi kontakt. Kolor wynika z reguł stanu sprawy, nie z decyzji modelu.</p>
 <div class="card"><h3>Uruchom przebieg</h3><div class="btns" id="scen">${SPHERE_SCENARIOS.map(([k, l], i) => `<button type="button" data-s="${k}"${i === 0 ? ' class="primary"' : ""}>${l}</button>`).join("")}</div>
  <div class="btns" style="margin-top:10px"><button type="button" id="outage">Symuluj brak serwera (${SPHERE_OUTAGE_MS / 1000} s)</button></div>
  <p class="note" id="net" aria-live="polite"></p></div>
 <div class="card" id="earlyConcept"><h3>Koncept: alarm już przy groźnym spadku</h3><p class="note">W Pokazie Sfera nie czeka na odczyt poniżej 54 mg/dl. Liczy prognozę za 30 min (obecny odczyt + 2 × zmiana z 15 min, reguła porównawcza z badania hipo30) na progach ATTD 2019: prognoza poniżej 70 to „Uwaga: spadek istotny”, prognoza poniżej 54 albo odczyt poniżej 70 to „Alarm: spadek alarmujący”. Prognoza to nie pomiar. Alarm do opiekunów i krok 112 ruszają jak dotąd, przy odczycie poniżej 54. <a href="/pulpit?start=1">Zobacz w Pokazie</a>.</p></div>
 <div class="card"><h3>Dźwięk, głos i powiadomienie</h3>${SOUND_CONTROLS}</div>
 <div class="card"><h3>Kto co widzi</h3><div class="roles">
  <div class="role" id="rP"><b>Pacjent</b><span>–</span></div><div class="role" id="rA"><b>Opiekun A</b><span>–</span></div>
  <div class="role" id="rB"><b>Opiekun B</b><span>–</span></div><div class="role" id="rD"><b>Dyżur GlukoCare</b><span>–</span></div></div></div>
 <div class="card"><h3>Kolory sfery</h3><div class="legend">
  <div><span class="sw-calm"></span>Spokój: monitorowanie, brak alertu</div><div><span class="sw-alarm"></span>Alarm: alert otwarty, kontakt niepotwierdzony</div>
  <div><span class="sw-sensor"></span>Brak danych z sensora: stary odczyt</div><div><span class="sw-after"></span>Kontakt potwierdzony: to nie dowód pomocy</div></div>
  <p class="note">Brak połączenia z serwerem nie zmienia koloru na spokojny: zostaje ostatni znany stan, wyszarzony i opisany jako stary.</p></div>
 <div class="card"><h3>Przebieg</h3><ol class="tl" id="tl"><li>Brak przebiegu.</li></ol></div>
 <p class="note">Wyłącznie dane fikcyjne i czasy demo. Nic nie jest wysyłane: bez SMS, push i zgłoszeń do służb. To nie jest wyrób medyczny.</p>
</section>
</main>
${SPHERE_SCRIPT_MARK}
${LOGIC}
${SOUND_LOGIC}
var $=function(id){return document.getElementById(id);};
var reduced=matchMedia("(prefers-reduced-motion: reduce)");
var model=null,online=true,lastAnswerAt=Date.now(),outageUntil=0,busy=false,view=null;
var OUTAGE=${SPHERE_OUTAGE_MS};
function outage(){return Date.now()<outageUntil;}
function live(url,opts){return outage()?Promise.reject(new TypeError("Symulowany brak serwera (demo)")):fetch(url,opts);}
var head={"X-GlukoCare-View":"P"};
function poll(){
  if(busy)return;
  live("/api/state",{cache:"no-store",headers:head}).then(function(r){if(!r.ok)throw Error(r.status);return r.json();}).then(function(v){
    if(outage())throw Error("cut");
    online=true;lastAnswerAt=Date.now();
    if(newerState(model,v))model=v;
    paint();
  }).catch(function(){online=false;paint();});
}
function start(s){
  if(busy)return;busy=true;
  // On a narrow screen the phone sits above the buttons: bring it into view so the change of colour is seen.
  var ph=document.querySelector(".phone"),box=ph.getBoundingClientRect();if(box.top<0&&ph.scrollIntoView)ph.scrollIntoView({block:"start",behavior:reduced.matches?"auto":"smooth"});
  live("/api/start",{method:"POST",cache:"no-store",headers:{"X-GlukoCare-View":"P","Content-Type":"application/json"},body:JSON.stringify({run:model&&model.run||null,role:null,scenario:s})})
  .then(function(r){if(!r.ok)throw Error(r.status);return r.json();}).then(function(v){online=true;lastAnswerAt=Date.now();if(newerState(model,v))model=v;})
  .catch(function(){online=false;}).then(function(){busy=false;paint();});
}
var BADGE={calm:"Spokój",alarm:"Alarm",sensor:"Brak danych",after:"Po alarmie"};
var ROLE_NAMES={A:"Opiekun A",B:"Opiekun B"};
function roles(v,s){
  var p=v&&v.phase||"idle",d=v&&v.deskPhase,by=v&&v.acceptedBy;
  function a(){if(p==="alert")return v.deliveryA==="pending"?"Dostarczanie…":"Alert: przejmij";if(p==="backup")return v.deliveryA==="failed"?"Błąd dostawy":v.deliveryA==="unknown"?"Dostawa niepewna":v.failedA?"Brak kontaktu":"Brak reakcji";
    if(p==="accepted")return by==="A"?"Prowadzi":"Prowadzi B";if(p==="contacted")return by==="A"?"Kontakt potwierdzony":"Kontakt u B";if(p==="no_contact"||p==="unclaimed")return "Sprawa otwarta";return "–";}
  function b(){if(p==="backup")return "Alert: przejmij";if(p==="accepted")return by==="B"?"Prowadzi":"Czeka";if(p==="contacted")return by==="B"?"Kontakt potwierdzony":"Kontakt u A";if(p==="no_contact"||p==="unclaimed")return "Sprawa otwarta";if(p==="alert")return "Czeka";return "–";}
  function dd(){var m={waiting:"Do przejęcia",owned:"Prowadzi",attempted:"Próba kontaktu",unattended:"Nie przejęto",no_result:"Brak wyniku",unresolved:"Brak kontaktu",confirmed:"Kontakt potwierdzony"};return d?m[d]||"–":(p==="no_contact"||p==="unclaimed")?"Czeka":"–";}
  var out={P:s.title,A:a(),B:b(),D:dd()};
  ["P","A","B","D"].forEach(function(k){var n=$("r"+k);n.querySelector("span").textContent=out[k];var hot=s.tone==="alarm"&&(k==="A"&&p==="alert"||k==="B"&&p==="backup"||k===(by||"")&&p==="accepted"||k==="D"&&(d==="waiting"||d==="owned"||d==="attempted"));if(hot)n.setAttribute("data-hot","");else n.removeAttribute("data-hot");});
}
var tz=new Intl.DateTimeFormat("pl-PL",{timeStyle:"short",timeZone:"Europe/Warsaw"});
var tlKey="",cued=null;
// Sound follows the view built from accepted states only (newerState), so a late answer never plays a cue again.
var SND=soundSetup({page:"sfera",repeatMs:ALERT_REPEAT_MS,repeats:ALERT_REPEATS,onEnable:function(){cued=view;return view?sphereCue(null,view):null;}});
function paint(){
  var s=sphereView(model,{online:online,ageMs:Date.now()-lastAnswerAt});view=s;
  var cue=sphereCue(cued,s);cued=s;if(cue)SND.play(cue);
  var root=document.documentElement;
  if(root.dataset.tone!==s.tone)root.dataset.tone=s.tone;
  if(s.offline)root.dataset.offline="1";else delete root.dataset.offline;
  $("badge").textContent=s.offline?BADGE[s.tone]+" · stary stan":BADGE[s.tone];
  $("title").textContent=s.title;$("detail").textContent=s.detail;$("owner").textContent=s.owner;
  $("value").textContent=s.reading.value==null?"–":String(s.reading.value);
  $("fresh").textContent=s.reading.value==null?"Brak":s.reading.fresh?"Świeży":"Stary";$("fresh").dataset.fresh=String(s.reading.fresh);$("why").textContent=s.reading.value!=null&&!s.reading.fresh?s.reading.label:"";$("fresh").title=s.reading.label;
  $("orb").setAttribute("aria-label","Sfera: "+BADGE[s.tone]+(s.offline?", stary stan":""));
  $("net").textContent=s.offline?"Ten telefon nie łączy się z serwerem (symulacja). Serwer i inne widoki działają dalej.":"";
  $("outage").disabled=outage();
  var dis=busy||outage();Array.prototype.forEach.call($("scen").children,function(b){b.disabled=dis;});
  roles(model,s);
  var tl=model&&model.timeline||[];var key=tl.length+":"+(model&&model.run);
  if(key!==tlKey){tlKey=key;var ol=$("tl");ol.textContent="";
    if(!tl.length){var li=document.createElement("li");li.textContent=model&&model.phase&&model.phase!=="idle"?"Przebieg ręczny: kroki zapisują widoki telefonu.":"Brak przebiegu.";ol.appendChild(li);}
    tl.slice(-6).forEach(function(e){var li=document.createElement("li");li.textContent=(e.offset/1000).toFixed(1)+" s · "+e.actor+": "+e.label;ol.appendChild(li);});}
  $("clock").textContent=tz.format(new Date());
  if(reduced.matches)requestAnimationFrame(frame);
}
$("scen").addEventListener("click",function(e){var b=e.target.closest("button[data-s]");if(b)start(b.getAttribute("data-s"));});
$("outage").onclick=function(){outageUntil=Date.now()+OUTAGE;paint();setTimeout(function(){paint();poll();},OUTAGE+50);};
// ---- The sphere: soft blobs inside a glass ball, an iridescent rim and, on alarm, a pulse and ripples (canvas 2D) ----
var PAL={
  calm:{c0:[255,255,255],c1:[224,233,255],glow:[150,182,255],speed:.35,pulse:0,blobs:[[124,170,255],[255,172,214],[172,152,255],[120,214,255],[255,214,178]]},
  after:{c0:[255,255,255],c1:[232,226,255],glow:[146,132,255],speed:.3,pulse:0,blobs:[[150,140,255],[120,222,190],[124,170,255],[204,172,255],[255,255,255]]},
  alarm:{c0:[150,0,20],c1:[24,0,4],glow:[255,40,60],speed:1.3,pulse:1,blobs:[[255,30,50],[255,214,10],[255,96,0],[255,30,50],[255,255,255]]},
  sensor:{c0:[110,70,0],c1:[20,12,0],glow:[255,176,32],speed:.6,pulse:.4,blobs:[[255,176,32],[255,230,120],[214,128,0],[255,176,32],[255,255,255]]}
};
function clone(p){return JSON.parse(JSON.stringify(p));}
var cur=clone(PAL.calm);
function mix(a,b,k){for(var i=0;i<a.length;i++)a[i]+= (b[i]-a[i])*k;}
function rgba(c,a){return "rgba("+Math.round(c[0])+","+Math.round(c[1])+","+Math.round(c[2])+","+a+")";}
var cv=$("orb"),ctx=cv.getContext("2d"),T=0,last=0;
function frame(ts){
  var dt=last?Math.min(.05,(ts-last)/1000):0;last=ts;
  var target=PAL[view?view.tone:"calm"],off=view&&view.offline,k=reduced.matches?1:Math.min(1,dt*3.5);
  mix(cur.c0,target.c0,k);mix(cur.c1,target.c1,k);mix(cur.glow,target.glow,k);
  for(var i=0;i<5;i++)mix(cur.blobs[i],target.blobs[i],k);
  cur.speed+=(target.speed-cur.speed)*k;cur.pulse+=(target.pulse-cur.pulse)*k;
  if(!reduced.matches&&!off)T+=dt*cur.speed;
  draw(off?.35:1);
  if(!reduced.matches)requestAnimationFrame(frame);
}
function draw(sat){
  var W=cv.width,c=W/2,t=T,beat=cur.pulse*(reduced.matches?0:Math.max(0,Math.sin(t*5.2))),R=W*.36*(1+.05*beat);
  ctx.clearRect(0,0,W,W);
  function g(col,a){if(sat<1){var m=(col[0]+col[1]+col[2])/3;col=[m+(col[0]-m)*sat,m+(col[1]-m)*sat,m+(col[2]-m)*sat];}return rgba(col,a);}
  // outer glow
  var og=ctx.createRadialGradient(c,c,R*.6,c,c,R*1.5);og.addColorStop(0,g(cur.glow,.35+.25*beat));og.addColorStop(1,g(cur.glow,0));ctx.fillStyle=og;ctx.fillRect(0,0,W,W);
  // ripples on alarm
  if(cur.pulse>.05&&!reduced.matches){for(var r=0;r<3;r++){var ph=((t*.9+r/3)%1);ctx.beginPath();ctx.arc(c,c,R*(1+ph*.5),0,Math.PI*2);ctx.strokeStyle=g(cur.glow,(1-ph)*.55*cur.pulse);ctx.lineWidth=W*.008;ctx.stroke();}}
  ctx.save();ctx.beginPath();ctx.arc(c,c,R,0,Math.PI*2);ctx.clip();
  var base=ctx.createRadialGradient(c-R*.3,c-R*.35,R*.1,c,c,R);base.addColorStop(0,g(cur.c0,1));base.addColorStop(1,g(cur.c1,1));ctx.fillStyle=base;ctx.fillRect(0,0,W,W);
  for(var i=0;i<5;i++){var a=t*(.6+i*.23)+i*1.7,rr=R*(.34+.1*Math.sin(t*.7+i)),x=c+Math.cos(a)*R*.42,y=c+Math.sin(a*1.13)*R*.38;
    var bg=ctx.createRadialGradient(x,y,0,x,y,rr*2.2);bg.addColorStop(0,g(cur.blobs[i],.8));bg.addColorStop(.45,g(cur.blobs[i],.4));bg.addColorStop(1,g(cur.blobs[i],0));
    ctx.fillStyle=bg;ctx.beginPath();ctx.arc(x,y,rr*2.2,0,Math.PI*2);ctx.fill();}
  var hl=ctx.createRadialGradient(c-R*.38,c-R*.42,0,c-R*.38,c-R*.42,R*.55);hl.addColorStop(0,"rgba(255,255,255,.85)");hl.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=hl;ctx.fillRect(0,0,W,W);
  var sh=ctx.createRadialGradient(c,c,R*.75,c,c,R);sh.addColorStop(0,"rgba(255,255,255,0)");sh.addColorStop(1,"rgba(255,255,255,.35)");ctx.fillStyle=sh;ctx.fillRect(0,0,W,W);
  ctx.restore();
  // iridescent rim
  ctx.beginPath();ctx.arc(c,c,R,0,Math.PI*2);ctx.lineWidth=W*.012;
  if(ctx.createConicGradient){var cg=ctx.createConicGradient(t*.8,c,c);for(var j=0;j<=5;j++)cg.addColorStop(j/5,g(cur.blobs[j%5],.9));ctx.strokeStyle=cg;}else ctx.strokeStyle=g(cur.glow,.9);
  ctx.stroke();
}
paint();poll();setInterval(poll,500);setInterval(function(){if(!online||outage())paint();},1000);
reduced.addEventListener&&reduced.addEventListener("change",function(){last=0;requestAnimationFrame(frame);});
requestAnimationFrame(frame);
</script>
</body></html>`;
