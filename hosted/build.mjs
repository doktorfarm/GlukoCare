// Builds the hosted (Claude artifact) version of the demo into hosted/dist/:
//   index.html  the worker's own page, with view tabs on #hash and the glue inlined
//   worker.js   worker/index.js as a classic script (window.glukoWorker)
// Usage: node hosted/build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import worker from "../worker/index.js";
import { ALL_ROLES_PAGE } from "../lib/all-roles.mjs";
import { TWO_SYSTEMS_PAGE, LOOP_SCRIPT_MARK } from "../lib/two-systems.mjs";
import { STORY_PAGE } from "../lib/story.mjs";
import { DESK_PAGE, DESK_SCRIPT_MARK } from "../lib/desk.mjs";
import { LANDING_PAGE } from "../lib/landing.mjs";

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
for (const v of ["pacjent", "opiekun", "rezerwowy", "dyzur", "badacz"]) html = swap(html, `href="/?widok=${v}"`, `href="#${v}"`);
html = swap(html, 'const view=new URL(location.href).searchParams.get("widok");',
  'const view=location.hash.slice(1)||new URL(location.href).searchParams.get("widok");');
// The presenter page /razem becomes razem.html beside index.html (GitHub Pages serves both). Its frames name the view
// by #hash here; they share the demo state through this browser's storage, like tabs. The artifact host in Claude has
// no second address, so hosted/host.js removes the link there.
html = swap(html, 'id="allRoles" href="/razem"', 'id="allRoles" href="razem.html"');
let razem = ALL_ROLES_PAGE;
for (const v of ["pacjent", "opiekun", "rezerwowy", "dyzur"]) razem = swap(razem, `src="/?widok=${v}&amp;osadzony=1"`, `src="./?osadzony=1#${v}"`);
razem = swap(razem, '<a href="/">', '<a href="./">');
// The two-systems page /przychodnia-sor becomes przychodnia-sor.html with the same worker and glue as index.html, so its
// two columns talk to the same in-browser server and share its state with the other pages of this browser.
// The story /jak-to-dziala becomes jak-to-dziala.html: a static page, no worker, links to the files beside it.
html = swap(html, 'id="twoSystems" href="/jak-to-dziala"', 'id="twoSystems" href="jak-to-dziala.html"');
html = swap(html, 'id="twoSystemsDirect" href="/przychodnia-sor"', 'id="twoSystemsDirect" href="przychodnia-sor.html"');
let story = swap(STORY_PAGE, 'href="/przychodnia-sor', 'href="przychodnia-sor.html', 4);
story = swap(story, '<a href="/" id="back">', '<a href="./" id="back">');
let twoSystems = swap(TWO_SYSTEMS_PAGE, '<a href="/" id="back">', '<a href="./" id="back">');
twoSystems = swap(twoSystems, 'href="/jak-to-dziala" id="story"', 'href="jak-to-dziala.html" id="story"');
// The dashboards /pulpit become pulpit.html, with the same worker and glue, so they share the in-browser server.
html = swap(html, 'id="pulpity" href="/pulpit"', 'id="pulpity" href="pulpit.html"');
let desk = swap(DESK_PAGE, 'href="/jak-to-dziala" id="story"', 'href="jak-to-dziala.html" id="story"');
desk = swap(desk, 'href="/przychodnia-sor" id="classic"', 'href="przychodnia-sor.html" id="classic"');
desk = swap(desk, 'href="/start" id="home"', 'href="start.html" id="home"');
// The landing page /start becomes start.html; its buttons lead into pulpit.html (the query string is kept).
html = swap(html, 'id="landing" href="/start"', 'id="landing" href="start.html"');
let landing = swap(LANDING_PAGE, 'href="/pulpit', 'href="pulpit.html', 9);
landing = swap(landing, 'href="/jak-to-dziala"', 'href="jak-to-dziala.html"');
landing = swap(landing, 'href="/przychodnia-sor"', 'href="przychodnia-sor.html"');
desk = swap(desk, DESK_SCRIPT_MARK, '<script src="worker.js"></script>\n<script>\n' + glue + "</script>\n" + DESK_SCRIPT_MARK);
// The artifact host serves only index.html and worker.js: no manifest, icons or service worker.
html = swap(html, '<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials"><link rel="icon" href="/icon-192.png" type="image/png"><link rel="apple-touch-icon" href="/icon-192.png">', "");
html = swap(html, "<script>\nconst el=", '<script src="worker.js"></script>\n<script>\n' + glue + "</script>\n<script>\nconst el=");
twoSystems = swap(twoSystems, LOOP_SCRIPT_MARK, '<script src="worker.js"></script>\n<script>\n' + glue + "</script>\n" + LOOP_SCRIPT_MARK);
html = swap(html, "</style>", ".fhir-dialog{width:min(560px,92vw);max-height:80vh;border:0;border-radius:18px;padding:16px;box-shadow:0 20px 60px #1a2a4a40}.fhir-dialog pre{margin:12px 0 0;max-height:60vh;overflow:auto;font-size:.8125rem;background:#f4f6fb;border-radius:12px;padding:12px}.fhir-actions{display:flex;gap:8px}.fhir-actions button{flex:1}#hostedNote{margin:0 0 10px}</style>");

mkdirSync(out, { recursive: true });
writeFileSync(new URL("index.html", out), html);
writeFileSync(new URL("worker.js", out), source);
writeFileSync(new URL("razem.html", out), razem);
writeFileSync(new URL("przychodnia-sor.html", out), twoSystems);
writeFileSync(new URL("jak-to-dziala.html", out), story);
writeFileSync(new URL("pulpit.html", out), desk);
writeFileSync(new URL("start.html", out), landing);
console.log("hosted/dist: index.html " + html.length + " B, worker.js " + source.length + " B");
