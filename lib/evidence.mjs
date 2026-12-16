// Evidence register (EBM) as data: every clinical threshold, formula and category used in the code, with its source,
// what kind of evidence that source is, how sure we are that we read it right, and when it was last checked.
// The human-readable register with links and notes is docs/badania/wytyczne.md; tests/evidence.mjs keeps the two in
// step and fails when a threshold or formula in the code has no entry here. No dependencies.
//
// Changing an entry here never changes a rule: the values live in lib/cgm-metrics.mjs and lib/diabetes-calc.mjs.
// A new guideline version means: check, update `checked`, and if a value changes, change it there with a test.

export const EVIDENCE_AS_OF = "2026-12-16";

// How sure we are that the entry matches the source (the labels of docs/badania/wytyczne.md).
export const CERTAINTY = Object.freeze({
  PT: "potwierdzone w pełnym tekście",
  S: "potwierdzone w streszczeniu lub wynikach wyszukiwania",
  M: "z wiedzy modelu, do sprawdzenia",
});

// What kind of evidence the source itself is. A grade (e.g. ADA A, B, C, E) is recorded only where the source gives
// one and we saw it; otherwise `grade` stays null rather than being guessed.
export const KINDS = Object.freeze({
  guideline: "wytyczne towarzystwa naukowego",
  consensus: "konsensus ekspertów",
  derivation: "wzór z badania (walidacja w populacji badania)",
  reference: "tabela referencyjna",
  convention: "konwencja krajowa",
  constant: "stała przeliczeniowa",
});

/** @typedef {keyof typeof CERTAINTY} Certainty */
/** @typedef {keyof typeof KINDS} Kind */
/**
 * @typedef {object} EvidenceEntry
 * @property {string} id
 * @property {string} title
 * @property {string} citation
 * @property {string} [doi]
 * @property {string} [pmc]
 * @property {Kind} kind
 * @property {Certainty} certainty
 * @property {string} checked  YYYY-MM-DD
 * @property {string} statement
 * @property {"A"|"B"|"C"|"E"|null} grade  the source's own grade, only when seen in the source
 * @property {number} reviewMonths
 * @property {readonly string[]} covers  paths of the values in the code this entry stands behind
 * @property {readonly string[]} usedIn  "file:export"
 */
/**
 * @param {string} id
 * @param {Omit<EvidenceEntry, "id"|"grade"|"reviewMonths"> & Partial<Pick<EvidenceEntry, "grade"|"reviewMonths">>} o
 * @returns {Readonly<EvidenceEntry>}
 */
const E = (id, o) => Object.freeze({ id, grade: null, reviewMonths: 12, ...o, covers: Object.freeze(o.covers), usedIn: Object.freeze(o.usedIn) });

