// The page /logowanie: a mock-up of signing in with access levels. There are no accounts and no passwords: the visitor
// picks a level (poradnia, SOR, przychodnia POZ, ZRM, pacjent with sensor / phone / band, opiekunowie), then a person or
// device, and lands on the view that already exists for that role. Each level says what it sees and what it does not,
// in line with the server's views (K, E, Q, M, C, P, A, B, D). Real sign-in (e.g. Cloudflare Access) is a separate step
// of a deployment; this page only shows the shape. No GPS: the band's place exists only on the fictional schematic.
// Fictional data only; the page sends nothing and keeps nothing.

import {siteNav,NAV_WORKER,SITE_NAV_CSS} from "./site-nav.mjs";

/** Marks the page's own script, so tests and the static build can find it. */
export const LOGIN_SCRIPT_MARK = "<script>\n/* login */";

/**
 * @typedef {{id:string,name:string,device:string,note?:string,worker:string,pages:string}} LoginEntry
 * @typedef {{id:string,group:string,name:string,short:string,color:string,icon:string,account:string,sees:string[],not:string[],entries:LoginEntry[]}} LoginLevel
 */

/** The levels, in the order the user listed them. `worker` is the worker's path, `pages` the file on GitHub Pages. */
/** @type {readonly LoginLevel[]} */
export const LOGIN_LEVELS = Object.freeze([
  { id: "poz", group: "Placówki", name: "POZ (lekarz rodzinny)", short: "Informacja o epizodzie po wypisie", color: "#22b8a6", icon: "clinic", account: "poz-demo-01",
    sees: ["informację od poradni o epizodzie i jej stan (wysłana, przyjęta, przeczytana)", "godziny otwarcia własnego punktu"],
    not: ["prowadzenia cukrzycy (prowadzi poradnia diabetologiczna)", "surowych odczytów czujnika", "dokumentacji SOR"],
    entries: [{ id: "punkt", name: "Punkt POZ", device: "komputer w gabinecie", worker: "/przychodnia-sor?system=punkt", pages: "przychodnia-sor.html?system=punkt" }] },
  { id: "sor", group: "Placówki", name: "SOR", short: "Przyjęcie, triaż, wypis", color: "#ff5c7a", icon: "sor", account: "sor-demo-01",
    sees: ["kartę przekazania z poradni, gdy dotrze (raport CGM 14 dni, sygnały dla triażu)", "przebieg sprawy i podsumowanie na przycisk"],
    not: ["surowych odczytów czujnika", "zadań sieci opieki poradni"],
    entries: [
      { id: "lekarz", name: "Lekarz SOR", device: "monitor na SOR", worker: "/pulpit?rola=sor", pages: "pulpit.html?rola=sor" },
      { id: "system", name: "System SOR (widok techniczny)", device: "komputer", worker: "/przychodnia-sor?system=sor", pages: "przychodnia-sor.html?system=sor" }] },
  { id: "poradnia", group: "Placówki", name: "Poradnia diabetologiczna", short: "Prowadzi leczenie, plan i wizytę kontrolną", color: "#4f7dff", icon: "desk", account: "poradnia-demo-01",
    sees: ["odczyty czujnika i rozpoznanie według progów", "kartę informacyjną z SOR po wypisie", "sieć opieki: zadania i ich stany"],
    not: ["decyzji dyspozytora ZRM (to poza systemem)"],
    entries: [
      { id: "lekarz", name: "Lekarz poradni", device: "monitor w gabinecie", worker: "/pulpit?rola=poradnia", pages: "pulpit.html?rola=poradnia" },
      { id: "system", name: "System poradni (widok techniczny)", device: "komputer", worker: "/przychodnia-sor?system=poradnia", pages: "przychodnia-sor.html?system=poradnia" }] },
  { id: "zrm", group: "Placówki", name: "ZRM", short: "Zespół w drodze i na miejscu", color: "#ff9f43", icon: "zrm", account: "zrm-demo-01",
    sees: ["miejsce zdarzenia na schemacie dzielnicy (bez GPS)", "kolejne kroki zespołu: na miejscu, ocena, transport"],
    not: ["planu opieki poradni", "zadań sieci opieki"],
    entries: [{ id: "zespol", name: "Zespół ZRM", device: "tablet w karetce", worker: "/pulpit?rola=zrm", pages: "pulpit.html?rola=zrm" }] },
  { id: "pacjent", group: "Pacjent i bliscy", name: "Pacjent", short: "Czujnik, telefon, opaska", color: "#a78bfa", icon: "patient", account: "Osoba, 12 lat (fikcyjna)",
    sees: ["własne odczyty i trend", "kto teraz prowadzi sprawę"],
    not: ["danych innych pacjentów", "notatek placówek"],
    entries: [
      { id: "czujnik", name: "Czujnik CGM", device: "na ramieniu, odczyt co 5 min (w pokazie co 0,7 s)", worker: "/pulpit?rola=pacjent", pages: "pulpit.html?rola=pacjent" },
      { id: "telefon", name: "Telefon pacjenta", device: "aplikacja GlukoCare", worker: "/?widok=pacjent", pages: "telefon.html#pacjent" },
      { id: "opaska", name: "Opaska", device: "na nadgarstku", note: "Bez rzeczywistego GPS: miejsce jest tylko punktem na fikcyjnym schemacie dzielnicy. Osobnego widoku opaski jeszcze nie ma, więc otwiera się widok czytnika pacjenta.", worker: "/pulpit?rola=pacjent", pages: "pulpit.html?rola=pacjent" }] },
  { id: "opiekunowie", group: "Pacjent i bliscy", name: "Opiekunowie", short: "Telefon rodzica i osoby zastępczej", color: "#ff7ac6", icon: "carers", account: "opiekun-demo",
    sees: ["alert, gdy jest ich kolej", "kto przejął alert i czy jest kontakt"],
    not: ["danych do badań", "dokumentacji placówek"],
    entries: [
      { id: "a", name: "Opiekun A", device: "telefon", worker: "/?widok=opiekun", pages: "telefon.html#opiekun" },
      { id: "b", name: "Opiekun B (zastępczy)", device: "telefon", worker: "/?widok=rezerwowy", pages: "telefon.html#rezerwowy" },
      { id: "dyzur", name: "Dyżur GlukoCare", device: "telefon dyżurny", worker: "/?widok=dyzur", pages: "telefon.html#dyzur" }] },
]);

