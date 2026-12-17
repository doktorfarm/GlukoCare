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
 * who: the patient is an adult (adultPatient) or a child; an adult is not sent to a school, nor are their "opiekunowie" teachers.
 * @param {{kind:"dka"|"hypo", dka?:boolean, level?:number}} c  a classification from classifyDka or classifyHypo
 * @param {{adultPatient?:boolean}} [who]
 * @returns {Recommendation[]}
 */
export function episodeRecommendations(c, who = {}) {
  if (c.kind === "hypo" && c.level === 3) return [
    { id: "ep-hypo3", priority: "pilne", finding: "Epizod ciężkiej hipoglikemii (poziom 3) wymagający pomocy innej osoby.",
      consider: who.adultPatient ? "Upewnij się, że glukagon jest dostępny w domu, a bliscy lub opiekunowie umieją go podać; przejrzyj alarmy niskiej glikemii i to, kto je dostaje."
        : "Upewnij się, że glukagon jest dostępny w domu i w szkole, a opiekunowie umieją go podać; przejrzyj alarmy niskiej glikemii.",
      evidence: ["isped-2024-hypo", "ispad-2022-cgm"] }];
  if (c.kind === "dka" && c.dka) return [
    { id: "ep-dka", priority: "pilne", finding: "Epizod kwasicy ketonowej u osoby ze znaną cukrzycą.",
      consider: "Ustal przyczynę (pominięta insulina, awaria sprzętu, infekcja); powtórz z rodziną zasady dni choroby i pomiaru ketonów.",
      evidence: ["ispad-2022-dka"] }];
  return [];
}

// ---- After glucagon: the crew's assessment on the scene and the SOR's decision ------------------------------------------
// The system lists criteria and says which way they point; the head of the crew and the SOR doctor decide. Only the
// glucose threshold of HYPO is a number; every other criterion is a yes/no finding recorded by a person. No doses.

/** Level of consciousness on the AVPU scale. */
export const AVPU = Object.freeze({ A: "przytomny, w pełnym kontakcie (A)", V: "reaguje na głos (V)", P: "reaguje tylko na ból (P)", U: "nie reaguje (U)" });
/** What the people around the patient name as the likely cause of the episode. */
export const EPISODE_CAUSES = Object.freeze({
  exercise: "wysiłek fizyczny bez zmiany planu",
  night: "późna hipoglikemia w nocy, kilka godzin po wysiłku",
  alcohol: "alkohol (późna hipoglikemia we śnie)",
  insulinError: "pomyłka przy podaniu insuliny",
  meal: "pominięty lub mniejszy posiłek",
  insulin: "insulina niedopasowana do posiłku",
  unknown: "nieustalona",
});

/** @param {unknown} v @param {string} name @returns {boolean} */
function yes(v, name) {
  if (typeof v !== "boolean") throw new EbmError(name + ": zaznacz tak albo nie.");
  return v;
}
/** @param {{id:string, text:string, value:string, met:boolean, evidence:readonly string[]}[]} list */
const evidenceOf = list => [...new Set(list.flatMap(c => c.evidence))];

/**
 * The crew's findings after glucagon, against the criteria that point to transport to hospital. Any criterion met points
 * to transport; none met means staying at the scene with an adult may be considered. The crew decides.
 * @param {{glucagonGiven?:unknown, glucoseMgdl?:unknown, avpu?:unknown, canEat?:unknown, vomiting?:unknown, seizure?:unknown,
 *   injury?:unknown, vitalsNormal?:unknown, adultStays?:unknown, cause?:unknown}} o
 * @param {{adultPatient?:boolean}} [who]  the patient is an adult: the criteria then come from protocols made for adults
 */
