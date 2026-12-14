// Evidence-based decision support for the clinic ↔ emergency department demo (lib/care-loop.mjs). Pure functions, no
// dependencies (the hosted build inlines each lib module on its own). Every rule names the entries of the evidence
// register (lib/evidence.mjs) it rests on; the worker attaches their citation, kind, grade and certainty.
//
// What this is not: no doses, no fluid rates, no orders, no triage category. A rule only points at a finding and at
// what the guideline asks a clinician to consider; the person decides. All values below are covered by register
// entries (tests/evidence.mjs fails otherwise) and must not be changed without a source and a test.

/** Targets of 14-day CGM metrics for people under 25 (ISPAD 2022, register entry ispad-2022-cgm). Percent of time. */
export const CGM_TARGETS = Object.freeze({ inRangeMin: 70, belowMax: 4, veryLowMax: 1, aboveMax: 25, veryHighMax: 5, cvMax: 36 });

/** ISPAD 2022 DKA biochemical criteria and severity (register entry ispad-2022-dka). */
export const DKA = Object.freeze({
  glucoseMgdl: 200, // >11 mmol/L
  ph: 7.3, bicarbonate: 18, // venous pH <7.3 or bicarbonate <18 mmol/L
  ketonesMmol: 3, // blood β-hydroxybutyrate ≥3 mmol/L
  moderate: Object.freeze({ ph: 7.2, bicarbonate: 10 }),
  severe: Object.freeze({ ph: 7.1, bicarbonate: 5 }),
});

/** Hypoglycaemia levels by glucose (register entry attd-2019-ranges); level 3 is a clinical event, not a number (isped-2024-hypo). */
export const HYPO = Object.freeze({ level1BelowMgdl: 70, level2BelowMgdl: 54 });

export class EbmError extends Error {
  /** @param {string} message */
  constructor(message) { super(message); this.status = 400; }
}

/** @typedef {"pilne"|"ważne"|"informacja"} Priority */
/** @typedef {{id:string, priority:Priority, finding:string, consider:string, evidence:readonly string[]}} Recommendation */

const one = (/** @type {number} */ v) => Math.round(v * 10) / 10;
const pl = (/** @type {number} */ v) => String(one(v)).replace(".", ",");

/**
 * @param {unknown} v @param {string} name @param {number} min @param {number} max
 * @returns {number}
 */
function num(v, name, min, max) {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new EbmError(name + ": podaj liczbę z zakresu " + pl(min) + "–" + pl(max) + ".");
  return v;
}

/**
 * Recommendations from a 14-day CGM summary (the shape of lib/cgm-metrics.mjs).
 * @param {{sufficient:boolean, percent:{inRange:number, below:number, veryLow:number, above:number, veryHigh:number}, cvPercent:number|null}} m
 * @returns {Recommendation[]}
 */
