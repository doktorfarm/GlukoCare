// GlukoCare service worker. pwa/build.mjs turns this file into lib/sw-source.mjs, with the calculator modules from
// lib/ inlined where the marker below stands; the worker serves it at /sw.js. Edit this file, then run the build.
//
// Offline the app keeps two things: the page itself and the calculators, computed here with the same code as on the
// server. Readings, alerts, messages and the ZRM case are never answered from a cache: an old reading must not look
// current, and a lost connection must stay visible as a lost connection, not as quiet data.
"use strict";
// self is the service worker; the type checker (pwa/tsconfig.json) is told so here, its "webworker" types know any worker.
const sw = /** @type {ServiceWorkerGlobalScope} */ (/** @type {unknown} */ (self));
const CACHE = "glukocare-shell-__VERSION__";
/** @type {(string | null)[]} */
const CALC_VIEWS = ["P", "A", "B", "D"];
/*__CALC__*/
const WHO_BMI = { male: WHO_BMI_MALE, female: WHO_BMI_FEMALE, firstMonth: WHO_BMI_FIRST_MONTH };

sw.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(c => c.add(new Request("/", { cache: "reload" }))).then(() => sw.skipWaiting()));
});
sw.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("glukocare-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => sw.clients.claim()));
});

/** @param {unknown} body @param {number} [status] */
const answer = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-GlukoCare-Offline": "1" },
});

/**
 * The calculator answer without a server: same checks and same code as worker/index.js, marked as computed here.
 * @param {Request} request @param {string} name
 */
async function calcOffline(request, name) {
  if (!Object.hasOwn(CALCULATORS, name)) return answer({ error: "Nie ma takiego kalkulatora." }, 404);
  if (!CALC_VIEWS.includes(request.headers.get("X-GlukoCare-View"))) return answer({ error: "Kalkulatory są w widokach pacjenta, opiekunów i dyżuru." }, 403);
  const raw = await request.text();
  if (raw.length > 600) return answer({ error: "Nieprawidłowe żądanie." }, 400);
  /** @type {unknown} */
  let input; try { input = JSON.parse(raw); } catch { return answer({ error: "Nieprawidłowe żądanie." }, 400); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return answer({ error: "Nieprawidłowe żądanie." }, 400);
  try { return answer({ calculator: name, result: CALCULATORS[/** @type {keyof typeof CALCULATORS} */ (name)](input, WHO_BMI), evidence: evidenceFor(name), offline: true }); }
  catch (e) { if (e instanceof CalcError) return answer({ error: e.message }, 400); throw e; }
}

/** The server first; only when it cannot be reached at all is the result computed on the device. @param {Request} request @param {string} name */
async function calc(request, name) {
  const copy = request.clone();
  try { return await fetch(request); }
  catch { return calcOffline(copy, name); }
}

/** The page: fresh from the server when online (and kept for later), the last kept copy when offline. @param {Request} request */
async function page(request) {
  try {
    const res = await fetch(request);
    if (res.ok) { const keep = res.clone(); await caches.open(CACHE).then(c => c.put("/", keep)); }
    return res;
  } catch {
    const kept = await caches.match("/", { cacheName: CACHE });
    return kept || new Response("<!DOCTYPE html><meta charset=utf-8><title>GlukoCare</title><p>Brak połączenia. Otwórz aplikację ponownie, gdy wróci sieć.", {
      status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

sw.addEventListener("fetch", event => {
  const u = new URL(event.request.url);
  if (u.origin !== sw.location.origin) return;
  if (event.request.mode === "navigate" && u.pathname === "/") return event.respondWith(page(event.request));
  if (event.request.method === "POST" && u.pathname.startsWith("/api/calc/")) return event.respondWith(calc(event.request, u.pathname.slice(10)));
  // Everything else goes to the network as usual, with no cache in between.
});