export function zrmCriteria(o, who = {}) {
  const given = yes(o.glucagonGiven, "Glukagon podany przed przyjazdem ZRM");
  const glucose = num(o.glucoseMgdl, "Glikemia kontrolna (mg/dl)", 10, 2000);
  if (typeof o.avpu !== "string" || !Object.hasOwn(AVPU, o.avpu)) throw new EbmError("Świadomość: wybierz A, V, P albo U.");
  const avpu = /** @type {keyof typeof AVPU} */ (o.avpu);
  const canEat = yes(o.canEat, "Może jeść i pić"), vomiting = yes(o.vomiting, "Wymioty"), seizure = yes(o.seizure, "Drgawki");
  const injury = yes(o.injury, "Uraz"), vitals = yes(o.vitalsNormal, "Parametry życiowe w normie"), adult = yes(o.adultStays, "Dorosły zostaje z pacjentem");
  if (typeof o.cause !== "string" || !Object.hasOwn(EPISODE_CAUSES, o.cause)) throw new EbmError("Przyczyna: wybierz z listy.");
  const cause = /** @type {keyof typeof EPISODE_CAUSES} */ (o.cause);
  const YN = (/** @type {boolean} */ b) => b ? "tak" : "nie";
  const criteria = [
    { id: "zrm-avpu", text: "Świadomość nie wróciła do stanu wyjściowego", value: AVPU[avpu], met: avpu !== "A", evidence: ["isped-2024-after", "nasemso-2017-release"] },
    { id: "zrm-glucose", text: "Glikemia kontrolna nadal <" + HYPO.level1BelowMgdl + " mg/dl", value: glucose + " mg/dl", met: glucose < HYPO.level1BelowMgdl, evidence: ["attd-2019-ranges", "isped-2024-after"] },
    { id: "zrm-oral", text: "Nie może bezpiecznie jeść i pić albo wymiotuje (po glukagonie nudności i wymioty są częste)", value: "je i pije: " + YN(canEat) + ", wymioty: " + YN(vomiting), met: !canEat || vomiting, evidence: ["isped-2024-after", "nasemso-2017-release"] },
    { id: "zrm-seizure", text: "Drgawki w czasie epizodu", value: YN(seizure), met: seizure, evidence: ["nasemso-2017-release"] },
    { id: "zrm-injury", text: "Uraz w czasie epizodu (np. upadek, uraz głowy)", value: YN(injury), met: injury, evidence: ["nasemso-2017-release"] },
    { id: "zrm-vitals", text: "Nieprawidłowe parametry życiowe", value: vitals ? "w normie" : "poza normą", met: !vitals, evidence: ["nasemso-2017-release"] },
    { id: "zrm-adult", text: "Brak dorosłego, który zostanie z pacjentem i będzie go obserwował", value: "dorosły zostaje: " + YN(adult), met: !adult, evidence: ["nasemso-2017-release"] },
    { id: "zrm-cause", text: "Przyczyna epizodu nieustalona", value: EPISODE_CAUSES[cause], met: cause === "unknown", evidence: ["nasemso-2017-release"] },
  ];
  const met = criteria.filter(c => c.met);
  return {
    kind: /** @type {const} */ ("zrm"), glucagonGiven: given, cause, causeText: EPISODE_CAUSES[cause], criteria,
    pointsTo: /** @type {"transport"|"stay"} */ (met.length ? "transport" : "stay"),
    summary: met.length ? "Spełnione kryteria transportu (" + met.length + "): " + met.map(c => c.text.split(" (")[0].toLowerCase()).join("; ") + "." :
      "Żadne kryterium transportu nie jest spełnione: można rozważyć pozostawienie pacjenta na miejscu pod opieką dorosłego.",
    observe: [
      "Ponowny pomiar glikemii co 15 minut, aż hipoglikemia ustąpi; po odzyskaniu przytomności węglowodany doustnie.",
      "Po ciężkim epizodzie pełny powrót do siebie może trwać do 36 godzin: dorosły obserwuje pacjenta.",
      "Kontakt z zespołem diabetologicznym, który przejrzy plan opieki.",
    ],
    evidence: evidenceOf(criteria),
    note: (who.adultPatient ? "Kryteria pozostawienia na miejscu pochodzą z protokołów dla dorosłych (konsensus, bez badań walidacyjnych). " :
      "Kryteria pozostawienia na miejscu pochodzą z protokołów dla dorosłych; dla dzieci nie ma zwalidowanych kryteriów. ") + "Decyzję podejmuje kierownik zespołu ZRM. System nie podaje dawek.",
  };
}

