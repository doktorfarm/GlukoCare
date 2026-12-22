// One top bar for every page of the show, so a visitor always has the same way back. Laptop: logo, the three main
// places Start, Pokaz, Aplikacja, then Zaloguj, the page's own button and a "Menu" dropdown with the other pages in two
// groups. Phone: logo, the page's own button and "Menu" only; the dropdown then lists Start, Pokaz, Aplikacja and Zaloguj too (copies without ids, so
// the ids stay on the laptop links). Nothing is squeezed or overlapped: what does not fit moves into the menu.
// The menu is a <details> element, so it opens without JavaScript; a small inline script (allowed by the pages' CSP)
// only closes it on Escape (focus back on "Menu"), on a click outside and after picking a link. /razem has no script
// by design (its CSP allows none), so there the menu opens and closes with "Menu" only.
// The worker serves pages on its own paths; the static copy (hosted/build.mjs) swaps the bar for one with file names.

/** Paths when the worker serves the pages. */
export const NAV_WORKER = Object.freeze({ start: "/start", show: "/pulpit?start=1", tech: "/przychodnia-sor", phone: "/", all: "/razem", city: "/glukagon", gdansk: "/gdansk", path: "/sciezka", sphere: "/sfera", ai: "/start#przewodnik", login: "/logowanie" });
/** File names of the static copy on GitHub Pages: the landing page is index.html, the phone app telefon.html. */
export const NAV_PAGES = Object.freeze({ start: "./", show: "pulpit.html?start=1", tech: "przychodnia-sor.html", phone: "telefon.html", all: "razem.html", city: "glukagon.html", gdansk: "gdansk.html", path: "sciezka.html", sphere: "sfera.html", ai: "./#przewodnik", login: "logowanie.html" });

/** Three main places (2026-12-22, owner: "wszystko jest w dużym bałaganie… pokaz start więcej"): Start (what it is),
 * Pokaz (the whole system: roles, the case, the guide) and Aplikacja (the phone of the patient and the carers). Every other
 * page lives in the menu, in two groups with a line under each name. */
