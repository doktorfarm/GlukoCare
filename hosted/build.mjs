// Builds the hosted (GitHub Pages) version of the demo into hosted/dist/:
//   index.html  the landing page (one way in: "Zacznij pokaz" → makieta.html, the show on three devices)
//   telefon.html the worker's own page (the phone app), with view tabs on #hash and the glue inlined
//   worker.js   worker/index.js as a classic script (window.glukoWorker)
// Usage: node hosted/build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from "node:fs";
import worker from "../worker/index.js";
import { ALL_ROLES_PAGE } from "../lib/all-roles.mjs";
import { MOCKUP_PAGE, MOCKUP_SCRIPT_MARK, mockupDeeper } from "../lib/mockup.mjs";
import { TWO_SYSTEMS_PAGE, LOOP_SCRIPT_MARK } from "../lib/two-systems.mjs";
import { siteNav, NAV_WORKER, NAV_PAGES } from "../lib/site-nav.mjs";
import { DESK_PAGE, DESK_SCRIPT_MARK } from "../lib/desk.mjs";
import { LANDING_PAGE } from "../lib/landing.mjs";
import { CITY_PAGE } from "../lib/city-glucagon.mjs";
import { GDANSK_PAGE, GDANSK_SOURCES } from "../lib/gdansk-page.mjs";
import { LANDING_CITY } from "../lib/landing-city.mjs";
import { SITE_PAGES, siteHome, sitePage } from "../lib/city-site.mjs";
import { PATHWAY_PAGE } from "../lib/pathway-page.mjs";
import { SPHERE_PAGE, SPHERE_SCRIPT_MARK } from "../lib/sphere-page.mjs";
import { loginPage } from "../lib/login.mjs";
import { lookPage, darkFromLight, LOOK, DARK_PAGES } from "../lib/pastel.mjs";
/** A page drawn light, in the site's look. @param {string} key @param {string} html */
const lightLook = (key, html) => LOOK === "dark" ? darkFromLight(html, DARK_PAGES[key] || "") : html;

const root = new URL("../", import.meta.url);
const out = new URL("./dist/", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
function swap(text, from, to, count = 1) {
  const found = text.split(from).length - 1;
  if (found !== count) throw new Error(`hosted/build.mjs: expected ${count}× "${from.slice(0, 60)}", found ${found}`);
  return text.split(from).join(to);
}

// 1. The page, exactly as the worker serves it.
const res = await worker.fetch(new Request("https://build.invalid/", { headers: { "oai-authenticated-user-id": "build" } }), {});
if (res.status !== 200) throw new Error("hosted/build.mjs: worker did not serve the page (" + res.status + ")");
let html = await res.text();

// 2. The worker as a classic script.
// The worker's imports (modules in lib/) are inlined in order, with their exports made local.
let source = read("worker/index.js");
// A lib module may import another lib module ("./x.mjs"): that one is inlined in place, in its own scope too.
function inlineLib(file) {
  let mod = read(file);
  for (const m of [...mod.matchAll(/^import \{([^}]*)\} from "\.\/([\w-]+\.mjs)";\n/gm)]) {
    const list = m[1].split(",").map(n => n.trim()).filter(Boolean).join(",");
    mod = swap(mod, m[0], "const {" + list + "}=(()=>{\n" + inlineLib("lib/" + m[2]) + "\nreturn {" + list + "};\n})();\n");
  }
  return mod.replace(/^export (const|async function|function|class) /gm, "$1 ");
}
// Each module runs in its own function scope (so top-level names cannot clash) and hands back what is imported.
for (const [line, names, file] of [...source.matchAll(/^import \{([^}]*)\} from "\.\.\/(lib\/[\w-]+\.mjs)";\n/gm)].map(m => [m[0], m[1], m[2]])) {
  const mod = inlineLib(file);
  if (/^\s*(import|export)\b/m.test(mod)) throw new Error("hosted/build.mjs: " + file + " has an import/export the build does not handle");
  const list = names.split(",").map(n => n.trim()).filter(Boolean).join(",");
  source = swap(source, line, "const {" + list + "}=(()=>{\n" + mod + "\nreturn {" + list + "};\n})();\n");
}
if (/^\s*import\b/m.test(source)) throw new Error("hosted/build.mjs: worker/index.js has an import the build does not inline");
source = swap(source, "export default {", "const glukoWorkerExport={");
source = "window.glukoWorker=(()=>{\n" + source + "\nreturn glukoWorkerExport;\n})();\n";