export function cgmRecommendations(m) {
  /** @type {Recommendation[]} */
  const out = [];
  if (!m.sufficient) {
    out.push({ id: "cgm-insufficient", priority: "informacja", finding: "Za mało danych z sensora w okresie raportu.",
      consider: "Nie oceniaj celów na tym raporcie; ustal przyczynę przerw w noszeniu.", evidence: ["attd-2019-active"] });
    return out;
  }
  const p = m.percent, t = CGM_TARGETS;
  if (p.below > t.belowMax || p.veryLow > t.veryLowMax)
    out.push({ id: "cgm-below", priority: "pilne",
      finding: "Czas poniżej zakresu " + pl(p.below) + "% (cel <" + t.belowMax + "%), w tym <54 mg/dl " + pl(p.veryLow) + "% (cel <" + t.veryLowMax + "%).",
      consider: "Przeanalizuj z rodziną wzorzec niskich (pora, wysiłek, posiłki) i plan leczenia; sprawdź ustawienia alarmów niskiej glikemii.",
      evidence: ["ispad-2022-cgm", "attd-2019-ranges"] });
  if (p.inRange < t.inRangeMin)
    out.push({ id: "cgm-tir", priority: "ważne", finding: "Czas w zakresie 70–180 mg/dl " + pl(p.inRange) + "% (cel >" + t.inRangeMin + "%).",
      consider: "Omów przyczyny wysokich i niskich glikemii; ustal z rodziną jeden mierzalny cel na kolejną wizytę.", evidence: ["ispad-2022-cgm"] });
  if (p.above > t.aboveMax || p.veryHigh > t.veryHighMax)
    out.push({ id: "cgm-above", priority: "ważne",
      finding: "Czas powyżej zakresu " + pl(p.above) + "% (cel <" + t.aboveMax + "%), w tym >250 mg/dl " + pl(p.veryHigh) + "% (cel <" + t.veryHighMax + "%).",
      consider: "Sprawdź wzorzec po posiłkach i ciągłość podawania insuliny; przypomnij zasady pomiaru ketonów przy wysokich glikemiach.",
      evidence: ["ispad-2022-cgm", "attd-2019-ranges"] });
  if (m.cvPercent != null && m.cvPercent > t.cvMax)
    out.push({ id: "cgm-cv", priority: "ważne", finding: "Współczynnik zmienności " + pl(m.cvPercent) + "% (cel ≤" + t.cvMax + "%).",
      consider: "Duża zmienność zwiększa ryzyko hipoglikemii; szukaj powtarzalnych przyczyn.", evidence: ["ispad-2022-cgm"] });
  if (!out.length)
    out.push({ id: "cgm-on-target", priority: "informacja", finding: "Metryki CGM w celach ISPAD.", consider: "Utrzymaj plan; kolejna ocena na następnym raporcie.", evidence: ["ispad-2022-cgm"] });
  return out;
}

/**
 * Signals for the triage nurse from the clinic's hand-over package. Signals only: the triage category is the nurse's.
 * @param {{sufficient:boolean, percent:{below:number, veryLow:number, above:number}, gmiPercent:number|null}} m
 * @returns {{id:string, text:string, evidence:readonly string[]}[]}
 */
export function triageSignals(m) {
  const out = [];
  if (!m.sufficient) out.push({ id: "tri-nodata", text: "Raport CGM z przychodni niepełny: nie opieraj się na nim.", evidence: ["attd-2019-active"] });
  else {
    if (m.percent.veryLow > CGM_TARGETS.veryLowMax) out.push({ id: "tri-lows", text: "Nawracające glikemie <54 mg/dl w ostatnich 14 dniach (" + pl(m.percent.veryLow) + "% czasu).", evidence: ["ispad-2022-cgm", "attd-2019-ranges"] });
    if (m.percent.above > CGM_TARGETS.aboveMax) out.push({ id: "tri-highs", text: "Przewlekle wysokie glikemie (" + pl(m.percent.above) + "% czasu >180 mg/dl): przy objawach sprawdź ketony.", evidence: ["ispad-2022-cgm", "ispad-2022-dka"] });
  }
  return out;
}

/**
 * DKA by the ISPAD 2022 biochemical criteria. All three are needed; severity by pH or bicarbonate, the worse one counts.
 * @param {{glucoseMgdl?:unknown, ph?:unknown, bicarbonate?:unknown, ketonesMmol?:unknown}} labs
 */