export const EVIDENCE = Object.freeze([
  E("attd-2019-ranges", {
    title: "Zakresy glikemii w CGM i 14 dni noszenia",
    citation: "Battelino T i wsp. Diabetes Care 2019;42(8):1593-1603", doi: "10.2337/dci19-0028",
    kind: "consensus", certainty: "S", checked: "2026-12-06",
    statement: "Hipoglikemia poziomu 2 <54 mg/dl, poziomu 1 54–69; zakres docelowy 70–180; hiperglikemia poziomu 1 181–250, poziomu 2 >250; profil z 14 dni.",
    covers: ["cgm.thresholds.mg/dL.veryLow", "cgm.thresholds.mg/dL.low", "cgm.thresholds.mg/dL.high", "cgm.thresholds.mg/dL.veryHigh", "cgm.sufficiency.minDays",
      "ebm.HYPO.level1BelowMgdl", "ebm.HYPO.level2BelowMgdl"],
    usedIn: ["lib/cgm-metrics.mjs:DEFINITIONS", "lib/ebm.mjs:classifyHypo"],
  }),
  E("attd-2019-active", {
    title: "Co najmniej 70% aktywnego CGM",
    citation: "Battelino T i wsp. Diabetes Care 2019;42(8):1593-1603", doi: "10.2337/dci19-0028",
    kind: "consensus", certainty: "M", checked: "2026-12-06",
    statement: "Wymóg co najmniej 70% danych z sensora w okresie raportu. Nie potwierdzono w tekście źródła.",
    covers: ["cgm.sufficiency.minActivePercent"], usedIn: ["lib/cgm-metrics.mjs:DEFINITIONS"],
  }),
  E("ispad-2022-cgm", {
    title: "Cele CGM dla osób poniżej 25 lat, progi w mmol/l",
    citation: "ISPAD 2022, cele CGM <25 r.ż.", pmc: "PMC10107615",
    kind: "guideline", certainty: "S", checked: "2026-12-06",
    statement: "Progi 3,0; 3,9; 10,0; 13,9 mmol/l; TIR >70%, <3,9 mmol/l <4%, <3,0 mmol/l <1%.",
    covers: ["cgm.thresholds.mmol/L.veryLow", "cgm.thresholds.mmol/L.low", "cgm.thresholds.mmol/L.high", "cgm.thresholds.mmol/L.veryHigh",
      "ebm.CGM_TARGETS.inRangeMin", "ebm.CGM_TARGETS.belowMax", "ebm.CGM_TARGETS.veryLowMax", "ebm.CGM_TARGETS.aboveMax", "ebm.CGM_TARGETS.veryHighMax", "ebm.CGM_TARGETS.cvMax"],
    usedIn: ["lib/cgm-metrics.mjs:DEFINITIONS", "lib/ebm.mjs:cgmRecommendations", "lib/ebm.mjs:triageSignals"],
  }),
  E("ispad-2024-targets", {
    title: "Czas w wąskim zakresie (70–140 mg/dl, 3,9–7,8 mmol/l)",
    citation: "ISPAD 2024, Glycemic Targets. Horm Res Paediatr 2024;97(6)", pmc: "PMC11854972",
    kind: "guideline", certainty: "S", checked: "2026-12-06",
    statement: "„Time in tight range” wśród metryk CGM. Granice wąskiego zakresu: do potwierdzenia w pełnym tekście.",
    covers: ["cgm.thresholds.mg/dL.tightHigh", "cgm.thresholds.mmol/L.tightHigh"], usedIn: ["lib/cgm-metrics.mjs:DEFINITIONS"],
  }),
  E("gmi-2018", {
    title: "GMI ze średniej glikemii",
    citation: "Bergenstal RM i wsp. Diabetes Care 2018;41(11):2275-2280", doi: "10.2337/dc18-1581",
    kind: "derivation", certainty: "S", checked: "2026-12-06", reviewMonths: 36,
    statement: "GMI (%) = 3,31 + 0,02392 × średnia glikemia (mg/dl).",
    covers: ["cgm.gmi.intercept", "cgm.gmi.slopePerMgdl", "calc.SOURCES.gmi"], usedIn: ["lib/cgm-metrics.mjs:DEFINITIONS", "lib/diabetes-calc.mjs:estimatedA1c"],
  }),
  E("glucose-molar", {
    title: "Przeliczenie glukozy mg/dl ↔ mmol/l",
    citation: "Masa molowa glukozy 180,16 g/mol", kind: "constant", certainty: "M", checked: "2026-12-08", reviewMonths: 120,
    statement: "1 mmol/l = 18,0182 mg/dl. Progi w mmol/l biorą się ze źródła, a nie z przeliczenia.",
    covers: ["cgm.mgdlPerMmol"], usedIn: ["lib/cgm-metrics.mjs:DEFINITIONS", "lib/diabetes-calc.mjs:estimatedA1c"],
  }),
  E("adag-2008", {
    title: "Szacowane HbA1c (eA1c) ze średniej glikemii",
    citation: "Nathan DM i wsp. (ADAG). Diabetes Care 2008;31(8):1473-1478", doi: "10.2337/dc08-0545",
    kind: "derivation", certainty: "M", checked: "2026-12-08", reviewMonths: 36,
    statement: "eAG (mg/dl) = 28,7 × HbA1c − 46,7; w aplikacji odwrócone.",
    covers: ["calc.SOURCES.eA1c"], usedIn: ["lib/diabetes-calc.mjs:estimatedA1c"],
  }),
  E("ww-wbt", {
    title: "Wymienniki węglowodanowe (WW) i białkowo-tłuszczowe (WBT)",
    citation: "Polska konwencja dietetyczna", kind: "convention", certainty: "M", checked: "2026-12-08",
    statement: "1 WW = 10 g węglowodanów przyswajalnych; 1 WBT = 100 kcal z białka i tłuszczu. Dokumentu PTD 2026 nie otwarto.",
    covers: ["calc.SOURCES.exchanges"], usedIn: ["lib/diabetes-calc.mjs:mealExchanges"],
  }),
  E("who-adult-bmi", {
    title: "BMI i kategorie dla dorosłych",
    citation: "WHO, klasyfikacja BMI dorosłych", kind: "guideline", certainty: "M", checked: "2026-12-08", reviewMonths: 36,
    statement: "BMI = masa / wzrost²; progi 16; 18,5; 25; 30.",
    covers: ["calc.SOURCES.bmi"], usedIn: ["lib/diabetes-calc.mjs:bodyMass"],
  }),
  E("who-2007-bmi", {
    title: "BMI dla wieku 5–19 lat (centyl, z-score)",
    citation: "de Onis M i wsp. Bull WHO 2007;85:660-667 (WHO Reference 2007)", kind: "reference", certainty: "PT", checked: "2026-12-08", reviewMonths: 36,
    statement: "Tabela LMS z repozytorium WHO anthroplus, zgodność 919/919 z zestawem testowym WHO. Kategorie (>+2 SD otyłość, >+1 SD nadwaga, <−2 SD szczupłość, <−3 SD ciężka szczupłość) z wiedzy modelu.",
    covers: ["calc.SOURCES.whoBmi"], usedIn: ["lib/diabetes-calc.mjs:bodyMass", "lib/who-bmi.mjs:WHO_BMI_MALE", "lib/who-bmi.mjs:WHO_BMI_FEMALE"],
  }),
  E("ckd-epi-2021", {
    title: "eGFR u dorosłych (CKD-EPI 2021, bez rasy)",
    citation: "Inker LA i wsp. N Engl J Med 2021;385:1737-1749", doi: "10.1056/NEJMoa2102953",
    kind: "derivation", certainty: "S", checked: "2026-12-08", reviewMonths: 36,
    statement: "142 × min(Scr/κ,1)^α × max(Scr/κ,1)^−1,200 × 0,9938^wiek × 1,012 (K); tylko od 18 lat.",
    covers: ["calc.SOURCES.ckdEpi"], usedIn: ["lib/diabetes-calc.mjs:egfr"],
  }),
  E("schwartz-2009", {
    title: "eGFR u dzieci (przyłóżkowy wzór Schwartza, CKiD)",
    citation: "Schwartz GJ i wsp. J Am Soc Nephrol 2009;20:629-637", pmc: "PMC2653687",
    kind: "derivation", certainty: "S", checked: "2026-12-08", reviewMonths: 36,
    statement: "eGFR = 0,413 × wzrost (cm) / kreatynina (mg/dl); wyprowadzony na dzieciach 1–16 lat.",
    covers: ["calc.SOURCES.schwartz"], usedIn: ["lib/diabetes-calc.mjs:egfr"],
  }),
  E("kdigo-2024", {
    title: "Kategorie G i A oraz siatka ryzyka w przewlekłej chorobie nerek",
    citation: "KDIGO 2024 Clinical Practice Guideline for CKD", kind: "guideline", certainty: "M", checked: "2026-12-08",
    statement: "G1 ≥90 … G5 <15 ml/min/1,73 m²; A1 <30, A2 30–300, A3 >300 mg/g; siatka ryzyka G × A.",
    covers: ["calc.SOURCES.kdigo"], usedIn: ["lib/diabetes-calc.mjs:gStage", "lib/diabetes-calc.mjs:aStage", "lib/diabetes-calc.mjs:kidneyRisk"],
  }),
  E("homa-1985", {
    title: "HOMA1-IR (insulinooporność)",
    citation: "Matthews DR i wsp. Diabetologia 1985;28:412-419", kind: "derivation", certainty: "M", checked: "2026-12-08", reviewMonths: 36,
    statement: "glukoza (mg/dl) × insulina (µU/ml) / 405; tylko na czczo; bez sensu przy insulinie egzogennej.",
    covers: ["calc.SOURCES.homa"], usedIn: ["lib/diabetes-calc.mjs:homaIr"],
  }),
  E("ispad-2022-dka", {
    title: "Kryteria rozpoznania i ciężkość kwasicy ketonowej (DKA) u dzieci",
    citation: "Glaser N i wsp. ISPAD 2022: DKA i HHS. Pediatr Diabetes 2022;23:835-856", doi: "10.1111/pedi.13406",
    kind: "guideline", certainty: "PT", checked: "2026-12-14", grade: "C",
    statement: "Potrzebne wszystkie trzy: glukoza >11 mmol/l (200 mg/dl); pH żylne <7,3 lub HCO3 <18 mmol/l; β-hydroksymaślan ≥3 mmol/l (lub ketony w moczu ≥2+). Postać łagodna pH <7,3 lub HCO3 <18; umiarkowana pH <7,2 lub HCO3 <10; ciężka pH <7,1 lub HCO3 <5. Stopień C przy kryteriach w streszczeniu; przy podziale na ciężkość stopnia nie podano.",
    covers: ["ebm.DKA.glucoseMgdl", "ebm.DKA.ph", "ebm.DKA.bicarbonate", "ebm.DKA.ketonesMmol", "ebm.DKA.moderate.ph", "ebm.DKA.moderate.bicarbonate", "ebm.DKA.severe.ph", "ebm.DKA.severe.bicarbonate"],
    usedIn: ["lib/ebm.mjs:classifyDka", "lib/ebm.mjs:episodeRecommendations", "lib/ebm.mjs:triageSignals", "lib/ebm.mjs:contextRecommendations"],
  }),
  E("isped-2024-hypo", {
    title: "Ciężka hipoglikemia u dzieci: definicja i glukagon",
    citation: "Zucchini S i wsp. (ISPED). Front Endocrinol 2024;15:1387537", doi: "10.3389/fendo.2024.1387537",
    kind: "guideline", certainty: "PT", checked: "2026-12-14",
    statement: "Ciężka hipoglikemia: zdarzenie z zaburzeniem stanu psychicznego lub fizycznego, wymagające pomocy innej osoby, bez progu liczbowego. W domu i w szkole leczona od razu glukagonem. Zalecenia włoskiego towarzystwa, zgodne z ISPAD 2022; rozdziału ISPAD 2022 o hipoglikemii nie otwarto.",
    covers: [], usedIn: ["lib/ebm.mjs:classifyHypo", "lib/ebm.mjs:episodeRecommendations", "lib/ebm.mjs:sorCriteria", "lib/ebm.mjs:contextRecommendations"],
  }),
  E("isped-2024-after", {
    title: "Po leczeniu ciężkiej hipoglikemii: kontrola, objawy po glukagonie, kiedy szpital",
    citation: "Zucchini S i wsp. (ISPED). Front Endocrinol 2024;15:1387537, rozdz. 5 i 7", doi: "10.3389/fendo.2024.1387537",
    kind: "guideline", certainty: "PT", checked: "2026-12-16",
    statement: "Ponowny pomiar i węglowodany co 15 minut aż do ustąpienia hipoglikemii; nudności i wymioty to częste działania niepożądane glukagonu; w szpitalu glukoza dożylnie, przedłużana przy nawracającej hipoglikemii, gdy dziecko nie może przyjąć dość węglowodanów doustnie; zaburzenia poznawcze zwykle ustępują w ciągu godziny od wyrównania, po ciężkim epizodzie powrót może trwać do 36 godzin. Przeczytano rozdziały 1–7; rozdziałów 8–10 nie.",
    covers: [], usedIn: ["lib/ebm.mjs:zrmCriteria", "lib/ebm.mjs:sorCriteria", "lib/ebm.mjs:contextRecommendations"],
  }),
  E("isped-2024-exercise", {
    title: "Wysiłek fizyczny jako przyczyna hipoglikemii i jej zapobieganie",
    citation: "Zucchini S i wsp. (ISPED). Front Endocrinol 2024;15:1387537, rozdz. 4.2 i 6", doi: "10.3389/fendo.2024.1387537",
    kind: "guideline", certainty: "PT", checked: "2026-12-16",
    statement: "Wysiłek zwiększa ryzyko hipoglikemii (większe zużycie glukozy, wyczerpanie glikogenu, większa wrażliwość na insulinę); ryzyko większe przy wysiłku tlenowym, zaraz po wysiłku i 7–12 godzin po nim. Zapobieganie: pomiar glikemii przed wysiłkiem, węglowodany przed i po wysiłku, zmniejszenie insuliny według planu.",
    covers: [], usedIn: ["lib/ebm.mjs:exerciseRecommendation", "lib/ebm.mjs:contextRecommendations"],
  }),
  E("isped-2024-alcohol", {
    title: "Alkohol a hipoglikemia u nastolatków",
    citation: "Zucchini S i wsp. (ISPED). Front Endocrinol 2024;15:1387537, rozdz. 4.1 i 3.1", doi: "10.3389/fendo.2024.1387537",
    kind: "guideline", certainty: "PT", checked: "2026-12-16",
    statement: "Alkohol jest częsty u nastolatków z cukrzycą typu 1; glikemia spada głównie 8–12 godzin po piciu, więc ryzyko hipoglikemii jest większe w czasie snu; najlepszą ochroną jest świadomość tego działania, zwłaszcza przy alkoholu bez węglowodanów; w rejestrze DPV alkohol wiązał się z częstszą ciężką hipoglikemią. Zalecenia oparte głównie na praktyce, mało badań. Tekst nie mówi, że glukagon działa po alkoholu słabiej.",
    covers: [], usedIn: ["lib/ebm.mjs:contextRecommendations"],
  }),
  E("isped-2024-school", {
    title: "Hipoglikemia w szkole: szkolenie personelu i plan cukrzycy",
    citation: "Zucchini S i wsp. (ISPED). Front Endocrinol 2024;15:1387537, rozdz. 5.5 i 5.2", doi: "10.3389/fendo.2024.1387537",
    kind: "guideline", certainty: "PT", checked: "2026-12-16",
    statement: "Personel szkoły powinien przejść szkolenie w rozpoznawaniu objawów hipoglikemii; szkolny plan cukrzycy określa indywidualne objawy i wartości glikemii, przy których personel działa i podaje glukagon; w szkole ciężką hipoglikemię leczy się od razu glukagonem; glukometr w szkolnym zestawie pierwszej pomocy.",
    covers: [], usedIn: ["lib/ebm.mjs:contextRecommendations"],
  }),
  E("ispad-2022-hypo", {
    title: "ISPAD 2022: hipoglikemia u dzieci i młodzieży (zalecenia)",
    citation: "Abraham MB, Karges B, Dovc K i wsp. ISPAD Clinical Practice Consensus Guidelines 2022: Assessment and management of hypoglycemia in children and adolescents with diabetes; przeczytano wersję francuską z ispad.org, rozdz. 1–7",
    kind: "guideline", certainty: "PT", checked: "2026-12-16",
    statement: "Częste czynniki wyzwalające: nadmiar insuliny, pominięty posiłek, wysiłek, sen, u nastolatków alkohol. Gdy odczyt czujnika nie pasuje do obrazu klinicznego, zaleca się pomiar z palca; glukometr ma być zawsze dostępny do natychmiastowego potwierdzenia. Glukagon łatwo dostępny dla rodziców i opiekunów przeszkolonych w jego podaniu; dziecko nosi identyfikator cukrzycy. Czytano tłumaczenie francuskie, rozdziały 8–11 nieprzeczytane.",
    covers: [], usedIn: ["lib/ebm.mjs:contextRecommendations"],
  }),
  E("nasemso-2017-release", {
    title: "Kryteria pozostawienia na miejscu po leczeniu hipoglikemii przez zespół ratownictwa (dorośli)",
    citation: "NASEMSO National Model EMS Clinical Guidelines 2017, za: Arbona Calderón DI, NAEMSP 2018; kurs NAEMSP 2025 „Diabetic Emergencies”",
    kind: "consensus", certainty: "S", checked: "2026-12-16", reviewMonths: 12,
    statement: "Pozostawienie rozważa się tylko przy spełnieniu wszystkich warunków: powrót do prawidłowego stanu świadomości, glikemia kontrolna powyżej progu, możliwość zjedzenia posiłku, dorosły zostaje z pacjentem, brak drgawek i innych objawów, znana przyczyna, prawidłowe parametry życiowe. Model dla dorosłych; kryteriów dla dzieci źródła nie podają. Próg glikemii z protokołu (80 mg/dl) nie jest używany w kodzie; system porównuje z progiem hipoglikemii ATTD. Dokumentu NASEMSO nie otwarto.",
    covers: [], usedIn: ["lib/ebm.mjs:zrmCriteria", "lib/ebm.mjs:contextRecommendations"],
  }),
]);