/**
 * The SOR's findings after treatment and observation, against the criteria that point to admission. Hypoglycaemia only;
 * for ketoacidosis the system has no criteria of its own and leaves the decision to the doctor with the classification.
 * @param {"hypo"|"dka"} scenario
 * @param {{glucoseMgdl?:unknown, consciousNormal?:unknown, canEat?:unknown, vomiting?:unknown, recurrence?:unknown, safeHome?:unknown}|null} o
 */
export function sorCriteria(scenario, o) {
  if (scenario === "dka") return { kind: /** @type {const} */ ("sor"), criteria: [], pointsTo: null,
    summary: "Kwasica ketonowa: decyzję o przyjęciu podejmuje lekarz na podstawie klasyfikacji powyżej. System nie ma tu własnych kryteriów.",
    evidence: ["ispad-2022-dka"], note: "System nie podaje dawek, płynów ani zleceń." };
  if (!o || typeof o !== "object") throw new EbmError("Podaj wyniki obserwacji na SOR.");
  const glucose = num(o.glucoseMgdl, "Glikemia kontrolna (mg/dl)", 10, 2000);
  const conscious = yes(o.consciousNormal, "Świadomość w normie"), canEat = yes(o.canEat, "Przyjmuje doustnie"), vomiting = yes(o.vomiting, "Wymioty");
  const recurrence = yes(o.recurrence, "Nawrót hipoglikemii"), safe = yes(o.safeHome, "Bezpieczna opieka w domu");
  const YN = (/** @type {boolean} */ b) => b ? "tak" : "nie";
  const criteria = [
    { id: "sor-recurrence", text: "Nawrót hipoglikemii w czasie obserwacji mimo leczenia", value: YN(recurrence), met: recurrence, evidence: ["isped-2024-after"] },
    { id: "sor-oral", text: "Nie przyjmuje węglowodanów doustnie albo wymiotuje", value: "przyjmuje: " + YN(canEat) + ", wymioty: " + YN(vomiting), met: !canEat || vomiting, evidence: ["isped-2024-after"] },
    { id: "sor-conscious", text: "Świadomość nie wróciła do normy (zwykle wraca w ciągu godziny od wyrównania glikemii)", value: conscious ? "w normie" : "zaburzona", met: !conscious, evidence: ["isped-2024-after"] },
    { id: "sor-glucose", text: "Glikemia kontrolna nadal <" + HYPO.level1BelowMgdl + " mg/dl", value: glucose + " mg/dl", met: glucose < HYPO.level1BelowMgdl, evidence: ["attd-2019-ranges", "isped-2024-after"] },
    { id: "sor-home", text: "Brak bezpiecznej opieki w domu (dorosły opiekun i ważny glukagon)", value: "bezpieczna opieka: " + YN(safe), met: !safe, evidence: ["isped-2024-hypo"] },
  ];
  const met = criteria.filter(c => c.met);
  return {
    kind: /** @type {const} */ ("sor"), criteria,
    pointsTo: /** @type {"admit"|"discharge"} */ (met.length ? "admit" : "discharge"),
    summary: met.length ? "Spełnione kryteria przyjęcia (" + met.length + "): " + met.map(c => c.text.split(" (")[0].toLowerCase()).join("; ") + "." :
      "Żadne kryterium przyjęcia nie jest spełnione: można rozważyć wypis do domu po obserwacji, z kartą dla poradni.",
    evidence: evidenceOf(criteria),
    note: "Decyzję o wypisie albo przyjęciu na oddział podejmuje lekarz SOR. System nie podaje dawek ani zleceń.",
  };
}

/**
 * What the clinic and the school should go over when the episode followed physical exercise (ISPED 2024, section on
 * exercise). Points to discuss only: how much insulin or carbohydrate to change is the diabetes team's plan, not the system's.
 * @returns {Recommendation}
 */
