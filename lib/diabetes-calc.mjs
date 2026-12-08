// Diabetes calculators (type 1 and type 2) as pure functions. No dependencies, no doses.
//
// Scope set by the owner (2026-12-08): numbers that describe a state or a meal, never a recommendation of an insulin
// or drug dose. No function here takes a ratio, a correction factor or a target and returns units; a test checks the
// output text for dose words. Each result carries its formula source (docs/badania/wytyczne.md) and the limits of use.
//
// Every function validates its input and throws CalcError with a Polish message for the user; the API turns it into 400.

export class CalcError extends Error {}

const MGDL_PER_MMOL = 18.0182;      // glucose, as in lib/cgm-metrics.mjs
const UMOL_PER_MGDL_CREAT = 88.42;  // creatinine

// Inputs come from JSON sent by the page, so every field is `unknown` until num() or oneOf() has checked it.
/** @param {unknown} v @param {string} name @param {number} min @param {number} max @returns {number} */
function num(v, name, min, max) {
  const x = typeof v === "string" ? Number(v.replace(",", ".")) : v;
  if (typeof x !== "number" || !Number.isFinite(x)) throw new CalcError("Pole „" + name + "” musi być liczbą.");
  if (x < min || x > max) throw new CalcError("Pole „" + name + "” poza zakresem " + min + "–" + max + ".");
  return x;
}
/** @template {string} T @param {unknown} v @param {string} name @param {readonly T[]} options @returns {T} */
function oneOf(v, name, options) {
  if (!options.includes(/** @type {T} */ (v))) throw new CalcError("Pole „" + name + "”: dozwolone " + options.join(", ") + ".");
  return /** @type {T} */ (v);
}
/** @param {number} x */
const r1 = x => Math.round(x * 10) / 10 + 0;   // + 0 turns -0 into 0
/** @param {number} x */
const r2 = x => Math.round(x * 100) / 100 + 0;

export const SOURCES = Object.freeze({
  eA1c: "Nathan DM i wsp. (ADAG). Diabetes Care 2008;31(8):1473-1478, doi:10.2337/dc08-0545: eAG = 28,7 × HbA1c − 46,7",
  gmi: "Bergenstal RM i wsp. Diabetes Care 2018;41(11):2275-2280, doi:10.2337/dc18-1581",
  exchanges: "Polska konwencja dietetyczna: 1 WW = 10 g węglowodanów przyswajalnych; 1 WBT = 100 kcal z białka i tłuszczu",
  bmi: "WHO: BMI = masa [kg] / wzrost² [m²]; kategorie dorosłych WHO",
  whoBmi: "WHO Reference 2007, BMI dla wieku 5–19 lat (de Onis M i wsp. Bull WHO 2007;85:660-667), metoda LMS z korektą powyżej |z| > 3",
  ckdEpi: "Inker LA i wsp. N Engl J Med 2021;385:1737-1749, doi:10.1056/NEJMoa2102953 (CKD-EPI 2021, bez rasy)",
  schwartz: "Schwartz GJ i wsp. J Am Soc Nephrol 2009;20:629-637 (wzór przyłóżkowy CKiD, 0,413 × wzrost / kreatynina)",
  homa: "Matthews DR i wsp. Diabetologia 1985;28:412-419 (HOMA1-IR = glukoza [mg/dl] × insulina [µU/ml] / 405)",
  kdigo: "KDIGO 2024 Clinical Practice Guideline for CKD: kategorie G i A, siatka ryzyka",
});

// --- Glucose summaries ---------------------------------------------------------------------------------------------

/**
 * Estimated HbA1c from a mean glucose (ADAG). Not the same as GMI; both are given so the difference is visible.
 * @param {{meanGlucose?: unknown, unit?: unknown}} input
 */
