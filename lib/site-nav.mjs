// One top bar for every page of the show, so a visitor always has the same way back. Laptop: logo, the three main
// places Start, Pokaz, Aplikacja, then Zaloguj, the page's own button and a "Menu" dropdown with the other pages in two
// groups. Phone: logo, the page's own button and "Menu" only; the dropdown then lists Start, Pokaz, Aplikacja and Zaloguj too (copies without ids, so
// the ids stay on the laptop links). Nothing is squeezed or overlapped: what does not fit moves into the menu.
// The menu is a <details> element, so it opens without JavaScript; a small inline script (allowed by the pages' CSP)
// only closes it on Escape (focus back on "Menu"), on a click outside and after picking a link. /razem has no script
// by design (its CSP allows none), so there the menu opens and closes with "Menu" only.
// The worker serves pages on its own paths; the static copy (hosted/build.mjs) swaps the bar for one with file names.

/** Paths when the worker serves the pages. */
export const NAV_WORKER = Object.freeze({ start: "/start", show: "/makieta", flow: "/pulpit?start=1", tech: "/przychodnia-sor", phone: "/", all: "/razem", mock: "/makieta", clinic: "/pulpit?rola=poradnia", sor: "/pulpit?rola=sor", zrm: "/pulpit?rola=zrm", research: "/?widok=badacz", city: "/glukagon", gdansk: "/gdansk", site: "/miasto", path: "/sciezka", sphere: "/sfera", login: "/logowanie" });
/** File names of the static copy on GitHub Pages: the landing page is index.html, the phone app telefon.html. */
export const NAV_PAGES = Object.freeze({ start: "./", show: "makieta.html", flow: "pulpit.html?start=1", tech: "przychodnia-sor.html", phone: "telefon.html", all: "razem.html", mock: "makieta.html", clinic: "pulpit.html?rola=poradnia", sor: "pulpit.html?rola=sor", zrm: "pulpit.html?rola=zrm", research: "telefon.html#badacz", city: "glukagon.html", gdansk: "gdansk.html", site: "miasto/", path: "sciezka.html", sphere: "sfera.html", login: "logowanie.html" });

/** Three main places (2026-12-22, owner: "wszystko jest w dużym bałaganie… pokaz start więcej"): Start (what it is),
 * Pokaz (the whole system told as one case) and Aplikacja rodziny (the phone of the patient and the carers).
 * 2026-12-26 (owner: "trochę tu zamieszania", then "Tak uprość"): the menu is grouped by what a page is, so a visitor
 * can tell the show from the product: "Ekrany produktu" (what a doctor or a crew would really use, with its device),
 * "Glukagon w mieście" (the separate public-kit programme), "Wiedza" (decision path, alarm concept) and "Dla zespołu"
 * (tools of the people who build and show the system; nobody outside sees them in a real product). */
/** @type {[string, [string, string, string, string][]][]} */
const MENU = [
  ["Ekrany produktu", [
    ["flow", "navFlow", "Pulpity i integracje", "cała droga sprawy: 7 stacji, poradnia ⇄ SOR, liczniki"],
    ["clinic", "navClinic", "Pulpit poradni", "lekarz poradni, monitor w gabinecie"],
    ["sor", "navSor", "Pulpit SOR", "lekarz SOR, monitor na oddziale"],
    ["zrm", "navZrm", "Tablet ZRM", "zespół karetki, tablet w drodze"],
  ]],
  ["Glukagon w mieście", [
    ["site", "navSite", "Program „Glukagon w mieście”", "osobny serwis: jak działa, kto dołącza, prawo"],
    ["city", "navCity", "Najbliższy zestaw", "alarm w mieście: który zestaw jest blisko i otwarty"],
    ["gdansk", "navGdansk", "Plan dla Gdańska", "dla miasta: gdzie rozmieścić zestawy"],
  ]],
  ["Wiedza", [
    ["path", "navPath", "Ścieżka postępowania", "drzewo decyzji krok po kroku, czasy, warianty"],
    ["sphere", "navSphere", "Koncept alarmu", "pomysł: sfera, która podnosi alarm kolorem"],
  ]],
  ["Dla zespołu", [
    ["tech", "navTech", "Integracja poradnia ⇄ SOR", "zaplecze: co płynie między systemami"],
    ["all", "navAll", "Tryb prezentera", "cztery telefony obok siebie, tylko do pokazu"],
    ["research", "navResearch", "Eksport do badania", "dane pod pseudonimem: CSV i FHIR"],
  ]],
];
const IN_MENU = MENU.flatMap(g => g[1].map(m => m[0]));
// One communicator (2026-12-22, owner: "może powinien być jeden… do opowiadania"): the guide on Start answers questions
// and tells the case; /komunikator and every "Zapytaj AI" lead to it.

