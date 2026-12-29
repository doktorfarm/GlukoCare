// @ts-check
// The patient's own controls in the manual demo run (2026-12-23: "nic nie da się tam zmieniać"): the fictional patient
// picks which way the fictional reading goes before the start and may change it while the run lasts. The server keeps
// the choices as a short log and builds the readings from it, so every view (patient, A, B, dyżur) sees the same
// numbers. Nothing here is a clinical rule: the steps, the length of the run and the three samples before an alert are
// demo parameters. The alert threshold is the low threshold the demo already uses (lib/cgm-metrics.mjs, 70 mg/dL).
// No advice on food or medicine is given or implied: the controls only say which way the fictional reading goes.

/** @typedef {"fall_fast"|"fall_slow"|"steady"|"rise"} Trend */
/** @typedef {{trend: Trend, at: number}} TrendStep  at = index of the last sample before the change */

/** Steps per sample (mg/dL) and where the fictional reading stops moving. Demo parameters. */
export const TRENDS = /** @type {const} */ ({
  fall_fast: { label: "Spada szybko", arrow: "↓↓", step: -4, floor: 54 },
  fall_slow: { label: "Spada powoli", arrow: "↘", step: -2, floor: 58 },
  steady: { label: "Stabilnie", arrow: "→", step: 0, floor: 0 },
  rise: { label: "Rośnie", arrow: "↗", step: 6, floor: 0, ceil: 240 }
});
/** Samples in a run the patient steers (one every 0.4 s in the demo, so 16 s). Demo parameter. */
export const TREND_SAMPLES = 40;
/** Samples below the low threshold in a row before the server raises the alert. Demo parameter; with the original
 * fixed trace it gives the same 6.4 s as before. */
export const ALERT_RUN = 3;
/** At most this many changes in one run, so the stored log stays short. */
export const MAX_STEPS = 12;
const START = 109;

/** @param {unknown} t @returns {t is Trend} */
export const isTrend = t => typeof t === "string" && Object.hasOwn(TRENDS, t);

/** "fall_slow@0;rise@12" → steps; anything malformed is dropped. @param {string|null|undefined} log @returns {TrendStep[]} */
export function parseLog(log) {
  if (!log) return [];
  return log.split(";").map(part => {
    const [trend, at] = part.split("@");
    return isTrend(trend) && /^\d{1,3}$/.test(at) ? { trend, at: Number(at) } : null;
  }).filter(/** @returns {s is TrendStep} */ s => s !== null);
}
/** @param {TrendStep[]} steps */
export const writeLog = steps => steps.map(s => s.trend + "@" + s.at).join(";");

/**
 * The whole fictional series of a run. Without steps it is the fixed trace the demo always had (base). With steps,
 * samples up to the first step come from base (or START when the first step is at 0), and each later sample moves by
 * the step of the trend in force. A sample already sent never changes: a step at index i only shapes samples after i.
 * @param {TrendStep[]} steps @param {readonly number[]} base @returns {number[]}
 */
export function seriesOf(steps, base) {
  if (!steps.length) return [...base];
  /** @type {number[]} */
  const out = [];
  for (let i = 0; i < TREND_SAMPLES; i++) {
    if (i <= steps[0].at) { out.push(steps[0].at === 0 && i === 0 ? START : base[Math.min(i, base.length - 1)]); continue; }
    let rule = steps[0];
    for (const s of steps) if (s.at < i) rule = s;
    /** @type {{step: number, floor: number, ceil?: number}} */
    const t = TRENDS[rule.trend];
    /** @type {number} */
    const prev = out[i - 1];
    // "Stabilnie" wobbles by one so the line does not look frozen.
    /** @type {number} */
    let next = t.step === 0 ? prev + (i % 2 ? 1 : -1) : prev + t.step;
    if (t.step < 0 && next < t.floor) next = Math.min(prev, t.floor);
    if (t.ceil != null && next > t.ceil) next = Math.max(prev, t.ceil);
    out.push(next);
  }
  return out;
}

/** Index of the sample at which the alert is raised: the ALERT_RUN-th sample in a row below low, or null.
 * @param {readonly number[]} series @param {number} low */
export function alertIndex(series, low) {
  let run = 0;
  for (let i = 0; i < series.length; i++) {
    run = series[i] < low ? run + 1 : 0;
    if (run >= ALERT_RUN) return i;
  }
  return null;
}

/** Which way the last samples go, for the arrow next to the number. Read from the numbers, so it is the same for a
 * fixed trace and a steered one. @param {readonly number[]} samples @returns {{key: Trend, arrow: string, label: string}|null} */
export function directionOf(samples) {
  if (samples.length < 2) return null;
  const tail = samples.slice(-3), d = (tail[tail.length - 1] - tail[0]) / (tail.length - 1);
  const key = d <= -3 ? "fall_fast" : d <= -1 ? "fall_slow" : d >= 1.5 ? "rise" : "steady";
  return { key, arrow: TRENDS[key].arrow, label: TRENDS[key].label };
}

/** Where a reading falls against the demo's thresholds (mg/dL), in words for the reading card.
 * @param {number|undefined} v @param {{veryLow: number, low: number, high: number, veryHigh: number}} g */
export function levelOf(v, g) {
  if (v == null) return null;
  if (v < g.veryLow) return { key: "very_low", text: "Bardzo niski odczyt (poniżej " + g.veryLow + ")" };
  if (v < g.low) return { key: "low", text: "Niski odczyt (poniżej " + g.low + ")" };
  if (v > g.veryHigh) return { key: "very_high", text: "Bardzo wysoki odczyt (powyżej " + g.veryHigh + ")" };
  if (v > g.high) return { key: "high", text: "Wysoki odczyt (powyżej " + g.high + ")" };
  return { key: "in_range", text: "W zakresie " + g.low + "–" + g.high };
}
