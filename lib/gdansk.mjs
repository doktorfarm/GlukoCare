// Glucagon kits for Gdańsk: where to put N public kits so that a bystander can fetch one as fast as possible, and which
// kit to fetch for a collapse at a point of the map ("GlucoCare Gdańsk: mapa i rozłożenie glukagonu, algorytm co gdzie
// jak najszybciej, mapowanie GPS", 2026-12-20).
//
// What is real and what is not:
//  - Districts: real boundaries and 2018 resident counts from Otwarte Dane Gdańsk (CC BY), see lib/gdansk-data.mjs.
//    People are spread evenly over each district's land (a 500 m grid inside its boundary): parks, forests and the
//    port count as housing, so the map is coarser than a census grid.
//  - Candidate sites are generic ("apteka", "szkoła", "stacja SKM/PKM", "całodobowy punkt", outdoor cabinet) placed
//    near district centres; no real business is named and no kit exists anywhere. Hours are typical, not checked.
//  - Positions are latitude/longitude on the map, picked by the visitor. Nothing reads a phone's GPS: per CLAUDE.md the
//    "GPS mapping" here is a simulated position on a real map.
//  - Walking time = straight-line distance × detour factor ÷ walking speed, not a routed path.
// The optimiser is greedy maximum coverage (each step adds the site that covers the most people that are not covered
// yet, at every hour of the day it is evaluated for; guaranteed at least 1−1/e of the optimum) followed by a 1-swap
// local search. Ties break by candidate order, so the same input always gives the same plan.

import {GDANSK_DISTRICTS,GDANSK_SEA,GDANSK_DETOUR} from "./gdansk-data.mjs";

/** Map frame: a bounding box around the city, projected equirectangularly at its middle latitude. */
export const GDANSK_BOX = Object.freeze({ west: 18.42, east: 18.96, south: 54.27, north: 54.455, width: 1000 });
const LAT0 = (GDANSK_BOX.south + GDANSK_BOX.north) / 2;
export const M_PER_DEG_LAT = 110540, M_PER_DEG_LON = 111320 * Math.cos(LAT0 * Math.PI / 180);
const WIDTH_M = (GDANSK_BOX.east - GDANSK_BOX.west) * M_PER_DEG_LON, HEIGHT_M = (GDANSK_BOX.north - GDANSK_BOX.south) * M_PER_DEG_LAT;
/** Metres per map unit; the map is 1000 units wide. */
export const M_PER_UNIT = WIDTH_M / GDANSK_BOX.width;
export const GDANSK_HEIGHT = Math.round(HEIGHT_M / M_PER_UNIT);

/** Demo parameters of the time estimate. */
export const WALK = Object.freeze({ metresPerMin: 80, detour: 1.3 });

/** @param {number} lat @param {number} lon @returns {{x:number,y:number}} map units */
export function project(lat, lon) {
  return { x: +((lon - GDANSK_BOX.west) * M_PER_DEG_LON / M_PER_UNIT).toFixed(1), y: +((GDANSK_BOX.north - lat) * M_PER_DEG_LAT / M_PER_UNIT).toFixed(1) };
}
/** @param {number} x @param {number} y @returns {{lat:number,lon:number}} */
export function unproject(x, y) {
  return { lat: +(GDANSK_BOX.north - y * M_PER_UNIT / M_PER_DEG_LAT).toFixed(5), lon: +(GDANSK_BOX.west + x * M_PER_UNIT / M_PER_DEG_LON).toFixed(5) };
}
/** Straight-line metres between two map points. @param {{x:number,y:number}} a @param {{x:number,y:number}} b */
export function metresBetween(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) * M_PER_UNIT; }
/** Detour factor (path on foot ÷ straight line) between two districts, measured on the OpenStreetMap footpath network
 * (lib/gdansk-data.mjs GDANSK_DETOUR); WALK.detour where no measurement exists. @param {string} [da] @param {string} [db] */
