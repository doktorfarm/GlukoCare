// The page /komunikator: "Komunikator AI", a guide to the show around a living pastel sphere. The sphere breathes while it
// listens, morphs faster while it thinks, pulses while it answers and turns high-contrast red for a real emergency. The
// answers come from lib/assistant.mjs, copied into the page as source, so the page needs no server and works the same on
// GitHub Pages. Light by itself (no color-scheme:dark), so lib/pastel.mjs leaves it as it is. Nothing is sent or kept.

import { ASSISTANT_KB, ASSISTANT_HELLO, answerFor } from "./assistant.mjs";
import { siteNav, SITE_NAV_CSS } from "./site-nav.mjs";
import { SOUND_CONTROLS, SOUND_CSS, SOUND_LOGIC } from "./alert-sound.mjs";

/** Marks the page's own script, so tests can find it. */
export const ASSISTANT_SCRIPT_MARK = "<script>\n/* assistant */";

/** @param {{start:string,show:string,tech:string,phone:string,all:string,city:string,gdansk:string,path:string,sphere:string,ai:string,login:string}} p */
const linkMap = (p) => ({
  start: p.start, show: p.show, step: p.show + (p.show.includes("?") ? "&" : "?") + "tempo=krok",
  tech: p.tech, phone: p.phone, all: p.all, city: p.city, path: p.path,
});