/** Closes the menu on Escape, a click outside or a picked link. Runs once even if a page had two bars. */
const NAV_SCRIPT = '<script data-gcn>(()=>{const d=document.getElementById("navMore");if(!d||d.dataset.on)return;d.dataset.on="1";' +
  'const s=d.querySelector("summary");' +
  'document.addEventListener("keydown",e=>{if(e.key==="Escape"&&d.open){d.open=false;s.focus();}});' +
  'document.addEventListener("click",e=>{if(d.open&&!d.contains(e.target))d.open=false;});' +
  'd.addEventListener("click",e=>{if(e.target.closest&&e.target.closest(".gcn-menu a"))d.open=false;});})();</script>';

/**
 * Keeps the reader's place when the phone turns (2026-12-22, "przy zmianach orientacji telefon pokazuje różne ekrany").
 * Turning a phone changes the width and the height: text rewraps, grids change columns and the Start page's pinned
 * scenes (100vh tall) shrink to a third. The scroll offset in pixels stays, so the same offset then lands in another
 * section and the visitor sees a different screen. Safari on iPhone has no scroll anchoring at all, and Chromium's
 * anchoring gives up on pinned scenes. So this script remembers, while the visitor scrolls, which block sits under the
 * bar and how far into it they are (a fraction of its height); when the width changes it scrolls back to the same
 * fraction of the same block, on every frame for 1.5 s while the layout settles (iOS lays out in steps). A pinned scene is anchored by its
 * tall track (the parent of the sticky part), so a scene keeps its progress. Nothing else changes: the page's own
 * state (tab, role, step, case) is never touched, and a touch or wheel during the restore leaves the visitor's scroll.
 */
