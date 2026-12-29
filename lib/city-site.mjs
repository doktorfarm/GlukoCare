// "Glukagon w mieście" as its own small site (2026-12-25, owner: "utworzymy podstronę glukagon w mieście.pl i tam
// zrobimy sobie taki właśnie system do rozmieszczenia glukagonu"). The city programme (public glucagon kits like an AED)
// gets its own name, header and pages, apart from the GlukoCare app, with a link back to it:
//   home    what the programme is, why, how a kit is used, a preview of the Gdańsk plan, who can join, a pilot in six
//           steps, the open legal questions, the link with GlukoCare, data and sources;
//   planer  the placement system: the Gdańsk optimiser page (lib/gdansk-page.mjs) under this site's header;
//   zestaw  the nearest usable kit on the schematic (lib/city-glucagon.mjs) under this site's header.
// The two tool pages are the existing GlukoCare pages with their top bar swapped, so the logic and its tests stay in one
// place. All links inside the site are relative to its own paths, so the folder can later be served on its own address;
// no domain is registered and nothing is published by this file (CLAUDE.md: deployment is the owner's decision).
// Simulation only: no GPS, no doses, no instruction to give the drug, nothing sent or kept; 112 comes first.

// The preview data (lib/landing-city.mjs) and the sources list (lib/gdansk-page.mjs) are passed in by the caller, not
// imported here: the Pages build inlines every import into worker.js, and those two are there already.

/** Paths of the site's pages and of the GlukoCare app, when the worker serves them. */
export const SITE_WORKER = Object.freeze({ home: "/miasto", plan: "/miasto/planer", kit: "/miasto/zestaw", app: "/start", law: "/miasto#prawo" });
/** The static copy on GitHub Pages: the site is the folder miasto/ beside the GlukoCare files. */
export const SITE_PAGES = Object.freeze({ home: "./", plan: "planer.html", kit: "zestaw.html", app: "../", law: "./#prawo" });

