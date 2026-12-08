// CGM metrics as pure functions, for research exports. No dependencies.
// Definitions are versioned data with their sources (docs/badania/wytyczne.md);
// this module reports numbers, it does not judge whether a child meets a target.
//
// Choices made here (not taken from the guidelines, documented so a study protocol can override them):
// - percentages are shares of valid readings in the period, not of wall-clock time;
// - readings with the same timestamp are counted once (the first one wins), and reported as duplicates;
// - SD is the population SD of the readings;
// - mmol/L readings are classified with the mmol/L thresholds from the source, never by converting to mg/dL
//   first (3.9 mmol/L × 18.0182 = 70.27 mg/dL would cross a boundary that the source draws at 3.9).

export const DEFINITIONS = deepFreeze({
  id: "attd-2019+ispad-2022/v1",
  sources: [
    "Battelino T i wsp. Diabetes Care 2019;42(8):1593-1603, doi:10.2337/dci19-0028 (zakresy, 14 dni)",
    "ISPAD 2022, cele CGM <25 r.ż., PMC10107615 (progi w mmol/l)",
    "Bergenstal RM i wsp. Diabetes Care 2018;41(11):2275-2280, doi:10.2337/dc18-1581 (GMI)",
  ],
  // Range boundaries. In range is low ≤ g ≤ high; below is g < low; very low is g < veryLow;
  // above is g > high; very high is g > veryHigh. Tight range is low ≤ g ≤ tightHigh.
  thresholds: {
    "mg/dL": { veryLow: 54, low: 70, tightHigh: 140, high: 180, veryHigh: 250 },
    "mmol/L": { veryLow: 3.0, low: 3.9, tightHigh: 7.8, high: 10.0, veryHigh: 13.9 },
  },
  sufficiency: { minDays: 14, minActivePercent: 70 },
  gmi: { intercept: 3.31, slopePerMgdl: 0.02392 },
  mgdlPerMmol: 18.0182,
});

const DAY = 86400000;

/** @typedef {{t:number, value:number}} Reading  t in ms since epoch, value in the unit of the series */
/** @typedef {"mg/dL"|"mmol/L"} GlucoseUnit */
/** @typedef {{veryLow:number, low:number, tightHigh:number, high:number, veryHigh:number}} Thresholds */
/**
 * @typedef {object} CgmDefinitions  the shape of DEFINITIONS; a study protocol may pass its own
 * @property {string} id
 * @property {readonly string[]} sources
 * @property {Readonly<Record<GlucoseUnit, Readonly<Thresholds>>>} thresholds
 * @property {Readonly<{minDays:number, minActivePercent:number}>} sufficiency
 * @property {Readonly<{intercept:number, slopePerMgdl:number}>} gmi
 * @property {number} mgdlPerMmol
 */

/**
 * @param {Reading[]} readings  t in ms since epoch, value in `unit`
 * @param {{start:number, end:number, unit?:GlucoseUnit, intervalMin?:number, definitions?:CgmDefinitions}} opts
 *   period is [start, end); intervalMin is the sensor's sampling interval (5 or 15 min, depending on the device)
 */
export function cgmMetrics(readings, opts) {
  const { start, end, unit = "mg/dL", intervalMin = 5, definitions = DEFINITIONS } = opts || /** @type {typeof opts} */ ({});
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Error("cgmMetrics: needs start < end (ms)");
  if (!Number.isFinite(intervalMin) || intervalMin <= 0) throw new Error("cgmMetrics: intervalMin must be > 0");
  const th = definitions.thresholds[unit];
  if (!th) throw new Error("cgmMetrics: unknown unit " + unit);
  if (!Array.isArray(readings)) throw new Error("cgmMetrics: readings must be an array");

  /** @type {Set<number>} */
  const seen = new Set();
  let duplicates = 0, outside = 0;
  /** @type {number[]} */
  const values = [];
  for (const r of readings) {
    if (!r || !Number.isFinite(r.t) || !Number.isFinite(r.value) || r.value <= 0) throw new Error("cgmMetrics: invalid reading " + JSON.stringify(r));
    if (r.t < start || r.t >= end) { outside++; continue; }
    if (seen.has(r.t)) { duplicates++; continue; }
    seen.add(r.t);
    values.push(r.value);
  }

  const n = values.length;
  const intervalMs = Math.round(intervalMin * 60000); // whole ms, so 0.4 s / 60000 does not drift below one interval
  const expected = Math.floor((end - start) / intervalMs);
  const days = (end - start) / DAY;
  const activePercent = expected > 0 ? Math.min(100, (n / expected) * 100) : 0;
  const { minDays, minActivePercent } = definitions.sufficiency;
  /** @type {string[]} */
  const reasons = [];
  if (days < minDays) reasons.push(`okres ${pl(round(days, 1))} dni < ${minDays} dni`);
  if (activePercent < minActivePercent) reasons.push(`aktywność sensora ${pl(round(activePercent, 1))}% < ${minActivePercent}%`);

  const base = {
    definitions: definitions.id, unit, start, end, readings: n, expectedReadings: expected, duplicates, outsidePeriod: outside,
    days, activePercent, sufficient: reasons.length === 0, insufficientBecause: reasons,
  };
  if (n === 0) return { ...base, mean: null, sd: null, cvPercent: null, gmiPercent: null, percent: null };

  const c = { veryLow: 0, low: 0, inRange: 0, tight: 0, high: 0, veryHigh: 0 };
  let sum = 0;
  for (const g of values) {
    sum += g;
    if (g < th.veryLow) c.veryLow++;
    else if (g < th.low) c.low++;
    else if (g <= th.high) { c.inRange++; if (g <= th.tightHigh) c.tight++; }
    else if (g <= th.veryHigh) c.high++;
    else c.veryHigh++;
  }
  const mean = sum / n;
  const sd = Math.sqrt(values.reduce((a, g) => a + (g - mean) ** 2, 0) / n);
  const meanMgdl = unit === "mg/dL" ? mean : mean * definitions.mgdlPerMmol;
  /** @param {keyof typeof c} k */
  const pct = k => (c[k] / n) * 100;
  return {
    ...base,
    mean, sd, cvPercent: (sd / mean) * 100,
    gmiPercent: definitions.gmi.intercept + definitions.gmi.slopePerMgdl * meanMgdl,
    percent: {
      // Level 2 and level 1 bands are disjoint; "below" and "above" are their sums.
      veryLow: pct("veryLow"), low: pct("low"), below: pct("veryLow") + pct("low"),
      inRange: pct("inRange"), tightRange: pct("tight"),
      high: pct("high"), veryHigh: pct("veryHigh"), above: pct("high") + pct("veryHigh"),
    },
  };
}

