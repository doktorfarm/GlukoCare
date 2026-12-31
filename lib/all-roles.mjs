// The presenter page /razem: the four live views (patient, carer A, carer B, demo desk) side by side, each in its own
// frame of the ordinary page with ?osadzony=1. Every frame is the same app talking to the same server state, so the
// page adds no logic of its own and no script: what a column shows is exactly what that view shows on a phone.
// The researcher view is left out on purpose: it never sees live readings.

import {siteNav,NAV_WORKER,SITE_NAV_CSS} from "./site-nav.mjs";

/** @type {ReadonlyArray<readonly [string, string, string]>} view parameter, heading, what that person does */
export const ALL_ROLES=[
  ["pacjent","Pacjent","uruchamia scenariusz"],
  ["opiekun","Opiekun A","dostaje alert pierwszy"],
  ["rezerwowy","Opiekun B","gdy A nie zareaguje"],
  ["dyzur","Dyżur GlukoCare","gdy A i B bez kontaktu"],
];

/** @param {readonly [string, string, string]} entry */
const column=([view,title,role])=>'<section class="col" aria-label="'+title+'"><h2>'+title+' <span>· '+role+'</span></h2>'+
  '<iframe src="/?widok='+view+'&amp;osadzony=1" title="Widok: '+title+'"></iframe></section>';

export const ALL_ROLES_PAGE=`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GlukoCare • Wszystkie role</title>
<style>
${SITE_NAV_CSS}
:root{color-scheme:dark}*{box-sizing:border-box}
html{background:#0b0a18}
body{margin:0;min-height:100dvh;color:#ece9fb;font-family:system-ui,-apple-system,sans-serif;background:radial-gradient(ellipse at 85% -10%,#5b21b655,transparent 55%),#0b0a18}
header{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 16px;padding:14px 18px 8px}
h1{margin:0;font-size:1.25rem;letter-spacing:-.02em}
header p{margin:0;color:#aca6cc;font-size:.875rem;line-height:1.45;flex:1;min-width:18rem}
a{color:#c4b5fd;font-weight:700;text-underline-offset:2px}a:focus-visible{outline:3px solid #e879f9;outline-offset:3px}
.grid{display:grid;gap:10px;padding:0 10px 10px;grid-template-columns:minmax(0,1fr)}
@media(min-width:760px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:1280px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.col{display:flex;flex-direction:column;min-width:0;border:1px solid #a78bfa2e;border-radius:18px;background:#16132bcc;overflow:hidden}
h2{margin:0;padding:9px 12px;font-size:.9375rem;border-bottom:1px solid #a78bfa2e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
h2 span{font-weight:500;color:#aca6cc;font-size:.8125rem}
iframe{border:0;width:100%;height:calc(100dvh - 166px);min-height:560px;background:#0b0a18}
.narrow{display:none;margin:0 18px 10px;color:#fde68a;font-size:.875rem}
@media(max-width:759px){.narrow{display:block}}
</style></head>
<body>${siteNav(NAV_WORKER,"all")}<header><h1>GlukoCare · wszystkie role naraz</h1>
<p>Cztery widoki tej samej symulacji na fikcyjnych danych. Uruchom scenariusz w kolumnie „Pacjent” i obserwuj, kto dostaje alert, kto go przejmuje i czy potwierdzono kontakt. Każda kolumna pokazuje dokładnie to, co dana osoba widzi na swoim telefonie.</p></header>
<p class="narrow">Ten układ jest przeznaczony na szeroki ekran. Na telefonie wygodniej przełączać widoki w zakładkach.</p>
<main class="grid">
${ALL_ROLES.map(column).join("\n")}
</main></body></html>`;