export function estimatedA1c({ meanGlucose, unit = "mg/dL" }) {
  oneOf(unit, "jednostka", ["mg/dL", "mmol/L"]);
  const mg = unit === "mmol/L" ? num(meanGlucose, "średnia glikemia", 1, 40) * MGDL_PER_MMOL : num(meanGlucose, "średnia glikemia", 20, 720);
  const ea1c = (mg + 46.7) / 28.7;
  const gmi = 3.31 + 0.02392 * mg;
  return {
    eA1c: { value: r1(ea1c), unit: "%", mmolMol: Math.round((ea1c - 2.15) * 10.929), source: SOURCES.eA1c },
    gmi: { value: r1(gmi), unit: "%", source: SOURCES.gmi },
    note: "Szacunek ze średniej glikemii. Nie zastępuje oznaczenia HbA1c w laboratorium; różnica bywa znaczna u konkretnej osoby.",
  };
}

// --- Meal exchanges ------------------------------------------------------------------------------------------------

/**
 * Carbohydrate exchanges (WW) and protein-fat exchanges (WBT) for a meal. Describes the meal only.
 * @param {{carbsG?: unknown, proteinG?: unknown, fatG?: unknown, fiberG?: unknown}} input
 */
export function mealExchanges({ carbsG, proteinG = 0, fatG = 0, fiberG = 0 }) {
  const c = num(carbsG, "węglowodany (g)", 0, 1000), p = num(proteinG, "białko (g)", 0, 500);
  const f = num(fatG, "tłuszcz (g)", 0, 500), fib = num(fiberG, "błonnik (g)", 0, 200);
  if (fib > c) throw new CalcError("Błonnik nie może przekraczać węglowodanów ogółem.");
  const digestible = c - fib;
  const pfKcal = p * 4 + f * 9;
  return {
    ww: { value: r1(digestible / 10), unit: "WW", grams: r1(digestible) },
    wbt: { value: r1(pfKcal / 100), unit: "WBT", kcal: Math.round(pfKcal) },
    kcal: Math.round(digestible * 4 + pfKcal + fib * 2),
    source: SOURCES.exchanges,
    note: "Opis posiłku. Aplikacja nie przelicza wymienników na insulinę; schemat ustala zespół diabetologiczny.",
  };
}

// --- Body size -----------------------------------------------------------------------------------------------------

