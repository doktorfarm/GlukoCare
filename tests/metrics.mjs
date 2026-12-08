// Tests for lib/cgm-metrics.mjs on synthetic readings only.
import { cgmMetrics, DEFINITIONS, agpProfile } from "../lib/cgm-metrics.mjs";
import { SYNTHETIC_PROFILES, SYNTHETIC_START, SYNTHETIC_DAYS, syntheticReadings } from "../lib/synthetic-cgm.mjs";

const MIN = 60000, DAY = 86400000, T0 = Date.UTC(2026, 0, 1);
let failures = 0;
function check(name, fn) {
  try { fn(); console.log("PASS: " + name); }
  catch (e) { failures++; console.log("FAIL: " + name + "\n  " + e.message); }
}
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg}: expected ${b}, got ${a}`); }
function near(a, b, msg, eps = 1e-9) { if (Math.abs(a - b) > eps) throw new Error(`${msg}: expected ${b}, got ${a}`); }
const series = (vals, step = 5) => vals.map((value, i) => ({ t: T0 + i * step * MIN, value }));
const short = { start: T0, end: T0 + DAY };

check("range boundaries in mg/dL: 54, 70, 140, 180, 250 fall on the documented side", () => {
  const vals = [53, 54, 69, 70, 140, 141, 180, 181, 250, 251];
  const m = cgmMetrics(series(vals), short);
  const p = m.percent;
  near(p.veryLow, 10, "veryLow (53)");
  near(p.low, 20, "low (54, 69)");
  near(p.inRange, 40, "inRange (70, 140, 141, 180)");
  near(p.tightRange, 20, "tight (70, 140)");
  near(p.high, 20, "high (181, 250)");
  near(p.veryHigh, 10, "veryHigh (251)");
  near(p.below + p.inRange + p.above, 100, "bands sum to 100");
});

check("mmol/L uses mmol/L thresholds: 3.9 and 10.0 are in range, 3.0 is level 1, 13.9 is level 1", () => {
  const m = cgmMetrics(series([2.9, 3.0, 3.8, 3.9, 7.8, 7.9, 10.0, 10.1, 13.9, 14.0]), { ...short, unit: "mmol/L" });
  const p = m.percent;
  near(p.veryLow, 10, "veryLow (2.9)");
  near(p.low, 20, "low (3.0, 3.8)");
  near(p.inRange, 40, "inRange (3.9, 7.8, 7.9, 10.0)");
  near(p.tightRange, 20, "tight (3.9, 7.8)");
  near(p.high, 20, "high (10.1, 13.9)");
  near(p.veryHigh, 10, "veryHigh (14.0)");
});

check("mean, population SD, CV and GMI", () => {
  const m = cgmMetrics(series([100, 200, 100, 200]), short);
  near(m.mean, 150, "mean");
  near(m.sd, 50, "population SD");
  near(m.cvPercent, 100 / 3, "CV");
  near(m.gmiPercent, 3.31 + 0.02392 * 150, "GMI from mg/dL");
  const mm = cgmMetrics(series([150 / DEFINITIONS.mgdlPerMmol]), { ...short, unit: "mmol/L" });
  near(mm.gmiPercent, 3.31 + 0.02392 * 150, "GMI from mmol/L", 1e-9);
});

check("data sufficiency: 14 days and ≥70% of expected readings", () => {
  const start = T0, end = T0 + 14 * DAY, expected = 14 * 288;
  const full = Array.from({ length: expected }, (_, i) => ({ t: start + i * 5 * MIN, value: 120 }));
  const m = cgmMetrics(full, { start, end });
  eq(m.expectedReadings, expected, "expected readings at 5 min");
  near(m.activePercent, 100, "active");
  eq(m.sufficient, true, "sufficient with full data");

  const at70 = full.slice(0, Math.ceil(expected * 0.7));
  eq(cgmMetrics(at70, { start, end }).sufficient, true, "exactly 70% is sufficient");
  const under = full.slice(0, Math.ceil(expected * 0.7) - 1);
  const mu = cgmMetrics(under, { start, end });
  eq(mu.sufficient, false, "just under 70% is not sufficient");
  if (!mu.insufficientBecause.some(r => r.includes("aktywność sensora"))) throw new Error("reason names sensor activity");
  if (!mu.insufficientBecause.includes("aktywność sensora 70% < 70%") && !mu.insufficientBecause.some(r => /^aktywność sensora \d+,\d% < 70%$/.test(r))) throw new Error("reason uses a decimal comma: " + mu.insufficientBecause);

  // 6-minute sampling gives 3360 expected readings in 14 days, so 2352 readings is exactly 70%.
  const six = Array.from({ length: 2352 }, (_, i) => ({ t: start + i * 6 * MIN, value: 120 }));
  const m70 = cgmMetrics(six, { start, end, intervalMin: 6 });
  near(m70.activePercent, 70, "exactly 70% active", 1e-9);
  eq(m70.sufficient, true, "exactly 70.0% meets the ≥70% rule");
  eq(cgmMetrics(six.slice(1), { start, end, intervalMin: 6 }).sufficient, false, "one reading fewer does not");

  const m13 = cgmMetrics(full.slice(0, 13 * 288), { start, end: T0 + 13 * DAY });
  eq(m13.sufficient, false, "13 days is not sufficient");
  if (!m13.insufficientBecause.some(r => r.includes("dni"))) throw new Error("reason names the period");
});

check("sub-minute intervals (the demo samples every 0.4 s) count expected readings exactly", () => {
  const m = cgmMetrics(series([100, 100, 100], 400 / 60000), { start: T0, end: T0 + 1200, intervalMin: 400 / 60000 });
  eq(m.expectedReadings, 3, "expected");
  near(m.activePercent, 100, "active");
  eq(m.start, T0, "period start echoed"); eq(m.end, T0 + 1200, "period end echoed");
});

check("15-minute sensors: expected readings follow intervalMin", () => {
  const m = cgmMetrics(series([120, 120, 120, 120], 15), { start: T0, end: T0 + 60 * MIN, intervalMin: 15 });
  eq(m.expectedReadings, 4, "expected");
  near(m.activePercent, 100, "active");
});

check("gaps lower activity but not the band percentages; duplicates and out-of-period readings are not counted", () => {
  const r = series([60, 120, 120, 200]);
  const withDup = [...r, { t: r[1].t, value: 300 }, { t: T0 - MIN, value: 40 }, { t: T0 + DAY, value: 40 }];
  const m = cgmMetrics(withDup, short);
  eq(m.readings, 4, "valid readings");
  eq(m.duplicates, 1, "duplicates");
  eq(m.outsidePeriod, 2, "outside [start, end)");
  near(m.percent.inRange, 50, "inRange from valid readings only");
  near(m.activePercent, (4 / 288) * 100, "activity reflects the gap");
  eq(m.sufficient, false, "one day with gaps is insufficient");
});

check("no readings: counts and reasons, no invented metrics", () => {
  const m = cgmMetrics([], short);
  eq(m.readings, 0, "readings");
  eq(m.mean, null, "mean");
  eq(m.percent, null, "percent");
  eq(m.sufficient, false, "sufficient");
});

check("invalid input fails loudly", () => {
  const bad = [
    () => cgmMetrics([{ t: T0, value: NaN }], short),
    () => cgmMetrics([{ t: T0, value: -5 }], short),
    () => cgmMetrics([{ value: 100 }], short),
    () => cgmMetrics([], { start: T0, end: T0 }),
    () => cgmMetrics([], { ...short, unit: "mg/dl" }),
    () => cgmMetrics([], { ...short, intervalMin: 0 }),
  ];
  bad.forEach((f, i) => { let threw = false; try { f(); } catch { threw = true; } if (!threw) throw new Error("case " + i + " did not throw"); });
});

check("definitions are versioned, cite sources and cannot be changed at runtime", () => {
  if (!DEFINITIONS.id || DEFINITIONS.sources.length < 3) throw new Error("id and sources");
  eq(cgmMetrics([], short).definitions, DEFINITIONS.id, "result carries the definitions id");
  eq(Object.isFrozen(DEFINITIONS), true, "frozen");
  eq(Object.isFrozen(DEFINITIONS.thresholds["mg/dL"]), true, "thresholds frozen too");
});

check("synthetic 14-day cohort: deterministic, sensor-like values, gaps where declared", () => {
  eq(SYNTHETIC_DAYS, 14, "days");
  for (const p of SYNTHETIC_PROFILES) {
    const a = syntheticReadings(p), b = syntheticReadings(p);
    eq(JSON.stringify(a), JSON.stringify(b), p.id + " same seed, same data");
    if (!a.every(r => Number.isInteger(r.value) && r.value >= 40 && r.value <= 400)) throw new Error(p.id + " values are integers in 40–400");
    if (!a.every((r, i) => i === 0 || r.t > a[i - 1].t)) throw new Error(p.id + " timestamps strictly increase");
    if (!a.every(r => (r.t - SYNTHETIC_START) % (5 * MIN) === 0 && r.t < SYNTHETIC_START + 14 * DAY)) throw new Error(p.id + " 5-minute grid inside 14 days");
    for (const [fromHour, hours] of p.gaps) {
      const inGap = a.filter(r => r.t >= SYNTHETIC_START + fromHour * 3600000 && r.t < SYNTHETIC_START + (fromHour + hours) * 3600000);
      eq(inGap.length, 0, p.id + " no readings in declared gap at hour " + fromHour);
    }
  }
  const other = syntheticReadings({ ...SYNTHETIC_PROFILES[0], seed: 999 });
  if (JSON.stringify(other) === JSON.stringify(syntheticReadings(SYNTHETIC_PROFILES[0]))) throw new Error("a different seed gives different data");
});

check("synthetic cohort shows distinct, sufficient and insufficient cases", () => {
  const start = SYNTHETIC_START, end = start + 14 * DAY;
  const m = Object.fromEntries(SYNTHETIC_PROFILES.map(p => [p.id, cgmMetrics(syntheticReadings(p), { start, end })]));
  for (const id of ["SYN-01", "SYN-02", "SYN-03"]) eq(m[id].sufficient, true, id + " sufficient");
  eq(m["SYN-04"].sufficient, false, "SYN-04 insufficient");
  if (!m["SYN-04"].insufficientBecause.every(r => r.includes("aktywność sensora"))) throw new Error("SYN-04 fails on sensor activity only");
  const below = id => m[id].percent.below, above = id => m[id].percent.above;
  if (!(below("SYN-02") > below("SYN-01") && below("SYN-02") > below("SYN-03"))) throw new Error("SYN-02 has the most time below range");
  if (!(above("SYN-03") > above("SYN-01") && above("SYN-03") > above("SYN-02"))) throw new Error("SYN-03 has the most time above range");
  if (!(m["SYN-02"].percent.veryLow > 1)) throw new Error("SYN-02 includes level 2 lows");
});

check("AGP: time-of-day bins, type-7 percentiles, sparse bins are null", () => {
  // Day k at 08:05 has value 100+k for k=0..10 (11 readings in the 08:00 bin); one reading at 09:00 only.
  const r = Array.from({ length: 11 }, (_, k) => ({ t: T0 + k * DAY + (8 * 60 + 5) * MIN, value: 100 + k }));
  r.push({ t: T0 + 9 * 60 * MIN, value: 300 });
  const agp = agpProfile(r);
  eq(agp.length, 96, "96 bins of 15 min");
  const b = agp[32];
  eq(b.minute, 480, "bin 32 starts at 08:00"); eq(b.n, 11, "readings in bin");
  near(b.p50, 105, "median"); near(b.p25, 102.5, "p25"); near(b.p75, 107.5, "p75"); near(b.p5, 100.5, "p5"); near(b.p95, 109.5, "p95");
  eq(agp[36].n, 1, "09:00 bin has one reading"); eq(agp[36].p50, null, "too few readings → null, not a number");
  eq(agp[0].n, 0, "empty bin");
  const shifted = agpProfile(r, { offsetMin: 60 });
  eq(shifted[36].n, 11, "offset 60 min moves 08:05 UTC into the 09:00 bin");
  let threw = false; try { agpProfile(r, { binMin: 7 }); } catch { threw = true; }
  eq(threw, true, "bin size must divide the day");
});

check("AGP in a time zone with daylight saving time (Europe/Warsaw)", () => {
  const at = iso => Date.parse(iso);
  const one = (t, opts) => agpProfile([{ t, value: 100 }], { minPerBin: 1, ...opts }).findIndex(b => b.n === 1);
  // Winter (CET, UTC+1) and summer (CEST, UTC+2): the same 07:00 UTC is 08:00 and 09:00 on the clock.
  eq(one(at("2026-01-05T07:00:00Z"), { timeZone: "Europe/Warsaw" }), 32, "07:00 UTC in January is 08:00 in Warsaw");
  eq(one(at("2026-07-05T07:00:00Z"), { timeZone: "Europe/Warsaw" }), 36, "07:00 UTC in July is 09:00 in Warsaw");
  eq(one(at("2026-07-05T07:00:00Z"), { timeZone: "UTC" }), 28, "UTC zone equals no shift");
  eq(one(at("2026-01-05T23:30:00Z"), { timeZone: "Europe/Warsaw" }), 2, "23:30 UTC in January is 00:30 the next day, not 24:30");
  eq(one(at("2026-07-05T07:00:00Z"), { offsetMin: 60 }), 32, "a fixed offset ignores summer time");
  // Spring forward, 29 March 2026 at 01:00 UTC: 00:59 UTC is 01:59 CET, 01:00 UTC is 03:00 CEST; 02:00–03:00 gets nothing that night.
  eq(one(at("2026-03-29T00:59:00Z"), { timeZone: "Europe/Warsaw" }), 7, "01:59 just before the change");
  eq(one(at("2026-03-29T01:00:00Z"), { timeZone: "Europe/Warsaw" }), 12, "03:00 right after the change");
  const night = Array.from({ length: 12 * 3 }, (_, i) => ({ t: at("2026-03-29T00:00:00Z") + i * 5 * 60000, value: 100 })); // 00:00–02:55 UTC
  const spring = agpProfile(night, { minPerBin: 1, timeZone: "Europe/Warsaw" });
  eq([8, 9, 10, 11].map(i => spring[i].n).join(), "0,0,0,0", "no readings in the skipped hour 02:00–03:00");
  // Fall back, 25 October 2026 at 01:00 UTC: 00:00–00:59 UTC (CEST) and 01:00–01:59 UTC (CET) are both 02:00–02:59 on the clock.
  const fall = agpProfile(Array.from({ length: 24 }, (_, i) => ({ t: at("2026-10-25T00:00:00Z") + i * 5 * 60000, value: 100 })), { minPerBin: 1, timeZone: "Europe/Warsaw" });
  eq([8, 9, 10, 11].map(i => fall[i].n).join(), "6,6,6,6", "the repeated hour fills 02:00–03:00 twice");
  eq(fall.reduce((a, b) => a + b.n, 0), 24, "no reading is lost or counted twice");
  let threw = false; try { agpProfile([], { timeZone: "Europe/Warsaw", offsetMin: 60 }); } catch { threw = true; }
  eq(threw, true, "timeZone and offsetMin together are refused");
  threw = false; try { agpProfile([{ t: 0, value: 100 }], { timeZone: "Mars/Olympus" }); } catch { threw = true; }
  eq(threw, true, "unknown time zone is refused");
});

check("AGP of the synthetic cohort: ordered percentiles, meals visible in the median", () => {
  for (const p of SYNTHETIC_PROFILES) {
    const agp = agpProfile(syntheticReadings(p));
    for (const b of agp) if (b.p50 != null && !(b.p5 <= b.p25 && b.p25 <= b.p50 && b.p50 <= b.p75 && b.p75 <= b.p95)) throw new Error(p.id + " percentiles out of order at " + b.minute);
    const at = m => agp[m / 15].p50;
    if (!(at(8 * 60 + 30) > at(5 * 60))) throw new Error(p.id + " breakfast peak above early morning");
  }
});

if (failures) { console.log(failures + " metrics test(s) failed"); process.exit(1); }