export function detour(da, db) {
  const t = da && db ? DETOUR[da]?.[db] ?? DETOUR[db]?.[da] : undefined;
  return typeof t === "number" ? t : WALK.detour;
}
/** One-way walking minutes (one decimal). @param {{x:number,y:number,district?:string}} a @param {{x:number,y:number,district?:string}} b */
export function walkMin(a, b) { return Math.round(metresBetween(a, b) * detour(a.district, b.district) / WALK.metresPerMin * 10) / 10; }

/** Gdańsk districts with boundary rings (lat, lon) and 2018 residents. */
export const DISTRICTS = GDANSK_DISTRICTS;
/** The Gulf of Gdańsk as a ring (lat, lon). */
export const SEA = GDANSK_SEA;
/** Measured detour factors between districts: {districtId: {districtId: factor}}. */
export const DETOUR = GDANSK_DETOUR;

/** @typedef {"pharmacy"|"school"|"station"|"allday"|"cabinet"} SiteKind */
/** Typical hours per kind: open/close in hours, close may pass midnight; 0–24 = always. Not checked per site. */
export const SITE_KINDS = Object.freeze({
  pharmacy: { name: "apteka", open: 8, close: 20 },
  school: { name: "szkoła (portiernia)", open: 7, close: 17 },
  station: { name: "stacja SKM/PKM (szafka jak AED)", open: 4, close: 1 },
  allday: { name: "punkt całodobowy (apteka dyżurna lub straż)", open: 0, close: 24 },
  cabinet: { name: "szafka zewnętrzna 24 h", open: 0, close: 24 },
});

/** Hours the plan is evaluated at, each weighing the same: a hypo can happen at any hour. */
export const PLAN_HOURS = Object.freeze([
  { id: "dzien", name: "w dzień, 12:00", hour: 12 },
  { id: "wieczor", name: "wieczorem, 21:30", hour: 21.5 },
  { id: "noc", name: "w nocy, 2:00", hour: 2 },
]);

/** Targets the visitor can choose: one-way minutes so that there and back fits in the time named. */
export const TARGETS = Object.freeze([
  { id: "przed-zrm", name: "przed karetką: tam i z powrotem do 8 min", oneWay: 4 },
  { id: "10", name: "tam i z powrotem do 10 min", oneWay: 5 },
  { id: "15", name: "tam i z powrotem do 15 min", oneWay: 7.5 },
]);

/** @param {number} hour 0–24 @param {{open:number, close:number}} p */
export function isOpenAt(hour, p) {
  if (p.open === 0 && p.close === 24) return true;
  return p.open < p.close ? hour >= p.open && hour < p.close : hour >= p.open || hour < p.close;
}

/** Ray casting. @param {{x:number,y:number}} p @param {{x:number,y:number}[]} poly */
export function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
/** The sea as a polygon in map units. */
export function seaPolygon() { return SEA.map(([la, lo]) => project(la, lo)); }
/** Each district's boundary in map units. @param {readonly {ring:number[][]}[]} [districts] */
export function districtPolygons(districts = DISTRICTS) { return districts.map(d => d.ring.map(([la, lo]) => project(la, lo))); }
/** @param {{x:number,y:number}} p */
export function inSea(p) { return inside(p, seaPolygon()); }

/**
 * Demand: where people are. A 500 m grid; a cell belongs to the district its centre lies in, and each district's
 * residents are shared evenly by its cells (a district too small for a cell keeps one point at its centre).
 */
export function demandPoints(districts = DISTRICTS) {
  const step = 500 / M_PER_UNIT, polys = districtPolygons(districts);
  /** @type {{x:number,y:number}[][]} */
  const cells = districts.map(() => []);
  for (let y = step / 2; y < GDANSK_HEIGHT; y += step) for (let x = step / 2; x < GDANSK_BOX.width; x += step) {
    const p = { x: +x.toFixed(1), y: +y.toFixed(1) };
    for (let i = 0; i < polys.length; i++) if (inside(p, polys[i])) { cells[i].push(p); break; }
  }
  /** @type {{id:string, district:string, x:number, y:number, w:number}[]} */
  const out = [];
  districts.forEach((d, i) => {
    const list = cells[i].length ? cells[i] : [project(d.lat, d.lon)];
    list.forEach((p, k) => out.push({ id: d.id + "-" + k, district: d.id, x: p.x, y: p.y, w: Math.round(d.pop / list.length) }));
  });
  return out;
}

