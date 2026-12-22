// One top bar for every page of the show, so a visitor always has the same way back: Start, Pokaz and a "Więcej" menu
// with the pages for experts (the technical clinic ⇄ SOR view, the phone app, all phone views side by side).
// The worker serves pages on its own paths; the static copy (hosted/build.mjs) swaps the bar for one with file names.
// No script: the menu is a <details> element, so it works under the pages' CSP and without JavaScript.

/** Paths when the worker serves the pages. */
export const NAV_WORKER = Object.freeze({ start: "/start", show: "/pulpit?start=1", tech: "/przychodnia-sor", phone: "/", all: "/razem", city: "/glukagon", gdansk: "/gdansk", path: "/sciezka", sphere: "/sfera", ai: "/komunikator", login: "/logowanie" });
/** File names of the static copy on GitHub Pages: the landing page is index.html, the phone app telefon.html. */
export const NAV_PAGES = Object.freeze({ start: "./", show: "pulpit.html?start=1", tech: "przychodnia-sor.html", phone: "telefon.html", all: "razem.html", city: "glukagon.html", gdansk: "gdansk.html", path: "sciezka.html", sphere: "sfera.html", ai: "komunikator.html", login: "logowanie.html" });

/**
 * The bar. @param {{start:string,show:string,tech:string,phone:string,all:string,city:string,gdansk:string,path:string,sphere:string,ai:string,login:string}} p paths
 * @param {"start"|"show"|"tech"|"phone"|"all"|"city"|"gdansk"|"path"|"sphere"|"ai"|"login"} here the page it sits on
 */
export function siteNav(p, here) {
  const cur = (/** @type {string} */ k) => (k === here ? ' aria-current="page"' : "");
  const more = here === "tech" || here === "phone" || here === "all" || here === "city" || here === "gdansk" || here === "path" || here === "sphere";
  return '<nav class="gcn" aria-label="GlukoCare"><div class="gcn-in">' +
    '<a class="gcn-logo" id="navStart" href="' + p.start + '"' + cur("start") + '><i></i>GlukoCare</a>' +
    '<a class="gcn-l" id="navHome" href="' + p.start + '"' + cur("start") + '>Start</a>' +
    '<a class="gcn-l" id="navShow" href="' + p.show + '"' + cur("show") + '>Pokaz</a>' +
    '<details class="gcn-more" id="navMore"><summary' + (more ? ' data-here="1"' : "") + '>Więcej</summary><div class="gcn-menu">' +
    '<a id="navTech" href="' + p.tech + '"' + cur("tech") + '><b>Widok techniczny: poradnia i SOR</b><small>krok po kroku, wpisy ręczne, sieć opieki</small></a>' +
    '<a id="navPhone" href="' + p.phone + '"' + cur("phone") + '><b>Aplikacja na telefon</b><small>pacjent, opiekunowie A i B, dyżur demo</small></a>' +
    '<a id="navAll" href="' + p.all + '"' + cur("all") + '><b>Wszystkie role naraz</b><small>cztery widoki telefonu obok siebie</small></a>' +
    '<a id="navCity" href="' + p.city + '"' + cur("city") + '><b>Glukagon w mieście</b><small>punkty jak AED: mapa, terminy, najbliższy zestaw</small></a>' +
    '<a id="navGdansk" href="' + p.gdansk + '"' + cur("gdansk") + '><b>Glukagon w Gdańsku: plan</b><small>mapa miasta, algorytm rozmieszczenia, czas dojścia</small></a>' +
    '<a id="navPath" href="' + p.path + '"' + cur("path") + '><b>Ścieżka postępowania krok po kroku</b><small>drzewo decyzji, czasy, warianty od początku do końca</small></a>' +
    '<a id="navSphere" href="' + p.sphere + '"' + cur("sphere") + '><b>Sfera AI</b><small>spokojna paleta, kontrastowy alarm, telefon pacjenta</small></a>' +
    '</div></details>' +
    '<a class="gcn-ai" id="navAi" href="' + p.ai + '"' + cur("ai") + ' title="Komunikator AI: pytania o pokaz"><i aria-hidden="true"></i>Komunikator AI</a>' +
    '<span class="gcn-sp"></span><span class="gcn-tag">Prototyp · dane fikcyjne</span>' +
    '<a class="gcn-l gcn-login" id="navLogin" href="' + p.login + '"' + cur("login") + '>Zaloguj</a>' +
    (here === "start" ? '<a class="gcn-cta" id="navEnter" href="' + p.show + '">Wejdź do systemu</a>' : "") +
    "</div></nav>";
}