// Which entries stand behind each calculator's result.
/** @type {Readonly<Record<string, readonly string[]>>} */
export const CALC_EVIDENCE = Object.freeze({
  a1c: ["adag-2008", "gmi-2018", "glucose-molar"], meal: ["ww-wbt"], bmi: ["who-adult-bmi", "who-2007-bmi"],
  egfr: ["ckd-epi-2021", "schwartz-2009"], kidney: ["kdigo-2024"], homa: ["homa-1985"],
});

const byId = new Map(EVIDENCE.map(e => [e.id, e]));

/**
 * Short form for a calculator result: the same on the server and in the offline service worker.
 * @param {string} calculator
 */
export function evidenceFor(calculator) {
  return (CALC_EVIDENCE[calculator] || []).map(id => {
    const e = /** @type {Readonly<EvidenceEntry>} */ (byId.get(id));
    return { id, title: e.title, kind: KINDS[e.kind], certainty: e.certainty, certaintyText: CERTAINTY[e.certainty], grade: e.grade, checked: e.checked };
  });
}

/**
 * The day a review is due: `checked` plus `reviewMonths`, as YYYY-MM-DD.
 * @param {Pick<EvidenceEntry, "checked"|"reviewMonths">} e
 */
export function reviewDue(e) {
  const [y, m, d] = e.checked.split("-").map(Number);
  const due = new Date(Date.UTC(y, m - 1 + e.reviewMonths, d));
  return due.toISOString().slice(0, 10);
}