/**
 * Candidate sites. In every district: a pharmacy and a school near the centre, a station cabinet where SKM/PKM stops,
 * an all-day point where the district has one, and outdoor all-day cabinets like an AED (heated and cooled, because
 * the drug must stay within the leaflet's temperature) 700 m around the centre, if that is inside the district.
 * Generic, not real addresses.
 */
export function candidateSites(districts = DISTRICTS) {
  /** @type {{id:string, kind:SiteKind, district:string, name:string, x:number, y:number, open:number, close:number}[]} */
  const out = [];
  const off = 250 / M_PER_UNIT, ring = 700 / M_PER_UNIT, polys = districtPolygons(districts);
  districts.forEach((d, di) => {
    const c = project(d.lat, d.lon);
    /** @type {[SiteKind, number, number, string][]} */
    const kinds = [["pharmacy", off, 0, ""], ["school", -off, 0, ""]];
    if (d.station) kinds.push(["station", 0, off, ""]);
    if (d.allDay) kinds.push(["allday", 0, -off, ""]);
    for (let a = 0; a < 6; a++) kinds.push(["cabinet", ring * Math.cos((a * 60 + 30) * Math.PI / 180), ring * Math.sin((a * 60 + 30) * Math.PI / 180), String(a + 1)]);
    for (const [kind, dx, dy, n] of kinds) {
      const k = SITE_KINDS[kind], p = { x: +(c.x + dx).toFixed(1), y: +(c.y + dy).toFixed(1) };
      if (kind === "cabinet" && !inside(p, polys[di])) continue;
      out.push({ id: d.id + ":" + kind + n, kind, district: d.id, name: d.name + ": " + k.name + (n ? " " + n : ""), x: p.x, y: p.y, open: k.open, close: k.close });
    }
  });
  return out;
}

export const CAP = 30; // minutes: beyond this a kit does not help, so time counts at most this much
export const EPS = 0.01; // weight of the time tie-break against one covered person

/**
 * Where to put `count` kits. Maximises people that can fetch an open kit within `oneWay` minutes, summed over the plan
 * hours; among equal coverage prefers shorter times. Returns the chosen sites in the order they were added (each with
 * what it added), coverage per hour, the mean one-way time per hour and the districts left furthest away.
 * @param {{count:number, oneWay?:number, kinds?:readonly SiteKind[], hours?:readonly {id:string,name:string,hour:number}[], swap?:boolean,
 *   candidates?:ReturnType<typeof candidateSites>, demand?:ReturnType<typeof demandPoints>}} opts
 */
