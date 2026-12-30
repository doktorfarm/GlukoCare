// Wyniki badawczego modelu hipo30 pokazywane na stronie startowej (sekcja „Na jakich danych sprawdzono model”).
// Jedno źródło liczb dla strony i testów. Liczby przepisane z raportów w folderze projektu:
//   hipo30-diadata/walidacja-54-noc-wiek.md (DiaData SDBI, 2026-12-24) oraz walidacja-diadata.md (DiaData MDB),
//   a trening wewnętrzny z research/hipo30 (PEDAP + DCLP5). Nie zmieniaj ich bez nowego raportu.
// To wynik historyczny na danych publicznych. Model nie działa w aplikacji i niczego nie dawkuje.

export const HIPO_VALIDATION = Object.freeze({
  // Trening i sprawdzian wewnętrzny (dzieci spoza treningu, 5-krotnie po osobach).
  internal: Object.freeze({ people: 199, ages: "2–13", sets: "PEDAP i DCLP5", pump: "Tandem Control-IQ", falsePerDay: "2–3", model: 93, trend: 85 }),
  // Walidacja zewnętrzna: wariant tylko z CGM, uczony na samym PEDAP, oceniony na osobach z innych badań.
  external: Object.freeze({
    trainKids: 103, trainAges: "2–6",
    people: 1172, days: "172 tys.", dbCount: 7,
    dbs: "RT-CGM, DLCP3, RBG, WISDM, SHD, DDATSHR, HUPA-UCM",
    source: "DiaData (Zenodo, licencja CC BY-NC 4.0, tylko badania)",
    falsePerDay: "1,5",
    rows: Object.freeze([
      Object.freeze({ id: "lt70", label: "spadki poniżej 70 mg/dl", model: 88, trend: 73 }),
      Object.freeze({ id: "night70", label: "spadki poniżej 70 w nocy (0:00–6:00)", model: 86, trend: 58 }),
      Object.freeze({ id: "lt54", label: "spadki poniżej 54 mg/dl (do 60 min wcześniej)", model: 76, trend: 66 }),
    ]),
    ages: Object.freeze([
      Object.freeze({ ages: "7–12 lat", people: 76, model: 69, trend: 59 }),
      Object.freeze({ ages: "13–17 lat", people: 158, model: 66, trend: 57 }),
      Object.freeze({ ages: "18–25 lat", people: 91, model: 64, trend: 54 }),
      Object.freeze({ ages: "26–59 lat", people: 384, model: 78, trend: 68 }),
      Object.freeze({ ages: "60+ lat", people: 263, model: 82, trend: 74 }),
      Object.freeze({ ages: "60–100 lat (SHD)", people: 200, model: 74, trend: 60 }),
    ]),
    // Odsetek spadków < 54, przed którymi glukoza przez całą godzinę była już poniżej 70: tu żaden alarm przewidujący nie zadziała.
    alreadyLowPct: 19,
  }),
  // Pierwsza walidacja zewnętrzna na szerszym zestawie baz (MDB, bez wieku), te same zasady liczenia.
  wider: Object.freeze({ people: 1320, dbCount: 10, model: 82, trend: 69 }),
});

// Uczciwe zastrzeżenia: każde musi być widoczne na stronie (sprawdza to tests/landing-sense.mjs).
export const HIPO_CAVEATS = Object.freeze([
  "Dane historyczne z badań, nie test z rodzinami ani w szkole.",
  "Model widzi tylko odczyty CGM: bez insuliny, posiłków i wieku.",
  "Brak danych o ciężkich zdarzeniach (gdy potrzebna jest pomoc innej osoby) i o glukagonie.",
  "Najmłodsze dzieci (2–6 lat) są tylko w treningu, więc dla nich nie ma wyniku zewnętrznego.",
  "To makieta badawcza, nie wyrób medyczny. Model nie działa w aplikacji.",
]);