export const KEEP_PLACE_SCRIPT = '<script data-gck>(()=>{if(window.__gck)return;window.__gck=1;' +
  'let W=innerWidth,mark=null,until=0,stop=false,timers=[],ty=null;' +
  // The first block under the bar, not inside a sticky/fixed part (its track is used instead).
  'const probeY=()=>{const n=document.querySelector(".gcn");return Math.max(0,n?n.getBoundingClientRect().bottom:0)+8;};' +
  // Walks up from the point; a sticky/fixed part on the way (a pinned scene, a sticky panel) is skipped: its track is
  // used, or, when it has none, the probe moves just below it, so the anchor is real page content.
  'const chainAt=(x,y0)=>{let y=y0;for(let n=0;n<4;n++){const e=document.elementFromPoint(x,y);let out=[],low=0;' +
  'for(let a=e;a&&a!==document.body&&a!==document.documentElement;a=a.parentElement){const p=getComputedStyle(a).position;if(p==="sticky"||p==="fixed"){out=[];low=Math.max(low,a.getBoundingClientRect().bottom);}else out.push(a);}' +
  'out=out.filter(a=>!a.closest(".gcn")).slice(0,8);if(out.length||!low||low>innerHeight-24)return {y,out};y=low+8;}return {y,out:[]};};' +
  // A point in a gap between cards gives only a page-tall wrapper, whose fraction drifts when the page rewraps; then a
  // few nearby points are tried for a block shorter than the window.
  'const chain=y0=>{const c=chainAt(innerWidth/2,y0);if(!c.out.length||c.out[0].getBoundingClientRect().height<innerHeight*.8)return c;' +
  'for(const dy of [16,40,80,140])for(const fx of [.5,.3,.7]){const d=chainAt(innerWidth*fx,c.y+dy);if(d.out.length&&d.out[0].getBoundingClientRect().height<innerHeight*.8)return d;}return c;};' +
  'const remember=()=>{if(Date.now()<until)return;if(scrollY<4){mark={top:true};return;}const c=chain(probeY());' +
  'mark=c.out.length?{y:c.y,list:c.out.map(a=>{const r=a.getBoundingClientRect();return {a,f:r.height?(c.y-r.top)/r.height:0,end:r.bottom<innerHeight-40};})}:null;};' +
  'const restore=()=>{if(stop||!mark)return;if(mark.top){scrollTo(0,0);return;}' +
  // The probe height is taken once per turn: probed on every frame it can land in a gap on one frame and on a card on the
  // next, and the page then shakes between two places until the turn ends (2026-12-29, seen on the family app sideways).
  'if(ty==null)ty=Math.min(chain(probeY()).y,innerHeight*.5);const y=ty;for(const m of mark.list){if(!m.a.isConnected)continue;const r=m.a.getBoundingClientRect();if(!r.height)continue;' +
  // A block whose end was on screen (a pinned scene with the next heading below it) keeps its end on screen, so what
  // followed it stays in view when the scene changes height (2026-12-29, Start sideways in WebKit).
  'let t=scrollY+r.top+m.f*r.height-y;if(m.end)t=Math.max(t,scrollY+r.bottom-innerHeight+60);scrollTo(0,Math.max(0,Math.round(t)));' +
  // What the last restore did, readable by tests (tests/rotate-browser.mjs prints it when a place is lost).
  'window.__gckLast={tag:m.a.tagName,id:m.a.id,f:Math.round(m.f*100)/100,h:Math.round(r.height),want:Math.round(t),got:Math.round(scrollY),y:Math.round(y),w:innerWidth};return;}};' +
  'let raf=0;addEventListener("scroll",()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;remember();});},{passive:true});' +
  'const user=e=>{if(Date.now()<until){stop=true;window.__gckStop=e.type;}};' +
  '["touchstart","wheel","keydown"].forEach(t=>addEventListener(t,user,{passive:true}));' +
  // After a turn the place is put back on every frame for 1.5 s (fonts, frames and scenes may still move the layout),
  // unless the visitor touches the page; the remembered place changes only when the visitor scrolls afterwards.
  'let loop=0;const turned=()=>{if(innerWidth===W)return;W=innerWidth;stop=false;ty=null;until=Date.now()+1500;' +
  'if(!loop){const tick=()=>{if(Date.now()>=until||stop){loop=0;return;}restore();loop=requestAnimationFrame(tick);};loop=requestAnimationFrame(tick);}' +
  'timers.forEach(clearTimeout);timers=[200,600,1200].map(ms=>setTimeout(restore,ms));};' +
  // WebKit can fire resize before innerWidth changes, so the width is looked at again a little later.
  'const soon=()=>{turned();setTimeout(turned,80);setTimeout(turned,250);};addEventListener("resize",soon);if(window.visualViewport)visualViewport.addEventListener("resize",soon);addEventListener("orientationchange",()=>setTimeout(turned,60));' +
  'if(document.readyState==="loading")addEventListener("DOMContentLoaded",remember);else remember();})();</script>';

/**
 * The bar. @param {{start:string,show:string,flow:string,tech:string,phone:string,all:string,mock:string,clinic:string,sor:string,zrm:string,research:string,city:string,gdansk:string,site:string,path:string,sphere:string,login:string}} p paths
 * @param {"start"|"show"|"flow"|"tech"|"phone"|"all"|"mock"|"city"|"gdansk"|"path"|"sphere"|"ai"|"login"} here the page it sits on
 */