/** Styles of the bar, prefixed gcn- so they do not touch the page they sit on. Light already: lib/pastel.mjs leaves them. */
export const SITE_NAV_CSS = `/*pastel:keep*/.gcn{position:sticky;top:0;z-index:60;background:rgba(250,252,255,.92);-webkit-backdrop-filter:saturate(180%) blur(18px);backdrop-filter:saturate(180%) blur(18px);border-bottom:1px solid rgba(120,150,210,.18);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;font-size:14px;color:#16264a}
.gcn-in{max-width:1480px;margin:0 auto;padding:0 24px;min-height:48px;display:flex;align-items:center;gap:6px 22px}
.gcn a{color:inherit;text-decoration:none}.gcn a:focus-visible,.gcn summary:focus-visible{outline:2px solid #5b8cff;outline-offset:3px;border-radius:6px}
.gcn-logo{display:flex;align-items:center;gap:9px;font-weight:650;font-size:16px;letter-spacing:-.01em;margin-right:8px}.gcn-logo i{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#bfe3ff 32%,#9aa6ff 62%,#e7a6e6);box-shadow:0 0 12px rgba(140,160,255,.55)}
.gcn-l,.gcn summary{color:rgba(22,38,74,.72);font-weight:500}.gcn-l:hover,.gcn summary:hover{color:#16264a}.gcn-l[aria-current],.gcn summary[data-here]{color:#3b4fd8;font-weight:650}
.gcn-more{position:relative}.gcn summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:6px}.gcn summary::-webkit-details-marker{display:none}.gcn summary::after{content:"";width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-2px) rotate(45deg)}
.gcn-more[open] summary::after{transform:translateY(1px) rotate(-135deg)}.gcn-more:not([open]) .gcn-menu{display:none}
.gcn-menu{position:absolute;left:-14px;top:calc(100% + 12px);width:310px;padding:8px;border-radius:16px;background:#fff;border:1px solid #dfe7f6;box-shadow:0 24px 60px rgba(40,70,140,.18);display:grid;gap:2px}
.gcn-menu a{display:block;padding:10px 12px;border-radius:11px}.gcn-menu a:hover,.gcn-menu a[aria-current]{background:#eef3ff}.gcn-menu b{display:block;font-weight:600}.gcn-menu small{display:block;color:#5d6e8f;font-size:12.5px;margin-top:2px}
.gcn-ai{display:inline-flex;align-items:center;gap:8px;min-height:30px;padding:0 12px 0 5px;border-radius:999px;background:rgba(255,255,255,.7);border:1px solid #dfe7f6;color:#3b4fd8!important;font-weight:600;font-size:13px;box-shadow:0 4px 14px rgba(110,130,240,.14)}.gcn-ai:hover,.gcn-ai[aria-current]{background:#eef3ff;border-color:#c9d6ff}
.gcn-ai i{width:20px;height:20px;background:radial-gradient(circle at 34% 30%,#fff 0 12%,#c4f1e4 30%,#b4cfff 58%,#efb5ea);border-radius:42% 58% 63% 37%/45% 41% 59% 55%;box-shadow:0 0 10px rgba(150,140,255,.5);animation:gcnBlob 6s ease-in-out infinite}
@keyframes gcnBlob{0%,100%{border-radius:42% 58% 63% 37%/45% 41% 59% 55%;transform:rotate(0)}33%{border-radius:60% 40% 38% 62%/55% 62% 38% 45%}66%{border-radius:37% 63% 52% 48%/38% 50% 50% 62%;transform:rotate(160deg)}}
@media(prefers-reduced-motion:reduce){.gcn-ai i{animation:none}}
.gcn-sp{flex:1}.gcn-login{display:inline-flex;align-items:center;gap:7px;white-space:nowrap}.gcn-login::before{content:"";width:8px;height:8px;border-radius:50%;background:conic-gradient(#ff8bd0,#a78bfa,#5aa2ff,#ff8bd0)}.gcn-tag{color:#6a7a99;font-size:12.5px}
.gcn-cta{display:inline-flex;align-items:center;min-height:32px;padding:0 15px;border-radius:999px;background:linear-gradient(135deg,#5b8cff,#7f74f2 55%,#c56fd8);color:#fff!important;box-shadow:0 6px 18px rgba(110,110,240,.3);font-weight:600;font-size:13px}.gcn-cta:hover{filter:brightness(1.06)}
.gcn-cta{white-space:nowrap;flex-shrink:0}@media(max-width:640px){.gcn-cta{padding:0 11px;font-size:12px}}
@media(max-width:640px){.gcn-in{padding:0 14px;gap:4px 14px}.gcn-tag,.gcn-logo,.gcn-ai{font-size:0}.gcn-ai{padding:0 5px;gap:0}.gcn-logo{margin-right:0;gap:0}.gcn-menu{position:fixed;left:10px;right:10px;width:auto;top:56px}}
@media print{.gcn{display:none}}/*pastel:end*/`;