/**
 * The whole register for the "Na czym to się opiera" card, with what is overdue for review on the given day.
 * @param {string} today  YYYY-MM-DD
 */
export function evidenceList(today) {
  return {
    asOf: EVIDENCE_AS_OF, certainty: CERTAINTY, kinds: KINDS,
    entries: EVIDENCE.map(e => ({ ...e, kindText: KINDS[e.kind], certaintyText: CERTAINTY[e.certainty], due: reviewDue(e), overdue: reviewDue(e) <= today })),
    note: "Rejestr pokazuje, skąd pochodzą progi i wzory. Nie jest zaleceniem dla konkretnej osoby.",
  };
}

/**
 * Short form of named entries for decision support (lib/ebm.mjs): enough to show where a rule comes from and how sure we are.
 * Unknown ids are left out. Keyed by id.
 * @param {readonly string[]} ids
 */
export function evidenceBrief(ids) {
  /** @type {Record<string, object>} */
  const out = {};
  for (const id of ids) {
    const e = byId.get(id);
    if (!e) continue;
    out[id] = { id, short: e.citation.split(/[.,(]/)[0].trim(), title: e.title, citation: e.citation, doi: e.doi ?? null, pmc: e.pmc ?? null,
      kind: KINDS[e.kind], grade: e.grade, certainty: e.certainty, certaintyText: CERTAINTY[e.certainty], checked: e.checked };
  }
  return out;
}
