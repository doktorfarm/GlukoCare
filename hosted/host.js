// Hosted build glue (inlined by hosted/build.mjs before the app script).
// Runs worker/index.js in the browser on hosted/minisql.js, keeps the viewer's
// demo row in their private Claude artifact store (data/users/<id>/glukocare),
// and follows changes made from the same account on other devices.
(() => {
  const MIGRATIONS = __MIGRATIONS__;
  const ORIGIN = "https://glukocare.demo";
  const store = createMiniDb();
  for (const sql of MIGRATIONS) store.exec(sql);
  const env = { DB: { prepare(q) { const s = store.prepare(q); return { bind(...a) { return { first: async () => s.get(...a) ?? null, run: async () => ({ meta: s.run(...a) }) }; } }; } } };

  if (typeof Response.json !== "function") {
    Response.json = (data, init = {}) => {
      const h = new Headers(init.headers);
      if (!h.has("Content-Type")) h.set("Content-Type", "application/json");
      return new Response(JSON.stringify(data), { ...init, headers: h });
    };
  }

  const notes = {
    db: "Stan demo jest zapisany prywatnie na Twoim koncie Claude, więc te same widoki działają na Twoich innych urządzeniach.",
    browser: "Stan demo jest zapisany tylko w tej przeglądarce: jej karty widzą tę samą symulację, inne urządzenia nie.",
    local: "Stan demo istnieje tylko w tej karcie i zniknie po jej zamknięciu albo przełączeniu widoku.",
    save: "Nie udało się zapisać stanu demo. Ta karta działa dalej, ale inne widoki mogą go nie widzieć.",
    sync: "Utracono połączenie z zapisem stanu demo. Ta karta działa dalej, ale zmiany z innych widoków mogą nie docierać.",
  };
  // Stable JSON with keys sorted at every level (a replacer array would also drop nested keys).
  const sortDeep = v => Array.isArray(v) ? v.map(sortDeep) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortDeep(v[k])])) : v;
  const canon = v => JSON.stringify(sortDeep(v));
  let owner = "local-viewer", docRef = null, synced = "null", saving = Promise.resolve();
  let mode = "loading";

  // The saved document holds this viewer's demo row, research row (pseudonym + audit list), messages row, simulated ZRM case and clinic–SOR case.
  const snapshot = () => ({ row: store.getRow("demo", owner), research: store.getRow("research", owner), chat: store.getRow("chat", owner), zrm: store.getRow("zrm", owner), loop: store.getRow("loop", owner) });
  const own = r => r && typeof r === "object" && r.owner === owner;
  function apply(body) {
    if (!body) return;
    if (own(body.row)) store.putRow("demo", body.row);
    if (own(body.research)) store.putRow("research", body.research);
    if (own(body.chat)) store.putRow("chat", body.chat);
    if (own(body.zrm)) store.putRow("zrm", body.zrm);
    if (own(body.loop)) store.putRow("loop", body.loop);
    synced = canon(snapshot());
  }
  function persist() {
    if (!docRef) return;
    const snap = snapshot();
    const now = canon(snap);
    if ((!snap.row && !snap.research && !snap.chat && !snap.zrm && !snap.loop) || now === synced) return;
    synced = now;
    saving = saving.then(() => docRef.set({ ...snap, savedAt: Date.now() })).catch(() => note("save"));
  }

  // Same-browser fallback (GitHub Pages, or Claude without the store): tabs share state.
  function browserDoc() {
    const KEY = "glukocare-demo";
    try { localStorage.setItem(KEY + ":probe", "1"); localStorage.removeItem(KEY + ":probe"); } catch { return null; }
    const snap = raw => ({ exists: raw != null, data: () => { try { return raw == null ? undefined : JSON.parse(raw); } catch { return undefined; } }, metadata: { hasPendingWrites: false } });
    return {
      get: async () => snap(localStorage.getItem(KEY)),
      // Several pages of this browser write here (tabs, and the four frames of razem.html). A page that has not seen a
      // part yet (it is null in its snapshot) must not wipe what another page stored, e.g. a run just started.
      set: async body => {
        let stored = null;
        try { stored = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { stored = null; }
        const merged = { ...body };
        if (stored && typeof stored === "object") for (const k of ["row", "research", "chat", "zrm", "loop"]) if (merged[k] == null && stored[k] != null) merged[k] = stored[k];
        localStorage.setItem(KEY, JSON.stringify(merged));
      },
      onSnapshot(next) { addEventListener("storage", e => { if (e.key === KEY && e.newValue != null) next(snap(e.newValue)); }); },
    };
  }

  const ready = new Promise(resolve => {
    let settled = false;
    const finish = m => { if (settled) return; settled = true; mode = m; resolve(m); note(m); };
    async function attach(ref, id, m) {
      const snap = await ref.get();
      if (settled) return;
      owner = id; docRef = ref;
      if (snap.exists) apply(snap.data());
      ref.onSnapshot(s => {
        if (s.metadata.hasPendingWrites || !s.exists) return;
        const body = s.data();
        if (body && canon({ row: body.row ?? null, research: body.research ?? null, chat: body.chat ?? null, zrm: body.zrm ?? null, loop: body.loop ?? null }) !== synced) apply(body);
      }, () => note("sync"));
      // A write by another page between the first read and the listener would otherwise be missed until the next one.
      const again = await ref.get();
      if (again.exists) { const body = again.data(); if (body && canon({ row: body.row ?? null, research: body.research ?? null, chat: body.chat ?? null, zrm: body.zrm ?? null, loop: body.loop ?? null }) !== synced) apply(body); }
      finish(m);
    }
    const fallback = () => { const ref = browserDoc(); return ref ? attach(ref, "local-viewer", "browser").catch(() => finish("local")) : finish("local"); };
    const use = window.claude && window.claude.use;
    if (!use) { fallback(); return; }
    const timer = setTimeout(fallback, 8000);
    (async () => {
      const [db, user] = await Promise.all([use("db"), use("user")]);
      const id = user ? await user.id() : null;
      if (settled) return;
      if (!db || !id) { clearTimeout(timer); return fallback(); }
      await attach(db.doc("data/users/" + id + "/glukocare"), id, "db");
      clearTimeout(timer);
    })().catch(() => { clearTimeout(timer); if (!settled) fallback(); });
  });

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, opts = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (!url.startsWith("/api/")) return realFetch(input, opts);
    await ready;
    const method = (opts.method || "GET").toUpperCase();
    const h = new Map();
    for (const [k, v] of Object.entries(opts.headers || {})) h.set(k.toLowerCase(), String(v));
    h.set("oai-authenticated-user-id", owner);
    if (method !== "GET") h.set("origin", ORIGIN);
    const req = { url: ORIGIN + url, method, headers: { get: k => h.get(String(k).toLowerCase()) ?? null }, text: async () => opts.body == null ? "" : String(opts.body) };
    const res = await window.glukoWorker.fetch(req, env);
    persist();
    return res;
  };

  // The tabs use #pacjent, #opiekun, #rezerwowy, #dyzur, #badacz here; the app reads its role once.
  addEventListener("hashchange", () => location.reload());

  function note(kind) {
    const text = notes[kind];
    if (!text) return;
    const put = () => {
      let p = document.getElementById("hostedNote");
      if (!p) {
        p = document.createElement("p");
        p.id = "hostedNote"; p.className = "notice"; p.setAttribute("role", "status");
        document.querySelector("footer")?.prepend(p);
      }
      p.textContent = text;
    };
    document.readyState === "loading" ? addEventListener("DOMContentLoaded", put) : put();
  }

  // razem.html (all roles at once) exists on GitHub Pages, not in the Claude artifact, which serves one page.
  if (window.claude) addEventListener("DOMContentLoaded", () => { document.getElementById("allRolesNote")?.remove(); document.getElementById("twoSystemsNote")?.remove(); });
  // A shared room joins accounts of one server; here the server runs in this page for one viewer, so there is none.
  addEventListener("DOMContentLoaded", () => document.getElementById("roomCard")?.remove());

  // FHIR preview: no new address can be opened here, so show the bundle in a dialog.
  addEventListener("DOMContentLoaded", () => {
    const link = document.querySelector('a[href^="/api/demo/fhir"]'); // the page adds ?widok= for the current view
    if (!link) return;
    link.removeAttribute("target");
    link.addEventListener("click", async e => {
      e.preventDefault();
      const dlg = document.createElement("dialog");
      dlg.className = "fhir-dialog";
      dlg.setAttribute("aria-label", "Podgląd danych FHIR demo");
      const pre = document.createElement("pre"), row = document.createElement("div");
      const copy = document.createElement("button"), close = document.createElement("button");
      copy.textContent = "Kopiuj"; close.textContent = "Zamknij"; close.className = "secondary";
      row.className = "fhir-actions"; row.append(copy, close);
      pre.textContent = "Wczytywanie…";
      dlg.append(row, pre);
      document.body.append(dlg);
      close.onclick = () => dlg.close();
      dlg.addEventListener("close", () => dlg.remove());
      dlg.showModal();
      try {
        const text = JSON.stringify(await (await fetch(link.getAttribute("href"))).json(), null, 2);
        pre.textContent = text;
        copy.onclick = async () => {
          try { await navigator.clipboard.writeText(text); copy.textContent = "Skopiowano"; }
          catch { copy.textContent = "Nie udało się skopiować"; }
        };
      } catch { pre.textContent = "Nie udało się wczytać danych demo."; }
    });
  });
})();
