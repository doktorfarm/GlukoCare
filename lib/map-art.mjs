/**
 * Night-style base layer for the district schematic (lib/district.mjs) on the ZRM dashboard. It is a DRAWING, not a
 * map: no GPS, no coordinates, no real addresses, street names or facilities. The roads, railway, park and place
 * positions of the district are kept as they are, so routes and markers drawn later sit on the streets; everything
 * else (side streets, building footprints, trees, pond, parking, tram tracks, platform) is generated from a fixed
 * seed, so the same district always gives the same picture. Pure string building, no DOM, no dependencies.
 * Place markers and place labels are not drawn here: the page draws them on top.
 */

/** @typedef {{x:number, y:number}} ArtPt */
/**
 * @typedef {{width?:number, height?:number,
 *   areas: readonly {kind:string, label?:string, pts: readonly ArtPt[]}[],
 *   roads: readonly {kind:string, label?:string, pts: readonly ArtPt[]}[],
 *   rail: {label:string, pts: readonly ArtPt[], station: ArtPt & {name:string}},
 *   places: readonly (ArtPt & {id:string})[]}} ArtDistrict
 */

export const MAP_ART_CSS = [
  ".mart{pointer-events:none}",
  ".ma-ground{fill:#0a1126}",
  ".ma-grid{fill:none;stroke:#101a36;stroke-width:.6}",
  ".ma-park{fill:url(#maParkG);stroke:#173a31;stroke-width:1}",
  ".ma-path{fill:none;stroke:#1f4a3e;stroke-width:1.6;stroke-dasharray:3 2.4;stroke-linecap:round}",
  ".ma-tree{fill:#14382f}",
  ".ma-tree2{fill:#184236}",
  ".ma-water{fill:url(#maWaterG);stroke:#173456;stroke-width:1}",
  ".ma-ripple{fill:none;stroke:#18375c;stroke-width:.6}",
  ".ma-lot{fill:#0e1630;stroke:#1a2442;stroke-width:.7}",
  ".ma-stall{fill:none;stroke:#222d4e;stroke-width:6;stroke-dasharray:.6 3.2}",
  ".ma-case{fill:none;stroke:#1b2440;stroke-linecap:round;stroke-linejoin:round}",
  ".ma-road{fill:none;stroke:#2a355a;stroke-linecap:round;stroke-linejoin:round}",
  ".ma-minor{fill:none;stroke:#222c4b;stroke-linecap:round}",
  ".ma-avenue{stroke:#334170}",
  ".ma-centre{fill:none;stroke:#4a5785;stroke-width:.6;stroke-dasharray:5 6;opacity:.7}",
  ".ma-lane{fill:none;stroke:#46548a;stroke-width:.5;stroke-dasharray:7 7;opacity:.55}",
  ".ma-tram{fill:none;stroke:#5a6890;stroke-width:.55}",
  ".ma-tramsl{fill:none;stroke:#3c4870;stroke-width:3.6;stroke-dasharray:.5 2.6}",
  ".ma-railbed{fill:none;stroke:#141c35;stroke-width:13}",
  ".ma-sleeper{fill:none;stroke:#323d5c;stroke-width:8.5;stroke-dasharray:1.1 3.4}",
  ".ma-rail{fill:none;stroke:#6f7a94;stroke-width:.9}",
  ".ma-raildash{fill:none;stroke:#5b6680;stroke-width:2;stroke-dasharray:12 10;opacity:.35}",
  ".ma-platform{fill:#1d2745;stroke:#3a4666;stroke-width:.8}",
  ".ma-canopy{fill:#27325a}",
  ".ma-bsh{fill:#050a18;opacity:.75}",
  ".ma-bld{fill:#131b36;stroke:#202c50;stroke-width:.7}",
  ".ma-roofunit{fill:#1a2443}",
  ".ma-vig{fill:url(#maVigG)}",
  ".ma-label{font:600 10.5px system-ui,-apple-system,'Segoe UI',sans-serif;letter-spacing:.12em;fill:#7381aa;" +
    "paint-order:stroke;stroke:#0a1126;stroke-width:3px;stroke-linejoin:round}",
  ".ma-label-park{fill:#4f8a74;font-style:italic;letter-spacing:.18em}",
  ".ma-label-rail{fill:#7c879f;font-size:9.5px}",
].join("\n");