export function classifyDka(labs) {
  const glucose = num(labs.glucoseMgdl, "Glukoza (mg/dl)", 10, 2000), ph = num(labs.ph, "pH żylne", 6.5, 7.8);
  const bic = num(labs.bicarbonate, "Wodorowęglany (mmol/l)", 0, 45), ket = num(labs.ketonesMmol, "β-hydroksymaślan (mmol/l)", 0, 20);
  const met = { glucose: glucose > DKA.glucoseMgdl, acidosis: ph < DKA.ph || bic < DKA.bicarbonate, ketones: ket >= DKA.ketonesMmol };
  const dka = met.glucose && met.acidosis && met.ketones;
  /** @type {"ciężka"|"umiarkowana"|"łagodna"|null} */
  const severity = !dka ? null : ph < DKA.severe.ph || bic < DKA.severe.bicarbonate ? "ciężka" : ph < DKA.moderate.ph || bic < DKA.moderate.bicarbonate ? "umiarkowana" : "łagodna";
  return {
    kind: /** @type {const} */ ("dka"), dka, severity, met,
    summary: dka ? "Spełnione kryteria biochemiczne DKA, postać " + severity + "." :
      "Nie spełniono wszystkich trzech kryteriów biochemicznych DKA (" + [!met.glucose && "glukoza", !met.acidosis && "kwasica", !met.ketones && "ketony"].filter(Boolean).join(", ") + ").",
    criteria: [
      { text: "Glukoza >200 mg/dl (11 mmol/l)", value: glucose + " mg/dl", met: met.glucose },
      { text: "pH żylne <7,3 lub HCO₃⁻ <18 mmol/l", value: "pH " + pl(ph) + ", HCO₃⁻ " + pl(bic), met: met.acidosis },
      { text: "β-hydroksymaślan ≥3 mmol/l", value: pl(ket) + " mmol/l", met: met.ketones },
    ],
    evidence: ["ispad-2022-dka"],
    note: "Klasyfikacja wspiera, nie zastępuje oceny lekarza. System nie podaje dawek, płynów ani zleceń.",
  };
}

/**
 * Hypoglycaemia level: 1 and 2 by glucose; 3 is defined by the event (needed someone else's help), whatever the number.
 * @param {{glucoseMgdl?:unknown, neededAssistance?:unknown}} input
 */
export function classifyHypo(input) {
  const glucose = num(input.glucoseMgdl, "Glukoza (mg/dl)", 10, 2000);
  if (typeof input.neededAssistance !== "boolean") throw new EbmError("Podaj, czy epizod wymagał pomocy innej osoby.");
  const level = input.neededAssistance ? 3 : glucose < HYPO.level2BelowMgdl ? 2 : glucose < HYPO.level1BelowMgdl ? 1 : 0;
  return {
    kind: /** @type {const} */ ("hypo"), level,
    summary: level === 3 ? "Ciężka hipoglikemia (poziom 3): zaburzenia świadomości lub stanu fizycznego, potrzebna pomoc innej osoby." :
      level ? "Hipoglikemia poziomu " + level + "." : "Glukoza nie spełnia definicji hipoglikemii.",
    criteria: [
      { text: "Poziom 1: <70 mg/dl (3,9 mmol/l)", value: glucose + " mg/dl", met: glucose < HYPO.level1BelowMgdl },
      { text: "Poziom 2: <54 mg/dl (3,0 mmol/l)", value: glucose + " mg/dl", met: glucose < HYPO.level2BelowMgdl },
      { text: "Poziom 3: zdarzenie wymagające pomocy innej osoby (bez progu liczbowego)", value: input.neededAssistance ? "tak" : "nie", met: input.neededAssistance },
    ],
    evidence: ["attd-2019-ranges", "isped-2024-hypo"],
    note: "Klasyfikacja wspiera, nie zastępuje oceny lekarza. System nie podaje dawek ani zleceń.",
  };
}

/**
 * What the clinic should consider after the emergency episode, once it has taken the discharge over.
 * @param {{kind:"dka"|"hypo", dka?:boolean, level?:number}} c  a classification from classifyDka or classifyHypo
 * @returns {Recommendation[]}
 */
export function episodeRecommendations(c) {
  if (c.kind === "hypo" && c.level === 3) return [
    { id: "ep-hypo3", priority: "pilne", finding: "Epizod ciężkiej hipoglikemii (poziom 3) leczony na SOR.",
      consider: "Upewnij się, że glukagon jest dostępny w domu i w szkole, a opiekunowie umieją go podać; przejrzyj alarmy niskiej glikemii.",
      evidence: ["isped-2024-hypo", "ispad-2022-cgm"] }];
  if (c.kind === "dka" && c.dka) return [
    { id: "ep-dka", priority: "pilne", finding: "Epizod kwasicy ketonowej u osoby ze znaną cukrzycą.",
      consider: "Ustal przyczynę (pominięta insulina, awaria sprzętu, infekcja); powtórz z rodziną zasady dni choroby i pomiaru ketonów.",
      evidence: ["ispad-2022-dka"] }];
  return [];
}
