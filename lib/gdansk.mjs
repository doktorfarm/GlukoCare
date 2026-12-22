// Glucagon kits for Gdańsk: where to put N public kits so that a bystander can fetch one as fast as possible, and which
// kit to fetch for a collapse at a point of the map ("GlucoCare Gdańsk: mapa i rozłożenie glukagonu, algorytm co gdzie
// jak najszybciej, mapowanie GPS", 2026-12-20).
//
// What is real and what is not:
//  - District names are Gdańsk's; their centres are approximate (read off the map, ±300 m) and the populations are
//    rounded estimates for the demo, NOT taken from a register. Both must be checked against GUS / gdansk.pl data
//    before anyone plans a real programme. The coast is a simplified line.
//  - Candidate sites are generic ("apteka", "szkoła", "stacja SKM/PKM", "całodobowy punkt") placed near district
//    centres; no real business is named and no kit exists anywhere. Hours are typical, not checked per site.
//  - Positions are latitude/longitude on the map, picked by the visitor. Nothing reads a phone's GPS: per CLAUDE.md the
//    "GPS mapping" here is a simulated position on a real map.
//  - Walking time = straight-line distance × detour factor ÷ walking speed: demo parameters, not a routed path.
// The optimiser is greedy maximum coverage (each step adds the site that covers the most people that are not covered
// yet, at every hour of the day it is evaluated for; guaranteed at least 1−1/e of the optimum) followed by a 1-swap
// local search. Ties break by candidate order, so the same input always gives the same plan.

/** Map frame: a bounding box around the city, projected equirectangularly at its middle latitude. */
export const GDANSK_BOX = Object.freeze({ west: 18.44, east: 18.86, south: 54.30, north: 54.45, width: 1000 });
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
/** One-way walking minutes (one decimal). @param {{x:number,y:number}} a @param {{x:number,y:number}} b */
export function walkMin(a, b) { return Math.round(metresBetween(a, b) * WALK.detour / WALK.metresPerMin * 10) / 10; }

/**
 * Gdańsk districts: approximate centre and a rounded population estimate in thousands (demo, to be checked).
 * station: an SKM/PKM stop lies in or next to the district.
 * @type {readonly {id:string,name:string,lat:number,lon:number,pop:number,station?:boolean,allDay?:boolean}[]}
 */