// 3. Glue: SQL engine + host script with the migrations, inlined before the app script.
const migrations = readdirSync(new URL("drizzle/", root)).filter(f => f.endsWith(".sql")).sort().map(f => read("drizzle/" + f));
const mini = swap(read("hosted/minisql.js"), "export function createMiniDb", "function createMiniDb");
const host = swap(read("hosted/host.js"), "__MIGRATIONS__", JSON.stringify(migrations));
const glue = mini + "\n" + host;
if (/<\/script|<!--/i.test(glue)) throw new Error("hosted/build.mjs: inline glue must not contain </script or <!--");

// 4. Hosted-only page changes: views on #hash (no query strings here) and the glue.
// The bar first: its menu links to the researcher view too ("Eksport do badania"), so the tab swap below sees only the tabs.
// Every page carries the same top bar (lib/site-nav.mjs); here it points at the files beside it.
const nav = (page, here) => swap(page, siteNav(NAV_WORKER, here), siteNav(NAV_PAGES, here));
html = nav(html, "phone");
for (const v of ["pacjent", "rodzic", "rezerwowy", "dyzur", "badacz"]) html = swap(html, `href="/?widok=${v}"`, `href="#${v}"`);
// The carer A view is linked twice: its tab and the watching parent's "act as carer A" link (2026-12-29).
html = swap(html, `href="/?widok=opiekun"`, `href="#opiekun"`, 2);
html = swap(html, 'const view=new URL(location.href).searchParams.get("widok");',
  'const view=location.hash.slice(1)||new URL(location.href).searchParams.get("widok");');