export function planKits(opts) {
  const oneWay = opts.oneWay ?? TARGETS[0].oneWay, hours = opts.hours ?? PLAN_HOURS;
  const C = (opts.candidates ?? candidateSites()).filter(c => !opts.kinds || opts.kinds.includes(c.kind)), D = opts.demand ?? demandPoints();
  const count = Math.max(0, Math.min(C.length, Math.floor(opts.count)));
  if (!(oneWay > 0 && oneWay <= CAP)) throw new RangeError("planKits: oneWay must be in (0, " + CAP + "]");
  const H = hours.length, nD = D.length, W = D.map(d => d.w);
  // Sparse: each candidate only reaches cells within CAP minutes; further away it changes nothing.
  const L = C.map(c => { const idx = /** @type {number[]} */ ([]), t = /** @type {number[]} */ ([]); D.forEach((d, i) => { const m = walkMin(c, d); if (m <= CAP) { idx.push(i); t.push(m); } }); return { idx, t }; });
  const A = C.map(c => hours.map(h => isOpenAt(h.hour, c)));
  const util = (/** @type {number} */ t) => (t <= oneWay ? 1 : 0) + EPS * (CAP - Math.min(t, CAP)) / CAP;
  /** Best and second-best time per hour and cell, and who gives the best. @param {number[]} chosen */
  const bestOf = chosen => {
    const b = hours.map(() => new Array(nD).fill(Infinity)), b2 = hours.map(() => new Array(nD).fill(Infinity)), who = hours.map(() => new Array(nD).fill(-1));
    for (const c of chosen) for (let h = 0; h < H; h++) if (A[c][h]) { const { idx, t } = L[c]; for (let j = 0; j < idx.length; j++) {
      const d = idx[j];
      if (t[j] < b[h][d]) { b2[h][d] = b[h][d]; b[h][d] = t[j]; who[h][d] = c; } else if (t[j] < b2[h][d]) b2[h][d] = t[j];
    } }
    return { b, b2, who };
  };
  /** @param {number[][]} b */
  const total = b => { let s = 0; for (let h = 0; h < H; h++) for (let d = 0; d < nD; d++) s += W[d] * util(b[h][d]); return s; };
  /** What adding c to times b gains. @param {number} c @param {number[][]} b */
  const gainOf = (c, b) => { let g = 0; for (let h = 0; h < H; h++) if (A[c][h]) { const { idx, t } = L[c]; for (let j = 0; j < idx.length; j++) { const d = idx[j]; if (t[j] < b[h][d]) g += W[d] * (util(t[j]) - util(b[h][d])); } } return g; };

  // Greedy.
  /** @type {number[]} */
  const chosen = [], taken = new Array(C.length).fill(false), curve = [];
  const people = W.reduce((a, w) => a + w, 0);
  /** Share of people (mean over the hours) within the target. @param {number[][]} b */
  const coveredShare = b => { let s = 0; for (let h = 0; h < H; h++) for (let d = 0; d < nD; d++) if (b[h][d] <= oneWay) s += W[d]; return Math.round(s / H / people * 1000) / 10; };
  let st = bestOf(chosen);
  for (let step = 0; step < count; step++) {
    let best = -1, gain = -Infinity;
    for (let c = 0; c < C.length; c++) if (!taken[c]) { const g = gainOf(c, st.b); if (g > gain + 1e-9) { gain = g; best = c; } }
    chosen.push(best); taken[best] = true; st = bestOf(chosen); curve.push(coveredShare(st.b));
  }
  const greedyScore = total(st.b);

  // 1-swap: the best exchange of one chosen site for one not chosen, while it raises the score.
  let swaps = 0;
  if (opts.swap !== false && count > 0 && count < C.length) {
    for (let pass = 0; pass < 8; pass++) {
      const base = total(st.b);
      let bestSwap = null, bestVal = base + 1e-6;
      for (let i = 0; i < chosen.length; i++) {
        const out = chosen[i];
        const tw = hours.map((_, h) => st.b[h].map((t, d) => (st.who[h][d] === out ? st.b2[h][d] : t)));
        const without = total(tw);
        for (let c = 0; c < C.length; c++) if (!taken[c]) { const s = without + gainOf(c, tw); if (s > bestVal) { bestVal = s; bestSwap = [i, c]; } }
      }
      if (!bestSwap) break;
      taken[chosen[bestSwap[0]]] = false; chosen[bestSwap[0]] = bestSwap[1]; taken[bestSwap[1]] = true; swaps++;
      st = bestOf(chosen);
    }
  }

  // Report.
  const perHour = hours.map((h, k) => {
    let cov = 0, sumT = 0, far = 0;
    for (let d = 0; d < nD; d++) { const t = st.b[k][d]; if (t <= oneWay) cov += W[d]; if (t > CAP) far += W[d]; sumT += W[d] * Math.min(t, CAP); }
    return { id: h.id, name: h.name, hour: h.hour, coveredPct: Math.round(cov / people * 1000) / 10, meanMin: Math.round(sumT / people * 10) / 10, farPct: Math.round(far / people * 1000) / 10 };
  });
  // Each site's value in the final plan: people per hour (on average) who would fall out of the target without it.
  const sites = chosen.map((c, order) => {
    let lost = 0;
    for (let h = 0; h < H; h++) for (let d = 0; d < nD; d++) if (st.who[h][d] === c && st.b[h][d] <= oneWay && !(st.b2[h][d] <= oneWay)) lost += W[d];
    const site = C[c];
    return { ...site, order: order + 1, hours: site.open === 0 && site.close === 24 ? "całodobowo" : hhmm(site.open) + "–" + hhmm(site.close % 24), valuePeople: Math.round(lost / H) };
  });
  // Districts beyond the target at the hardest hour, worst first, so a planner sees the gaps.
  const hard = perHour.reduce((m, p, k) => (p.coveredPct < perHour[m].coveredPct ? k : m), 0);
  /** @type {Map<string, {sum:number, w:number}>} */
  const byDistrict = new Map();
  D.forEach((d, i) => { const e = byDistrict.get(d.district) ?? { sum: 0, w: 0 }; e.sum += W[i] * Math.min(st.b[hard][i], CAP); e.w += W[i]; byDistrict.set(d.district, e); });
  const gaps = [...byDistrict].map(([id, e]) => ({ id, name: DISTRICTS.find(x => x.id === id)?.name ?? id, meanMin: Math.round(e.sum / Math.max(1, e.w) * 10) / 10 }))
    .filter(g => g.meanMin > oneWay).sort((a, b) => b.meanMin - a.meanMin || (a.id < b.id ? -1 : 1));
  // Time per cell and hour (CAP + 1 = further than CAP), for the map's heat layer.
  const heat = D.map((d, i) => ({ x: d.x, y: d.y, w: d.w, min: hours.map((_, h) => Math.round(Math.min(st.b[h][i], CAP + 1) * 10) / 10) }));
  return { count, oneWay, sites, perHour, coveredPct: coveredShare(st.b), curve, hardestHour: hours[hard].id, gaps, heat, swaps, greedyScore: Math.round(greedyScore), score: Math.round(total(st.b)), people,
    note: "Plan na przybliżonych danych demo: środki dzielnic i liczby mieszkańców oszacowane, miejsca kandydujące ogólne, czas dojścia z linii prostej × " + WALK.detour + " przy " + WALK.metresPerMin + " m/min." };
}