export const DISTRICTS = Object.freeze([
  { id: "srodmiescie", name: "Śródmieście", lat: 54.349, lon: 18.650, pop: 26, station: true, allDay: true },
  { id: "wrzeszcz-g", name: "Wrzeszcz Górny", lat: 54.374, lon: 18.603, pop: 23, station: true },
  { id: "wrzeszcz-d", name: "Wrzeszcz Dolny", lat: 54.383, lon: 18.618, pop: 24, station: true, allDay: true },
  { id: "strzyza", name: "Strzyża", lat: 54.386, lon: 18.590, pop: 7, station: true },
  { id: "aniolki", name: "Aniołki", lat: 54.364, lon: 18.636, pop: 4 },
  { id: "mlyniska", name: "Młyniska", lat: 54.379, lon: 18.643, pop: 2 },
  { id: "letnica", name: "Letnica", lat: 54.393, lon: 18.645, pop: 2 },
  { id: "nowy-port", name: "Nowy Port", lat: 54.403, lon: 18.664, pop: 10 },
  { id: "brzezno", name: "Brzeźno", lat: 54.404, lon: 18.630, pop: 12 },
  { id: "zaspa-m", name: "Zaspa-Młyniec", lat: 54.394, lon: 18.598, pop: 15, station: true },
  { id: "zaspa-r", name: "Zaspa-Rozstaje", lat: 54.397, lon: 18.612, pop: 13 },
  { id: "przymorze-w", name: "Przymorze Wielkie", lat: 54.409, lon: 18.600, pop: 27, station: true, allDay: true },
  { id: "przymorze-m", name: "Przymorze Małe", lat: 54.404, lon: 18.584, pop: 15 },
  { id: "zabianka", name: "Żabianka-Wejhera-Jelitkowo-Tysiąclecia", lat: 54.422, lon: 18.588, pop: 13, station: true },
  { id: "oliwa", name: "Oliwa", lat: 54.411, lon: 18.560, pop: 20, station: true },
  { id: "vii-dwor", name: "VII Dwór", lat: 54.392, lon: 18.565, pop: 4, station: true },
  { id: "bretowo", name: "Brętowo", lat: 54.370, lon: 18.572, pop: 7, station: true },
  { id: "suchanino", name: "Suchanino", lat: 54.364, lon: 18.600, pop: 9 },
  { id: "siedlce", name: "Siedlce", lat: 54.353, lon: 18.622, pop: 13 },
  { id: "piecki", name: "Piecki-Migowo", lat: 54.356, lon: 18.584, pop: 29, allDay: true },
  { id: "jasien", name: "Jasień", lat: 54.336, lon: 18.560, pop: 25, station: true },
  { id: "chelm", name: "Chełm", lat: 54.336, lon: 18.620, pop: 30, allDay: true },
  { id: "orunia-g", name: "Orunia Górna-Gdańsk Południe", lat: 54.321, lon: 18.602, pop: 30 },
  { id: "ujescisko", name: "Ujeścisko-Łostowice", lat: 54.318, lon: 18.578, pop: 33, allDay: true },
  { id: "orunia", name: "Orunia-Św. Wojciech-Lipce", lat: 54.322, lon: 18.651, pop: 13, station: true },
  { id: "olszynka", name: "Olszynka", lat: 54.331, lon: 18.684, pop: 3 },
  { id: "rudniki", name: "Rudniki", lat: 54.332, lon: 18.712, pop: 1 },
  { id: "przerobka", name: "Przeróbka", lat: 54.364, lon: 18.690, pop: 4 },
  { id: "stogi", name: "Stogi", lat: 54.370, lon: 18.722, pop: 12 },
  { id: "krakowiec", name: "Krakowiec-Górki Zachodnie", lat: 54.369, lon: 18.770, pop: 1 },
  { id: "sobieszewo", name: "Wyspa Sobieszewska", lat: 54.345, lon: 18.825, pop: 4 },
  { id: "kokoszki", name: "Kokoszki", lat: 54.352, lon: 18.495, pop: 12, station: true },
  { id: "matarnia", name: "Matarnia", lat: 54.383, lon: 18.505, pop: 7, station: true },
  { id: "osowa", name: "Osowa", lat: 54.421, lon: 18.474, pop: 18, station: true },
]);

/** Simplified coast, west to east (lat, lon): the sea lies north-east of it. */
export const COAST = Object.freeze([
  [54.4500, 18.5700], [54.4380, 18.5840], [54.4280, 18.6000], [54.4180, 18.6160], [54.4110, 18.6340], [54.4080, 18.6560],
  [54.4100, 18.6680], [54.4040, 18.6800], [54.3900, 18.7050], [54.3800, 18.7400], [54.3730, 18.7800], [54.3640, 18.8150], [54.3540, 18.8600],
]);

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
/** The sea as a polygon in map units (coast, then the box corners on the sea side). */
export function seaPolygon() {
  const pts = COAST.map(([la, lo]) => project(la, lo));
  return [...pts, { x: GDANSK_BOX.width, y: pts[pts.length - 1].y }, { x: GDANSK_BOX.width, y: 0 }, { x: pts[0].x, y: 0 }];
}
/** @param {{x:number,y:number}} p */
export function inSea(p) { return inside(p, seaPolygon()); }

/**
 * Demand: where people are. A 500 m grid over the land; each district spreads its population over the cells around
 * its centre (Gaussian, σ 900 m, cut at 2σ), so every district keeps its total. Each cell belongs to the nearest
 * district centre (for the list of gaps). Cells in the sea are dropped.
 */