// The presenter page /razem becomes razem.html. Its frames are telefon.html with the view by #hash; they share the demo
// state through this browser's storage, like tabs. The artifact host in Claude has no second address (hosted/host.js).
let razem = nav(ALL_ROLES_PAGE, "all");
for (const v of ["pacjent", "opiekun", "rezerwowy", "dyzur"]) razem = swap(razem, `src="/?widok=${v}&amp;osadzony=1"`, `src="telefon.html?osadzony=1#${v}"`);
// The mock-up page /makieta becomes makieta.html: its two frames are pulpit.html (the same worker and glue, so the
// same in-browser server), and the parent's phone asks that server itself, so the page gets the glue too.
let mockup = nav(MOCKUP_PAGE, "show");
mockup = swap(mockup, mockupDeeper(NAV_WORKER), mockupDeeper(NAV_PAGES));
mockup = swap(mockup, 'src="/pulpit?rola=poradnia&amp;osadzony=1"', 'src="pulpit.html?rola=poradnia&amp;osadzony=1"');
mockup = swap(mockup, 'src="/pulpit?rola=zrm&amp;osadzony=1&amp;karty=M,E"', 'src="pulpit.html?rola=zrm&amp;osadzony=1&amp;karty=M,E"');
// The parent's phone is the family app's carer screen (2026-12-29: one look), telefon.html with the view by #hash.
mockup = swap(mockup, 'src="/?widok=rodzic&amp;osadzony=1"', 'src="telefon.html?osadzony=1#rodzic"');
mockup = swap(mockup, 'src="/?widok=pacjent&amp;osadzony=1&amp;ekran=1"', 'src="telefon.html?osadzony=1&amp;ekran=1#pacjent"');
// The technical page /przychodnia-sor becomes przychodnia-sor.html with the same worker and glue, so its two columns
// talk to the same in-browser server and share its state with the other pages of this browser.
let twoSystems = nav(TWO_SYSTEMS_PAGE, "tech");
// The dashboards /pulpit become pulpit.html, with the same worker and glue, so they share the in-browser server.
let desk = nav(DESK_PAGE, "flow");
desk = swap(desk, '<a href="/makieta" id="backShow">', '<a href="makieta.html" id="backShow">');
// The landing page /start becomes index.html, the address in every e-mail; its buttons lead into pulpit.html.
let landing = nav(LANDING_PAGE, "start");
landing = swap(landing, 'href="/pulpit', 'href="pulpit.html', 6);
landing = swap(landing, 'href="/makieta"', 'href="makieta.html"', 2);
landing = swap(landing, 'id="toGdansk" href="/gdansk"', 'id="toGdansk" href="gdansk.html"');
landing = swap(landing, 'id="toCity" href="/glukagon"', 'id="toCity" href="glukagon.html"');
// An old link to the phone app (./#opiekun, ./?widok=dyzur) still opens the app, now telefon.html.
landing = swap(landing, "<script>\n/* landing */", '<script>if(/^#(pacjent|rodzic|opiekun|rezerwowy|dyzur|badacz)$/.test(location.hash)||/[?&]widok=/.test(location.search))location.replace("telefon.html"+location.search+location.hash);</script>\n<script>\n/* landing */');
// Old addresses keep working: start.html and the slide story (now the dashboards' "Krok po kroku") forward.
const forward = (to, title) => '<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title +
  '</title><meta http-equiv="refresh" content="0; url=' + to + '"><link rel="canonical" href="' + to + '"><script>location.replace("' + to +
  '")</script><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f8ff;color:#16264a;font-family:system-ui,sans-serif}a{color:#3b4fd8}</style></head><body><p>Strona przeniesiona: <a href="' + to + '">' + title + "</a></p></body></html>";
mockup = swap(mockup, MOCKUP_SCRIPT_MARK, '<script src="worker.js"></script>\n<script>\n' + glue + "</script>\n" + MOCKUP_SCRIPT_MARK);
desk = swap(desk, DESK_SCRIPT_MARK, '<script src="worker.js"></script>\n<script>\n' + glue + "</script>\n" + DESK_SCRIPT_MARK);
// The artifact host serves only index.html and worker.js: no manifest, icons or service worker.
html = swap(html, '<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials"><link rel="icon" href="/icon-192.png" type="image/png"><link rel="apple-touch-icon" href="/icon-192.png">', "");
html = swap(html, "<script>\nconst el=", '<script src="worker.js"></script>\n<script>\n' + glue + "</script>\n<script>\nconst el=");
twoSystems = swap(twoSystems, LOOP_SCRIPT_MARK, '<script src="worker.js"></script>\n<script>\n' + glue + "</script>\n" + LOOP_SCRIPT_MARK);
html = swap(html, "</style>", ".fhir-dialog{width:min(560px,92vw);max-height:80vh;border:0;border-radius:18px;padding:16px;box-shadow:0 20px 60px #1a2a4a40}.fhir-dialog pre{margin:12px 0 0;max-height:60vh;overflow:auto;font-size:.8125rem;background:#f4f6fb;border-radius:12px;padding:12px}.fhir-actions{display:flex;gap:8px}.fhir-actions button{flex:1}#hostedNote{margin:0 0 10px}</style>");

// The site's look (lib/pastel.mjs, now dark high-tech), as the worker serves it; telefon.html came from the worker already in it.
landing = lookPage("landing", landing);
razem = lookPage("all", razem);
twoSystems = lookPage("tech", twoSystems);
desk = lookPage("desk", desk);