/** @type {[string, [string, string, string, string][]][]} */
const MENU = [
  ["Glukagon w mieście", [
    ["city", "navCity", "Glukagon w mieście", "punkty jak AED: mapa, najbliższy zestaw"],
    ["gdansk", "navGdansk", "Plan dla Gdańska", "mapa miasta, rozmieszczenie zestawów"],
  ]],
  ["Szczegóły", [
    ["path", "navPath", "Ścieżka krok po kroku", "drzewo decyzji, czasy, warianty"],
    ["tech", "navTech", "Widok techniczny: poradnia i SOR", "wpisy ręczne, łącze, sieć opieki"],
    ["all", "navAll", "Wszystkie role naraz", "cztery telefony obok siebie"],
    ["sphere", "navSphere", "Sfera AI", "spokój i alarm na telefonie pacjenta"],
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
 * The bar. @param {{start:string,show:string,tech:string,phone:string,all:string,city:string,gdansk:string,path:string,sphere:string,ai:string,login:string}} p paths
 * @param {"start"|"show"|"tech"|"phone"|"all"|"city"|"gdansk"|"path"|"sphere"|"ai"|"login"} here the page it sits on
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
    '<a class="gcn-l" id="navPhone" href="' + p.phone + '"' + cur("phone") + '>Aplikacja</a>' +
    '</div>' +
    '<span class="gcn-sp"></span><span class="gcn-tag">Prototyp · dane fikcyjne</span>' +
    '<a class="gcn-l gcn-login" id="navLogin" href="' + p.login + '"' + cur("login") + '>Zaloguj</a>' +
    (here === "start" ? '<a class="gcn-cta" id="navEnter" href="' + p.show + '" aria-label="Wejdź do systemu">Wejdź<span class="gcn-cta-x">&nbsp;do systemu</span></a>' : "") +
    '<details class="gcn-more" id="navMore"><summary' + (more ? ' data-here="1"' : "") + '><i class="gcn-bars" aria-hidden="true"></i>Menu</summary>' +
    '<div class="gcn-menu">' +
    '<div class="gcn-mob">' +
    '<a href="' + p.start + '"' + cur("start") + '><b>Start</b><small>co to jest i jak zacząć</small></a>' +
    '<a href="' + p.show + '"' + cur("show") + '><b>Pokaz</b><small>cały system: role, sprawa, przewodnik</small></a>' +
    '<a href="' + p.phone + '"' + cur("phone") + '><b>Aplikacja</b><small>telefon pacjenta i opiekunów</small></a>' +
    '<a href="' + p.login + '"' + cur("login") + '><b>Zaloguj</b><small>makieta logowania, bez kont</small></a>' +
    '</div>' +
    '<a class="gcn-one" id="navAi" href="' + p.ai + '"><b>Przewodnik AI</b><small>jeden komunikator: pytania i opowieść o sprawie</small></a>' +
    MENU.map(([group, items]) => '<p class="gcn-h">' + group + '</p>' +
      items.map(([k, id, name, sub]) => '<a id="' + id + '" href="' + P[k] + '"' + cur(k) + '><b>' + name + '</b><small>' + sub + '</small></a>').join("")).join("") +
    '<p class="gcn-foot">Prototyp na danych fikcyjnych</p>' +
    '</div></details>' +
    "</div></nav>" + (here === "all" ? "" : NAV_SCRIPT);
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
.gcn-ai{display:inline-flex;align-items:center;gap:8px;min-height:32px;padding:0 12px 0 5px;border-radius:999px;white-space:nowrap;background:rgba(22,32,58,.7);border:1px solid rgba(120,150,220,.28);color:#a9c2ff!important;font-weight:600;font-size:13px;box-shadow:0 0 18px rgba(91,140,255,.18)}.gcn-ai:hover,.gcn-ai[aria-current]{background:#1a2647;border-color:rgba(143,176,255,.55)}
.gcn-ai i{flex:none;width:20px;height:20px;background:radial-gradient(circle at 34% 30%,#fff 0 12%,#c4f1e4 30%,#b4cfff 58%,#efb5ea);border-radius:42% 58% 63% 37%/45% 41% 59% 55%;box-shadow:0 0 10px rgba(150,140,255,.5);animation:gcnBlob 6s ease-in-out infinite}
@keyframes gcnBlob{0%,100%{border-radius:42% 58% 63% 37%/45% 41% 59% 55%;transform:rotate(0)}33%{border-radius:60% 40% 38% 62%/55% 62% 38% 45%}66%{border-radius:37% 63% 52% 48%/38% 50% 50% 62%;transform:rotate(160deg)}}
@media(prefers-reduced-motion:reduce){.gcn-ai i{animation:none}}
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
.gcn-mob{display:none}.gcn-one{border-bottom:1px solid rgba(120,150,220,.16);margin-bottom:2px}.gcn-one b::before{content:"";display:inline-block;width:10px;height:10px;margin-right:8px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#fff 0 12%,#c4f1e4 30%,#b4cfff 58%,#efb5ea)}.gcn-h{margin:6px 12px 4px;color:#7f8db0;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}.gcn-foot{margin:6px 12px 4px;padding-top:8px;border-top:1px solid rgba(120,150,220,.16);color:#7f8db0;font-size:12px}
@media(min-width:1181px){.gcn-foot{display:none}}@media(max-width:1180px){.gcn-tag{display:none}}
@media(max-width:920px){.gcn-in{gap:12px}.gcn-main,.gcn-login{display:none}.gcn-mob{display:grid;gap:2px;padding-bottom:6px;margin-bottom:2px;border-bottom:1px solid rgba(120,150,220,.16)}}
@media(max-width:640px){.gcn-in{padding:0 12px;gap:8px}.gcn-menu{position:fixed;left:10px;right:10px;width:auto;top:60px;max-height:calc(100vh - 72px);max-height:calc(100dvh - 72px)}.gcn-cta{padding:0 14px;font-size:13px}}
@media(max-width:420px){.gcn-start .gcn-cta-x{display:none}}
@media(max-width:360px){.gcn summary{padding:0 12px}.gcn-cta{padding:0 12px;font-size:12.5px}}
@media print{.gcn{display:none}}/*pastel:end*/`;