export function demandPoints(districts = DISTRICTS) {
  const step = 500 / M_PER_UNIT, sigma = 900 / M_PER_UNIT;
  const centres = districts.map(d => ({ d, c: project(d.lat, d.lon) }));
  /** @type {{x:number,y:number}[]} */
  const cells = [];
  for (let y = step / 2; y < GDANSK_HEIGHT; y += step) for (let x = step / 2; x < GDANSK_BOX.width; x += step) {
    const p = { x: +x.toFixed(1), y: +y.toFixed(1) };
    if (!inSea(p) && centres.some(({ c }) => Math.hypot(c.x - p.x, c.y - p.y) <= 2 * sigma)) cells.push(p);
  }
  const w = new Array(cells.length).fill(0);
  for (const { d, c } of centres) {
    const k = cells.map(p => { const r = Math.hypot(c.x - p.x, c.y - p.y); return r <= 2 * sigma ? Math.exp(-((r / sigma) ** 2)) : 0; });
    const sum = k.reduce((a, b) => a + b, 0);
    if (sum > 0) k.forEach((v, i) => { w[i] += d.pop * 1000 * v / sum; });
  }
  return cells.map((p, i) => {
    let near = centres[0], best = Infinity;
    for (const z of centres) { const r = Math.hypot(z.c.x - p.x, z.c.y - p.y); if (r < best) { best = r; near = z; } }
    return { id: "k" + i, district: near.d.id, x: p.x, y: p.y, w: Math.round(w[i]) };
  }).filter(p => p.w > 0);
}

/**
 * Candidate sites. In every district: a pharmacy and a school near the centre, a station cabinet where SKM/PKM stops,
 * an all-day point where the district has one, and outdoor all-day cabinets like an AED (heated and cooled, because
 * the drug must stay within the leaflet's temperature) 700 m around the centre, unless that falls in the sea.
 * Generic, not real addresses.
 */
export function candidateSites(districts = DISTRICTS) {
  /** @type {{id:string, kind:SiteKind, district:string, name:string, x:number, y:number, open:number, close:number}[]} */
  const out = [];
  const off = 250 / M_PER_UNIT, ring = 700 / M_PER_UNIT;
  for (const d of districts) {
    const c = project(d.lat, d.lon);
    /** @type {[SiteKind, number, number, string][]} */
    const kinds = [["pharmacy", off, 0, ""], ["school", -off, 0, ""]];
    if (d.station) kinds.push(["station", 0, off, ""]);
    if (d.allDay) kinds.push(["allday", 0, -off, ""]);
    for (let a = 0; a < 6; a++) kinds.push(["cabinet", ring * Math.cos((a * 60 + 30) * Math.PI / 180), ring * Math.sin((a * 60 + 30) * Math.PI / 180), String(a + 1)]);
    for (const [kind, dx, dy, n] of kinds) {
      const k = SITE_KINDS[kind], p = { x: +(c.x + dx).toFixed(1), y: +(c.y + dy).toFixed(1) };
      if (kind === "cabinet" && inSea(p)) continue;
      out.push({ id: d.id + ":" + kind + n, kind, district: d.id, name: d.name + ": " + k.name + (n ? " " + n : ""), x: p.x, y: p.y, open: k.open, close: k.close });
    }
  }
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
 * @param {{x:number,y:number}} at @param {number} hour @param {readonly {id:string,name:string,x:number,y:number,open:number,close:number}[]} kits
 */
export function nearestKit(at, hour, kits) {
  if (!Number.isFinite(at?.x) || !Number.isFinite(at?.y)) throw new RangeError("nearestKit: invalid place");
  if (!(hour >= 0 && hour < 24)) throw new RangeError("nearestKit: hour out of range");
  const items = kits.map(k => ({ id: k.id, name: k.name, x: k.x, y: k.y, open: isOpenAt(hour, k), metres: Math.round(metresBetween(at, k) / 10) * 10, oneWayMin: walkMin(at, k) }))
    .sort((a, b) => a.metres - b.metres || (a.id < b.id ? -1 : 1));
  const open = items.filter(i => i.open);
  const nearest = open[0] ?? null;
  return { at: unproject(at.x, at.y), nearest, fallback: open[1] ?? null,
    closedCloser: items.filter(i => !i.open && (!nearest || i.metres < nearest.metres)).slice(0, 3),
    roundTripMin: nearest ? Math.round(nearest.oneWayMin * 20) / 10 : null, inSea: inSea(at) };
}