const esc = (/** @type {string} */ s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const pct = (/** @type {number} */ x) => String(x).replace(".", ",");

/** The site's own colours: the GlukoCare night, with the green of AED signs as the accent. */
const SITE_TOKENS = "--gw-bg:#060a12;--gw-card:#0c1422;--gw-edge:#1b2a3f;--gw-text:#eaf2f0;--gw-muted:#97a9a8;--gw-green:#22c55e;--gw-green-ink:#03140a;--gw-amber:#fbbf24;--gw-red:#fb7185";

/** The site header: its own name and logo, three pages, the legal section, and a link back to GlukoCare. */
export const SITE_HEADER_CSS = `.gwm{position:sticky;top:0;z-index:60;background:rgba(6,10,18,.9);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border-bottom:1px solid rgba(34,197,94,.22);font:14px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;color:#eaf2f0}
.gwm *{box-sizing:border-box}.gwm-in{max-width:1240px;margin:0 auto;padding:0 20px;min-height:56px;display:flex;align-items:center;gap:16px}
.gwm a{color:inherit;text-decoration:none}.gwm a:focus-visible{outline:2px solid #22c55e;outline-offset:3px;border-radius:8px}
.gwm-logo{display:flex;align-items:center;gap:9px;font-weight:700;font-size:16px;letter-spacing:-.01em;white-space:nowrap;min-height:44px;flex-shrink:0}
.gwm-logo svg{flex:none;width:26px;height:26px}
.gwm-nav{display:flex;align-items:center;gap:4px;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none}.gwm-nav::-webkit-scrollbar{display:none}
.gwm-nav a{flex:none;display:inline-flex;align-items:center;min-height:40px;padding:0 12px;border-radius:999px;white-space:nowrap;color:rgba(234,242,240,.72);font-weight:550}.gwm-nav a:hover{color:#fff;background:rgba(34,197,94,.08)}
.gwm-nav a[aria-current]{color:#bbf7d0;background:rgba(34,197,94,.14);font-weight:650}
.gwm-sp{flex:1}.gwm-app{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid rgba(143,176,255,.35);color:#a9c2ff!important;font-weight:600;font-size:13px;white-space:nowrap;flex-shrink:0}.gwm-app:hover{background:rgba(91,140,255,.12)}
@media(max-width:760px){.gwm-in{flex-wrap:wrap;gap:0 10px;padding:0 12px}.gwm-sp{display:none}.gwm-app{margin-left:auto}.gwm-nav{order:3;width:100%;margin:0 -4px;padding-bottom:6px}}
@media(max-width:760px){.gwm-app span,.gwm-x{display:none}.gwm-nav a{padding:0 10px}}
.gwm-logo,.gwm-app{flex:none}`;

const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="9" fill="#16a34a"/><path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#fff"/><circle cx="23.5" cy="23.5" r="5.5" fill="#fbbf24" stroke="#16a34a" stroke-width="2"/><path d="M23.5 20.4c1.6 2 2.4 3.2 2.4 4.1a2.4 2.4 0 0 1-4.8 0c0-.9.8-2.1 2.4-4.1z" fill="#16a34a"/></svg>';

/** @typedef {{home:string,plan:string,kit:string,app:string,law:string}} SitePaths */

/** The header. @param {SitePaths} p @param {"home"|"plan"|"kit"} here */
export function siteHeader(p, here) {
  const cur = (/** @type {string} */ k) => (k === here ? ' aria-current="page"' : "");
  return '<header class="gwm"><div class="gwm-in">' +
    '<a class="gwm-logo" id="gwHome" href="' + p.home + '"' + cur("home") + '>' + LOGO + '<span>Glukagon w mieście</span></a>' +
    '<nav class="gwm-nav" aria-label="Glukagon w mieście">' +
    '<a id="gwAbout" href="' + p.home + '"' + cur("home") + '>O programie</a>' +
    '<a id="gwPlan" href="' + p.plan + '"' + cur("plan") + '>Planer<span class="gwm-x">&nbsp;rozmieszczenia</span></a>' +
    '<a id="gwKit" href="' + p.kit + '"' + cur("kit") + '>Najbliższy zestaw</a>' +
    '<a id="gwLaw" href="' + p.law + '">Prawo</a>' +
    '</nav><span class="gwm-sp"></span>' +
    '<a class="gwm-app" id="gwApp" href="' + p.app + '">GlukoCare<span>&nbsp;· aplikacja</span> →</a>' +
    "</div></header>";
}

/** The footer every page of the site ends with. @param {SitePaths} p */
export function siteFooter(p) {
  return '<footer class="gwf"><p><b>Glukagon w mieście</b> to program powiązany z <a href="' + p.app + '">GlukoCare</a>. Prototyp na danych fikcyjnych: ' +
    "bez GPS telefonu, bez dawek, nic nie jest wysyłane ani zapisywane. Zestawów jeszcze nigdzie nie ma. W razie hipoglikemii zawsze najpierw 112. " +
    "Kto może przechowywać glukagon (lek na receptę) w miejscu publicznym, nie jest rozstrzygnięte; ten serwis nie jest poradą prawną ani medyczną.</p></footer>";
}
const FOOTER_CSS = `.gwf{max-width:1240px;margin:26px auto 0;padding:16px 20px 34px;border-top:1px solid #1b2a3f;color:#97a9a8;font:13.5px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}.gwf p{margin:0;max-width:62em}.gwf a{color:#86efac}`;

function swapOnce(/** @type {string} */ text, /** @type {string} */ from, /** @type {string} */ to) {
  const n = text.split(from).length - 1;
  if (n !== 1) throw new Error("city-site: expected one \"" + from.slice(0, 50) + "\", found " + n);
  return text.replace(from, () => to);
}

/**
 * One of the GlukoCare tool pages under this site's header: the GlukoCare bar is taken out, the site's header and
 * footer go in, the title says the site's name, and the links between the two tools stay inside the site.
 * @param {string} page the page as GlukoCare serves it (already in the site's look)
 * @param {string} bar the GlukoCare bar on it, exactly as rendered
 * @param {"plan"|"kit"} here @param {SitePaths} p
 */
export function sitePage(page, bar, here, p) {
  let out = swapOnce(page, bar, siteHeader(p, here));
  out = here === "plan"
    ? swapOnce(out, "<title>GlukoCare • Glukagon w Gdańsku</title>", "<title>Planer rozmieszczenia • Glukagon w mieście</title>")
    : swapOnce(out, "<title>GlukoCare • Glukagon w mieście</title>", "<title>Najbliższy zestaw • Glukagon w mieście</title>");
  // The planner's footer link to the single-point page now opens the site's own copy of it.
  if (here === "plan") out = out.replace(/ href="[^"]*" id="toCity"| id="toCity" href="[^"]*"/, () => ' href="' + p.kit + '" id="toCity"');
  out = swapOnce(out, "</main>", "</main>" + siteFooter(p));
  return swapOnce(out, "</head>", "<style>" + SITE_HEADER_CSS + FOOTER_CSS + "</style></head>");
}

/** Colours of the kinds of place on the preview map (as on the GlukoCare landing page). */
const KIND_COLOR = /** @type {Record<string,string>} */ ({ cabinet: "#ff7ad9", station: "#ffd166", allday: "#34d399", pharmacy: "#6cc4ff", school: "#a78bfa" });
/** @typedef {{height:number,people:number,districts:string[],sea:string,plans:{count:number,before:number,within15:number,meanMin:number,nightBefore:number,kits:(string|number)[][]}[]}} CityPlans */
/** @typedef {{title:string,says:string,url:string|null,checked:string}} Source */
/** The preview map and figures for 10, 30 and 60 kits. @param {CityPlans} C */
function preview(C) {
  const PREVIEW = '<svg viewBox="0 0 1000 ' + C.height + '" role="img" aria-label="Gdańsk: granice dzielnic i miejsca zestawów wybrane przez planer (plan demo)">' +
  '<path class="sea" d="' + C.sea + '"/>' + C.districts.map(d => '<path class="ds" d="' + d + '"/>').join("") +
  C.plans.map(pl => '<g class="kits" data-n="' + pl.count + '">' + pl.kits.map(k => '<circle cx="' + k[0] + '" cy="' + k[1] + '" r="9" fill="' + (KIND_COLOR[String(k[2])] || "#fff") + '"/>').join("") + "</g>").join("") + "</svg>";
  const FIGS = C.plans.map(pl => '<div class="figs" data-n="' + pl.count + '">' +
  '<div><b>' + pct(pl.before) + '%</b><span>mieszkańców ma zestaw tam i z powrotem do 8 minut, czyli zanim zwykle dojedzie karetka (w nocy ' + pct(pl.nightBefore) + '%)</span></div>' +
  '<div><b>' + pct(pl.within15) + '%</b><span>ma zestaw tam i z powrotem do 15 minut</span></div>' +
  '<div><b>' + pct(pl.meanMin).replace(/,0$/, "") + ' min</b><span>średnio w jedną stronę do najbliższego zestawu</span></div></div>').join("");
  return { PREVIEW, FIGS };
}

/** Open legal questions, said plainly. Checked 2026-12-16 (see the sources list); none of them is settled here. */
export const LEGAL_QUESTIONS = Object.freeze([
  "Czy punkt publiczny (szkoła, apteka, urząd, szafka na ulicy) może przechowywać glukagon, który jest lekiem na receptę, i kto odpowiada za jego zakup, terminy i warunki przechowywania?",
  "Na czyje zlecenie zestaw trafia do punktu, skoro recepta jest wystawiana dla konkretnego pacjenta?",
  "Czy przypadkowa osoba może podać glukagon nieznajomemu? Od 30 maja 2025 r. pierwsza pomoc w ustawie o PRM obejmuje produkty lecznicze dostępne na miejscu zdarzenia, ale ustawa nie wymienia glukagonu.",
  "Kto odpowiada, gdy zestaw okaże się przeterminowany albo przegrzany, i jak to sprawdzać na bieżąco?",
]);

/** The pilot, in the order it would have to happen. */
export const PILOT_STEPS = Object.freeze([
  ["Opinia prawna", "Najpierw odpowiedź na pytania z sekcji „Prawo”. Bez niej żaden zestaw nie trafia do punktu."],
  ["Partnerzy", "Jedna dzielnica: szkoły, apteki, urząd, przewoźnik kolejowy. Każdy punkt ma swojego opiekuna."],
  ["Plan na prawdziwych adresach", "Planer wybiera miejsca dziś na ogólnych kandydatach. W pilotażu: realne adresy, godziny otwarcia i trasy piesze."],
  ["Szafki i termometry", "Szafka zewnętrzna z grzaniem i chłodzeniem, jak przy AED; w środku termometr z zapisem."],
  ["Rejestr punktów", "Termin ważności, ostatni przegląd, temperatura, użycie. Zestaw po terminie albo przegrzany znika z mapy, zanim ktoś po niego pobiegnie."],
  ["Kurs i ocena", "Krótki kurs dla opiekunów i mieszkańców: rozpoznać, zadzwonić pod 112, przynieść zestaw. Po roku: ile razy użyto, w jakim czasie, czego brakowało."],
]);

/** The home page. @param {SitePaths} p @param {CityPlans} C the Gdańsk plans (LANDING_CITY) @param {readonly Source[]} sources (GDANSK_SOURCES) */
export function siteHome(p, C, sources) {
  const { PREVIEW, FIGS } = preview(C);
  return `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#060a12">
<title>Glukagon w mieście • zestawy ratunkowe jak AED</title>
<meta name="description" content="Program społeczny: zestawy z glukagonem w miejscach publicznych, jak defibrylatory AED. Planer rozmieszczenia dla miasta i najbliższy ważny zestaw. Prototyp na danych fikcyjnych.">
<style>
${SITE_HEADER_CSS}
${FOOTER_CSS}
:root{color-scheme:dark;${SITE_TOKENS}}
*{box-sizing:border-box;min-width:0}
html{background:var(--gw-bg)}
body{margin:0;background:radial-gradient(ellipse 80% 50% at 85% -5%,rgba(34,197,94,.16),transparent 60%),radial-gradient(ellipse 60% 40% at 0% 30%,rgba(91,140,255,.10),transparent 60%),var(--gw-bg);color:var(--gw-text);font:16px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif}
main{max-width:1240px;margin:0 auto;padding:0 20px}
section{padding:44px 0 8px;scroll-margin-top:70px}
h1{margin:0;font-size:clamp(2.1rem,6vw,3.6rem);line-height:1.05;letter-spacing:-.035em}
h2{margin:0 0 10px;font-size:clamp(1.45rem,3.4vw,2rem);letter-spacing:-.025em;line-height:1.15}
h3{margin:0 0 6px;font-size:1.05rem}
p{margin:0 0 10px}
.tag{display:inline-block;font-size:.75rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#bbf7d0;border:1px solid rgba(34,197,94,.45);border-radius:999px;padding:3px 10px;margin-bottom:14px}
.lead{color:var(--gw-muted);font-size:1.12rem;max-width:40em;margin-top:12px}
.hero{padding-top:48px}
.acts{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0 6px}
.btn{display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border-radius:999px;font-weight:650;text-decoration:none;background:var(--gw-green);color:var(--gw-green-ink)}
.btn:hover{filter:brightness(1.07)}.btn.ghost{background:transparent;color:var(--gw-text);border:1px solid var(--gw-edge)}.btn.ghost:hover{border-color:#2f4a68}
.btn:focus-visible,.seg button:focus-visible{outline:3px solid #86efac;outline-offset:2px}
.nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:28px}
.nums div{background:var(--gw-card);border:1px solid var(--gw-edge);border-radius:18px;padding:14px}
.nums b{display:block;font-size:clamp(1.6rem,4vw,2.3rem);letter-spacing:-.03em;color:#86efac}.nums span{color:var(--gw-muted);font-size:.9rem}
@media(max-width:620px){.nums{grid-template-columns:minmax(0,1fr)}}
.steps{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));counter-reset:s}
.steps li{position:relative;background:var(--gw-card);border:1px solid var(--gw-edge);border-radius:18px;padding:14px 14px 14px 56px;counter-increment:s}
.steps li::before{content:counter(s);position:absolute;left:14px;top:14px;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;background:rgba(34,197,94,.16);color:#86efac}
.steps li.first::before{background:var(--gw-red);color:#2a0710}
.steps p{color:var(--gw-muted);font-size:.93rem;margin:0}
@media(min-width:760px){.steps.six{grid-template-columns:repeat(3,minmax(0,1fr))}}
.plan{display:grid;gap:18px;grid-template-columns:minmax(0,1fr);align-items:start;margin-top:12px}
@media(min-width:900px){.plan{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}}
.map{border-radius:22px;background:radial-gradient(ellipse at 40% 30%,#0c1a26,#05080e 70%);border:1px solid var(--gw-edge);padding:12px}
.map svg{width:100%;height:auto;display:block}.map .sea{fill:rgba(41,151,255,.10);stroke:rgba(41,151,255,.25)}.map .ds{fill:rgba(255,255,255,.035);stroke:rgba(255,255,255,.22);stroke-width:1.4}
.map circle{stroke:#000;stroke-width:2}.map .kits{display:none}
.map[data-n="10"] .kits[data-n="10"],.map[data-n="30"] .kits[data-n="30"],.map[data-n="60"] .kits[data-n="60"]{display:inline}
.legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:10px;color:var(--gw-muted);font-size:.8rem}.legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:var(--kc)}
.seg{display:inline-flex;gap:4px;padding:4px;border-radius:999px;border:1px solid var(--gw-edge);margin:6px 0 14px}
.seg button{min-height:40px;padding:0 18px;border-radius:999px;border:0;background:transparent;color:var(--gw-muted);font:650 .95rem inherit;font-family:inherit;cursor:pointer}.seg button[aria-pressed="true"]{background:var(--gw-green);color:var(--gw-green-ink)}
.figs{display:none;gap:10px}.figs div{border-top:1px solid var(--gw-edge);padding:10px 0}.figs b{display:block;font-size:1.7rem;letter-spacing:-.03em}.figs span{color:var(--gw-muted);font-size:.9rem}
#planBox[data-n="10"] .figs[data-n="10"],#planBox[data-n="30"] .figs[data-n="30"],#planBox[data-n="60"] .figs[data-n="60"]{display:grid}
.cave{color:var(--gw-muted);font-size:.85rem}
.tiles{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));margin-top:12px}
.tile{background:var(--gw-card);border:1px solid var(--gw-edge);border-radius:18px;padding:16px}.tile .k{display:block;font-size:.75rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#86efac;margin-bottom:6px}.tile p{color:var(--gw-muted);font-size:.93rem;margin:0}
.law{background:linear-gradient(180deg,rgba(251,191,36,.08),rgba(251,191,36,.02));border:1px solid rgba(251,191,36,.35);border-radius:22px;padding:18px;margin-top:12px}
.law .state{display:inline-block;font-weight:750;color:#fde68a;border:1px solid rgba(251,191,36,.5);border-radius:999px;padding:3px 12px;margin-bottom:10px}
.law ol{margin:8px 0 12px;padding-left:1.3em}.law li{margin:6px 0}.law p{color:var(--gw-muted);font-size:.93rem}
.link{display:grid;gap:14px;grid-template-columns:minmax(0,1fr);margin-top:12px}@media(min-width:860px){.link{grid-template-columns:repeat(2,minmax(0,1fr))}}
.box{background:var(--gw-card);border:1px solid var(--gw-edge);border-radius:18px;padding:16px}.box p,.box li{color:var(--gw-muted);font-size:.93rem}.box ul{margin:6px 0 0;padding-left:1.2em}
.src{list-style:none;margin:10px 0 0;padding:0}.src li{padding:10px 0;border-top:1px solid var(--gw-edge);font-size:.9rem;color:var(--gw-muted)}.src b{color:var(--gw-text)}
a{color:#86efac}
</style></head><body>
${siteHeader(p, "home")}
<main>
<section class="hero" aria-labelledby="h1">
<span class="tag">Program społeczny · prototyp</span>
<h1 id="h1">Glukagon w mieście</h1>
<p class="lead">Zestawy z glukagonem w miejscach publicznych, jak defibrylatory AED: w szkołach, aptekach, na stacjach i w szafkach całodobowych. Planer pokazuje, gdzie je postawić, żeby jak najwięcej osób zdążyło, a mapa wskazuje najbliższy zestaw, który jest ważny, otwarty i przechowywany we właściwej temperaturze.</p>
<div class="acts"><a class="btn" id="toPlan" href="${p.plan}">Otwórz planer rozmieszczenia</a><a class="btn ghost" id="toKit" href="${p.kit}">Najbliższy zestaw (demo)</a></div>
<div class="nums">
<div><b>8 min</b><span>mediana dotarcia zespołu ratownictwa w mieście powyżej 10 tys. mieszkańców według ustawy; maksymalnie 15 min</span></div>
<div><b>30 °C</b><span>do tej temperatury przechowuje się glukagon donosowy, więc szafka na ulicy potrzebuje grzania, chłodzenia i termometru</span></div>
<div><b>0</b><span>programów publicznych punktów z glukagonem, które znaleźliśmy w Polsce</span></div>
</div>
</section>

<section id="jak" aria-labelledby="hJak">
<h2 id="hJak">Jak to działa</h2>
<p class="lead">Ciężka hipoglikemia potrafi odebrać przytomność, a wtedy nie da się podać cukru do picia. Osoba z cukrzycą i jej bliscy zwykle mają glukagon przy sobie. Zestaw publiczny jest na wypadek, gdy go nie ma pod ręką.</p>
<ol class="steps">
<li class="first"><h3>Najpierw 112</h3><p>Zespół wysyła dyspozytor, poza tym systemem. Serwis niczego nie zgłasza sam.</p></li>
<li><h3>Mapa wskazuje zestaw</h3><p>Najbliższy, który jest w terminie, otwarty o tej porze i nie ma alarmu temperatury. Bliższe, ale nieprzydatne, są wymienione z powodem.</p></li>
<li><h3>Ktoś go przynosi</h3><p>Wskazanie zestawu nie jest poleceniem podania leku. Decyzję podejmuje osoba na miejscu, z dyspozytorem i instrukcją z zestawu.</p></li>
<li><h3>Uzupełnienie</h3><p>Otwarty zestaw znika z mapy do wymiany. Opiekun punktu go uzupełnia i zapisuje przegląd.</p></li>
</ol>
</section>

<section id="planer" aria-labelledby="hPlan">
<h2 id="hPlan">System rozmieszczenia</h2>
<p class="lead">Planer liczy, ilu mieszkańców zdąży po zestaw i z powrotem, zanim zwykle dojedzie karetka, i po kolei wybiera miejsca, które obejmą najwięcej jeszcze nieobjętych osób, osobno w dzień, wieczorem i w nocy. Pierwsze miasto: Gdańsk.</p>
<div class="plan" id="planBox" data-n="30">
<div><div class="map" id="planMap" data-n="30">${PREVIEW}</div>
<div class="legend"><span><i style="--kc:#ff7ad9"></i>szafka zewnętrzna 24 h</span><span><i style="--kc:#ffd166"></i>stacja SKM/PKM</span><span><i style="--kc:#34d399"></i>punkt całodobowy</span><span><i style="--kc:#6cc4ff"></i>apteka</span><span><i style="--kc:#a78bfa"></i>szkoła</span></div></div>
<div>
<p style="color:var(--gw-muted);font-weight:600;margin:0">Ile zestawów dla Gdańska (${C.people.toLocaleString("pl-PL")} mieszkańców w danych miasta)</p>
<div class="seg" role="group" aria-label="Liczba zestawów"><button type="button" data-n="10" aria-pressed="false">10</button><button type="button" data-n="30" aria-pressed="true">30</button><button type="button" data-n="60" aria-pressed="false">60</button></div>
${FIGS}
<div class="acts"><a class="btn" id="toPlan2" href="${p.plan}">Planer: własna liczba, cel i pora</a></div>
<p class="cave">Granice i liczba mieszkańców dzielnic: Otwarte Dane Gdańska (2018). Miejsca są ogólne („apteka”, „szkoła”), bez adresów i nazw firm, godziny typowe. Czas dojścia to odległość w linii prostej razy współczynnik objazdu zmierzony na chodnikach OpenStreetMap, nie trasa.</p>
</div></div>
</section>

<section id="kto" aria-labelledby="hKto">
<h2 id="hKto">Kto może dołączyć</h2>
<div class="tiles">
<div class="tile"><span class="k">Szkoła</span><h3>Zestaw w portierni</h3><p>Wskazany i przeszkolony dorosły, terminy w kalendarzu szkoły. Punkt otwarty w godzinach pracy szkoły.</p></div>
<div class="tile"><span class="k">Apteka</span><h3>Punkt przy ladzie</h3><p>Kontrola terminów i temperatury na miejscu; apteka całodobowa jako punkt nocny.</p></div>
<div class="tile"><span class="k">Miasto i dzielnica</span><h3>Szafka 24 h jak AED</h3><p>Przy stacjach i urzędach, z grzaniem, chłodzeniem i termometrem. Opiekun sprawdza ją co miesiąc.</p></div>
<div class="tile"><span class="k">Mieszkańcy</span><h3>Kurs i wolontariat</h3><p>Rozpoznać hipoglikemię, zadzwonić pod 112, przynieść zestaw. Wolontariusze pilnują terminów.</p></div>
</div>
</section>

<section id="pilotaz" aria-labelledby="hPil">
<h2 id="hPil">Pilotaż w sześciu krokach</h2>
<ol class="steps six">${PILOT_STEPS.map(([t, d]) => "<li><h3>" + esc(t) + "</h3><p>" + esc(d) + "</p></li>").join("")}</ol>
</section>

<section id="prawo" aria-labelledby="hLaw">
<h2 id="hLaw">Prawo i bezpieczeństwo</h2>
<div class="law">
<span class="state">Stan prawny: nierozstrzygnięty</span>
<p>Glukagon jest lekiem na receptę. Nie znaleźliśmy przepisu, który mówi, kto może trzymać go w miejscu publicznym. Zanim jakikolwiek zestaw stanie w mieście, trzeba odpowiedzieć na te pytania:</p>
<ol>${LEGAL_QUESTIONS.map(q => "<li>" + esc(q) + "</li>").join("")}</ol>
<p>Co już wiadomo: ustawa o Państwowym Ratownictwie Medycznym nakłada obowiązek powiadomienia służb (art. 4), a osoba udzielająca pierwszej pomocy korzysta z ochrony przewidzianej dla funkcjonariuszy publicznych (art. 5). W stanie Utah (ustawa SB 146 z 2025 r.) szkoły mogą trzymać glukagon dla przeszkolonych dorosłych; to przykład programu szkolnego, nie miejskiego.</p>
<p><b>Ten serwis nie jest poradą prawną ani medyczną.</b> Nie podaje dawek, nie wzywa służb i nie śledzi telefonu.</p>
</div>
</section>

<section id="glukocare" aria-labelledby="hGc">
<h2 id="hGc">Razem z GlukoCare</h2>
<div class="link">
<div class="box"><h3>Ten serwis</h3><ul><li>publiczny: dla miasta, szkół, aptek i mieszkańców,</li><li>planer rozmieszczenia i mapa punktów,</li><li>rejestr zestawów: termin, przegląd, temperatura.</li></ul></div>
<div class="box"><h3>Aplikacja GlukoCare</h3><ul><li>dla pacjenta i opiekunów: alarm z sensora, kto przejął, czy był kontakt,</li><li>gdy alarm dotyczy ciężkiej hipoglikemii, karta może pokazać najbliższy publiczny zestaw z tego rejestru (pomysł, jeszcze niepołączony),</li><li><a href="${p.app}" id="toApp">Otwórz GlukoCare →</a></li></ul></div>
</div>
</section>

<section id="zrodla" aria-labelledby="hSrc">
<h2 id="hSrc">Na czym to się opiera</h2>
<ul class="src">${sources.map(s => "<li><b>" + (s.url ? '<a href="' + esc(s.url) + '" rel="noopener noreferrer" target="_blank">' + esc(s.title) + "</a>" : esc(s.title)) + "</b><br>" + esc(s.says) + " Sprawdzono " + s.checked + ".</li>").join("")}</ul>
</section>
</main>
${siteFooter(p)}
<script>
/* city-site */
(function(){var box=document.getElementById("planBox"),map=document.getElementById("planMap");
Array.prototype.forEach.call(document.querySelectorAll(".seg button"),function(b){b.addEventListener("click",function(){box.dataset.n=b.dataset.n;map.dataset.n=b.dataset.n;
Array.prototype.forEach.call(document.querySelectorAll(".seg button"),function(x){x.setAttribute("aria-pressed",String(x===b));});});});})();
</script>
</body></html>`;
}