/** @param {number} z */
function normCdf(z) { // Abramowitz–Stegun 7.1.26 via erf, |error| < 1.5e-7
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/**
 * WHO LMS z-score, with the WHO restricted adjustment beyond ±3 SD (as in the WHO anthro/anthroplus software).
 * @param {number} y @param {readonly number[]} lms  [L, M, S]
 */
export function lmsZ(y, [L, M, S]) {
  /** @param {number} z */
  const at = z => M * Math.pow(1 + L * S * z, 1 / L);
  let z = (Math.pow(y / M, L) - 1) / (L * S);
  if (z > 3) { const sd3 = at(3), sd23 = sd3 - at(2); z = 3 + (y - sd3) / sd23; }
  else if (z < -3) { const sd3 = at(-3), sd23 = at(-2) - sd3; z = -3 + (y - sd3) / sd23; }
  return z;
}

/** @type {readonly [number, string][]} */
const ADULT_BMI = [[16, "wyraźna niedowaga"], [18.5, "niedowaga"], [25, "prawidłowa masa ciała"], [30, "nadwaga"], [Infinity, "otyłość"]];

/**
 * BMI, and for 5–19 years the WHO 2007 z-score and centile. `tables` = {male, female, firstMonth} from lib/who-bmi.mjs.
 * ageMonths may be fractional (WHO: days / 30.4375). Under 5 years WHO uses a different standard (0–5 lat), not included: refused.
 * @param {{weightKg?: unknown, heightCm?: unknown, ageMonths?: unknown, sex?: unknown}} input
 * @param {{male: readonly (readonly number[])[], female: readonly (readonly number[])[], firstMonth: number}} [tables]
 */
export function bodyMass({ weightKg, heightCm, ageMonths, sex }, tables) {
  const w = num(weightKg, "masa ciała (kg)", 2, 400), h = num(heightCm, "wzrost (cm)", 40, 250);
  const bmi = w / ((h / 100) ** 2);
  /** @type {{bmi:{value:number, unit:string, source:string}, category?:string, note?:string, who?:{z:number, centile:number, category:string, source:string}}} */
  const out = { bmi: { value: r1(bmi), unit: "kg/m²", source: SOURCES.bmi } };
  const age = ageMonths == null || ageMonths === "" ? null : num(ageMonths, "wiek (miesiące)", 0, 1500);
  if (age == null || age >= 229) {
    out.category = /** @type {[number, string]} */ (ADULT_BMI.find(([max]) => bmi < max))[1];
    out.note = age == null ? "Bez wieku: kategorie dla dorosłych. Dla dzieci podaj wiek i płeć." : "Kategorie WHO dla dorosłych.";
    return out;
  }
  if (age < 60) throw new CalcError("Dla dzieci poniżej 5 lat WHO stosuje inną siatkę (0–5 lat), której tu nie ma.");
  oneOf(sex, "płeć", ["M", "K"]);
  if (!tables) throw new CalcError("Brak tabel referencyjnych WHO.");
  // As WHO anthroplus: L, M and S interpolated linearly between the completed month and the next one.
  const t = sex === "M" ? tables.male : tables.female, i = Math.floor(age) - tables.firstMonth, d = age - Math.floor(age);
  const row = t[i].map((x, k) => x + d * (t[i + 1][k] - x));
  const z = lmsZ(bmi, row);
  const category = z > 2 ? "otyłość" : z > 1 ? "nadwaga" : z < -3 ? "ciężka szczupłość" : z < -2 ? "szczupłość" : "prawidłowa masa ciała";
  out.who = { z: r2(z), centile: r1(normCdf(z) * 100), category, source: SOURCES.whoBmi };
  out.category = category;
  out.note = "Siatka WHO 2007. Klinika może używać polskich siatek OLAF; wtedy wynik może się różnić." + (Math.abs(z) > 5 ? " |z| > 5: sprawdź pomiary." : "");
  return out;
}

// --- Kidneys -------------------------------------------------------------------------------------------------------

/** @param {unknown} v @param {unknown} unit */
function creatMgdl(v, unit) {
  oneOf(unit, "jednostka kreatyniny", ["mg/dL", "µmol/L"]);
  return unit === "µmol/L" ? num(v, "kreatynina", 5, 2000) / UMOL_PER_MGDL_CREAT : num(v, "kreatynina", 0.05, 25);
}

/**
 * eGFR: CKD-EPI 2021 from 18 years, bedside Schwartz (needs height) under 18.
 * @param {{creatinine?: unknown, unit?: unknown, ageYears?: unknown, sex?: unknown, heightCm?: unknown}} input
 */
export function egfr({ creatinine, unit = "mg/dL", ageYears, sex, heightCm }) {
  const scr = creatMgdl(creatinine, unit);
  const age = num(ageYears, "wiek (lata)", 1, 120);
  if (age >= 18) {
    oneOf(sex, "płeć", ["M", "K"]);
    const k = sex === "K" ? 0.7 : 0.9, a = sex === "K" ? -0.241 : -0.302;
    const v = 142 * Math.pow(Math.min(scr / k, 1), a) * Math.pow(Math.max(scr / k, 1), -1.2) * Math.pow(0.9938, age) * (sex === "K" ? 1.012 : 1);
    return { value: Math.round(v), unit: "ml/min/1,73 m²", method: "CKD-EPI 2021", stage: gStage(v), source: SOURCES.ckdEpi };
  }
  const h = num(heightCm, "wzrost (cm)", 40, 220);
  const v = 0.413 * h / scr;
  return {
    value: Math.round(v), unit: "ml/min/1,73 m²", method: "Schwartz (przyłóżkowy)", stage: gStage(v), source: SOURCES.schwartz,
    note: "Wzór dla dzieci i młodzieży; wymaga kreatyniny oznaczonej metodą enzymatyczną.",
  };
}

/** @param {number} v @returns {keyof typeof KDIGO} */
export function gStage(v) {
  return v >= 90 ? "G1" : v >= 60 ? "G2" : v >= 45 ? "G3a" : v >= 30 ? "G3b" : v >= 15 ? "G4" : "G5";
}
/**
 * Albuminuria category from the urine albumin-to-creatinine ratio (mg/g or mg/mmol).
 * @param {unknown} uacr @param {unknown} [unit] @returns {"A1"|"A2"|"A3"}
 */
export function aStage(uacr, unit = "mg/g") {
  oneOf(unit, "jednostka UACR", ["mg/g", "mg/mmol"]);
  const v = unit === "mg/mmol" ? num(uacr, "UACR", 0, 3000) * 8.84 : num(uacr, "UACR", 0, 30000);
  return v < 30 ? "A1" : v <= 300 ? "A2" : "A3";
}
// KDIGO heat map: rows G1..G5, columns A1..A3.
const KDIGO = {
  G1: ["niskie", "umiarkowane", "wysokie"], G2: ["niskie", "umiarkowane", "wysokie"],
  G3a: ["umiarkowane", "wysokie", "bardzo wysokie"], G3b: ["wysokie", "bardzo wysokie", "bardzo wysokie"],
  G4: ["bardzo wysokie", "bardzo wysokie", "bardzo wysokie"], G5: ["bardzo wysokie", "bardzo wysokie", "bardzo wysokie"],
};
/**
 * Kidney complication risk category (KDIGO), from eGFR and UACR. A category from the grid, not a personal prognosis.
 * @param {{egfrValue?: unknown, uacr?: unknown, uacrUnit?: unknown}} input
 */
export function kidneyRisk({ egfrValue, uacr, uacrUnit = "mg/g" }) {
  const g = gStage(num(egfrValue, "eGFR", 0, 250)), a = aStage(uacr, uacrUnit);
  return {
    g, a, risk: KDIGO[g][Number(a[1]) - 1], source: SOURCES.kdigo,
    note: "Kategoria z siatki KDIGO. Rozpoznanie przewlekłej choroby nerek wymaga utrzymywania się zmian ponad 3 miesiące.",
  };
}

// --- Insulin resistance --------------------------------------------------------------------------------------------

/**
 * HOMA1-IR from fasting glucose and fasting insulin. Meaningless with exogenous insulin, so it is refused then.
 * @param {{glucose?: unknown, unit?: unknown, insulin?: unknown, onInsulin?: unknown}} input
 */
export function homaIr({ glucose, unit = "mg/dL", insulin, onInsulin }) {
  if (onInsulin === true) throw new CalcError("HOMA-IR nie ma sensu u osoby przyjmującej insulinę (typ 1 lub leczony insuliną typ 2).");
  oneOf(unit, "jednostka glukozy", ["mg/dL", "mmol/L"]);
  const g = unit === "mmol/L" ? num(glucose, "glukoza na czczo", 1, 40) * MGDL_PER_MMOL : num(glucose, "glukoza na czczo", 20, 720);
  const ins = num(insulin, "insulina na czczo (µU/ml)", 0.1, 500);
  return {
    value: r2(g * ins / 405), source: SOURCES.homa,
    note: "Brak jednego progu dla wszystkich; laboratoria i populacje używają różnych wartości odcięcia. Tylko na czczo.",
  };
}

export const CALCULATORS = Object.freeze({
  a1c: estimatedA1c, meal: mealExchanges, bmi: bodyMass, egfr, kidney: kidneyRisk, homa: homaIr,
});
