// One top bar for every page of the show, so a visitor always has the same way back: Start, Pokaz and a "Więcej" menu
// with the pages for experts (the technical clinic ⇄ SOR view, the phone app, all phone views side by side).
// The worker serves pages on its own paths; the static copy (hosted/build.mjs) swaps the bar for one with file names.
// No script: the menu is a <details> element, so it works under the pages' CSP and without JavaScript.

/** Paths when the worker serves the pages. */
export const NAV_WORKER = Object.freeze({ start: "/start", show: "/pulpit?start=1", tech: "/przychodnia-sor", phone: "/", all: "/razem", city: "/glukagon", path: "/sciezka", login: "/logowanie" });
/** File names of the static copy on GitHub Pages: the landing page is index.html, the phone app telefon.html. */
export const NAV_PAGES = Object.freeze({ start: "./", show: "pulpit.html?start=1", tech: "przychodnia-sor.html", phone: "telefon.html", all: "razem.html", city: "glukagon.html", path: "sciezka.html", login: "logowanie.html" });

/**
 * The bar. @param {{start:string,show:string,tech:string,phone:string,all:string,city:string,path:string,login:string}} p paths
 * @param {"start"|"show"|"tech"|"phone"|"all"|"city"|"path"|"login"} here the page it sits on
 */
export function siteNav(p, here) {
  const cur = (/** @type {string} */ k) => (k === here ? ' aria-current="page"' : "");
  const more = here === "tech" || here === "phone" || here === "all" || here === "city" || here === "path";
  return '<nav class="gcn" aria-label="GlukoCare"><div class="gcn-in">' +
    '<a class="gcn-logo" id="navStart" href="' + p.start + '"' + cur("start") + '><i></i>GlukoCare</a>' +
    '<a class="gcn-l" id="navHome" href="' + p.start + '"' + cur("start") + '>Start</a>' +
    '<a class="gcn-l" id="navShow" href="' + p.show + '"' + cur("show") + '>Pokaz</a>' +
    '<details class="gcn-more" id="navMore"><summary' + (more ? ' data-here="1"' : "") + '>Więcej</summary><div class="gcn-menu">' +
    '<a id="navTech" href="' + p.tech + '"' + cur("tech") + '><b>Widok techniczny: poradnia i SOR</b><small>krok po kroku, wpisy ręczne, sieć opieki</small></a>' +
    '<a id="navPhone" href="' + p.phone + '"' + cur("phone") + '><b>Aplikacja na telefon</b><small>pacjent, opiekunowie A i B, dyżur demo</small></a>' +
    '<a id="navAll" href="' + p.all + '"' + cur("all") + '><b>Wszystkie role naraz</b><small>cztery widoki telefonu obok siebie</small></a>' +
    '<a id="navCity" href="' + p.city + '"' + cur("city") + '><b>Glukagon w mieście</b><small>punkty jak AED: mapa, terminy, najbliższy zestaw</small></a>' +
    '<a id="navPath" href="' + p.path + '"' + cur("path") + '><b>Ścieżka postępowania krok po kroku</b><small>drzewo decyzji, czasy, warianty od początku do końca</small></a>' +
    '</div></details><span class="gcn-sp"></span><span class="gcn-tag">Prototyp · dane fikcyjne</span>' +
    '<a class="gcn-l gcn-login" id="navLogin" href="' + p.login + '"' + cur("login") + '>Zaloguj</a>' +
    (here === "start" ? '<a class="gcn-cta" id="navEnter" href="' + p.show + '">Wejdź do systemu</a>' : "") +
    "</div></nav>";
}

/** Styles of the bar, prefixed gcn- so they do not touch the page they sit on. */
export const SITE_NAV_CSS = `.gcn{position:sticky;top:0;z-index:60;background:rgba(0,0,0,.72);-webkit-backdrop-filter:saturate(180%) blur(18px);backdrop-filter:saturate(180%) blur(18px);border-bottom:1px solid rgba(255,255,255,.1);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;font-size:14px;color:#f5f5f7}
.gcn-in{max-width:1480px;margin:0 auto;padding:0 24px;min-height:48px;display:flex;align-items:center;gap:6px 22px}
.gcn a{color:inherit;text-decoration:none}.gcn a:focus-visible,.gcn summary:focus-visible{outline:2px solid #2997ff;outline-offset:3px;border-radius:6px}
.gcn-logo{display:flex;align-items:center;gap:9px;font-weight:650;font-size:16px;letter-spacing:-.01em;margin-right:8px}.gcn-logo i{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#7cb4ff 30%,#3b5bff 70%);box-shadow:0 0 12px #2997ff}
.gcn-l,.gcn summary{color:rgba(245,245,247,.78);font-weight:500}.gcn-l:hover,.gcn summary:hover{color:#fff}.gcn-l[aria-current],.gcn summary[data-here]{color:#fff;font-weight:650}
.gcn-more{position:relative}.gcn summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:6px}.gcn summary::-webkit-details-marker{display:none}.gcn summary::after{content:"";width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-2px) rotate(45deg)}
.gcn-more[open] summary::after{transform:translateY(1px) rotate(-135deg)}.gcn-more:not([open]) .gcn-menu{display:none}
.gcn-menu{position:absolute;left:-14px;top:calc(100% + 12px);width:310px;padding:8px;border-radius:16px;background:rgba(18,20,28,.97);border:1px solid rgba(255,255,255,.12);box-shadow:0 24px 60px rgba(0,0,0,.6);display:grid;gap:2px}
.gcn-menu a{display:block;padding:10px 12px;border-radius:11px}.gcn-menu a:hover,.gcn-menu a[aria-current]{background:rgba(255,255,255,.07)}.gcn-menu b{display:block;font-weight:600}.gcn-menu small{display:block;color:rgba(245,245,247,.6);font-size:12.5px;margin-top:2px}
.gcn-sp{flex:1}.gcn-login{display:inline-flex;align-items:center;gap:7px}.gcn-login::before{content:"";width:8px;height:8px;border-radius:50%;background:conic-gradient(#ff8bd0,#a78bfa,#5aa2ff,#ff8bd0)}.gcn-tag{color:rgba(245,245,247,.55);font-size:12.5px}
.gcn-cta{display:inline-flex;align-items:center;min-height:32px;padding:0 15px;border-radius:999px;background:#0071e3;color:#fff!important;font-weight:600;font-size:13px}.gcn-cta:hover{background:#0077ed}
@media(max-width:640px){.gcn-in{padding:0 14px;gap:4px 14px}.gcn-tag,.gcn-logo{font-size:0}.gcn-logo{margin-right:0;gap:0}.gcn-menu{position:fixed;left:10px;right:10px;width:auto;top:56px}}
@media print{.gcn{display:none}}`;