export function exerciseRecommendation(setting = "school") {
  const school = setting === "school";
  return { id: "ep-exercise", priority: "ważne", finding: school ? "Epizod po wysiłku fizycznym (lekcja WF)." : "Epizod po wysiłku fizycznym" + (setting === "camp" ? " na obozie." : "."),
    consider: (school ? "Omów z rodziną i szkołą plan na dni z WF" : setting === "camp" ? "Omów z rodziną i kadrą wyjazdów plan na dni z wysiłkiem" : "Omów z rodziną plan na dni z wysiłkiem") + ": pomiar glikemii przed wysiłkiem, węglowodany przed i po wysiłku oraz zmiana insuliny według planu zespołu; ryzyko późnej hipoglikemii 7–12 godzin po wysiłku, także w nocy.",
    evidence: ["isped-2024-exercise"] };
}

/**
 * Points for the clinic that follow from the circumstances of the episode: the likely cause, what happened with the rescue
 * glucagon, whether an adult was around and, after ketoacidosis, a pump failure. Points to discuss only, never a dose; who
 * changes the plan and how is the diabetes team's decision.
 * A point with no source in the register says so in its first words and cites nothing: the team decides it.
 * adultPatient: the patient is an adult, so the points speak of the patient and their family, never of a school.
 * setting: where the episode happened (lib/care-loop.mjs SETTING_OF_PLACE); a camp is not a PE lesson.
 * @param {{cause?:string|null, glucagon?:"given"|"none"|"expired"|null, adult?:boolean, adultPatient?:boolean, setting?:string, pump?:boolean, flags?:readonly string[], newOnset?:boolean}} ctx
 * @returns {Recommendation[]}
 */