const CSS = String.raw`
:root{color-scheme:light;--ink:#16264a;--muted:#5a6b8c;--line:#dfe7f6;--glass:rgba(255,255,255,.78);--btn:linear-gradient(135deg,#5b8cff 0%,#7f74f2 55%,#c56fd8 100%)}
*{box-sizing:border-box}
html{background:#f5f8ff}
body{margin:0;min-height:100vh;color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,system-ui,sans-serif;-webkit-font-smoothing:antialiased;
  background:radial-gradient(ellipse 60% 45% at 10% 0%,rgba(191,227,255,.8),transparent 70%),radial-gradient(ellipse 55% 40% at 95% 8%,rgba(240,214,255,.75),transparent 70%),#f5f8ff;overflow-x:clip}
.sky{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden}
.sky svg{position:absolute;left:-10%;width:120%;bottom:-4%;height:52vh;animation:drift 26s ease-in-out infinite alternate}
.sky svg+svg{bottom:-10%;opacity:.7;animation-duration:34s;animation-direction:alternate-reverse}
.sky .b{position:absolute;bottom:-90px;border-radius:50%;background:radial-gradient(circle at 32% 28%,#fff 0 14%,rgba(190,215,255,.75) 42%,rgba(150,170,255,.35) 70%,rgba(230,190,255,.25));box-shadow:inset -4px -6px 12px rgba(120,140,255,.25),0 6px 18px rgba(120,150,240,.18);animation:rise linear infinite}
.sky .b:nth-child(3){left:6%;width:34px;height:34px;animation-duration:19s}
.sky .b:nth-child(4){left:18%;width:14px;height:14px;animation-duration:13s;animation-delay:-6s}
.sky .b:nth-child(5){left:31%;width:22px;height:22px;animation-duration:22s;animation-delay:-11s}
.sky .b:nth-child(6){left:58%;width:12px;height:12px;animation-duration:15s;animation-delay:-3s}
.sky .b:nth-child(7){left:72%;width:40px;height:40px;animation-duration:25s;animation-delay:-14s}
.sky .b:nth-child(8){left:86%;width:18px;height:18px;animation-duration:17s;animation-delay:-8s}
.sky .b:nth-child(9){left:94%;width:26px;height:26px;animation-duration:21s;animation-delay:-2s}
@keyframes rise{0%{transform:translate(0,0) scale(.8);opacity:0}10%{opacity:.9}50%{transform:translate(18px,-55vh) scale(1)}90%{opacity:.8}100%{transform:translate(-12px,-112vh) scale(1.05);opacity:0}}
@keyframes drift{from{transform:translateX(0)}to{transform:translateX(-7%)}}
main{position:relative;z-index:1;max-width:760px;margin:0 auto;padding:18px 18px 0;display:flex;flex-direction:column;min-height:calc(100vh - 49px)}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;padding:10px 0 6px}
.hero h1{margin:14px 0 4px;font-size:clamp(26px,6vw,38px);letter-spacing:-.02em;font-weight:700;background:linear-gradient(120deg,#2a3f8f,#6a5be0 55%,#b2569f);-webkit-background-clip:text;background-clip:text;color:transparent}
.hero p{margin:0;color:var(--muted);max-width:520px;line-height:1.45}
.orb{position:relative;width:min(52vw,210px);aspect-ratio:1;margin-top:6px}
.orb .halo{position:absolute;inset:-22%;border-radius:50%;background:radial-gradient(circle,rgba(170,195,255,.6),rgba(240,190,240,.25) 45%,transparent 68%);filter:blur(16px);animation:halo 6s ease-in-out infinite}
.orb .core{position:absolute;inset:0;border-radius:42% 58% 63% 37%/45% 41% 59% 55%;
  background:radial-gradient(circle at 33% 27%,#fff 0 9%,rgba(255,255,255,0) 32%),radial-gradient(circle at 72% 76%,rgba(243,190,236,.95),transparent 55%),radial-gradient(circle at 26% 72%,rgba(166,226,255,.95),transparent 56%),radial-gradient(circle at 60% 38%,#d4f6ea,#c9cdff 72%);
  box-shadow:inset -18px -24px 44px rgba(140,120,255,.35),inset 16px 18px 30px rgba(255,255,255,.85),0 26px 60px rgba(120,140,240,.28);animation:morph 9s ease-in-out infinite,spin 28s linear infinite;transition:filter .5s,background .5s}
.orb .ring{position:absolute;inset:-7%;border-radius:50%;border:2px solid rgba(255,255,255,.95);box-shadow:0 0 0 1px rgba(150,165,255,.35),inset 0 0 22px rgba(190,170,255,.45),0 0 26px rgba(170,190,255,.45);transform:rotate(-18deg) scaleX(1.08);animation:tilt 12s ease-in-out infinite}
.orb .gloss{position:absolute;left:20%;top:13%;width:30%;height:18%;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,.95),rgba(255,255,255,0));filter:blur(2px);transform:rotate(-24deg)}
@keyframes morph{0%,100%{border-radius:42% 58% 63% 37%/45% 41% 59% 55%}25%{border-radius:58% 42% 40% 60%/55% 60% 40% 45%}50%{border-radius:37% 63% 54% 46%/38% 52% 48% 62%}75%{border-radius:55% 45% 60% 40%/60% 38% 62% 40%}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes halo{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.08);opacity:1}}
@keyframes tilt{0%,100%{transform:rotate(-18deg) scaleX(1.08)}50%{transform:rotate(12deg) scaleX(1.12) scaleY(.96)}}
@keyframes breathe{0%,100%{scale:1}50%{scale:1.045}}
.orb[data-state="think"] .core{animation-duration:2.6s,7s;filter:saturate(1.25)}
.orb[data-state="think"] .halo{animation-duration:1.6s}
.orb[data-state="speak"] .core{animation:morph 5s ease-in-out infinite,spin 18s linear infinite,breathe 1.1s ease-in-out infinite}
.orb[data-state="refuse"] .core{background:radial-gradient(circle at 33% 27%,#fff 0 9%,rgba(255,255,255,0) 32%),radial-gradient(circle at 72% 76%,rgba(255,196,160,.95),transparent 55%),radial-gradient(circle at 26% 72%,rgba(255,226,150,.95),transparent 56%),radial-gradient(circle at 60% 38%,#fff1d6,#ffd2c4 72%)}
.orb[data-state="alarm"] .core{background:radial-gradient(circle at 33% 27%,#fff 0 7%,rgba(255,255,255,0) 26%),radial-gradient(circle at 72% 76%,#ffb703,transparent 55%),radial-gradient(circle at 26% 72%,#ff3b5c,transparent 58%),radial-gradient(circle at 60% 38%,#e0123a,#8a0020 76%);
  box-shadow:inset -18px -24px 44px rgba(60,0,10,.45),inset 16px 18px 30px rgba(255,255,255,.4),0 0 0 4px #fff,0 0 0 8px #b00020,0 26px 60px rgba(176,0,32,.45);animation:morph 1.8s ease-in-out infinite,spin 6s linear infinite,breathe .8s ease-in-out infinite}
.orb[data-state="alarm"] .halo{background:radial-gradient(circle,rgba(255,40,70,.55),rgba(255,183,3,.25) 45%,transparent 68%);animation-duration:.9s}
.orb[data-state="alarm"] .ring{border-color:#1b0006;box-shadow:0 0 0 1px #ffb703,0 0 26px rgba(255,40,70,.6)}
body.chat .hero{position:sticky;top:48px;z-index:5;flex-direction:row;justify-content:center;gap:14px;margin:0 -18px;padding:10px 18px;background:rgba(245,248,255,.86);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border-bottom:1px solid var(--line);animation:pop .4s ease both}
body.chat .hero h1,body.chat .hero p{display:none}
body.chat .orb{width:54px;margin:0}body.chat .orb .halo{inset:-30%;filter:blur(8px)}body.chat .state{margin:0}
.state{margin-top:16px;display:inline-flex;align-items:center;gap:8px;min-height:30px;padding:0 14px;border-radius:999px;background:var(--glass);border:1px solid var(--line);font-size:13px;font-weight:600;color:#3b4fd8;box-shadow:0 6px 18px rgba(110,130,240,.12)}
.state::before{content:"";width:8px;height:8px;border-radius:50%;background:#58c7a4;box-shadow:0 0 0 4px rgba(88,199,164,.2)}
.state[data-state="think"]::before{background:#7f74f2;animation:blink .8s ease-in-out infinite}
.state[data-state="refuse"]{color:#8a4b00}.state[data-state="refuse"]::before{background:#f0a020}
.state[data-state="alarm"]{background:#b00020;border-color:#b00020;color:#fff}.state[data-state="alarm"]::before{background:#ffb703;box-shadow:0 0 0 4px rgba(255,183,3,.35);animation:blink .6s ease-in-out infinite}
@keyframes blink{50%{opacity:.25}}
#log{list-style:none;margin:18px 0 0;padding:0 0 16px;display:flex;flex-direction:column;gap:10px;flex:1}
#log li{max-width:86%;padding:12px 15px;border-radius:20px;line-height:1.45;font-size:15px;animation:pop .45s cubic-bezier(.2,.9,.3,1.2) both}
#log li.ai{align-self:flex-start;background:var(--glass);border:1px solid rgba(255,255,255,.9);box-shadow:0 10px 30px rgba(80,110,200,.12);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom-left-radius:6px}
#log li.me{align-self:flex-end;background:var(--btn);color:#fff;border-bottom-right-radius:6px;box-shadow:0 10px 24px rgba(110,110,240,.28)}
#log li.ai[data-tone="alarm"]{background:#fff;border:2px solid #b00020;color:#3a0010;font-weight:600}
#log li.ai[data-tone="refuse"]{background:#fffaf0;border-color:#f3d49a}
#log li .links{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
#log li .links a{display:inline-flex;align-items:center;min-height:30px;padding:0 12px;border-radius:999px;background:#eef3ff;color:#3b4fd8;font-weight:600;font-size:13px;text-decoration:none}
#log li .links a:hover{background:#dfe8ff}
#log li.typing{display:flex;gap:5px;padding:14px 16px}
#log li.typing i{width:7px;height:7px;border-radius:50%;background:#8c9cf5;animation:dot 1s ease-in-out infinite}
#log li.typing i:nth-child(2){animation-delay:.15s}#log li.typing i:nth-child(3){animation-delay:.3s}
@keyframes dot{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-5px);opacity:1}}
@keyframes pop{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}
.dock{position:sticky;bottom:0;margin:0 -18px;padding:26px 18px calc(14px + env(safe-area-inset-bottom));border-radius:34px 34px 0 0;
  background:linear-gradient(160deg,#ffdcec 0%,#f6c9ee 40%,#dcd5ff 100%);box-shadow:0 -14px 40px rgba(200,120,190,.18)}
.dock::before{content:"";position:absolute;left:50%;top:10px;width:44px;height:4px;margin-left:-22px;border-radius:4px;background:rgba(255,255,255,.75)}
.chips{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 12px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}
.chips button{flex:none;display:inline-flex;align-items:center;gap:8px;min-height:38px;padding:0 14px 0 6px;border-radius:999px;border:1px solid rgba(255,255,255,.85);background:rgba(255,255,255,.55);color:#4a2a6a;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:transform .2s,background .2s}
.chips button::before{content:"";width:26px;height:26px;border-radius:50%;background:radial-gradient(circle at 32% 28%,#fff 0 14%,#b9d4ff 46%,#c9a8f5 80%);box-shadow:inset -3px -4px 8px rgba(120,100,230,.35)}
.chips button:nth-child(3n+2)::before{background:radial-gradient(circle at 32% 28%,#fff 0 14%,#bff0dc 46%,#7fd3b4 85%)}
.chips button:nth-child(3n)::before{background:radial-gradient(circle at 32% 28%,#fff 0 14%,#ffd3b0 46%,#f6a46e 85%)}
.chips button:hover{transform:translateY(-2px);background:rgba(255,255,255,.8)}
form{display:flex;gap:10px;align-items:center}
form label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
#q{flex:1;min-width:0;min-height:52px;padding:0 20px;border-radius:999px;border:1px solid rgba(255,255,255,.9);background:rgba(255,255,255,.72);color:var(--ink);font:inherit;font-size:16px;outline:none;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
#q::placeholder{color:#8a7aa2}#q:focus{border-color:#a9b8ff;box-shadow:0 0 0 4px rgba(127,116,242,.18)}
#send{flex:none;width:52px;height:52px;border-radius:50%;border:0;background:#fff;color:#6a5be0;display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 22px rgba(130,90,200,.25);transition:transform .2s}
#send:hover{transform:scale(1.06)}#send:active{transform:scale(.96)}
.hero .snd{margin-top:14px;max-width:560px}.hero .snd-row{justify-content:center}.snd-note{color:#3b4fd8}.snd-why{color:var(--muted)}
.snd button{min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--glass);color:#3b4fd8;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.snd button:disabled{opacity:.5;cursor:default}.snd button:focus-visible{outline:3px solid #7f74f2;outline-offset:2px}
body.chat .hero .snd{margin:0}body.chat .snd-vol,body.chat #sndTest,body.chat .snd-note,body.chat .snd-why{display:none}
body.chat #sndOn{font-size:0;width:auto}body.chat #sndOn::after{content:"Dźwięk: wył.";font-size:13px}body.chat #sndOn[aria-pressed=true]::after{content:"Dźwięk: wł."}
body.chat #sndMute:disabled{display:none}body.chat .snd button{white-space:nowrap}
@media(max-width:640px){body.chat .hero{gap:8px}body.chat .hero .snd-row{gap:6px;flex-wrap:nowrap}body.chat .snd button{padding:0 10px;min-height:32px}
 body.chat #sndOn::after{content:"Dźwięk"}body.chat #sndOn[aria-pressed=true]::after{content:"Dźwięk ✓"}}
.note{margin:10px 2px 0;font-size:12px;color:#6b4f7d;line-height:1.4;text-align:center}
@media(max-width:640px){.note{font-size:11px}#log li{max-width:92%}}
@media(max-height:500px) and (orientation:landscape){.dock{padding-top:18px}.chips{padding-bottom:8px}.chips button{min-height:34px}.note{font-size:11px;margin-top:6px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.sky .b{display:none}}
`;

