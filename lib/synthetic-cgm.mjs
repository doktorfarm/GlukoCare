// Deterministic synthetic 14-day CGM data for demonstrations. Programmatic curves, not a physiological model and not
// derived from any real person: a daily pattern with meal peaks, noise, optional night lows and sensor gaps.
// Same seed, same data, so tests and screenshots are stable.

const MIN = 60000, DAY = 86400000;
export const SYNTHETIC_START = Date.UTC(2026, 0, 5); // hours below are taken from this UTC midnight
export const SYNTHETIC_DAYS = 14;

// Fictional participants. "gaps" are whole hours without data; "dropout" is the share of single missing readings.
export const SYNTHETIC_PROFILES = Object.freeze([
  { id: "SYN-01", label: "przebieg umiarkowany", seed: 101, base: 120, meal: 85, noise: 30, nightLow: 0.15, lowDepth: 62, dropout: 0.02, gaps: [[240, 2]] },
  { id: "SYN-02", label: "częste niskie w nocy", seed: 202, base: 108, meal: 70, noise: 28, nightLow: 0.65, lowDepth: 48, dropout: 0.02, gaps: [[100, 3]] },
  { id: "SYN-03", label: "wysokie po posiłkach", seed: 303, base: 165, meal: 140, noise: 35, nightLow: 0, lowDepth: 70, dropout: 0.03, gaps: [[180, 2]] },
  { id: "SYN-04", label: "przerwy w noszeniu sensora", seed: 404, base: 125, meal: 85, noise: 30, nightLow: 0.15, lowDepth: 62, dropout: 0.03, gaps: [[48, 72], [200, 48]] },
].map(p => Object.freeze({ ...p, gaps: Object.freeze(p.gaps.map(g => Object.freeze(g))) })));

/** @param {number} seed @returns {() => number} uniform numbers in [0, 1) */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** @type {(h: number, at: number, width: number) => number} */
const bump = (h, at, width) => Math.exp(-(((h - at) / width) ** 2));

/** @typedef {{t:number, value:number}} Reading  t in ms since epoch, value in mg/dL */
/** @typedef {typeof SYNTHETIC_PROFILES[number]} SyntheticProfile */
/**
 * @param {SyntheticProfile} profile
 * @param {{start?:number, days?:number, intervalMin?:number}} [options]
 * @returns {Reading[]} readings every 5 min in mg/dL, integers clamped to 40–400 like a typical sensor
 */
export function syntheticReadings(profile, { start = SYNTHETIC_START, days = SYNTHETIC_DAYS, intervalMin = 5 } = {}) {
  const rnd = mulberry32(profile.seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const step = intervalMin * MIN, n = Math.floor((days * DAY) / step);
  /** @type {Set<number>} */
  const gapHours = new Set();
  for (const [fromHour, hours] of profile.gaps) for (let h = fromHour; h < fromHour + hours; h++) gapHours.add(h);
  const dayMeal = Array.from({ length: days }, () => 0.5 + rnd());
  const dayLow = Array.from({ length: days }, () => rnd() < profile.nightLow);
  /** @type {Reading[]} */
  const out = [];
  let drift = 0;
  for (let i = 0; i < n; i++) {
    const t = start + i * step, hourIndex = Math.floor((t - start) / 3600000), d = Math.floor((t - start) / DAY);
    const h = ((t - start) % DAY) / 3600000;
    drift = 0.97 * drift + profile.noise * 0.25 * gauss();
    const meals = profile.meal * dayMeal[d] * (bump(h, 8.5, 1.2) + 0.9 * bump(h, 13.5, 1.3) + bump(h, 19.5, 1.4));
    const low = dayLow[d] ? -(profile.base - profile.lowDepth) * bump(h, 3, 1.1) : 0;
    const value = Math.round(Math.min(400, Math.max(40, profile.base + meals + low + 6 * bump(h, 6, 1.5) + drift + 2 * gauss())));
    if (gapHours.has(hourIndex) || rnd() < profile.dropout) continue;
    out.push({ t, value });
  }
  return out;
}