mkdirSync(out, { recursive: true });
writeFileSync(new URL("index.html", out), landing);
writeFileSync(new URL("telefon.html", out), html);
writeFileSync(new URL("worker.js", out), source);
writeFileSync(new URL("razem.html", out), razem);
writeFileSync(new URL("makieta.html", out), lookPage("mock", mockup));
writeFileSync(new URL("przychodnia-sor.html", out), twoSystems);
writeFileSync(new URL("jak-to-dziala.html", out), forward("pulpit.html?start=1&tempo=krok", "GlukoCare: pokaz krok po kroku"));
writeFileSync(new URL("pulpit.html", out), desk);
// Glucagon in the city needs no server: the page computes it, so only the top bar changes.
writeFileSync(new URL("glukagon.html", out), lookPage("city", nav(CITY_PAGE, "city")));
// Glucagon in Gdańsk too: the page runs the placement plan itself.
writeFileSync(new URL("gdansk.html", out), lookPage("gdansk", swap(nav(GDANSK_PAGE, "gdansk"), 'href="/glukagon" id="toCity"', 'href="glukagon.html" id="toCity"')));
// "Glukagon w mieście" as its own small site in the folder miasto/ (lib/city-site.mjs): its links are relative to the
// folder, so it can later be served on its own address; "GlukoCare" leads back to ../ (the landing page).
mkdirSync(new URL("miasto/", out), { recursive: true });
writeFileSync(new URL("miasto/index.html", out), siteHome(SITE_PAGES, LANDING_CITY, GDANSK_SOURCES));
writeFileSync(new URL("miasto/planer.html", out), sitePage(lookPage("gdansk", GDANSK_PAGE), siteNav(NAV_WORKER, "gdansk"), "plan", SITE_PAGES));
writeFileSync(new URL("miasto/zestaw.html", out), sitePage(lookPage("city", CITY_PAGE), siteNav(NAV_WORKER, "city"), "kit", SITE_PAGES));
// The pathway too: the page walks the tree itself.
writeFileSync(new URL("sciezka.html", out), lookPage("path", nav(PATHWAY_PAGE, "path")));
// No communicator page: old links to komunikator.html (with ?pytanie=…) open the clinic dashboard, where "Zapytaj AI"
// answers the question.
writeFileSync(new URL("komunikator.html", out), '<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Zapytaj AI · GlukoCare</title>' +
  '<meta http-equiv="refresh" content="0;url=pulpit.html?rola=poradnia"><script>var q=new URLSearchParams(location.search).get("pytanie");location.replace("pulpit.html?rola=poradnia"+(q?"&pytanie="+encodeURIComponent(q.slice(0,300)):""))</script></head>' +
  '<body style="background:#070b16;color:#e8eefc;font-family:system-ui,sans-serif"><p><a href="pulpit.html?rola=poradnia" style="color:#8fb3ff">Pulpit poradni</a></p></body></html>');
// The sphere reads the live case, so it gets the same worker and glue as the dashboards.
writeFileSync(new URL("sfera.html", out), swap(swap(nav(lightLook("sphere", SPHERE_PAGE), "sphere"), '<a href="/pulpit?start=1">Zobacz w Pokazie</a>', '<a href="pulpit.html?start=1">Zobacz w Pokazie</a>'), SPHERE_SCRIPT_MARK, '<script src="worker.js"></script>\n<script>\n' + glue + "</script>\n" + SPHERE_SCRIPT_MARK));
// The mock-up sign-in: its buttons lead to the files beside it (telefon.html#…, pulpit.html?rola=…).
writeFileSync(new URL("logowanie.html", out), nav(lightLook("login", loginPage("pages")), "login"));
writeFileSync(new URL("start.html", out), forward("./", "GlukoCare"));
// The landing film beside the pages (media/: loop, full version with sound, poster); the page asks for "media/…".
mkdirSync(new URL("media/", out), { recursive: true });
for (const f of readdirSync(new URL("media/", root))) copyFileSync(new URL("media/" + f, root), new URL("media/" + f, out));
console.log("hosted/dist: index.html " + landing.length + " B, telefon.html " + html.length + " B, worker.js " + source.length + " B");