/** @param {number} n */
const f = n => String(Math.round(n * 10) / 10);

/** Deterministic pseudo-random numbers (mulberry32). @param {number} seed */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {number} px @param {number} py @param {readonly ArtPt[]} poly */
function inPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > py) !== (b.y > py) && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Distance from point p to segment ab. @param {ArtPt} p @param {ArtPt} a @param {ArtPt} b */
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** @param {ArtPt} a @param {ArtPt} b @param {ArtPt} c @param {ArtPt} d */
function segsCross(a, b, c, d) {
  /** @param {ArtPt} p @param {ArtPt} q @param {ArtPt} r */
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/** Distance between a convex quad (corners in order) and segment ab; 0 when they touch. @param {ArtPt[]} q @param {ArtPt} a @param {ArtPt} b */
function quadSegDist(q, a, b) {
  if (inPoly(a.x, a.y, q)) return 0;
  let d = Infinity;
  for (let i = 0; i < q.length; i++) {
    const c = q[i], e = q[(i + 1) % q.length];
    if (segsCross(c, e, a, b)) return 0;
    d = Math.min(d, segDist(c, a, b), segDist(a, c, e), segDist(b, c, e));
  }
  return d;
}

/** @param {readonly ArtPt[]} pts */
const pathD = pts => "M" + pts.map(p => f(p.x) + " " + f(p.y)).join("L");

/**
 * The base layer as one <g class="mart"> in the district's drawing units (1000 × 620 for the default district).
 * @param {ArtDistrict} district
 * @returns {string}
 */
export function mapArt(district) {
  const W = district.width ?? 1000, H = district.height ?? 620;
  const rand = rng(20240611);
  const [av, ...streets] = district.roads;
  const a0 = av.pts[0], a1 = av.pts[av.pts.length - 1];
  const th = Math.atan2(a1.y - a0.y, a1.x - a0.x), deg = (th * 180) / Math.PI;
  const cs = Math.cos(th), sn = Math.sin(th);
  /** world → frame aligned with the avenue @param {number} x @param {number} y */
  const toU = (x, y) => ({ u: x * cs + y * sn, v: -x * sn + y * cs });
  /** frame → world @param {number} u @param {number} v @returns {ArtPt} */
  const toW = (u, v) => ({ x: u * cs - v * sn, y: u * sn + v * cs });
  const vAv = toU(a0.x, a0.y).v;
  const r0 = district.rail.pts[0], r1 = district.rail.pts[district.rail.pts.length - 1];
  const vRail = toU(r0.x, r0.y).v;
  const railParallel = Math.abs(toU(r1.x, r1.y).v - vRail) < 1;
  const park = district.areas.find(a => a.kind === "park");
  const parkPts = park ? park.pts : [];
  const st = district.rail.station;
  const stU = toU(st.x, st.y);

  // The pond inside the park, if there is one: at the park's centroid, pulled a little to the lower left.
  let pond = null;
  if (parkPts.length) {
    const cx = parkPts.reduce((s, p) => s + p.x, 0) / parkPts.length;
    const cy = parkPts.reduce((s, p) => s + p.y, 0) / parkPts.length;
    pond = { x: cx - 18, y: cy + 22, rx: 30, ry: 16 };
  }

  /** @type {{a:ArtPt, b:ArtPt, w:number}[]} */
  const major = [];
  for (const r of district.roads)
    for (let i = 1; i < r.pts.length; i++) major.push({ a: r.pts[i - 1], b: r.pts[i], w: r.kind === "avenue" ? 11 : 5.5 });
  for (let i = 1; i < district.rail.pts.length; i++) major.push({ a: district.rail.pts[i - 1], b: district.rail.pts[i], w: 7 });

  /** Is a world point free for small things (side streets, trees)? @param {ArtPt} p @param {number} placeGap */
  const nearPlace = (p, placeGap) => district.places.some(q => Math.hypot(q.x - p.x, q.y - p.y) < placeGap);
  const inPark = (/** @type {ArtPt} */ p) => parkPts.length > 0 && inPoly(p.x, p.y, parkPts);
  const parkGap = (/** @type {ArtPt} */ p) => {
    let d = Infinity;
    for (let i = 0; i < parkPts.length; i++) d = Math.min(d, segDist(p, parkPts[i], parkPts[(i + 1) % parkPts.length]));
    return d;
  };

  // Frame extents covering the canvas.
  const corners = [toU(0, 0), toU(W, 0), toU(0, H), toU(W, H)];
  const uMin = Math.min(...corners.map(c => c.u)), uMax = Math.max(...corners.map(c => c.u));
  const vMin = Math.min(...corners.map(c => c.v)), vMax = Math.max(...corners.map(c => c.v));
  const SU = 66, SV = railParallel ? (vRail - vAv) / 2 : 37; // block size along / across the avenue
  const uStart = Math.floor(uMin / SU) * SU - 7, vStart = vAv - Math.ceil((vAv - vMin) / SV) * SV;
  const inCanvas = (/** @type {ArtPt} */ p, m = 0) => p.x > -m && p.y > -m && p.x < W + m && p.y < H + m;

  // ---- side streets: grid lines in the avenue frame, broken where they would enter the park, the railway or a marker
  /** @type {string[]} */
  const minor = [];
  /** @param {(t:number)=>ArtPt} at @param {number} t0 @param {number} t1 @param {boolean} keepRailX @param {number} [minLen] */
  const runLine = (at, t0, t1, keepRailX, minLen = 22) => {
    /** @type {ArtPt[]} */
    let run = [];
    const flush = () => {
      if (run.length > 1 && Math.hypot(run[0].x - run[run.length - 1].x, run[0].y - run[run.length - 1].y) > minLen)
        minor.push(pathD([run[0], run[run.length - 1]]));
      run = [];
    };
    for (let t = t0; t <= t1; t += 2) {
      const p = at(t);
      const pv = toU(p.x, p.y).v;
      const ok = inCanvas(p, 6) && !inPark(p) && (parkPts.length === 0 || parkGap(p) > 3) && !nearPlace(p, 15) &&
        (keepRailX || !railParallel || Math.abs(pv - vRail) > 8) && !(pond && Math.hypot((p.x - pond.x) / (pond.rx + 6), (p.y - pond.y) / (pond.ry + 6)) < 1);
      if (ok) run.push(p); else flush();
    }
    flush();
  };
  for (let v = vStart; v <= vMax; v += SV) {
    if (Math.abs(v - vAv) < 2 || (railParallel && Math.abs(v - vRail) < 2)) continue;
    // some blocks are merged (the side street between them is left out), the rest of the line is drawn in long runs
    let from = null;
    for (let u = uStart; u < uMax + SU; u += SU) {
      const keep = u < uMax && rand() > 0.22;
      if (keep && from === null) from = u;
      if (!keep && from !== null) { runLine(t => toW(t, v), from - 1, u + 1, false, 14); from = null; }
    }
  }
  let crossings = 0;
  for (let u = uStart; u <= uMax; u += SU) {
    // a level crossing of the railway every few blocks; elsewhere side streets end at the tracks
    const cross = Math.abs(u - stU.u) > 30 && (crossings++ % 4 === 1);
    runLine(t => toW(u, t), vMin, vMax, cross);
  }

  // ---- buildings and parking lots, cell by cell, in the avenue frame
  /** @type {string[]} */
  const blds = [];
  /** @type {string[]} */
  const lots = [];
  /** @type {string[]} */
  const roofs = [];
  let lotCount = 0;
  /** @param {number} u @param {number} v @param {number} w @param {number} h @param {number} placeGap */
  const fits = (u, v, w, h, placeGap) => {
    const q = [toW(u, v), toW(u + w, v), toW(u + w, v + h), toW(u, v + h)];
    const c = toW(u + w / 2, v + h / 2);
    if (!q.every(p => inCanvas(p, 4))) return false;
    if (q.some(inPark) || inPark(c)) return false;
    if (parkPts.length) for (let i = 0; i < parkPts.length; i++) if (quadSegDist(q, parkPts[i], parkPts[(i + 1) % parkPts.length]) < 4) return false;
    for (const s of major) if (quadSegDist(q, s.a, s.b) < s.w + 2.5) return false;
    for (const pl of district.places) {
      if (inPoly(pl.x, pl.y, q)) return false;
      for (let i = 0; i < 4; i++) if (segDist(pl, q[i], q[(i + 1) % 4]) < placeGap) return false;
    }
    if (pond && Math.hypot((c.x - pond.x) / (pond.rx + 20), (c.y - pond.y) / (pond.ry + 20)) < 1) return false;
    if (Math.hypot(c.x - st.x, c.y - st.y) < 34) return false;
    return true;
  };
  for (let u = uStart; u < uMax; u += SU) {
    for (let v = vStart; v < vMax; v += SV) {
      const cu = u + 4.5, cv = v + 4.5, cw = SU - 9, ch = SV - 9;
      if (lotCount < 6 && rand() < 0.05 && fits(cu, cv, cw, ch, 18)) {
        lotCount++;
        lots.push('<rect x="' + f(cu) + '" y="' + f(cv) + '" width="' + f(cw) + '" height="' + f(ch) + '" rx="1.5"/>');
        lots.push('<path class="ma-stall" d="M' + f(cu + 3) + " " + f(cv + 6) + "H" + f(cu + cw - 3) + "M" + f(cu + 3) + " " + f(cv + ch - 6) + "H" + f(cu + cw - 3) + '"/>');
        continue;
      }
      const rows = ch > 22 && rand() < 0.75 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        const rh = rows === 2 ? ch / 2 : ch;
        let x = cu;
        while (x < cu + cw - 6) {
          let w = 9 + rand() * 16;
          if (cu + cw - (x + w) < 8) w = cu + cw - x;
          const ins = 0.8 + rand() * 1.6;
          const depth = rh - ins * 2 - (rand() < 0.35 ? rand() * rh * 0.35 : 0);
          const by = rows === 2 && r === 1 ? cv + ch - ins - depth : cv + r * rh + ins;
          if (w - ins * 2 > 4 && depth > 4 && fits(x + ins, by, w - ins * 2, depth, 17))
          {
            const bx = Math.round(x + ins), byr = Math.round(by), bw = Math.round(w - ins * 2), bh = Math.round(depth);
            blds.push("M" + bx + " " + byr + "h" + bw + "v" + bh + "h" + -bw + "z");
            // a rooftop unit (lift room, vent) on some of the larger roofs
            if (bw > 10 && bh > 9 && rand() < 0.45) {
              const uw = 2 + Math.round(rand() * 3), uh = 2 + Math.round(rand() * 2);
              roofs.push("M" + (bx + 2 + Math.round(rand() * (bw - uw - 4))) + " " + (byr + 2 + Math.round(rand() * (bh - uh - 4))) + "h" + uw + "v" + uh + "h" + -uw + "z");
            }
          }
          x += w;
        }
      }
    }
  }

  // ---- park: trees, paths, pond
  /** @type {string[]} */
  const trees = [];
  /** @type {string[]} */
  const parkPaths = [];
  if (parkPts.length) {
    const xs = parkPts.map(p => p.x), ys = parkPts.map(p => p.y);
    const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
    for (let i = 0; i < 900 && trees.length < 230; i++) {
      const p = { x: bx0 + rand() * (bx1 - bx0), y: by0 + rand() * (by1 - by0) };
      if (!inPark(p) || parkGap(p) < 4 || nearPlace(p, 14)) continue;
      if (pond && Math.hypot((p.x - pond.x) / (pond.rx + 5), (p.y - pond.y) / (pond.ry + 5)) < 1) continue;
      // a clearing on the hill
      if (Math.hypot(p.x - (bx0 + bx1) / 2 + 30, p.y - by0 - 75) < 22) continue;
      const r = 2.2 + rand() * 2.6;
      trees.push('<circle class="' + (rand() < 0.4 ? "ma-tree2" : "ma-tree") + '" cx="' + f(p.x) + '" cy="' + f(p.y) + '" r="' + f(r) + '"/>');
    }
    if (pond) {
      const p = pond;
      parkPaths.push("M" + f(bx0 + 4) + " " + f(by0 + 70) + "Q" + f(p.x - 10) + " " + f(p.y - 60) + " " + f(p.x + p.rx + 8) + " " + f(p.y - 8) +
        "T" + f(bx1 - 12) + " " + f(by1 - 110));
      parkPaths.push("M" + f(p.x - p.rx - 8) + " " + f(p.y + 4) + "Q" + f(p.x - 20) + " " + f(p.y + 50) + " " + f(p.x + 40) + " " + f(by1 - 30));
      parkPaths.push("M" + f(p.x + 10) + " " + f(by0 + 22) + "Q" + f(p.x - 15) + " " + f(p.y - 45) + " " + f(p.x) + " " + f(p.y - p.ry - 6));
    }
  }

  // ---- roads
  const roadPaths = district.roads.map(r => ({ d: pathD(r.pts), avenue: r.kind === "avenue" }));
  const caseW = (/** @type {boolean} */ a) => (a ? 24 : 12.5);
  const fillW = (/** @type {boolean} */ a) => (a ? 20 : 9);
  const s = [];
  s.push('<g class="mart" aria-hidden="true">');
  s.push("<defs>" +
    '<linearGradient id="maParkG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#113027"/><stop offset="1" stop-color="#0c241e"/></linearGradient>' +
    '<radialGradient id="maWaterG" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#11305a"/><stop offset="1" stop-color="#0b1f3a"/></radialGradient>' +
    '<radialGradient id="maVigG" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#070d1f" stop-opacity="0"/><stop offset="1" stop-color="#070d1f" stop-opacity=".7"/></radialGradient>' +
    '<pattern id="maGridP" width="50" height="50" patternUnits="userSpaceOnUse"><path class="ma-grid" d="M50 0H0V50"/></pattern>' +
    "</defs>");
  s.push('<rect class="ma-ground" x="0" y="0" width="' + W + '" height="' + H + '"/>');
  s.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#maGridP)"/>');
  if (parkPts.length) s.push('<path class="ma-park" d="' + pathD(parkPts) + 'Z"/>');
  if (parkPaths.length) s.push('<path class="ma-path" d="' + parkPaths.join("") + '"/>');
  if (pond) {
    s.push('<ellipse class="ma-water" cx="' + f(pond.x) + '" cy="' + f(pond.y) + '" rx="' + pond.rx + '" ry="' + pond.ry + '" transform="rotate(-12 ' + f(pond.x) + " " + f(pond.y) + ')"/>');
    s.push('<path class="ma-ripple" d="M' + f(pond.x - 14) + " " + f(pond.y - 3) + "q7 -3 14 0M" + f(pond.x + 2) + " " + f(pond.y + 5) + 'q6 -2.5 12 0"/>');
  }
  const R = '<g transform="rotate(' + (Math.round(deg * 1000) / 1000) + ')">';
  if (lots.length) s.push(R + '<g class="ma-lot">' + lots.join("") + "</g></g>");
  // casings, then fills, so crossings merge like on a real map
  s.push('<path class="ma-case" stroke-width="6.5" d="' + minor.join("") + '"/>');
  s.push('<path class="ma-case" stroke-width="' + caseW(false) + '" d="' + roadPaths.filter(r => !r.avenue).map(r => r.d).join("") + '"/>');
  s.push('<path class="ma-case" stroke-width="' + caseW(true) + '" d="' + roadPaths.filter(r => r.avenue).map(r => r.d).join("") + '"/>');
  s.push('<path class="ma-minor" stroke-width="4" d="' + minor.join("") + '"/>');
  s.push('<path class="ma-road" stroke-width="' + fillW(false) + '" d="' + roadPaths.filter(r => !r.avenue).map(r => r.d).join("") + '"/>');
  s.push('<path class="ma-road ma-avenue" stroke-width="' + fillW(true) + '" d="' + roadPaths.filter(r => r.avenue).map(r => r.d).join("") + '"/>');
  s.push('<path class="ma-centre" d="' + roadPaths.filter(r => !r.avenue).map(r => r.d).join("") + '"/>');
  // the avenue: two traffic lanes each way and the tram tracks in the middle
  const avD = (/** @type {number} */ off) => pathD(av.pts.map(p => ({ x: p.x - sn * off, y: p.y + cs * off })));
  s.push('<path class="ma-lane" d="' + avD(-6) + avD(6) + '"/>');
  s.push('<path class="ma-tramsl" d="' + avD(0) + '"/>');
  s.push('<path class="ma-tram" d="' + avD(-1.4) + avD(1.4) + '"/>');
  // railway: bed, sleepers, two rails, platform and shelter at the station
  const railD = pathD(district.rail.pts);
  const rlD = (/** @type {number} */ off) => pathD(district.rail.pts.map(p => ({ x: p.x - sn * off, y: p.y + cs * off })));
  s.push('<path class="ma-railbed" d="' + railD + '"/>');
  s.push('<path class="ma-sleeper" d="' + railD + '"/>');
  s.push('<path class="ma-rail" d="' + rlD(-2) + rlD(2) + '"/>');
  s.push('<path class="ma-raildash" d="' + railD + '"/>');
  s.push(R + '<rect class="ma-platform" x="' + f(stU.u - 34) + '" y="' + f(vRail - 13.5) + '" width="68" height="7" rx="1.5"/>' +
    '<rect class="ma-platform" x="' + f(stU.u - 34) + '" y="' + f(vRail + 6.5) + '" width="68" height="7" rx="1.5"/>' +
    '<rect class="ma-canopy" x="' + f(stU.u - 16) + '" y="' + f(vRail - 12.5) + '" width="32" height="3"/>' +
    '<rect class="ma-canopy" x="' + f(stU.u - 16) + '" y="' + f(vRail + 9.5) + '" width="32" height="3"/></g>');
  // buildings: soft offset shadow, then roofs with a lighter edge and a few rooftop units
  s.push("<defs>" + R.replace("<g ", '<g id="maBlds" ') + '<path d="' + blds.join("") + '"/></g></defs>');
  s.push('<use href="#maBlds" class="ma-bsh" transform="translate(2.2 3)"/>');
  s.push('<use href="#maBlds" class="ma-bld"/>');
  s.push(R + '<path class="ma-roofunit" d="' + roofs.join("") + '"/></g>');
  s.push("<g>" + trees.join("") + "</g>");
  // a few generic labels (no real names)
  const avLabelU = toU(a0.x, a0.y).u + 135;
  s.push(R + '<text class="ma-label" x="' + f(avLabelU) + '" y="' + f(vAv + 3.6) + '" text-anchor="middle">aleja główna</text>' +
    '<text class="ma-label ma-label-rail" x="' + f(toU(r0.x, r0.y).u + 700) + '" y="' + f(vRail - 10) + '" text-anchor="middle">' + escapeXml(district.rail.label) + "</text></g>");
  if (parkPts.length) {
    const xs = parkPts.map(p => p.x), ys = parkPts.map(p => p.y);
    s.push('<text class="ma-label ma-label-park" x="' + f((Math.min(...xs) + Math.max(...xs)) / 2 - 30) + '" y="' + f(Math.min(...ys) + 80) + '" text-anchor="middle">park</text>');
  }
  s.push('<rect class="ma-vig" x="0" y="0" width="' + W + '" height="' + H + '"/>');
  s.push("</g>");
  return s.join("");
}

/** @param {string} t */
function escapeXml(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