export function siteNav(p, here) {
  const cur = (/** @type {string} */ k) => (k === here ? ' aria-current="page"' : "");
  const more = IN_MENU.includes(here);
  const P = /** @type {Record<string,string>} */ (/** @type {unknown} */ (p));
  return '<nav class="gcn" aria-label="GlukoCare"><div class="gcn-in' + (here === "start" ? " gcn-start" : "") + '">' +
    '<a class="gcn-logo" id="navStart" href="' + p.start + '"' + cur("start") + '><i></i><span>GlukoCare</span></a>' +
    '<div class="gcn-main">' +
    '<a class="gcn-l" id="navHome" href="' + p.start + '"' + cur("start") + '>Start</a>' +
    '<a class="gcn-l" id="navShow" href="' + p.show + '"' + cur("show") + '>Pokaz</a>' +
    '<a class="gcn-l" id="navPhone" href="' + p.phone + '"' + cur("phone") + '>Aplikacja rodziny</a>' +
    '</div>' +
    '<span class="gcn-sp"></span><span class="gcn-tag">Prototyp · dane fikcyjne</span>' +
    '<a class="gcn-l gcn-login" id="navLogin" href="' + p.login + '"' + cur("login") + '>Zaloguj</a>' +
    (here === "start" ? '<a class="gcn-cta" id="navEnter" href="' + p.show + '" aria-label="Zacznij pokaz">Zacznij<span class="gcn-cta-x">&nbsp;pokaz</span></a>' : "") +
    '<details class="gcn-more" id="navMore"><summary' + (more ? ' data-here="1"' : "") + '><i class="gcn-bars" aria-hidden="true"></i>Menu</summary>' +
    '<div class="gcn-menu">' +
    // On the family app the menu serves only the person on that phone (2026-12-29 second UX audit, point 1): their own
    // screen, history, messages, contacts and settings, and one way back to the site. The show's panel is opened from
    // the phone itself ("Panel pokazu"), not from this list.
    (here === "phone" ? '<p class="gcn-h">Ten telefon</p>' +
      '<a id="navOwnHome" href="#top"><b>Ekran główny</b><small>odczyt i stan alarmu</small></a>' +
      '<a id="navOwnHistory" href="#historyCard"><b>Historia zdarzeń</b><small>kto, co i kiedy</small></a>' +
      '<a id="navOwnChat" href="#chatCard"><b>Wiadomości</b><small>rodzina i zespół (fikcyjne)</small></a>' +
      '<a id="navOwnContacts" href="#contactsCard"><b>Kontakty</b><small>kto dostaje alarm i kiedy</small></a>' +
      '<a id="navOwnSettings" href="#settingsCard"><b>Ustawienia</b><small>jednostka, powiadomienia, narzędzia</small></a>' +
      '<a id="navBackSite" href="' + p.start + '"><b>← Serwis GlukoCare</b><small>strona główna prototypu</small></a>' :
    '<div class="gcn-mob">' +
    '<a href="' + p.start + '"' + cur("start") + '><b>Start</b><small>co to jest i jak zacząć</small></a>' +
    '<a href="' + p.show + '"' + cur("show") + '><b>Pokaz</b><small>prezentacja: jedna sprawa na trzech urządzeniach</small></a>' +
    '<a href="' + p.phone + '"' + cur("phone") + '><b>Aplikacja rodziny</b><small>telefon pacjenta, opiekunów A i B, dyżuru</small></a>' +
    '<a href="' + p.login + '"' + cur("login") + '><b>Zaloguj</b><small>makieta logowania, bez kont</small></a>' +
    '</div>' +
    MENU.map(([group, items]) => '<p class="gcn-h">' + group + '</p>' +
      items.map(([k, id, name, sub]) => '<a id="' + id + '" href="' + P[k] + '"' + cur(k) + '><b>' + name + '</b><small>' + sub + '</small></a>').join("")).join("")) +
    '<p class="gcn-foot">Prototyp na danych fikcyjnych</p>' +
    '</div></details>' +
    "</div></nav>" + (here === "all" ? "" : NAV_SCRIPT + KEEP_PLACE_SCRIPT);
}

/** Styles of the bar, prefixed gcn- so they do not touch the page they sit on. Dark high-tech, like the pages (2026-12-22);
 * marked so the pastel mapping in lib/pastel.mjs, if switched back on, leaves them. */