/**
 * The whole page for one set of paths (worker paths or the static files' names).
 * @param {{start:string,show:string,tech:string,phone:string,all:string,city:string,gdansk:string,path:string,sphere:string,ai:string,login:string}} p
 */
export function assistantPage(p) {
  const logic = [
    "var KB=" + JSON.stringify(ASSISTANT_KB) + ";",
    "var HELLO=" + JSON.stringify(ASSISTANT_HELLO) + ";",
    "var LINKS=" + JSON.stringify(linkMap(p)) + ";",
    answerFor.toString(),
    SOUND_LOGIC,
  ].join("\n");
  if (/<\/script|<!--/i.test(logic)) throw new Error("assistant: logic must not contain </script or <!--");
  const wave = (/** @type {string} */ d, /** @type {string} */ fill) =>
    '<svg viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="' + fill + '"/></svg>';
  return `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#f5f8ff">
<title>GlukoCare · Komunikator AI</title>
<style>${SITE_NAV_CSS}
${SOUND_CSS}
${CSS}</style>
</head>
<body>
${siteNav(p, "ai")}
<div class="sky" aria-hidden="true">${wave("M0 220 C 240 120 420 320 720 220 S 1200 120 1440 200 L1440 400 L0 400 Z", "rgba(214,230,255,.65)")}${wave("M0 260 C 300 340 520 160 820 250 S 1260 330 1440 240 L1440 400 L0 400 Z", "rgba(255,255,255,.8)")}<span class="b"></span><span class="b"></span><span class="b"></span><span class="b"></span><span class="b"></span><span class="b"></span><span class="b"></span></div>
<main>
<section class="hero">
<div class="orb" id="orb" data-state="idle" aria-hidden="true"><div class="halo"></div><div class="ring"></div><div class="core"></div><div class="gloss"></div></div>
<span class="state" id="state" data-state="idle" role="status">Słucham</span>
<h1>Komunikator AI</h1>
<p>Zapytaj o pokaz GlukoCare: alarm, role, statusy, ZRM i SOR.</p>
${SOUND_CONTROLS}
</section>
<ol id="log" aria-live="polite"></ol>
<div class="dock">
<div class="chips" id="chips"></div>
<form id="ask" autocomplete="off"><label for="q">Twoje pytanie</label><input id="q" name="q" maxlength="300" placeholder="Zapytaj o pokaz…" enterkeyhint="send"><button id="send" type="submit" aria-label="Wyślij"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></form>
<p class="note" id="note">Pokaz na danych fikcyjnych. Komunikator odpowiada z wbudowanej wiedzy o pokazie, bez modelu językowego; nie podaje dawek, niczego nie wysyła ani nie zapisuje. W prawdziwym zagrożeniu dzwoń 112.</p>
</div>
</main>
${ASSISTANT_SCRIPT_MARK}
${logic}
var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||new URL(location.href).searchParams.get("tempo")==="0";
var log=document.getElementById("log"),orb=document.getElementById("orb"),state=document.getElementById("state"),q=document.getElementById("q");
var LABEL={idle:"Słucham",think:"Myślę…",speak:"Odpowiadam",refuse:"Bez dawek: decyduje lekarz",alarm:"Alarm: w prawdziwym zagrożeniu dzwoń 112"};
var busy=0;
// Read aloud only after the person turns sound on; an emergency answer gets the alarm sound (its text says 112).
var SND=soundSetup({page:"komunikator",repeatMs:ALERT_REPEAT_MS,repeats:ALERT_REPEATS,onEnable:function(){return {key:"on",sound:"soft",title:"",say:"Dźwięk i głos włączone. Odpowiedzi będą czytane na głos. Dane fikcyjne.",notify:false,vibrate:[60],repeat:false};}});
function setState(s){orb.dataset.state=s;state.dataset.state=s;state.textContent=LABEL[s];}
function bottom(){window.scrollTo({top:document.body.scrollHeight,behavior:"auto"});}
function chips(list){var box=document.getElementById("chips");box.textContent="";list.forEach(function(c){var b=document.createElement("button");b.type="button";b.textContent=c;b.addEventListener("click",function(){ask(c);});box.appendChild(b);});}
function aiBubble(a,done,quiet){
  var li=document.createElement("li");li.className="ai";li.dataset.tone=a.tone;li.dataset.topic=a.id;
  var t=document.createElement("span");li.appendChild(t);log.appendChild(li);
  var finish=function(){t.textContent=a.text;
    if(a.links.length){var box=document.createElement("div");box.className="links";a.links.forEach(function(l){var x=document.createElement("a");x.href=LINKS[l.to];x.textContent=l.label;box.appendChild(x);});li.appendChild(box);}
    li.dataset.done="1";if(!quiet)bottom();done();};
  if(reduce){finish();return;}
  var i=0,timer=setInterval(function(){i+=3;t.textContent=a.text.slice(0,i);if(!quiet&&i%30<3)bottom();if(i>=a.text.length){clearInterval(timer);finish();}},16);
}
function ask(text){
  text=String(text||"").trim();if(!text||busy)return;busy=1;q.value="";document.body.classList.add("chat");
  var me=document.createElement("li");me.className="me";me.textContent=text;log.appendChild(me);
  setState("think");var dots=document.createElement("li");dots.className="ai typing";dots.innerHTML="<i></i><i></i><i></i>";log.appendChild(dots);bottom();
  setTimeout(function(){
    dots.remove();var a=answerFor(text,KB);
    setState(a.tone==="alarm"?"alarm":a.tone==="refuse"?"refuse":"speak");SND.play(assistantCue(a));
    aiBubble(a,function(){busy=0;if(a.tone!=="alarm"&&a.tone!=="refuse")setState("idle");});
  },reduce?0:700);
}
document.getElementById("ask").addEventListener("submit",function(e){e.preventDefault();ask(q.value);});
aiBubble({id:"hello",tone:"calm",text:HELLO,links:[]},function(){},true);
chips(KB.chips);
var first=new URL(location.href).searchParams.get("pytanie");if(first)ask(first);
</script>
</body>
</html>`;
}