/** @param {number} h @returns {string} 21.5 → "21:30" */
export function hhmm(h) { return Math.floor(h) + ":" + String(Math.round((h % 1) * 60)).padStart(2, "0"); }

/**
 * A collapse at a map point (picked on the map, simulated: no phone GPS) at a given hour: the kit of the plan to fetch,
 * a fallback, and the closer kits that are closed then. Never names a closed kit.
 * @param {{x:number,y:number}} at @param {number} hour @param {readonly {id:string,name:string,x:number,y:number,open:number,close:number,district?:string}[]} kits
 */
export function nearestKit(at, hour, kits) {
  if (!Number.isFinite(at?.x) || !Number.isFinite(at?.y)) throw new RangeError("nearestKit: invalid place");
  if (!(hour >= 0 && hour < 24)) throw new RangeError("nearestKit: hour out of range");
  const polys = districtPolygons(), di = polys.findIndex(r => inside(at, r)), here = di >= 0 ? DISTRICTS[di] : null;
  const from = { x: at.x, y: at.y, district: here?.id };
  const items = kits.map(k => ({ id: k.id, name: k.name, x: k.x, y: k.y, district: k.district, open: isOpenAt(hour, k), metres: Math.round(metresBetween(at, k) / 10) * 10, oneWayMin: walkMin(from, k) }))
    .sort((a, b) => a.metres - b.metres || (a.id < b.id ? -1 : 1));
  const open = items.filter(i => i.open);
  const nearest = open[0] ?? null;
  return { at: unproject(at.x, at.y), nearest, fallback: open[1] ?? null,
    closedCloser: items.filter(i => !i.open && (!nearest || i.metres < nearest.metres)).slice(0, 3),
    roundTripMin: nearest ? Math.round(nearest.oneWayMin * 20) / 10 : null, inSea: inSea(at), district: here ? here.name : null };
}