export function contextRecommendations(ctx) {
  /** @type {Recommendation[]} */
  const out = [], flags = ctx.flags ?? [];
  /** @param {string} id @param {string} finding @param {string} consider */
  const open = (id, finding, consider) => out.push({ id, priority: /** @type {const} */ ("informacja"), finding, consider: "Brak źródła w rejestrze: " + consider, evidence: [] });
  if (ctx.cause === "exercise") out.push(exerciseRecommendation(ctx.setting ?? "school"));
  if (ctx.cause === "night") out.push({ id: "ep-night", priority: "ważne", finding: "Późna hipoglikemia w nocy, kilka godzin po wysiłku.",
    consider: "Omów z rodziną wieczory po treningu: pomiar glikemii przed snem, alarm niskiej glikemii czujnika u rodzica, węglowodany po wysiłku i zmiana insuliny według planu zespołu; ryzyko jest największe 7–12 godzin po wysiłku.",
    evidence: ["isped-2024-exercise"] });
  if (ctx.cause === "alcohol") out.push({ id: "ep-alcohol", priority: "ważne", finding: "Ciężka hipoglikemia po alkoholu.",
    consider: "Omów z nastolatkiem i rodziną, że po alkoholu glikemia spada głównie 8–12 godzin później, także we śnie, i że najlepszą ochroną jest świadomość tego działania, zwłaszcza gdy alkohol jest bez węglowodanów.",
    evidence: ["isped-2024-alcohol", "ispad-2022-hypo"] });
  if (ctx.cause === "insulinError") out.push({ id: "ep-insulin", priority: "pilne", finding: "Hipoglikemia po pomyłce przy podaniu insuliny (nadmiar insuliny to częsty czynnik wyzwalający).",
    consider: "Przejrzyj z osobami, które podają insulinę, oznaczenie i przechowywanie piór z różnymi insulinami oraz postępowanie po pomyłce według planu zespołu.",
    evidence: ["ispad-2022-hypo"] });
  if (flags.includes("cgm")) out.push({ id: "ep-cgm", priority: "ważne", finding: "Alarm czujnika, a potem brak odczytów; hipoglikemię potwierdził glukometr.",
    consider: "Przypomnij rodzinie: gdy czujnik nie przesyła odczytów albo jego odczyt nie pasuje do stanu dziecka, glikemię mierzy się glukometrem, który ma być zawsze pod ręką.",
    evidence: ["ispad-2022-hypo"] });
  if (flags.includes("school")) out.push({ id: "ep-school", priority: "ważne", finding: "Rodzice byli nieosiągalni: szkoła działała sama według planu.",
    consider: "Sprawdź ze szkołą szkolny plan cukrzycy (objawy i wartości, przy których personel działa i podaje glukagon), szkolenie personelu i zapasowe kontakty do rodziny.",
    evidence: ["isped-2024-school"] });
  if (flags.includes("remote")) out.push({ id: "ep-remote", priority: "ważne", finding: "Epizod na wyjeździe daleko od szpitala, przy słabym zasięgu.",
    consider: "Plan na wyjazdy: glukagon i glukometr przy opiekunie przeszkolonym w ich użyciu, identyfikator cukrzycy przy dziecku. Sposób wezwania pomocy bez zasięgu ustal z organizatorem (tego źródła nie omawiają).",
    evidence: ["ispad-2022-hypo"] });
  if (flags.includes("injury")) out.push({ id: "ep-injury", priority: "pilne", finding: "Uraz głowy w czasie epizodu; świadomość nie wróciła mimo wyrównanej glikemii.",
    consider: "Po wyrównaniu glikemii zaburzenia świadomości zwykle ustępują w ciągu godziny; gdy nie ustępują, przyczyną może być uraz, nie hipoglikemia. Omów z rodziną identyfikator cukrzycy przy dziecku i pomiar glikemii przed jazdą na hulajnodze lub rowerze.",
    evidence: ["isped-2024-after", "nasemso-2017-release", "ispad-2022-hypo"] });
  if (flags.includes("flight")) out.push({ id: "ep-flight", priority: "ważne", finding: "Ciężka hipoglikemia w czasie lotu; pomoc załogi i lądowanie awaryjne.",
    consider: "Plan podróży: glukagon i glukometr w bagażu podręcznym przy osobie, która umie ich użyć, identyfikator cukrzycy przy dziecku. Posiłki w czasie lotu i zmianę stref czasowych ustal z zespołem (tego źródła w rejestrze nie omawiają).",
    evidence: ["ispad-2022-hypo"] });
  if (flags.includes("dementia")) open("ep-dementia", "Osoba z otępieniem nie pamięta, czy wzięła insulinę.",
    "wytyczne w rejestrze dotyczą dzieci. Kto podaje i zapisuje insulinę, ustala lekarz prowadzący z rodziną i opiekunami.");
  if (flags.includes("heat")) open("ep-heat", "Insulina mogła stracić działanie w upale.",
    "zasady przechowywania insuliny i glukagonu w upale i mrozie sprawdź w charakterystyce produktu leczniczego i ustal z zespołem.");
  if (ctx.newOnset) open("ep-new", "Nowe rozpoznanie cukrzycy typu 1, z kwasicą ketonową przy rozpoznaniu.",
    "plan edukacji rodziny, pierwszą wizytę w poradni i sposób monitorowania glikemii ustala zespół diabetologiczny.");
  if (ctx.glucagon === "expired" || ctx.glucagon === "none") out.push({ id: "ep-glucagon", priority: "pilne",
    finding: ctx.glucagon === "expired" ? "Glukagon był na miejscu, ale przeterminowany, więc nie został podany." : "Przed przyjazdem ZRM nikt nie mógł podać glukagonu.",
    consider: "Ustal " + (ctx.adultPatient ? "z pacjentem, rodziną i opiekunami" : "z rodziną i szkołą") + ", gdzie jest glukagon, kto go poda i kiedy kończy się jego ważność, oraz kto pilnuje wymiany.",
    evidence: ["isped-2024-hypo"] });
  if (ctx.adult === false) out.push({ id: "ep-alone", priority: "pilne", finding: "Epizod bez dorosłego w pobliżu: ciężka hipoglikemia wymaga pomocy innej osoby.",
    consider: "Ustal plan na czas bez drugiej osoby: kto dostaje alarmy czujnika, kto może szybko przyjść i czy pacjent zgadza się na udostępnianie lokalizacji w razie alarmu.",
    evidence: ["isped-2024-hypo"] });
  if (ctx.pump) out.push({ id: "ep-pump", priority: "pilne", finding: "Kwasica ketonowa po awarii pompy insulinowej (zatkany zestaw infuzyjny).",
    consider: "Powtórz z rodziną postępowanie przy niewyjaśnionej wysokiej glikemii u osoby z pompą: pomiar ketonów, sprawdzenie zestawu infuzyjnego i zapasowy sposób podawania insuliny według planu zespołu.",
    evidence: ["ispad-2022-dka"] });
  return out;
}