export const SITE_NAV_CSS = `/*pastel:keep*/.gcn{position:sticky;top:0;z-index:60;background:rgba(7,11,22,.86);-webkit-backdrop-filter:saturate(180%) blur(18px);backdrop-filter:saturate(180%) blur(18px);border-bottom:1px solid rgba(120,150,220,.16);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;font-size:14px;line-height:1.3;color:#e8eefc}
.gcn *{box-sizing:border-box}
.gcn-in{max-width:1480px;margin:0 auto;padding:0 24px;min-height:56px;display:flex;align-items:center;gap:18px}
.gcn a{color:inherit;text-decoration:none}.gcn a:focus-visible,.gcn summary:focus-visible{outline:2px solid #5b8cff;outline-offset:3px;border-radius:8px}
.gcn-logo{display:flex;align-items:center;gap:9px;font-weight:650;font-size:16px;letter-spacing:-.01em;white-space:nowrap;flex-shrink:0;min-height:44px}.gcn-logo i{flex:none;width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#bfe3ff 32%,#9aa6ff 62%,#e7a6e6);box-shadow:0 0 12px rgba(140,160,255,.55)}
.gcn-main{display:flex;align-items:center;gap:18px;margin-left:10px}
.gcn-l{display:inline-flex;align-items:center;min-height:44px;white-space:nowrap;color:rgba(232,238,252,.7);font-weight:500}.gcn-l:hover{color:#fff}.gcn-l[aria-current]{color:#8fb0ff;font-weight:650}
.gcn-sp{flex:1;min-width:0}.gcn-tag{color:#7f8db0;font-size:12.5px;white-space:nowrap}
.gcn-login{gap:7px}.gcn-login::before{content:"";width:8px;height:8px;border-radius:50%;background:conic-gradient(#ff8bd0,#a78bfa,#5aa2ff,#ff8bd0)}
.gcn-cta{display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border-radius:999px;white-space:nowrap;flex-shrink:0;background:linear-gradient(135deg,#5b8cff,#7f74f2 55%,#c56fd8);color:#fff!important;box-shadow:0 0 22px rgba(110,120,255,.4);font-weight:600;font-size:13.5px}.gcn-cta:hover{filter:brightness(1.06)}
.gcn-more{position:relative;flex-shrink:0}
.gcn summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid rgba(120,150,220,.28);background:rgba(22,32,58,.7);color:#e8eefc;font-weight:600;white-space:nowrap;-webkit-user-select:none;user-select:none}.gcn summary::-webkit-details-marker{display:none}
.gcn summary:hover,.gcn-more[open] summary{background:#1a2647;border-color:rgba(143,176,255,.55)}.gcn summary[data-here]{color:#8fb0ff;border-color:rgba(143,176,255,.55)}
.gcn-bars{position:relative;width:16px;height:2px;border-radius:2px;background:currentColor;transition:background .15s}.gcn-bars::before,.gcn-bars::after{content:"";position:absolute;left:0;width:16px;height:2px;border-radius:2px;background:currentColor;transition:transform .15s}.gcn-bars::before{top:-5px}.gcn-bars::after{top:5px}
.gcn-more[open] .gcn-bars{background:transparent}.gcn-more[open] .gcn-bars::before{transform:translateY(5px) rotate(45deg)}.gcn-more[open] .gcn-bars::after{transform:translateY(-5px) rotate(-45deg)}
.gcn-more:not([open]) .gcn-menu{display:none}
.gcn-menu{position:absolute;right:0;top:calc(100% + 8px);width:340px;max-height:calc(100vh - 80px);overflow:auto;overscroll-behavior:contain;padding:8px;border-radius:18px;background:#0e1528;border:1px solid rgba(120,150,220,.24);box-shadow:0 24px 60px rgba(0,0,0,.6),0 0 40px -10px rgba(91,140,255,.3);display:grid;gap:2px}
.gcn-menu a{display:block;min-height:44px;padding:10px 12px;border-radius:12px}.gcn-menu a:hover,.gcn-menu a[aria-current]{background:#16213d}.gcn-menu a[aria-current] b{color:#8fb0ff}.gcn-menu b{display:block;font-weight:600}.gcn-menu small{display:block;color:#8d9bbd;font-size:12.5px;margin-top:2px}
.gcn-mob{display:none}.gcn-h{margin:6px 12px 4px;color:#7f8db0;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}.gcn-foot{margin:6px 12px 4px;padding-top:8px;border-top:1px solid rgba(120,150,220,.16);color:#7f8db0;font-size:12px}
@media(min-width:1181px){.gcn-foot{display:none}}@media(max-width:1180px){.gcn-tag{display:none}}
@media(max-width:920px){.gcn-in{gap:12px}.gcn-main,.gcn-login{display:none}.gcn-mob{display:grid;gap:2px;padding-bottom:6px;margin-bottom:2px;border-bottom:1px solid rgba(120,150,220,.16)}}
@media(max-width:640px){.gcn-in{padding:0 12px;gap:8px}.gcn-menu{position:fixed;left:10px;right:10px;width:auto;top:60px;max-height:calc(100vh - 72px);max-height:calc(100dvh - 72px)}.gcn-cta{padding:0 14px;font-size:13px}}
@media(max-width:420px){.gcn-start .gcn-cta-x{display:none}}
@media(max-width:360px){.gcn summary{padding:0 12px}.gcn-cta{padding:0 12px;font-size:12.5px}}
@media print{.gcn{display:none}}/*pastel:end*/`;