const esc = (/** @type {string} */ s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Line icons, 24×24, stroke only. */
/** @type {Record<string,string>} */
const ICONS = {
  clinic: '<path d="M4 20V9l8-5 8 5v11"/><path d="M10 20v-5h4v5"/><path d="M12 8v4M10 10h4"/>',
  sor: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  desk: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="M7 11l2-2 2 3 2-4 2 3"/>',
  zrm: '<path d="M2 16V8h11v8"/><path d="M13 11h4l3 3v2h-7"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M7.5 10v4M5.5 12h4"/>',
  patient: '<circle cx="12" cy="7" r="3.2"/><path d="M5 21c.8-4 3.6-6 7-6s6.2 2 7 6"/>',
  carers: '<circle cx="8.5" cy="8" r="2.8"/><circle cx="16.5" cy="9" r="2.3"/><path d="M3 20c.6-3.4 2.8-5 5.5-5s4.9 1.6 5.5 5"/><path d="M14.5 15.4c.6-.3 1.3-.4 2-.4 2.2 0 4 1.4 4.5 4.6"/>',
  sensor: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.4"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  band: '<path d="M9 3h6l1 5H8z"/><path d="M8 16h8l-1 5H9z"/><rect x="7" y="8" width="10" height="8" rx="2.5"/>',
};
const icon = (/** @type {string} */ k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + "</svg>";
/** The icon of an entry: a device for the patient, the level's own otherwise. @param {LoginLevel} l @param {LoginEntry} e */
const entryIcon = (l, e) => icon(l.id !== "pacjent" ? (l.id === "opiekunowie" ? "phone" : l.icon) : e.id === "czujnik" ? "sensor" : e.id === "opaska" ? "band" : "phone");

/** The page. @param {"worker"|"pages"} where which addresses the buttons lead to */
export function loginPage(where) {
  const groups = [...new Set(LOGIN_LEVELS.map(l => l.group))];
  const tiles = groups.map(g => '<p class="grp">' + esc(g) + '</p><div class="tiles">' + LOGIN_LEVELS.filter(l => l.group === g).map(l =>
    '<button type="button" class="tile" id="lv-' + l.id + '" data-level="' + l.id + '" style="--c:' + l.color + '"><span class="ic">' + icon(l.icon) +
    '</span><b>' + esc(l.name) + '</b><small>' + esc(l.short) + "</small></button>").join("") + "</div>").join("");
  const details = LOGIN_LEVELS.map(l =>
    '<section class="det" id="det-' + l.id + '" data-level="' + l.id + '" style="--c:' + l.color + '" hidden>' +
    '<button type="button" class="back" data-back="1">‹ Poziomy dostępu</button>' +
    '<div class="dh"><span class="ic big">' + icon(l.icon) + '</span><div><h2>' + esc(l.name) + '</h2><p>' + esc(l.short) + "</p></div></div>" +
    '<p class="grp">Kto się loguje</p><div class="ents" role="radiogroup" aria-label="Kto się loguje: ' + esc(l.name) + '">' +
    l.entries.map((e, i) => '<button type="button" role="radio" class="ent" id="en-' + l.id + "-" + e.id + '" data-href="' + esc(where === "pages" ? e.pages : e.worker) +
      '" data-name="' + esc(e.name) + '" aria-checked="' + (i === 0 ? "true" : "false") + '"' + (e.note ? ' data-note="' + esc(e.note) + '"' : "") +
      '><span class="ic sm">' + entryIcon(l, e) + '</span><span><b>' + esc(e.name) + "</b><small>" + esc(e.device) + "</small></span><i></i></button>").join("") + "</div>" +
    '<p class="note" hidden></p>' +
    '<div class="acc"><div><p class="grp">Widzi</p><ul>' + l.sees.map(s => "<li>" + esc(s) + "</li>").join("") + '</ul></div><div class="no"><p class="grp">Nie widzi</p><ul>' +
    l.not.map(s => "<li>" + esc(s) + "</li>").join("") + "</ul></div></div>" +
    '<p class="who">Konto demo: <b>' + esc(l.account) + "</b></p>" +
    '<div class="gobar"><button type="button" class="go" data-go="1">Zaloguj (demo, bez hasła)</button></div></section>').join("");
  const map = LOGIN_LEVELS.map(l => '<li id="mp-' + l.id + '" style="--c:' + l.color + '"><i></i><b>' + esc(l.name) + "</b><span>" + esc(l.entries.map(e => e.name).join(" · ")) + "</span></li>").join("");
  return `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>GlukoCare • Logowanie (makieta)</title>
<style>
${SITE_NAV_CSS}
:root{color-scheme:light;--ink:#0d1b3d;--muted:#5b6a8c;--line:rgba(80,110,180,.16);--blue:#3d7bff;--glass:rgba(255,255,255,.62)}
*{box-sizing:border-box;min-width:0}
html{background:#f3f7ff}
body{margin:0;color:var(--ink);font:16px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,sans-serif;min-height:100vh;overflow-x:hidden}
.bg{position:fixed;inset:0;z-index:-1;background:radial-gradient(120% 80% at 80% 0%,#ffffff 0%,#eef4ff 45%,#e3ecff 100%)}
.bg svg{position:absolute;inset:0;width:100%;height:100%}
.wave{transform-origin:50% 60%;animation:drift 18s ease-in-out infinite alternate}.wave.w2{animation-duration:24s;animation-direction:alternate-reverse}
@keyframes drift{from{transform:translate3d(-2%,0,0) scale(1.02)}to{transform:translate3d(2%,-1.5%,0) scale(1.06)}}
main{max-width:1180px;margin:0 auto;padding:24px 28px;min-height:calc(100vh - 48px);display:grid;grid-template-columns:minmax(0,1fr) auto;gap:56px;align-items:center}
.intro .kick{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:600;letter-spacing:.02em;color:var(--blue);background:rgba(61,123,255,.09);padding:6px 12px;border-radius:999px}
.intro h1{font-size:clamp(34px,4.4vw,56px);line-height:1.04;letter-spacing:-.035em;margin:18px 0 14px;font-weight:700}
.intro h1 em{font-style:normal;background:linear-gradient(90deg,#3d7bff,#8b6cff 55%,#ff6fb5);-webkit-background-clip:text;background-clip:text;color:transparent}
.intro>p{color:var(--muted);font-size:18px;max-width:520px;margin:0 0 26px}
.map{list-style:none;margin:0;padding:0;display:grid;gap:8px;max-width:540px}
.map li{display:grid;grid-template-columns:12px 190px 1fr;gap:12px;align-items:center;padding:10px 14px;border-radius:14px;background:rgba(255,255,255,.5);border:1px solid var(--line);transition:background .25s,box-shadow .25s,transform .25s}
.map li i{width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 18%,transparent)}
.map li b{font-weight:600;font-size:14.5px}.map li span{color:var(--muted);font-size:13px}
.map li.on{background:#fff;box-shadow:0 10px 30px rgba(40,80,160,.14);transform:translateX(6px)}
.intro>p.fine{color:var(--muted);font-size:13px;max-width:540px;margin:24px 0 0}
/* The phone */
.stage{position:relative;display:grid;place-items:center;padding:8px 10px}
.stage::before{content:"";position:absolute;width:520px;height:520px;border-radius:50%;background:conic-gradient(from 210deg,#ffd1ec,#d9ccff,#bfe0ff,#e3f1ff,#ffd1ec);filter:blur(60px);opacity:.75;z-index:-1}
.phone{position:relative;width:380px;height:min(790px,max(600px,calc(100vh - 112px)));border-radius:62px;padding:11px;background:linear-gradient(145deg,#fdfdff 0%,#d9dde6 22%,#f7f8fb 48%,#c9ced9 78%,#eef0f5 100%);box-shadow:0 0 0 1px rgba(255,255,255,.9) inset,0 1px 2px rgba(0,0,0,.06),0 40px 80px -20px rgba(30,60,130,.35),0 18px 30px -18px rgba(30,60,130,.3)}
.phone::before,.phone::after{content:"";position:absolute;left:-3px;width:3px;border-radius:2px 0 0 2px;background:#cfd4de}.phone::before{top:150px;height:56px}.phone::after{top:220px;height:56px}
.screen{position:relative;width:100%;height:100%;border-radius:52px;overflow:hidden;background:linear-gradient(180deg,#fbfcff 0%,#f1f5ff 60%,#ebf1ff 100%);box-shadow:0 0 0 1px rgba(0,0,0,.08) inset}
.island{position:absolute;top:11px;left:50%;width:112px;height:32px;margin-left:-56px;border-radius:20px;background:#0b0c10;z-index:3}
.sbar{position:absolute;top:0;left:0;right:0;height:52px;display:flex;justify-content:space-between;align-items:center;padding:6px 30px 0 36px;font-size:15px;font-weight:600;z-index:2;color:#0d1b3d;background:linear-gradient(#fbfcff 72%,rgba(251,252,255,0))}
.sbar span:last-child{display:flex;gap:5px;align-items:center}.sbar i{display:inline-block;width:24px;height:11px;border:1.5px solid currentColor;border-radius:4px;position:relative}.sbar i::after{content:"";position:absolute;inset:1.5px 6px 1.5px 1.5px;background:currentColor;border-radius:1.5px}
.scroll{position:absolute;inset:0;overflow-y:auto;padding:62px 20px 28px;scrollbar-width:none}.scroll::-webkit-scrollbar{display:none}
.brand{display:flex;flex-direction:column;align-items:center;text-align:center;padding:10px 0 8px}
.orb{width:92px;height:92px;border-radius:50%;position:relative;margin-bottom:12px}
.orb::before{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(#ff8bd0,#b18cff,#6aa8ff,#9fe3ff,#ffb3e1,#ff8bd0);-webkit-mask:radial-gradient(closest-side,transparent 70%,#000 72%,#000 98%,transparent);mask:radial-gradient(closest-side,transparent 70%,#000 72%,#000 98%,transparent);filter:blur(.4px);animation:spin 9s linear infinite}
.orb::after{content:"";position:absolute;inset:-14px;border-radius:50%;background:conic-gradient(#ff8bd0,#b18cff,#6aa8ff,#9fe3ff,#ffb3e1,#ff8bd0);filter:blur(22px);opacity:.35;z-index:-1;animation:spin 9s linear infinite}
.orb b{position:absolute;inset:26px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#e9efff 60%,#d7e2ff);box-shadow:0 6px 18px rgba(60,90,200,.18)}
.busy .orb::before,.busy .orb::after{animation-duration:1.1s}
@keyframes spin{to{transform:rotate(1turn)}}
.det-on .orb{width:44px;height:44px;margin-bottom:6px}.det-on .orb b{inset:12px}.det-on .pill{display:none}.det-on .brand h1{font-size:18px}
.brand h1{font-size:24px;letter-spacing:-.02em;margin:0}.brand p{margin:4px 0 0;color:var(--muted);font-size:14px}
.pill{display:inline-block;margin-top:10px;font-size:12px;font-weight:600;color:#6b4bd8;background:rgba(139,108,255,.12);padding:4px 10px;border-radius:999px}
.grp{font-size:12px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;color:#7d8bab;margin:18px 4px 8px}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tile{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:3px;padding:14px 13px 13px;border-radius:20px;background:var(--glass);border:1px solid rgba(255,255,255,.9);box-shadow:0 8px 24px -12px rgba(40,70,150,.28);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);transition:transform .2s,box-shadow .2s}
.tile:hover{transform:translateY(-2px);box-shadow:0 14px 30px -12px rgba(40,70,150,.36)}.tile:focus-visible,.ent:focus-visible,.go:focus-visible,.back:focus-visible{outline:2.5px solid var(--blue);outline-offset:2px}
.tile b{font-size:15px;font-weight:650;letter-spacing:-.01em;margin-top:6px}.tile small{color:var(--muted);font-size:12.5px;line-height:1.3}
.ic{display:grid;place-items:center;width:38px;height:38px;border-radius:12px;color:#fff;background:linear-gradient(145deg,color-mix(in srgb,var(--c) 70%,#fff),var(--c));box-shadow:0 6px 14px -6px var(--c)}
.ic svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.ic.big{width:54px;height:54px;border-radius:17px}.ic.big svg{width:28px;height:28px}.ic.sm{width:34px;height:34px;border-radius:11px;flex:none}
.det{animation:in .35s ease both}@keyframes in{from{opacity:0;transform:translateX(18px)}}
.back{all:unset;cursor:pointer;color:var(--blue);font-weight:600;font-size:15px;padding:4px 2px;border-radius:8px}
.dh{display:flex;gap:14px;align-items:center;margin:14px 0 4px}.dh h2{margin:0;font-size:22px;letter-spacing:-.02em}.dh p{margin:2px 0 0;color:var(--muted);font-size:14px}
.ents{display:grid;gap:8px}
.ent{all:unset;box-sizing:border-box;cursor:pointer;display:flex;gap:12px;align-items:center;padding:11px 12px;border-radius:16px;background:var(--glass);border:1.5px solid rgba(255,255,255,.9);transition:border-color .2s,background .2s}
.ent>span:nth-child(2){flex:1}.ent b{display:block;font-size:15px;font-weight:600}.ent small{display:block;color:var(--muted);font-size:12.5px;line-height:1.3}
.ent i{width:20px;height:20px;border-radius:50%;border:2px solid #c4cde3;flex:none;transition:all .2s}
.ent[aria-checked="true"]{border-color:var(--c);background:#fff}.ent[aria-checked="true"] i{border:6px solid var(--c)}
.note{margin:10px 2px 0;font-size:13px;color:#7a4a00;background:#fff4dc;border-radius:12px;padding:9px 11px}
.acc{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px}.acc ul{margin:0;padding:0 0 0 16px;font-size:13px;color:#33425f}.acc li{margin:0 0 4px}.acc .grp{margin-top:12px}.acc .no li{color:var(--muted)}
.who{font-size:13px;color:var(--muted);margin:14px 2px 0}.who b{color:var(--ink);font-weight:600}
.go{all:unset;box-sizing:border-box;cursor:pointer;display:block;width:100%;text-align:center;margin-top:12px;padding:15px;border-radius:18px;font-weight:650;font-size:16px;color:#fff;background:linear-gradient(135deg,#3d7bff,#7a5cff);box-shadow:0 14px 28px -12px rgba(61,123,255,.7);transition:transform .15s,filter .15s}
.gobar{position:sticky;bottom:0;z-index:2;margin:0 -4px;padding:22px 4px 6px;background:linear-gradient(rgba(236,242,255,0),#ecf2ff 42%)}.gobar .go{margin-top:0}.go:hover{filter:brightness(1.05)}.go:active{transform:scale(.98)}.go[aria-busy="true"]{opacity:.8;cursor:progress}
.foot{margin:18px 4px 0;font-size:12px;color:#7d8bab;text-align:center}
@media(max-width:980px){main{grid-template-columns:1fr;gap:28px;padding-top:24px}.stage{order:-1}.map li{grid-template-columns:12px 1fr}.map li span{grid-column:2}}
/* On a phone the page is the phone: no frame, the screen fills the width. */
@media(max-width:520px){
 main{padding:0 0 40px}.stage{padding:0}.stage::before{display:none}
 .phone{width:100%;height:auto;border-radius:0;padding:0;background:none;box-shadow:none}.phone::before,.phone::after,.island,.sbar{display:none}
 .screen{height:auto;border-radius:0;overflow:visible;background:transparent;box-shadow:none}.scroll{position:static;overflow:visible;padding:18px 16px 8px}
 .intro{padding:0 18px}.intro h1{font-size:32px}
}
@media(prefers-reduced-motion:reduce){.wave,.orb::before,.orb::after,.det{animation:none}.tile,.map li{transition:none}}
.alt{margin:4px 0 14px;display:grid;gap:9px}.alt[hidden]{display:none}
.alt .gbtn,.alt .mbtn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:44px;border-radius:14px;border:1px solid var(--line);background:#fff;color:var(--ink);font-family:inherit;font-size:15px;font-weight:600;cursor:pointer}
.alt .gbtn b{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:14px;color:#fff;background:conic-gradient(#ea4335 0 25%,#fbbc05 0 50%,#34a853 0 75%,#4285f4 0)}
.alt label{font-size:13px;font-weight:600;color:var(--muted)}.alt input{width:100%;box-sizing:border-box;min-height:44px;padding:0 14px;border-radius:14px;border:1px solid var(--line);background:rgba(255,255,255,.85);font-family:inherit;font-size:15px;color:var(--ink)}
.alt .mbtn{background:var(--ink);color:#fff;border-color:var(--ink)}.alt .or{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12.5px}.alt .or::before,.alt .or::after{content:"";flex:1;height:1px;background:var(--line)}
.alt .msg{margin:0;padding:9px 12px;border-radius:12px;background:rgba(61,123,255,.09);color:var(--ink);font-size:13px;line-height:1.4}.alt .msg[hidden]{display:none}
.alt .su{margin:0;text-align:center;font-size:13px;color:var(--muted)}.alt .su button{border:0;background:none;color:var(--blue);font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;padding:4px 8px;min-height:44px}
.det-on .alt{display:none}
</style></head>
<body>
${siteNav(NAV_WORKER, "login")}
<div class="bg" aria-hidden="true"><svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe0ff"/><stop offset=".55" stop-color="#7fb0ff"/><stop offset="1" stop-color="#e8f0ff"/></linearGradient>
<linearGradient id="g2" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#b9d3ff"/><stop offset=".5" stop-color="#5b93ff"/><stop offset="1" stop-color="#dfe9ff"/></linearGradient>
<linearGradient id="g3" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f6f0ff"/><stop offset="1" stop-color="#dde6ff"/></linearGradient>
<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="18"/></filter></defs>
<g filter="url(#soft)">
<path class="wave" fill="url(#g3)" opacity=".8" d="M0 380C260 300 470 420 720 380S1180 220 1440 300V0H0Z"/>
<path class="wave w2" fill="url(#g1)" opacity=".55" d="M-40 620C220 470 470 470 640 560S980 760 1180 640 1420 520 1500 560V900H-40Z"/>
<path class="wave" fill="url(#g2)" opacity=".5" d="M-60 760C120 640 330 600 470 660S760 860 940 820 1300 720 1500 790V900H-60Z"/>
</g></svg></div>
<main>
<div class="intro">
<span class="kick">Logowanie · makieta</span>
<h1>Każdy widzi <em>swoją część</em> sprawy.</h1>
<p>Jedno logowanie, sześć poziomów dostępu. Po wejściu każda osoba trafia od razu do swojego widoku tej samej sprawy.</p>
<ul class="map" id="map">${map}</ul>
<p class="fine">To makieta: przyciski Google i e-mail tylko pokazują wygląd; nie ma kont ani haseł, a strona niczego nie wysyła ani nie zapisuje. Prawdziwe logowanie (np. Cloudflare Access) jest osobnym krokiem wdrożenia. Opaska nie używa rzeczywistego GPS. Dane fikcyjne.</p>
</div>
<div class="stage"><div class="phone"><div class="screen" id="screen">
<div class="island" aria-hidden="true"></div><div class="sbar" aria-hidden="true"><span>9:41</span><span>5G <i></i></span></div>
<div class="scroll" id="scroll">
<div class="brand"><div class="orb" aria-hidden="true"><b></b></div><h1 id="title">Zaloguj się</h1><p id="sub">Wybierz poziom dostępu</p><span class="pill">Prototyp · dane fikcyjne · bez hasła</span></div>
<div class="alt" id="authAlt">
<button type="button" class="gbtn" id="authGoogle" data-alt="google"><b aria-hidden="true">G</b>Kontynuuj z Google</button>
<div class="or">albo e-mail</div>
<label for="authEmail">Adres e-mail</label><input id="authEmail" type="email" inputmode="email" autocomplete="off" placeholder="np. lekarz@przyklad.pl" maxlength="120">
<button type="button" class="mbtn" id="authMail" data-alt="mail">Zaloguj e-mailem</button>
<p class="su">Nie masz konta? <button type="button" id="authSignup" data-alt="signup">Załóż konto</button></p>
<p class="msg" id="authMsg" role="status" aria-live="polite" hidden></p>
<div class="or">albo wybierz poziom dostępu (demo)</div>
</div>
<div id="levels">${tiles}</div>
${details}
<p class="foot">GlukoCare nie zastępuje 112 ani decyzji lekarza.</p>
</div></div></div></div>
</main>
${LOGIN_SCRIPT_MARK}
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
var ALT_MSG={google:"Makieta: logowanie przez Google nie działa w prototypie. Nic nie zostało wysłane. Wybierz poziom dostępu poniżej.",
 mail:"Makieta: prototyp nie ma kont ani haseł i nie wysyła wiadomości e-mail. Adresu nie zapisano. Wybierz poziom dostępu poniżej.",
 signup:"Makieta: zakładanie kont pojawi się dopiero przy prawdziwym wdrożeniu (osobna decyzja). Wybierz poziom dostępu poniżej."};
$("authAlt").addEventListener("click",function(ev){var b=ev.target&&ev.target.closest?ev.target.closest("[data-alt]"):null;if(!b)return;
 var k=b.getAttribute("data-alt");if(k==="mail")$("authEmail").value="";var m=$("authMsg");m.textContent=ALT_MSG[k];m.hidden=false;});
$("authEmail").addEventListener("keydown",function(ev){if(ev.key==="Enter"){ev.preventDefault();$("authMail").click();}});
var levels=$("levels"),cur=null;
function show(id,push){
 cur=id||null;levels.hidden=!!cur;$("scroll").classList.toggle("det-on",!!cur);
 document.querySelectorAll(".det").forEach(function(d){d.hidden=d.getAttribute("data-level")!==cur;});
 document.querySelectorAll("#map li").forEach(function(li){li.classList.toggle("on",li.id==="mp-"+cur);});
 $("title").textContent=cur?"Logowanie":"Zaloguj się";
 $("sub").textContent=cur?"Wybierz, kto się loguje":"Wybierz poziom dostępu";
 if(cur)note($("det-"+cur));
 var sc=$("scroll");if(sc.scrollTo)sc.scrollTo(0,0);
 if(push!==false){var u=new URL(location.href);if(cur)u.searchParams.set("poziom",cur);else u.searchParams.delete("poziom");history.replaceState(null,"",u.pathname+u.search+u.hash);}
 var f=cur?$("det-"+cur).querySelector('[aria-checked="true"]'):$("lv-"+(arguments[2]||"poz"));if(f&&push!==false)f.focus({preventScroll:true});
}
function note(det){var on=det.querySelector('[aria-checked="true"]'),n=det.querySelector(".note"),t=on&&on.getAttribute("data-note");n.hidden=!t;n.textContent=t||"";
 det.querySelector(".go").textContent="Zaloguj jako: "+on.getAttribute("data-name");}
document.querySelectorAll(".tile").forEach(function(b){b.addEventListener("click",function(){show(b.getAttribute("data-level"));});
 b.addEventListener("mouseenter",function(){var li=$("mp-"+b.getAttribute("data-level"));if(li&&!cur)li.classList.add("on");});
 b.addEventListener("mouseleave",function(){if(!cur)document.querySelectorAll("#map li").forEach(function(li){li.classList.remove("on");});});});
document.querySelectorAll(".det").forEach(function(det){
 var ents=[].slice.call(det.querySelectorAll(".ent"));
 ents.forEach(function(e,i){e.tabIndex=e.getAttribute("aria-checked")==="true"?0:-1;
  e.addEventListener("click",function(){ents.forEach(function(x){x.setAttribute("aria-checked",x===e?"true":"false");x.tabIndex=x===e?0:-1;});note(det);});
  e.addEventListener("keydown",function(ev){var d=ev.key==="ArrowDown"||ev.key==="ArrowRight"?1:ev.key==="ArrowUp"||ev.key==="ArrowLeft"?-1:0;if(!d)return;ev.preventDefault();var n=ents[(i+d+ents.length)%ents.length];n.click();n.focus();});});
 det.querySelector("[data-back]").addEventListener("click",function(){var was=cur;show(null,true,was);});
 det.querySelector("[data-go]").addEventListener("click",function(){
  var go=this,on=det.querySelector('[aria-checked="true"]');if(go.getAttribute("aria-busy")==="true")return;
  go.setAttribute("aria-busy","true");go.textContent="Logowanie…";$("screen").classList.add("busy");
  setTimeout(function(){location.assign(on.getAttribute("data-href"));},reduced?0:650);});
});
addEventListener("pageshow",function(){$("screen").classList.remove("busy");document.querySelectorAll(".go").forEach(function(g){g.removeAttribute("aria-busy");});if(cur)note($("det-"+cur));});
var want=new URL(location.href).searchParams.get("poziom");
if(want&&$("det-"+want))show(want,false);
window.__login={show:show};
})();
</script>
</body></html>`;
}

/** The page as the worker serves it. */
export const LOGIN_PAGE = loginPage("worker");