/** @template {object} T @param {T} o @returns {Readonly<T>} */
function deepFreeze(o) { for (const v of Object.values(o)) if (v && typeof v === "object") deepFreeze(v); return Object.freeze(o); }
/**
 * Ambulatory glucose profile: percentiles 5/25/50/75/95 of all readings that fall in each time-of-day bin.
 * Time of day is taken in UTC, shifted by a fixed `offsetMin`, or read in an IANA `timeZone` such as "Europe/Warsaw",
 * which follows daylight saving time: on the night the clocks go back, the repeated hour adds a second hour of readings
 * to its bins; on the night they go forward, the skipped hour gets none. Percentiles use linear interpolation
 * between closest ranks (Hyndman–Fan type 7). No smoothing across bins; a bin with fewer than `minPerBin` readings is null.
 * @param {Reading[]} readings
 * @param {{binMin?:number, offsetMin?:number, minPerBin?:number, timeZone?:string|null}} [options]
 */
export function agpProfile(readings, { binMin = 15, offsetMin = 0, minPerBin = 5, timeZone = null } = {}) {
  if (!Number.isInteger(binMin) || binMin <= 0 || 1440 % binMin) throw new Error("agpProfile: binMin must divide 1440");
  if (timeZone != null && offsetMin !== 0) throw new Error("agpProfile: give timeZone or offsetMin, not both");
  /** @type {(t: number) => number} */
  const minuteOfDay = timeZone == null ? t => ((Math.floor(t / 60000) + offsetMin) % 1440 + 1440) % 1440 : zoneMinute(timeZone);
  const bins = Array.from({ length: 1440 / binMin }, () => /** @type {number[]} */ ([]));
  for (const r of readings) {
    if (!r || !Number.isFinite(r.t) || !Number.isFinite(r.value)) throw new Error("agpProfile: invalid reading " + JSON.stringify(r));
    const minute = minuteOfDay(r.t);
    bins[Math.floor(minute / binMin)].push(r.value);
  }
  return bins.map((v, i) => {
    if (v.length < minPerBin) return { minute: i * binMin, n: v.length, p5: null, p25: null, p50: null, p75: null, p95: null };
    v.sort((a, b) => a - b);
    /** @param {number} p */
    const q = p => { const h = (v.length - 1) * p, lo = Math.floor(h); return v[lo] + (h - lo) * ((v[Math.min(lo + 1, v.length - 1)]) - v[lo]); };
    return { minute: i * binMin, n: v.length, p5: q(0.05), p25: q(0.25), p50: q(0.5), p75: q(0.75), p95: q(0.95) };
  });
}

// Local minute of the day in an IANA time zone. The UTC offset is looked up once per quarter hour:
// real time zones change their offset only at whole or half hours (and quarter hours), never in between.
/** @param {string} timeZone @returns {(t: number) => number} */
function zoneMinute(timeZone) {
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }); // throws on an unknown zone
  /** @type {Map<number, number>} */
  const offsets = new Map();
  /** @param {number} t */
  const utcMinute = t => (Math.floor(t / 60000) % 1440 + 1440) % 1440;
  return t => {
    const q = Math.floor(t / 900000);
    let off = offsets.get(q);
    if (off === undefined) {
      const parts = fmt.formatToParts(q * 900000), get = (/** @type {string} */ type) => Number(/** @type {Intl.DateTimeFormatPart} */ (parts.find(p => p.type === type)).value);
      off = ((get("hour") * 60 + get("minute") - utcMinute(q * 900000)) % 1440 + 1440) % 1440;
      offsets.set(q, off);
    }
    return (utcMinute(t) + off) % 1440;
  };
}

// Reasons are Polish text, so decimals use a comma.
/** @param {number} x */
function pl(x) { return String(x).replace(".", ","); }
/** @param {number} x @param {number} d */
function round(x, d) { const f = 10 ** d; return Math.round(x * f) / f; }
