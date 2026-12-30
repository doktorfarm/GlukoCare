// Two systems, one goal: a fictional diabetes clinic (poradnia, view K) and a fictional emergency department (SOR,
// view E) working on the same fictional patient. Pure functions, no dependencies. The worker keeps one case per account
// (drizzle/0010_loop.sql) and adds the decision support of lib/ebm.mjs and the citations of lib/evidence.mjs.
//
// What the case never mixes up (CLAUDE.md):
// - a message that is sent is not delivered; a message that failed is not "pending"; delivered is not read; read is not
//   taken over. Only an explicit acceptance moves the lead (owner) from one system to the other;
// - a contact with the family is not proof that help was given, and "no contact" leaves the case open;
// - a request made on an older version of the case is refused (409), so a late click can never move the owner back.
// Delivery and timeout times are demo parameters, passed in by the worker, not clinical rules. Nothing leaves the demo.
//
// After the clinic takes the discharge over, it plans the follow-up visit in the clinic itself (FOLLOW_UP) and hands tasks
// to its care network: the information for a primary-care point (Q; primary care reads it, it does not take the lead), a team of
// trained carers (Z) and a volunteer (W), watched by a supervisor (N). Each task keeps the same separations: sent,
// delivered, taken, done or declined. A task nobody takes within the window is overdue; only the supervisor moves it to
// the next participant, and the old one is withdrawn, so a late "taken" or "done" from it is refused. A volunteer gets
// no clinical data and no clinical task. The loop closes only after the supervisor confirmed every task done.
//
// In the school case the ambulance crew (M) comes after glucagon was given: it records its findings (control glucose,
// consciousness, vital signs, eating, vomiting, injury, cause), the system lists the criteria for transport from
// lib/ebm.mjs, and the crew decides: transport to the SOR, or leave the child at the scene with an adult and send its
// card to the clinic. At the SOR, after assessment and observation, the doctor decides: discharge home or admission.
// The criteria only point; every decision is a person's step, and the log keeps which criteria were met at that moment.

export class LoopError extends Error {
  /** @param {string} message @param {number} [status] */
  constructor(message, status = 400) { super(message); this.status = status; }
}

/** @typedef {"K"|"E"|"M"|"Q"|"Z"|"W"|"N"} System  K poradnia prowadząca, E SOR, M zespół ZRM, Q punkt POZ, Z zespół opiekunów, W wolontariusz, N nadzór */
/** @typedef {"Q"|"Z"|"W"} TaskRole */
/** @typedef {"visit"|"training"|"support"} TaskKind  "visit" (name kept for stored cases) is the information for the primary-care doctor; the follow-up visit itself is the clinic's (FOLLOW_UP) */
/** @typedef {{id:string, name:string, openNow?:boolean|null}} Participant */
/** @typedef {{id:string, kind:TaskKind, role:TaskRole, to:string, toName:string, sent:number, linkDown:boolean, taken:number|null, done:number|null, declined:number|null, withdrawn:number|null, attempt:number}} Task */
/** @typedef {"hypo"|"dka"} Scenario */
/** @typedef {"request"|"summary"|"discharge"|"zrm"} MsgKind */
/** @typedef {{id:string, kind:MsgKind, from:System, to:System, sent:number, linkDown:boolean, read:number|null, accepted:number|null, attempt:number}} Msg */
/** @typedef {{at:number, who:System|"system", what:string, net?:boolean}} LogEntry */
/**
 * @typedef {object} LoopCase
 * @property {string} id
 * @property {number} version
 * @property {Scenario} scenario
 * @property {string} [variant]  a key of VARIANTS[scenario]; absent in cases stored before variants
 * @property {number} created
 * @property {System} owner
 * @property {boolean} linkDown
 * @property {Msg[]} msgs
 * @property {{arrived:number|null, triaged:number|null, triageWithClinicData:boolean|null, assessed:number|null, labs:Record<string, unknown>|null, discharged:number|null, decision?:SorDecision|null, decided?:number|null, findings?:Record<string, unknown>|null, guardian?:{at:number, result:"ok"|"none"}[]}} sor
 * @property {ZrmState|null} [zrm]  the ambulance crew in the school case; null when no crew goes, absent in older cases
 * @property {{contact:{at:number, result:"ok"|"none"}[], followUp:number|null, closed:number|null}} poz
 * @property {{dispatched:number|null, confirmed:number|null, tasks:Task[]}} net
 * @property {LogEntry[]} log
 * @property {SensorState} [sensor]  absent in cases stored before the sensor stage
 * @property {Entry[]} [entries]  manual entries in the clinic system; absent in cases stored before them
 */
/** @typedef {"transport"|"stay"} ZrmDecision */
/** @typedef {"discharge"|"admit"} SorDecision */
/** @typedef {{arrived:number|null, assessed:number|null, findings:Record<string, unknown>|null, decision:ZrmDecision|null, decided:number|null}} ZrmState */
/** @typedef {"glucose"|"diagnosis"|"meal"} EntryType */
/** @typedef {{id:string, at:number, type:EntryType, input:Record<string, unknown>}} Entry */
/** @typedef {{start:number, gaps:{from:number, to:number|null}[]}} SensorState */
/** @typedef {{veryLow:number, low:number, high:number, veryHigh:number}} GlucoseThresholds */
/**
 * The clock of the demo. sensorEvery: ms between two replayed readings (each stands for 5 minutes); sensorStale: after
 * this long without a reading the last one is shown as old; clinicOpen: whether the fictional diabetes clinic is open now
 * (lib/zrm.mjs hours on the Warsaw clock, passed in by the worker; null or absent when unknown); glucose: the consensus thresholds in mg/dl, passed in by the
 * worker from lib/cgm-metrics.mjs so this module adds no clinical rule of its own.
 * @typedef {{now:number, delivery:number, timeout:number, taskWindow?:number, sensorEvery?:number, sensorStale?:number, glucose?:GlucoseThresholds, clinicOpen?:boolean|null}} Clock
 */

export const SYSTEMS = Object.freeze({ K: "Poradnia", E: "SOR", M: "ZRM", Q: "Punkt POZ", Z: "Zespół opiekunów", W: "Wolontariusz", N: "Nadzór" });
/** Fictional people of the care network. The primary-care points come from the fictional town of lib/zrm.mjs (the worker passes them). */
export const TEAMS = Object.freeze([
  Object.freeze({ id: "zespol-szkola", name: "Zespół opiekunów: szkoła (fikcyjny)" }),
  Object.freeze({ id: "zespol-dom", name: "Zespół opiekunów: dom (fikcyjny)" }),
]);
export const VOLUNTEERS = Object.freeze([
  Object.freeze({ id: "wolontariusz-ania", name: "Wolontariusz 1 (fikcyjny)" }),
  Object.freeze({ id: "wolontariusz-marek", name: "Wolontariusz 2 (fikcyjny)" }),
]);
export const SUPERVISOR = Object.freeze({ id: "nadzor", name: "Nadzór koordynacji (fikcyjny)" });
/** What each task asks; the trained-carer task follows the episode (EBM recommendation ep-hypo3 or ep-dka). */
export const TASK_TEXT = Object.freeze({
  visit: "Informacja dla lekarza rodzinnego: pobyt na SOR, przyczyna epizodu i zmiany w planie. Wizytę kontrolną i nowy plan prowadzi poradnia diabetologiczna; POZ potwierdza, że informację przeczytał, i uwzględnia ją przy najbliższej wizycie.",
  training: Object.freeze({ hypo: "Ćwiczenie z opiekunami w szkole: rozpoznanie ciężkiej hipoglikemii, podanie glukagonu według planu i postępowanie w dni z WF.", dka: "Ćwiczenie z rodziną: zasady dni choroby i pomiar ketonów." }),
  support: "Wsparcie organizacyjne rodziny: przypomnienie o wizycie i dojazd. Bez czynności medycznych i bez danych medycznych.",
});
export const TASK_TITLES = Object.freeze({ visit: "Informacja dla POZ", training: "Ćwiczenie z opiekunami", support: "Wsparcie organizacyjne" });
const ROLE_OF = /** @type {const} */ ({ visit: "Q", training: "Z", support: "W" });
/** The fictional clinic's hours (lib/zrm.mjs "diab-dzieci"). The clinic does not watch the case around the clock: a card
 * that comes while it is closed waits in GlukoCare and is read on the next working day. The demo does not wait for it. */
export const CLINIC_HOURS = "pn–pt 8:00–15:00";
/** Whether the clinic reads this card outside its hours: closed now on the Warsaw clock, or the story happens at night. */
export const clinicClosed = (/** @type {LoopCase} */ k, /** @type {Clock} */ c) => c.clinicOpen === false || variantOf(k).cause === "night";
const CLOSED_NOTE = " Poradnia była zamknięta (" + CLINIC_HOURS + "): karta czekała w GlukoCare do najbliższego dnia roboczego; w pokazie bez czekania.";
/** What the clinic plans when it takes the case over: the follow-up is in the diabetes clinic, not in primary care (same as /sciezka). */
export const FOLLOW_UP = Object.freeze({
  hypo: "Wizyta kontrolna w poradni diabetologicznej; recepta na nowy zestaw glukagonu.",
  dka: "Wizyta kontrolna w poradni diabetologicznej; plan dnia choroby i zapasy.",
});
export const SITES = Object.freeze({ K: "Poradnia diabetologiczna dla dzieci (fikcyjna)", E: "SOR, Szpital Demo (fikcyjny)" });
/** Fictional patient per scenario; the 14-day CGM report comes from the synthetic profile named here. */
export const PATIENTS = Object.freeze({
  hypo: Object.freeze({ name: "Osoba", age: 12, profile: "SYN-02", story: "Po lekcji WF nieprzytomna w szkole; opiekun podał glukagon, przyjechał ZRM." }),
  dka: Object.freeze({ name: "Osoba", age: 14, profile: "SYN-03", story: "Wymioty i ból brzucha od rana, przywieziony przez rodziców." }),
});
/**
 * Variants of each scenario: where the patient is, who is around, what is at hand and the likely cause. A variant changes the
 * story, the place, the demo findings and the points for the clinic, never a threshold or a rule. Each one is fictional.
 * glucagon: what happened with the rescue glucagon before the crew came; adult: an adult is with the patient and can stay;
 * adultPatient: the patient is an adult (the release criteria of lib/ebm.mjs come from protocols for adults).
 * sensorGap: readings (by index) the system never gets, the phone being out of range; siteE/dest: the other hospital the crew
 * drives to; route: a key of DISTRICT.zrmRoutes other than the place; by/arrival: who comes and why the road does not serve;
 * newOnset: no known diabetes yet, so no sensor and no card in any clinic.
 * guardian: what the hospital hears when it calls the family before a discharge with nobody safe at home (demo; "ok" if absent).
 * @typedef {{label:string, at:string, age?:number, story:string, cause?:string, glucagon?:"given"|"none"|"expired", adult:boolean,
 *   adultPatient?:boolean, pump?:boolean, site?:string, training?:string, onway?:string, flags?:readonly string[],
 *   sensorGap?:readonly [number, number], siteE?:string, dest?:string, route?:string, by?:string, arrival?:string, newOnset?:boolean,
 *   zrm?:Record<string, unknown>, sor?:Record<string, unknown>, guardian?:"ok"|"none"}} Variant
 */
export const VARIANTS = Object.freeze({
  hypo: Object.freeze({
    wf: Object.freeze({ label: "Po lekcji WF w szkole", at: "szkola", story: PATIENTS.hypo.story, cause: "exercise", glucagon: "given", adult: true }),
    night: Object.freeze({ label: "W nocy, kilka godzin po treningu", at: "dom", age: 13,
      story: "Wieczorem trening piłki nożnej; o 3:00 w nocy rodzic nie może dobudzić dziecka, alarm czujnika. Rodzic podał glukagon i wezwał ZRM.",
      cause: "night", glucagon: "given", adult: true,
      training: "Ćwiczenie z rodziną: późna hipoglikemia po wysiłku, alarmy nocne czujnika i podanie glukagonu według planu.",
      zrm: { glucoseMgdl: 104, avpu: "A", canEat: true, vomiting: false, cause: "night" } }),
    noglucagon: Object.freeze({ label: "W szkole, glukagon przeterminowany", at: "szkola", age: 11,
      story: "Nieprzytomna na przerwie w szkole. Glukagon w szkolnej apteczce był przeterminowany, więc opiekun go nie podał; ZRM leczył na miejscu według własnych procedur.",
      cause: "meal", glucagon: "expired", adult: true,
      training: "Ćwiczenie z opiekunami w szkole: rozpoznanie ciężkiej hipoglikemii, sprawdzanie dat ważności glukagonu i jego podanie według planu.",
      zrm: { glucagonGiven: false, glucoseMgdl: 92, avpu: "A", canEat: true, vomiting: false, cause: "meal" } }),
    alone: Object.freeze({ label: "Sama w parku, bez dorosłego", at: "park", age: 15,
      story: "Wyszła sama z psem do parku. Przechodzień znalazł ją nieprzytomną i wezwał pomoc; aplikacja w telefonie udostępniła ratownikom lokalizację (symulacja).",
      cause: "insulin", glucagon: "none", adult: false,
      training: "Ćwiczenie z rodziną i nastolatkiem: plan na wyjścia bez dorosłego, alarmy czujnika u opiekuna i zgoda na udostępnianie lokalizacji.",
      onway: "Twoja glikemia jest bardzo niska (hipoglikemia). Ratownicy znają miejsce, w którym jesteś (symulacja), i są w drodze.",
      zrm: { glucagonGiven: false, glucoseMgdl: 88, avpu: "A", canEat: true, vomiting: false, adultStays: false, cause: "insulin" } }),
    senior: Object.freeze({ label: "Osoba starsza sama w mieszkaniu", at: "dom-senior", age: 74,
      story: "Mieszka sama. Czujnik alarmuje, a osoba nie odbiera telefonu od córki; aplikacja udostępniła ratownikom lokalizację mieszkania (symulacja).",
      cause: "insulin", glucagon: "none", adult: false, adultPatient: true, site: "Poradnia diabetologiczna (fikcyjna)",
      training: "Ćwiczenie z rodziną: rozpoznanie ciężkiej hipoglikemii, alarmy czujnika u bliskich i plan na pobyt w domu bez drugiej osoby.",
      onway: "Twoja glikemia jest bardzo niska (hipoglikemia). Ratownicy znają adres, pod którym jesteś (symulacja), i są w drodze.",
      zrm: { glucagonGiven: false, glucoseMgdl: 90, avpu: "A", canEat: true, vomiting: false, adultStays: false, cause: "insulin" },
      sor: { safeHome: false } }),
    alcohol: Object.freeze({ label: "Po alkoholu na imprezie", at: "mieszkanie-kolegi", age: 17,
      story: "Wieczorem impreza u kolegi, alkohol bez jedzenia. Nad ranem koledzy nie mogą go dobudzić; wzywają pomoc, nikt nie umie podać glukagonu.",
      cause: "alcohol", glucagon: "none", adult: false,
      training: "Ćwiczenie z nastolatkiem i rodziną: alkohol a późna hipoglikemia we śnie, alarm czujnika u opiekuna, kto ze znajomych wie, co robić.",
      zrm: { glucagonGiven: false, glucoseMgdl: 84, avpu: "A", canEat: true, vomiting: true, adultStays: false, cause: "alcohol" } }),
    cgm: Object.freeze({ label: "Alarm czujnika, potem brak sygnału", at: "dom", age: 10, sensorGap: [12, 15], flags: ["cgm"],
      story: "W nocy alarm niskiej glikemii, potem czujnik przestaje przesyłać odczyty. Rodzic mierzy glikemię glukometrem: wynik potwierdza hipoglikemię, dziecko nie reaguje. Rodzic podał glukagon i wezwał ZRM.",
      cause: "insulin", glucagon: "given", adult: true,
      training: "Ćwiczenie z rodziną: co robić, gdy czujnik nie przesyła odczytów albo jego odczyt nie pasuje do stanu dziecka (pomiar glukometrem).",
      zrm: { glucoseMgdl: 102, avpu: "A", canEat: true, vomiting: false, cause: "insulin" } }),
    insulinError: Object.freeze({ label: "Pomylone pióra z insuliną", at: "dom", age: 13,
      story: "Wieczorem pomylone pióra: zamiast insuliny długo działającej podana szybko działająca. Po godzinie drgawki; rodzic podał glukagon i wezwał ZRM.",
      cause: "insulinError", glucagon: "given", adult: true,
      training: "Ćwiczenie z rodziną: oznaczanie i przechowywanie piór z różnymi insulinami i postępowanie po pomyłce według planu zespołu.",
      zrm: { glucoseMgdl: 78, avpu: "A", canEat: true, vomiting: false, seizure: true, cause: "insulinError" } }),
    camp: Object.freeze({ label: "Obóz daleko od szpitala, bez dojazdu", at: "oboz", age: 12, sensorGap: [13, 15], flags: ["remote"],
      story: "Obóz harcerski w lesie, słaby zasięg. Opiekun podał glukagon; droga dojazdowa jest nieprzejezdna po burzy, więc dyspozytor wysyła śmigłowiec.",
      cause: "exercise", glucagon: "given", adult: true, by: "Śmigłowiec LPR (decyzja dyspozytora, poza systemem)",
      arrival: "Karetka nie dojedzie: droga nieprzejezdna. Czas dolotu śmigłowca zależy od pogody i bazy; system go nie zakłada.",
      training: "Ćwiczenie z kadrą obozu: glukagon i glukometr przy przeszkolonym opiekunie, plan wezwania pomocy przy słabym zasięgu.",
      onway: "Twoja glikemia jest bardzo niska (hipoglikemia). Opiekun pomaga Ci według planu, a ratownicy lecą śmigłowcem.",
      zrm: { glucoseMgdl: 98, avpu: "A", canEat: false, vomiting: true, cause: "exercise" } }),
    school: Object.freeze({ label: "Szkoła, rodzic nieosiągalny", at: "szkola", age: 9, flags: ["school"],
      story: "Na lekcji traci przytomność. Szkoła nie może się dodzwonić do rodziców; nauczyciel podaje glukagon według szkolnego planu i wzywa ZRM.",
      cause: "unknown", glucagon: "given", adult: true,
      training: "Ćwiczenie z personelem szkoły: szkolny plan cukrzycy, objawy i wartości, przy których personel działa, zapasowe kontakty do rodziny.",
      zrm: { glucoseMgdl: 94, avpu: "A", canEat: true, vomiting: false, cause: "unknown" },
      // Nobody of the family answered: the SOR has no one to hand the child to, so discharge is not safe (as on /sciezka).
      // The hospital keeps trying; in the demo it still reaches nobody, so the child stays on the ward and the case stays open.
      sor: { safeHome: false }, guardian: "none" }),
    dementia: Object.freeze({ label: "Osoba starsza z otępieniem", at: "dom-senior", age: 81, flags: ["dementia"],
      story: "Osoba z otępieniem nie pamięta, czy wzięła insulinę, i prawdopodobnie wzięła ją drugi raz. Opiekunka znajduje ją nieprzytomną; glukagonu w domu nie ma.",
      cause: "insulinError", glucagon: "none", adult: true, adultPatient: true, site: "Poradnia diabetologiczna (fikcyjna)",
      training: "Ćwiczenie z rodziną i opiekunką: kto podaje i zapisuje insulinę, rozpoznanie ciężkiej hipoglikemii i wezwanie pomocy.",
      zrm: { glucagonGiven: false, glucoseMgdl: 92, avpu: "V", canEat: false, vomiting: false, cause: "insulinError" },
      sor: { consciousNormal: false } }),
    accident: Object.freeze({ label: "Wypadek: upadek z hulajnogi, nieprzytomne", at: "park", age: 11, flags: ["injury"],
      story: "Upadek z hulajnogi w parku, uderzenie głową; dziecko nie odzyskuje przytomności. Przechodzień wzywa pomoc i widzi opaskę z informacją o cukrzycy. Nie wiadomo, czy najpierw była hipoglikemia, czy uraz.",
      cause: "unknown", glucagon: "none", adult: false,
      training: "Ćwiczenie z rodziną i dzieckiem: identyfikator cukrzycy przy dziecku, alarm czujnika u opiekuna, pomiar glikemii przed jazdą.",
      onway: "Upadłeś i ratownicy są w drodze. Znają miejsce, w którym jesteś (symulacja).",
      zrm: { glucagonGiven: false, glucoseMgdl: 104, avpu: "P", canEat: false, vomiting: true, injury: true, adultStays: false, cause: "unknown" },
      sor: { consciousNormal: false } }),
    flight: Object.freeze({ label: "Zasłabnięcie w samolocie", at: "lotnisko", age: 14, sensorGap: [12, 15], flags: ["flight"],
      story: "W czasie lotu na wakacje słabnie i traci przytomność. Rodzic podaje glukagon z bagażu podręcznego, załoga pomaga z apteczką pokładową i wzywa lekarza spośród pasażerów; kapitan decyduje o lądowaniu awaryjnym. Pokładowe Wi-Fi przerywa, więc odczyty z czujnika przestają dochodzić.",
      cause: "meal", glucagon: "given", adult: true, by: "ZRM na płycie lotniska po lądowaniu awaryjnym (decyzja kapitana i dyspozytora, poza systemem)",
      arrival: "Na pokładzie pomagają załoga i rodzic; karetka czeka na płycie po lądowaniu awaryjnym. Czasu lotu do lądowania system nie zakłada.",
      training: "Ćwiczenie z rodziną: podróż samolotem z cukrzycą (glukagon, glukometr i zapasy w bagażu podręcznym, posiłki w czasie lotu, identyfikator cukrzycy).",
      onway: "Twoja glikemia jest bardzo niska (hipoglikemia). Rodzic i załoga pomagają Ci według planu; po lądowaniu czeka karetka.",
      zrm: { glucoseMgdl: 88, avpu: "A", canEat: false, vomiting: true, cause: "meal" } }),
    redirect: Object.freeze({ label: "Najbliższy SOR nie przyjmuje: inny szpital", at: "szkola", route: "szkola>sor2", siteE: "SOR, Szpital Rejonowy (fikcyjny)", dest: "sor2",
      story: PATIENTS.hypo.story + " Najbliższy SOR nie przyjmuje (brak miejsc), więc ZRM jedzie do innego szpitala; poradnia wysyła kartę tam.",
      cause: "exercise", glucagon: "given", adult: true }),
  }),
  dka: Object.freeze({
    sick: Object.freeze({ label: "Dzień choroby z infekcją", at: "dom", story: PATIENTS.dka.story, cause: "sick", adult: true }),
    pump: Object.freeze({ label: "Awaria pompy insulinowej", at: "dom", age: 16, pump: true,
      story: "Od nocy wysoka glikemia mimo korekt z pompy; rano wymioty i podwyższone ketony. Zestaw infuzyjny okazał się zatkany. Przywieziony przez rodziców.",
      cause: "pump", adult: true,
      training: "Ćwiczenie z rodziną: postępowanie przy podejrzeniu awarii pompy, pomiar ketonów i zapasowy sposób podawania insuliny według planu zespołu." }),
    heat: Object.freeze({ label: "Insulina zepsuta w upale", at: "dom", age: 15, flags: ["heat"],
      story: "Po tygodniu wakacji w upale insulina wożona w samochodzie przestała działać; glikemia rośnie mimo podań, rano wymioty. Przywieziony przez rodziców.",
      cause: "heat", adult: true,
      training: "Ćwiczenie z rodziną: przechowywanie insuliny i glukagonu w upale i mrozie oraz co robić, gdy insulina mogła stracić działanie." }),
    newOnset: Object.freeze({ label: "Pierwsze objawy, cukrzyca nierozpoznana", at: "dom", age: 8, newOnset: true,
      story: "Od dwóch tygodni dużo pije i często oddaje mocz, chudnie; dziś wymioty i senność. Cukrzyca nie była rozpoznana: nie ma czujnika ani karty w poradni. Przywieziony przez rodziców.",
      cause: "newOnset", adult: true, onway: "Źle się czujesz. Rodzice jadą z Tobą do szpitala, gdzie lekarze sprawdzą, co się dzieje.",
      training: "Pierwsze spotkanie edukacyjne z rodziną po rozpoznaniu cukrzycy typu 1, według planu zespołu diabetologicznego." }),
  }),
});
/** The variant of a case; cases stored before variants have the first one. @param {{scenario:Scenario, variant?:string}} k @returns {Variant} */
export function variantOf(k) {
  const all = /** @type {Record<string, Variant>} */ (VARIANTS[k.scenario]);
  return (k.variant && all[k.variant]) || /** @type {Variant} */ (Object.values(all)[0]);
}
/** The fictional patient of a case. @param {{scenario:Scenario, variant?:string}} k */
export function patientOf(k) {
  const v = variantOf(k), p = PATIENTS[k.scenario];
  return { name: p.name, age: v.age ?? p.age, profile: p.profile, story: v.story };
}
/** The kind of place where a variant starts (VARIANTS[..].at); words that fit one place must not leak into another. */
export const SETTING_OF_PLACE = Object.freeze({ szkola: "school", dom: "home", "dom-senior": "home", park: "outdoors", "mieszkanie-kolegi": "party", oboz: "camp", lotnisko: "plane" });
/** Age in Polish with the right noun: 1 rok, 2–4 lata (not 12–14), otherwise lat. @param {number} n */
export function yearsPl(n) {
  const d = n % 10, t = n % 100;
  return n + " " + (n === 1 ? "rok" : d >= 2 && d <= 4 && (t < 12 || t > 14) ? "lata" : "lat");
}
/**
 * Who the patient of a variant is and where, so that every text of the case fits: an older adult is never sent to a school,
 * a child at home is not told about the school's kit, a case at home has no school team. Words only, never a rule.
 * team: the carers' team that gets the training task first (lib/district.mjs), then the others, in order.
 * @param {{scenario:Scenario, variant?:string}} k
 */
export function contextOfCase(k) {
  const v = variantOf(k), p = patientOf(k);
  const setting = /** @type {string} */ (/** @type {Record<string, string>} */ (SETTING_OF_PLACE)[v.at] ?? "home");
  const adult = !!v.adultPatient;
  return Object.freeze({
    setting, adult, age: p.age, ageText: yearsPl(p.age),
    family: adult ? "rodzina" : "rodzice", withFamily: adult ? "z rodziną" : "z rodzicami",
    person: adult ? "pacjent" : "dziecko",
    teams: Object.freeze(setting === "school" ? ["zespol-szkola", "zespol-dom"] : adult ? ["zespol-dom"] : ["zespol-dom", "zespol-szkola"]),
  });
}
/** The findings the autopilot enters at a place for a case. @param {{scenario:Scenario, variant?:string}} k @param {"zrm"|"sor"} place */
export function demoFindingsOf(k, place) {
  const v = variantOf(k);
  return Object.freeze({ ...DEMO_FINDINGS[place], ...(v[place] ?? {}) });
}
/** Fictional lab results the autopilot enters at the SOR; a person can enter others. */
export const DEMO_LABS = Object.freeze({
  hypo: Object.freeze({ glucoseMgdl: 38, neededAssistance: true }),
  dka: Object.freeze({ glucoseMgdl: 420, ph: 7.18, bicarbonate: 9, ketonesMmol: 4.8 }),
});
export const GOAL = "Wspólny cel: pacjent bezpiecznie wraca do domu z planem, który zmniejsza ryzyko kolejnego epizodu.";
export const MSG_TITLES = Object.freeze({ request: "Zapytanie o kartę pacjenta", summary: "Karta przekazania z poradni", discharge: "Karta informacyjna z SOR", zrm: "Karta z wyjazdu ZRM (pacjent zostaje na miejscu)" });
/**
 * Fictional findings the autopilot enters; a person can enter others. The crew finds the child awake after glucagon, with a
 * control glucose back in range, but vomiting (a common effect of glucagon), so the transport criterion is met. At the
 * SOR, after observation, nothing points to admission. Demo data, not a model of either decision.
 */
export const DEMO_FINDINGS = Object.freeze({
  zrm: Object.freeze({ glucagonGiven: true, glucoseMgdl: 96, avpu: "A", canEat: false, vomiting: true, seizure: false, injury: false, vitalsNormal: true, adultStays: true, cause: "exercise" }),
  sor: Object.freeze({ glucoseMgdl: 112, consciousNormal: true, canEat: true, vomiting: false, recurrence: false, safeHome: true }),
});
/** Fields kept for the findings of each place; anything else in the request is dropped. */
export const FINDING_FIELDS = Object.freeze({
  zrm: Object.freeze(["glucagonGiven", "glucoseMgdl", "avpu", "canEat", "vomiting", "seizure", "injury", "vitalsNormal", "adultStays", "cause"]),
  sor: Object.freeze(["glucoseMgdl", "consciousNormal", "canEat", "vomiting", "recurrence", "safeHome"]),
});
export const DECISION_TEXT = Object.freeze({
  transport: "transport na SOR", stay: "pozostaje na miejscu pod opieką dorosłego",
  discharge: "wypis do domu po obserwacji", admit: "przyjęcie na oddział",
});

// The fictional sensor of each scenario: one value every 5 minutes (mg/dl), replayed at demo speed from the case start.
// In the hypo case glucose falls at school; in the DKA case it rises over the morning. Demo data, not a model of either condition.
export const SENSOR_TRACES = Object.freeze({
  hypo: Object.freeze([132, 128, 121, 114, 106, 97, 88, 79, 71, 64, 57, 51, 45, 41, 38, 38]),
  dka: Object.freeze([168, 176, 187, 199, 214, 229, 246, 262, 281, 300, 322, 345, 368, 391, 410, 420]),
});
export const SENSOR_KIND_TEXT = Object.freeze({
  hypo2: "Hipoglikemia poziomu 2 (<54 mg/dl): pilne działanie",
  hypo1: "Hipoglikemia poziomu 1 (<70 mg/dl)",
  range: "W zakresie 70–180 mg/dl",
  hyper1: "Powyżej zakresu (>180 mg/dl)",
  hyper2: "Bardzo wysoka glikemia (>250 mg/dl): sprawdź ketony",
});
export const SENSOR_NOTES = Object.freeze({
  hypo: "Poziomu 3 (stan wymagający pomocy innej osoby) czujnik nie rozpozna: stwierdza go osoba przy pacjencie albo ZRM.",
  dka: "Czujnik nie rozpoznaje kwasicy: kwasicę ketonową potwierdzają badania (glukoza, pH lub HCO₃, ketony) według ISPAD 2022.",
});

// Manual entries in the clinic system: a glucometer reading, a diagnosis checked against the guideline criteria, a meal
// described in exchanges. Only the input is stored; the worker computes the result with lib/cgm-metrics.mjs thresholds,
// lib/ebm.mjs and lib/diabetes-calc.mjs, so this module adds no clinical rule. No entry ever yields an insulin dose.
export const ENTRY_TITLES = Object.freeze({ glucose: "glikemia z glukometru", diagnosis: "rozpoznanie", meal: "posiłek" });
/** Fields kept for each entry type; anything else in the request is dropped. */
export const ENTRY_FIELDS = Object.freeze({
  glucose: Object.freeze(["mgdl", "minutesAgo"]),
  diagnosis: Object.freeze(["kind", "glucoseMgdl", "neededAssistance", "ph", "bicarbonate", "ketonesMmol"]),
  meal: Object.freeze(["name", "carbsG", "fiberG", "proteinG", "fatG"]),
});
export const ENTRY_LIMIT = 30;

/** @type {readonly {id:string, label:string}[]} */
export const MILESTONES = Object.freeze([
  { id: "detected", label: "Czujnik → system: rozpoznanie" },
  { id: "zrm", label: "ZRM: ocena na miejscu i decyzja" },
  { id: "arrived", label: "SOR: przyjęcie i triaż z danymi poradni" },
  { id: "decided", label: "SOR: ocena i decyzja: wypis albo przyjęcie" },
  { id: "handback", label: "Poradnia przejęła kartę i plan" },
  { id: "network", label: "Sieć opieki wykonała zadania" },
  { id: "closed", label: "Kontakt i zamknięcie pętli" },
].map(m => Object.freeze(m)));

/**
 * Delivery state of a message, from the clock alone. A message sent while the link was down fails at the timeout;
 * otherwise it is delivered after the delivery time. Later steps (read, accepted) are recorded facts.
 * @param {Msg} m @param {Clock} c
 * @returns {"pending"|"failed"|"delivered"|"read"|"accepted"}
 */
export function msgStatus(m, c) {
  if (m.accepted != null) return "accepted";
  if (m.read != null) return "read";
  if (m.linkDown) return c.now >= m.sent + c.timeout ? "failed" : "pending";
  return c.now >= m.sent + c.delivery ? "delivered" : "pending";
}
/**
 * State of a network task: withdrawn and the recorded outcome first, then taken, then the clock (delivery, overdue).
 * @param {Task} t @param {Clock} c
 * @returns {"withdrawn"|"done"|"declined"|"taken"|"pending"|"failed"|"overdue"|"delivered"}
 */
export function taskStatus(t, c) {
  if (t.withdrawn != null) return "withdrawn";
  if (t.done != null) return "done";
  if (t.declined != null) return "declined";
  if (t.taken != null) return "taken";
  if (t.linkDown) return c.now >= t.sent + c.timeout ? "failed" : "pending";
  if (c.now < t.sent + c.delivery) return "pending";
  return c.now >= t.sent + c.delivery + (c.taskWindow ?? Infinity) ? "overdue" : "delivered";
}
export const TASK_STATUS_TEXT = Object.freeze({
  pending: "wysłane, oczekuje na dostarczenie", failed: "nie dostarczono (awaria łącza)", delivered: "dostarczone, czeka na przyjęcie",
  overdue: "nikt nie przyjął w czasie; decyzja należy do nadzoru", taken: "przyjęte, w toku", done: "wykonane (zgłosił wykonawca)",
  declined: "odrzucone przez wykonawcę; decyzja należy do nadzoru", withdrawn: "przekazane dalej przez nadzór",
});
export const STATUS_TEXT = Object.freeze({
  pending: "wysłana, oczekuje na dostarczenie", failed: "nie dostarczono (awaria łącza), wymaga ponownej wysyłki",
  delivered: "dostarczona, jeszcze nieodczytana", read: "odczytana, jeszcze nieprzejęta", accepted: "przejęta przez odbiorcę",
});
/** When a message became delivered, or null. */
const deliveredAt = (/** @type {Msg} */ m, /** @type {Clock} */ c) => !m.linkDown && c.now >= m.sent + c.delivery ? m.sent + c.delivery : null;

/**
 * The clinic system answers a delivered request with the hand-over package by itself (the fictional patient consented).
 * Pure and repeatable: the answer is materialised at the moment the request was delivered.
 * @param {LoopCase} k @param {Clock} c @returns {LoopCase}
 */
export function settle(k, c) {
  const reqs = k.msgs.filter(m => m.kind === "request");
  const last = reqs.at(-1);
  if (!last || k.msgs.some(m => m.kind === "summary" && m.attempt === last.attempt)) return k;
  const at = deliveredAt(last, c);
  if (at == null) return k;
  /** @type {Msg} */
  const summary = { id: "m" + (k.msgs.length + 1), kind: "summary", from: "K", to: "E", sent: at, linkDown: k.linkDown, read: null, accepted: null, attempt: last.attempt };
  // The request is handled by the answer: read and taken over by the clinic system at that moment.
  const msgs = k.msgs.map(m => m === last ? { ...m, read: at, accepted: at } : m);
  return { ...k, msgs: [...msgs, summary], log: [...k.log, { at, who: "system", what: "GlukoCare automatycznie odesłał kartę przekazania z danych udostępnionych poradni (zgoda pacjenta w danych demo)." }] };
}

/**
 * @param {string} id @param {Scenario|unknown} scenario @param {number} now @param {unknown} [variant]  a key of VARIANTS[scenario]; the first one when left out
 * @returns {LoopCase}
 */
export function newCase(id, scenario, now, variant) {
  if (scenario !== "hypo" && scenario !== "dka") throw new LoopError("Nieznany scenariusz. Wybierz „hipoglikemia” albo „kwasica ketonowa”.");
  const keys = Object.keys(VARIANTS[scenario]);
  if (variant != null && (typeof variant !== "string" || !keys.includes(variant))) throw new LoopError("Nieznany wariant przebiegu. Wybierz z listy.");
  const v = /** @type {string} */ (variant ?? keys[0]), p = patientOf({ scenario, variant: v });
  return { id, version: 1, scenario, variant: v, created: now, owner: "K", linkDown: false, msgs: [],
    sor: { arrived: null, triaged: null, triageWithClinicData: null, assessed: null, labs: null, discharged: null },
    poz: { contact: [], followUp: null, closed: null },
    net: { dispatched: null, confirmed: null, tasks: [] }, ...(variantOf({ scenario, variant: v }).newOnset ? {} : { sensor: { start: now, gaps: [] } }),
    zrm: scenario === "hypo" ? { arrived: null, assessed: null, findings: null, decision: null, decided: null } : null,
    log: [{ at: now, who: "system", what: "Nowa sprawa: " + p.name.toLowerCase() + ", " + yearsPl(p.age) + " (" + variantOf({ scenario, variant: v }).label.toLowerCase() + "). " + (variantOf({ scenario, variant: v }).newOnset ? "Bez rozpoznanej cukrzycy: nie ma czujnika ani karty w poradni." : "Czujnik przesyła odczyty do GlukoCare. Prowadzi poradnia.") }] };
}

/**
 * Category of one value by the thresholds in the clock. @param {number} mgdl @param {GlucoseThresholds} g
 * @returns {"hypo2"|"hypo1"|"range"|"hyper1"|"hyper2"}
 */
export function glucoseKind(mgdl, g) {
  return mgdl < g.veryLow ? "hypo2" : mgdl < g.low ? "hypo1" : mgdl > g.veryHigh ? "hyper2" : mgdl > g.high ? "hyper1" : "range";
}
/**
 * The readings the system has received by now: one per sensorEvery from the case start, none while the signal was lost
 * (a gap is not filled in later). @param {LoopCase} k @param {Clock} c
 * @returns {{i:number, at:number, mgdl:number, minute:number}[]}
 */
export function sensorReadings(k, c) {
  if (!k.sensor || !c.sensorEvery) return [];
  const s = k.sensor, every = c.sensorEvery, trace = SENSOR_TRACES[k.scenario], out = [];
  const n = Math.min(trace.length, Math.floor((c.now - s.start) / every) + 1), gap = variantOf(k).sensorGap;
  for (let i = 0; i < n; i++) {
    const at = s.start + i * every;
    if (gap && i >= gap[0] && i <= gap[1]) continue;
    if (s.gaps.some(gp => at >= gp.from && (gp.to == null || at < gp.to))) continue;
    out.push({ i, at, mgdl: trace[i], minute: i * 5 });
  }
  return out;
}
/**
 * What the system knows from the sensor now: the last reading, whether it is fresh, its category and the change since the
 * reading before, and the first reading that met the episode's alarm level (the detection). A detection is made only from
 * a reading at the moment it arrived, so an old value never raises a new one; a lost signal is not a server outage.
 * @param {LoopCase} k @param {Clock} c
 */
export function sensorState(k, c) {
  const rs = sensorReadings(k, c), g = c.glucose, last = rs.at(-1) ?? null, prev = rs.at(-2) ?? null;
  const lost = !!k.sensor && k.sensor.gaps.length > 0 && k.sensor.gaps.at(-1)?.to == null;
  const total = SENSOR_TRACES[k.scenario].length;
  const stale = !!last && c.now - last.at > (c.sensorStale ?? Infinity) && !(last.i === total - 1 && !lost);
  const target = k.scenario === "hypo" ? "hypo2" : "hyper2";
  const hit = g ? rs.find(r => glucoseKind(r.mgdl, g) === target) ?? null : null;
  return { readings: rs, last, lost, stale, ended: !!last && last.i === total - 1,
    kind: last && g ? glucoseKind(last.mgdl, g) : null,
    change: last && prev && prev.i === last.i - 1 ? last.mgdl - prev.mgdl : null,
    detected: hit ? { at: hit.at, mgdl: hit.mgdl, kind: target, text: SENSOR_KIND_TEXT[target] } : null };
}

/** A message replaced by a later attempt (a summary also by a later request, which the clinic answers anew). @param {LoopCase} k @param {Msg} m */
const superseded = (k, m) => k.msgs.some(n => (n.kind === m.kind || (m.kind === "summary" && n.kind === "request")) && n.attempt > m.attempt);
/** Failed messages of one system that no later attempt replaced. @param {LoopCase} k @param {Clock} c @param {System} who */
export const failedOf = (k, c, who) => k.msgs.filter(m => m.from === who && msgStatus(m, c) === "failed" && !superseded(k, m));
/** @param {LoopCase} k @param {MsgKind} kind */
const lastOf = (k, kind) => k.msgs.filter(m => m.kind === kind).at(-1) ?? null;
/** The card the clinic takes the case back with: the SOR's discharge card, or the crew's card when the child stayed at the scene. @param {LoopCase} k */
export const handoverCard = k => k.msgs.filter(m => m.kind === "discharge" || m.kind === "zrm").at(-1) ?? null;
/**
 * The hospital may hand the patient over only to someone: when the SOR found nobody safe at home (no family reached, nobody
 * to care at home), it records a contact with the family before the discharge. "none" keeps the patient in hospital and
 * the case open; a contact is not proof that help was given. @param {LoopCase} k
 */
export const needsGuardian = k => k.sor.findings?.safeHome === false;
/** The latest contact the hospital recorded with the family, or null. @param {LoopCase} k */
export const lastGuardian = k => k.sor.guardian?.at(-1) ?? null;
/** Which milestones do not apply to this case: no crew in the home case, no SOR when the crew left the child at the scene. @param {LoopCase} k */
export function skippedMilestones(k) {
  const out = new Set();
  // No crew in the home case; and a child brought to the SOR without the crew's record leaves that stage without an entry.
  if (!k.zrm || (k.sor.arrived != null && k.zrm.decided == null)) out.add("zrm");
  if (k.zrm?.decision === "stay") { out.add("arrived"); out.add("decided"); }
  return out;
}

/**
 * One step of one system. Returns the new case; throws LoopError (409 for an older version or a step out of order).
 * @param {LoopCase|null} k0
 * @param {Clock} c
 * @param {{who:System, step:string, version:unknown, labs?:unknown, result?:unknown, down?:unknown, task?:unknown, entry?:unknown, findings?:unknown, points?:readonly Participant[]}} a
 * @param {(labs: Record<string, unknown>, scenario: Scenario) => unknown} assessLabs  throws on bad input (lib/ebm.mjs)
 * @param {(type: EntryType, input: Record<string, unknown>, at: number) => unknown} [checkEntry]  throws on bad input
 * @param {(place: "zrm"|"sor", findings: Record<string, unknown>, scenario: Scenario) => {criteria:{text:string, met:boolean}[]}} [checkFindings]  throws on bad input (lib/ebm.mjs)
 * @returns {LoopCase}
 */
export function act(k0, c, a, assessLabs, checkEntry, checkFindings) {
  if (!k0) throw new LoopError("Nie ma jeszcze sprawy. Rozpocznij nową.", 409);
  if (a.version !== k0.version) throw new LoopError("Sprawa zmieniła się w drugim systemie. Widok pokazuje teraz aktualny stan.", 409);
  const k = settle(k0, c), now = c.now, who = a.who;
  if (k.poz.closed != null && a.step !== "link") throw new LoopError("Sprawa jest zamknięta.", 409);
  /** @param {string} what @param {Partial<LoopCase>} patch @returns {LoopCase} */
  const next = (what, patch) => ({ ...k, ...patch, version: k.version + 1, log: [...k.log, { at: now, who, what }] });
  /** @param {boolean} ok @param {string} why */
  const need = (ok, why) => { if (!ok) throw new LoopError(why, 409); };
  /** @param {System} s */
  const only = s => { if (who !== s) throw new LoopError("Ten krok należy do systemu: " + SYSTEMS[s] + ".", 403); };
  /** Current task of each kind (the latest attempt). */
  const current = () => /** @type {Task[]} */ (["visit", "training", "support"].map(kind => k.net.tasks.filter(t => t.kind === kind).at(-1)).filter(Boolean));
  /** @param {TaskRole} role @returns {readonly Participant[]} */
  const pool = role => role === "Q" ? (a.points ?? []) : role === "Z" ? contextOfCase(k).teams.map(id => /** @type {Participant} */ (TEAMS.find(t => t.id === id))) : VOLUNTEERS;
  /** @param {TaskKind} kind @param {Participant} to @returns {Task} */
  const task = (kind, to) => ({ id: "t" + (k.net.tasks.length + 1), kind, role: ROLE_OF[kind], to: to.id, toName: to.name, sent: now, linkDown: k.linkDown,
    taken: null, done: null, declined: null, withdrawn: null, attempt: k.net.tasks.filter(t => t.kind === kind).length + 1 });
  /** The named task, addressed to this role and still the current one. @returns {Task} */
  const mine = () => {
    const t = k.net.tasks.find(x => x.id === a.task);
    if (!t) throw new LoopError("Nie ma takiego zadania.", 404);
    if (t.role !== who) throw new LoopError("To zadanie jest dla: " + SYSTEMS[t.role] + ".", 403);
    need(t.withdrawn == null, "Nadzór przekazał już to zadanie dalej. Twoja odpowiedź nie zmienia wykonawcy.");
    return t;
  };
  /** @param {Task} t @param {Partial<Task>} patch */
  const setTask = (t, patch) => ({ ...k.net, tasks: k.net.tasks.map(x => x === t ? { ...x, ...patch } : x) });
  /** @param {string} what @param {Partial<LoopCase>} patch @returns {LoopCase} */
  const netNext = (what, patch) => { const n = next(what, patch); n.log[n.log.length - 1] = { ...n.log[n.log.length - 1], net: true }; return n; };
  /** The findings of one place, only the known fields, checked by lib/ebm.mjs. Returns them and the criteria met. @param {"zrm"|"sor"} place */
  const findings = place => {
    const f = /** @type {Record<string, unknown>} */ (a.findings);
    if (!f || typeof f !== "object" || Array.isArray(f)) throw new LoopError("Podaj wyniki oceny.");
    if (!checkFindings) throw new LoopError("Ocena jest niedostępna.", 500);
    const kept = Object.fromEntries(FINDING_FIELDS[place].filter(x => f[x] !== undefined).map(x => [x, f[x]]));
    const r = checkFindings(place, kept, k.scenario);
    return { kept, met: r.criteria.filter(x => x.met).map(x => x.text.split(" (")[0]) };
  };
  /** The criteria met by findings already stored. @param {"zrm"|"sor"} place @param {Record<string, unknown>|null|undefined} f */
  const metOf = (place, f) => f && checkFindings ? checkFindings(place, f, k.scenario).criteria.filter(x => x.met).map(x => x.text.split(" (")[0]) : [];
  /** @param {string[]} met */
  const metText = met => met.length ? " Spełnione kryteria w chwili decyzji: " + met.join("; ") + "." : " Żadne kryterium nie było spełnione w chwili decyzji.";
  /** @param {MsgKind} kind @param {System} from @param {System} to @returns {Msg} */
  const msg = (kind, from, to) => ({ id: "m" + (k.msgs.length + 1), kind, from, to, sent: now, linkDown: k.linkDown, read: null, accepted: null,
    attempt: k.msgs.filter(m => m.kind === kind).length + 1 });

  switch (a.step) {
    case "link": { // demo control in either system: the link between the two systems is down or back up
      if (typeof a.down !== "boolean") throw new LoopError("Podaj stan łącza.");
      if (a.down === k.linkDown) return k0;
      return next(a.down ? "Symulowana awaria łącza między systemami." : "Łącze między systemami przywrócone. Wiadomości, które nie doszły, trzeba wysłać ponownie.", { linkDown: a.down });
    }
    case "sensor": { // demo control: the patient's sensor loses its signal or gets it back (not the server, not the link)
      only("K"); if (typeof a.down !== "boolean") throw new LoopError("Podaj stan sygnału czujnika.");
      const s = k.sensor ?? { start: k.created, gaps: [] }, open = s.gaps.length > 0 && s.gaps.at(-1)?.to == null;
      if (a.down === open) return k0;
      const gaps = a.down ? [...s.gaps, { from: now, to: null }] : s.gaps.map((gp, i) => i === s.gaps.length - 1 ? { ...gp, to: now } : gp);
      return next(a.down ? "Czujnik: utrata sygnału (symulacja). Ostatni odczyt zostaje na ekranie i z czasem staje się nieaktualny; serwer działa dalej."
        : "Czujnik: sygnał wrócił. Odczytów z przerwy nie ma i nie są dopisywane.", { sensor: { ...s, gaps } });
    }
    case "entry": { // the clinic system records a manual entry; values stay in the clinic view
      only("K");
      const e = /** @type {Record<string, unknown>} */ (a.entry);
      if (!e || typeof e !== "object" || Array.isArray(e)) throw new LoopError("Podaj wpis.");
      const type = /** @type {EntryType} */ (e.type);
      if (typeof type !== "string" || !Object.hasOwn(ENTRY_FIELDS, type)) throw new LoopError("Nieznany rodzaj wpisu.");
      const list = k.entries ?? [];
      need(list.length < ENTRY_LIMIT, "Osiągnięto limit wpisów w tej sprawie pokazowej.");
      const input = Object.fromEntries(ENTRY_FIELDS[type].filter(f => e[f] !== undefined).map(f => [f, e[f]]));
      if (!checkEntry) throw new LoopError("Wpisy ręczne są niedostępne.", 500);
      checkEntry(type, input, now);
      return next("Poradnia: nowy wpis ręczny (" + ENTRY_TITLES[type] + "). Wartości widzi tylko system poradni.",
        { entries: [...list, { id: "e" + (list.length + 1), at: now, type, input }] });
    }
    case "scene": { // the crew reaches the child; it was sent by the dispatcher after the alarm, outside this system
      only("M"); need(!!k.zrm, "W tej sprawie ZRM nie jedzie.");
      const z = /** @type {ZrmState} */ (k.zrm);
      need(z.arrived == null, "Zespół ZRM jest już na miejscu.");
      need(k.sor.arrived == null, "Pacjent jest już na SOR.");
      need(!!sensorState(k, c).detected, "Zespół jedzie po alarmie; alarmu jeszcze nie ma.");
      // What the variant says happened with the glucagon before the crew came: never "given" when nobody could give it.
      const g = variantOf(k).glucagon;
      return next("ZRM na miejscu. " + (g === "expired" ? "Glukagon na miejscu był przeterminowany, nikt go nie podał." : g === "none" ? "Nikt na miejscu nie mógł podać glukagonu." : "Glukagon podał wcześniej opiekun według planu opieki.") + " Prowadzi zespół ZRM.", { owner: "M", zrm: { ...z, arrived: now } });
    }
    case "zrmAssess": {
      only("M"); const z = k.zrm;
      need(!!z && z.arrived != null && z.decided == null && k.sor.arrived == null, "Ocenę zapisuje zespół na miejscu, przed decyzją.");
      const f = findings("zrm");
      return next("ZRM zapisał ocenę po glukagonie (glikemia kontrolna, świadomość, parametry życiowe). System porównał ją z kryteriami transportu." + metText(f.met),
        { zrm: { .../** @type {ZrmState} */ (z), assessed: now, findings: f.kept } });
    }
    case "zrmDecide": {
      only("M"); const z = /** @type {ZrmState} */ (k.zrm);
      need(!!z && z.assessed != null && z.decided == null, "Decyzja jest możliwa po ocenie, raz.");
      if (a.result !== "transport" && a.result !== "stay") throw new LoopError("Decyzja ZRM: „transport” albo „stay”.");
      const was = metText(metOf("zrm", z.findings));
      if (a.result === "transport")
        return next("ZRM: decyzja o transporcie na SOR." + was + " Prowadzi ZRM do przekazania na SOR.", { zrm: { ...z, decision: "transport", decided: now } });
      return next("ZRM: pacjent zostaje na miejscu pod opieką dorosłego." + was + " Karta z wyjazdu wysłana do poradni; prowadzi ZRM, dopóki poradnia jej nie przejmie.",
        { zrm: { ...z, decision: "stay", decided: now }, msgs: [...k.msgs, msg("zrm", "M", "K")] });
    }
    case "arrive": {
      only("E"); need(k.sor.arrived == null, "Pacjent jest już przyjęty na SOR.");
      need(k.zrm?.decision !== "stay", "ZRM pozostawił pacjenta na miejscu; ta sprawa nie trafia na SOR.");
      if (variantOf(k).newOnset) return next("SOR przyjął pacjenta i przejął prowadzenie. Pacjent nie ma karty w żadnej poradni, więc SOR nie wysyła zapytania i pracuje bez danych z poradni.", { owner: "E", sor: { ...k.sor, arrived: now } });
      return next("SOR przyjął pacjenta i przejął prowadzenie. Wysłano zapytanie o kartę do poradni.", { owner: "E", sor: { ...k.sor, arrived: now }, msgs: [...k.msgs, msg("request", "E", "K")] });
    }
    case "resend": {
      // Only a failed message is sent again; a pending or delivered one is not duplicated. The SOR answers a lost
      // hand-over package by asking again, because the package is the clinic system's answer to its request.
      const failed = failedOf(k, c, who).at(-1) ?? (who === "E" ? failedOf(k, c, "K").find(m => m.kind === "summary") : undefined);
      const lostTask = who === "K" && !failed ? current().find(t => taskStatus(t, c) === "failed") : undefined;
      if (lostTask) return netNext("Ponowna wysyłka zadania: " + TASK_TITLES[lostTask.kind] + " → " + lostTask.toName + ".",
        { net: { ...setTask(lostTask, { withdrawn: now }), tasks: [...setTask(lostTask, { withdrawn: now }).tasks, task(lostTask.kind, { id: lostTask.to, name: lostTask.toName })] } });
      need(!!failed, "Nie ma niedostarczonej wiadomości do ponownej wysyłki.");
      const m = /** @type {Msg} */ (failed);
      if (m.kind === "summary" && who === "E") return next("SOR ponowił zapytanie o kartę, bo karta z poradni nie doszła.", { msgs: [...k.msgs, msg("request", "E", "K")] });
      return next("Ponowna wysyłka: " + MSG_TITLES[m.kind] + ".", { msgs: [...k.msgs, msg(m.kind, m.from, m.to)] });
    }
    case "triage": {
      only("E"); need(k.sor.arrived != null && k.sor.triaged == null, "Triaż jest możliwy raz, po przyjęciu.");
      const s = lastOf(k, "summary"), has = !!s && ["delivered", "read", "accepted"].includes(msgStatus(s, c));
      // Using the package in triage is the SOR taking it into its own documentation: read and taken over.
      const msgs = has ? k.msgs.map(m => m === s ? { ...m, read: m.read ?? now, accepted: now } : m) : k.msgs;
      return next(has ? "Triaż wykonany z kartą z poradni." : variantOf(k).newOnset ? "Triaż wykonany bez danych z poradni (pacjent bez rozpoznanej cukrzycy, karty nie ma)." : "Triaż wykonany bez danych z poradni (karta nie dotarła).",
        { msgs, sor: { ...k.sor, triaged: now, triageWithClinicData: has } });
    }
    case "assess": {
      only("E"); need(k.sor.triaged != null && k.sor.discharged == null, "Ocena jest możliwa po triażu, przed wypisem.");
      if (!a.labs || typeof a.labs !== "object" || Array.isArray(a.labs)) throw new LoopError("Podaj wyniki badań.");
      const labs = /** @type {Record<string, unknown>} */ (a.labs);
      assessLabs(labs, k.scenario);
      const keep = k.scenario === "dka" ? ["glucoseMgdl", "ph", "bicarbonate", "ketonesMmol"] : ["glucoseMgdl", "neededAssistance"];
      return next("SOR wprowadził wyniki; system porównał je z kryteriami wytycznych.", { sor: { ...k.sor, assessed: now, labs: Object.fromEntries(keep.map(x => [x, labs[x]])) } });
    }
    case "observe": { // after treatment and observation the SOR records its findings; the system lists the criteria for admission
      only("E"); need(k.scenario === "hypo", "Przy kwasicy ketonowej decyzja opiera się na klasyfikacji wyników.");
      need(k.sor.assessed != null && k.sor.decided == null, "Obserwację zapisuje SOR po ocenie, przed decyzją.");
      const f = findings("sor");
      return next("SOR zapisał ocenę po obserwacji (glikemia kontrolna, świadomość, przyjmowanie doustne). System porównał ją z kryteriami przyjęcia." + metText(f.met),
        { sor: { ...k.sor, findings: f.kept } });
    }
    case "decide": { // the SOR doctor decides: home, or admission to a ward
      only("E"); need(k.sor.assessed != null && k.sor.decided == null && k.sor.discharged == null, "Decyzja jest możliwa po ocenie, raz.");
      need(k.scenario === "dka" || !!k.sor.findings, "Najpierw zapisz ocenę po obserwacji.");
      if (a.result !== "discharge" && a.result !== "admit") throw new LoopError("Decyzja SOR: „discharge” albo „admit”.");
      return next("SOR: decyzja lekarza: " + DECISION_TEXT[a.result] + "." + (k.scenario === "hypo" ? metText(metOf("sor", k.sor.findings)) : " Podstawa: klasyfikacja wyników badań."),
        { sor: { ...k.sor, decision: a.result, decided: now } });
    }
    case "guardian": { // before a discharge with nobody safe at home: the hospital records whether it reached the family
      only("E"); need(k.sor.decided != null && k.sor.discharged == null && needsGuardian(k) && lastGuardian(k)?.result !== "ok",
        "Kontakt z rodziną przed wypisem zapisuje szpital po decyzji lekarza, gdy nie ma komu przekazać pacjenta.");
      if (a.result !== "ok" && a.result !== "none") throw new LoopError("Wynik kontaktu: „ok” albo „none”.");
      const adult = contextOfCase(k).adult;
      return next(a.result === "ok"
        ? "Szpital potwierdził kontakt z rodziną: jest komu przekazać " + (adult ? "pacjenta" : "dziecko") + " przy wypisie (kontakt nie jest dowodem udzielenia pomocy)."
        : "Szpital nie nawiązał kontaktu z rodziną. " + (adult ? "Pacjent zostaje" : "Dziecko zostaje") + " w szpitalu: wypis niemożliwy, sprawa otwarta.",
        { sor: { ...k.sor, guardian: [...(k.sor.guardian ?? []), { at: now, result: a.result }] } });
    }
    case "discharge": {
      only("E"); need(k.sor.decided != null && k.sor.discharged == null, k.sor.assessed == null ? "Wypis jest możliwy po ocenie, raz." : "Wypis jest możliwy po decyzji lekarza, raz.");
      need(!needsGuardian(k) || lastGuardian(k)?.result === "ok", "Wypis jest możliwy po potwierdzonym kontakcie z rodziną: nie ma komu przekazać pacjenta.");
      return next((k.sor.decision === "admit" ? "Pacjent wypisany ze szpitala po leczeniu na oddziale (pokaz skraca pobyt). Karta informacyjna wysłana." : "SOR wypisał pacjenta i wysłał kartę informacyjną.") +
        " Prowadzi nadal SOR, dopóki poradnia nie przejmie wypisu.",
        { sor: { ...k.sor, discharged: now }, msgs: [...k.msgs, msg("discharge", "E", "K")] });
    }
    case "read": case "accept": {
      only("K");
      const d = handoverCard(k), st = d ? msgStatus(d, c) : null, fromZrm = d?.kind === "zrm";
      if (a.step === "read") {
        need(st === "delivered", st === "pending" ? "Karta jeszcze nie dotarła." : st === "failed" ? "Karta nie dotarła; " + (fromZrm ? "ZRM" : "SOR") + " musi ją wysłać ponownie." : "Nie ma nowej karty do odczytania.");
        return next((fromZrm ? "Poradnia odczytała kartę z wyjazdu ZRM." : "Poradnia odczytała kartę informacyjną z SOR.") + (clinicClosed(k, c) ? CLOSED_NOTE : ""), { msgs: k.msgs.map(m => m === d ? { ...m, read: now } : m) });
      }
      need(st === "read", st === "delivered" ? "Najpierw odczytaj kartę." : "Nie ma odczytanej karty do przejęcia.");
      return next("Poradnia przejęła dalsze prowadzenie. Plan opieki przeliczony z uwzględnieniem epizodu. " + FOLLOW_UP[k.scenario], { owner: "K", msgs: k.msgs.map(m => m === d ? { ...m, accepted: now } : m) });
    }
    case "contact": {
      only("K"); const d = handoverCard(k);
      need(!!d && d.accepted != null, "Kontakt z rodziną zapisuje poradnia po przejęciu wypisu.");
      if (a.result !== "ok" && a.result !== "none") throw new LoopError("Wynik kontaktu: „ok” albo „none”.");
      return next(a.result === "ok" ? "Poradnia potwierdziła kontakt z rodziną (to nie jest dowód, że plan wdrożono)." : "Poradnia nie nawiązała kontaktu z rodziną. Sprawa zostaje otwarta.",
        { poz: { ...k.poz, contact: [...k.poz.contact, { at: now, result: a.result }] } });
    }
    case "dispatch": {
      only("K"); const d = handoverCard(k);
      need(!!d && d.accepted != null && k.net.dispatched == null, "Zadania dla sieci opieki poradnia wysyła raz, po przejęciu wypisu.");
      const points = a.points ?? [];
      need(points.length > 0, "Brak punktów POZ w sieci.");
      const point = points.find(p => p.openNow) ?? points[0];
      const tasks = [task("visit", point), { ...task("training", pool("Z")[0]), id: "t2" }, { ...task("support", VOLUNTEERS[0]), id: "t3" }];
      return netNext("Poradnia wysłała zadania do sieci opieki: " + tasks.map(t => t.toName).join(", ") + ".", { net: { ...k.net, dispatched: now, tasks } });
    }
    case "take": case "done": case "decline": {
      if (who !== "Q" && who !== "Z" && who !== "W") throw new LoopError("Zadania przyjmują punkty POZ, zespoły opiekunów i wolontariusze.", 403);
      need(k.net.dispatched != null, "Nie ma jeszcze zadań.");
      const t = mine(), st = taskStatus(t, c);
      if (a.step === "take") {
        need(st === "delivered" || st === "overdue", st === "pending" ? "Zadanie jeszcze nie dotarło." : st === "failed" ? "Zadanie nie dotarło." : "Zadanie nie czeka na przyjęcie.");
        return netNext(t.toName + " przyjmuje zadanie: " + TASK_TITLES[t.kind] + ".", { net: setTask(t, { taken: now }) });
      }
      if (a.step === "done") {
        need(st === "taken", "Wykonanie zgłasza ten, kto przyjął zadanie.");
        return netNext(t.toName + " zgłasza wykonanie: " + TASK_TITLES[t.kind] + ".", { net: setTask(t, { done: now }) });
      }
      need(st === "delivered" || st === "overdue" || st === "taken", "Tego zadania nie można już odrzucić.");
      return netNext(t.toName + " nie może wykonać zadania: " + TASK_TITLES[t.kind] + ". Decyzja należy do nadzoru.", { net: setTask(t, { declined: now }) });
    }
    case "escalate": {
      only("N");
      const t = k.net.tasks.find(x => x.id === a.task);
      if (!t) throw new LoopError("Nie ma takiego zadania.", 404);
      const st = taskStatus(t, c);
      need(st === "overdue" || st === "declined" || st === "failed", "Zadanie nie wymaga decyzji nadzoru.");
      const tried = new Set(k.net.tasks.filter(x => x.kind === t.kind).map(x => x.to));
      const nextOne = pool(t.role).find(p => !tried.has(p.id) && (t.role !== "Q" || p.openNow !== false)) ?? pool(t.role).find(p => !tried.has(p.id));
      need(!!nextOne, "Nie ma kolejnego wykonawcy. Sprawa zostaje otwarta; potrzebna decyzja poza demo.");
      const withdrawn = setTask(t, { withdrawn: now });
      return netNext("Nadzór przekazał zadanie „" + TASK_TITLES[t.kind] + "” od: " + t.toName + " do: " + /** @type {Participant} */ (nextOne).name +
        (/** @type {Participant} */ (nextOne).openNow === false ? " (punkt zamknięty teraz; zadanie czeka na otwarcie)." : "."),
        { net: { ...withdrawn, tasks: [...withdrawn.tasks, task(t.kind, /** @type {Participant} */ (nextOne))] } });
    }
    case "confirm": {
      only("N"); need(k.net.dispatched != null && k.net.confirmed == null && current().every(t => t.done != null), "Nadzór potwierdza, gdy wszystkie zadania sieci są wykonane.");
      return netNext("Nadzór potwierdził: wszystkie zadania sieci opieki wykonane (według zgłoszeń wykonawców).", { net: { ...k.net, confirmed: now } });
    }
    case "close": {
      only("K"); need(k.poz.contact.at(-1)?.result === "ok" && k.net.confirmed != null, "Pętlę można zamknąć po potwierdzonym kontakcie i po potwierdzeniu nadzoru, że sieć wykonała zadania.");
      return next("Poradnia zamknęła pętlę opieki. Wszyscy uczestnicy widzą ten sam przebieg.", { poz: { ...k.poz, closed: now } });
    }
    default: throw new LoopError("Nieznany krok.", 404);
  }
}

/**
 * Which milestones of the shared goal are reached, and who leads now.
 * @param {LoopCase} k @param {Clock} c
 */
export function progress(k, c) {
  const d = handoverCard(k), skip = skippedMilestones(k);
  /** @type {Record<string, boolean>} */
  const done = {
    detected: !!sensorState(k, c).detected, zrm: k.zrm?.decided != null, arrived: k.sor.triaged != null, decided: k.sor.decided != null,
    handback: !!d && d.accepted != null, network: k.net.confirmed != null, closed: k.poz.closed != null,
  };
  const open = k.poz.contact.at(-1)?.result === "none" && k.poz.closed == null;
  // In hospital with nobody reached to take the patient home: not discharged, and the case stays open.
  const noGuardian = needsGuardian(k) && lastGuardian(k)?.result === "none" && k.sor.discharged == null;
  return { milestones: MILESTONES.map(m => ({ ...m, done: done[m.id] || skip.has(m.id), skipped: skip.has(m.id) })), owner: k.owner, ownerText: SYSTEMS[k.owner],
    open: k.poz.closed == null, noContact: open, noGuardian,
    pending: k.msgs.filter(m => msgStatus(m, c) === "pending").length, failed: failedOf(k, c, "K").length + failedOf(k, c, "E").length + failedOf(k, c, "M").length + currentTasks(k).filter(t => taskStatus(t, c) === "failed").length };
}
/** The latest attempt of each task kind. @param {LoopCase} k @returns {Task[]} */
export function currentTasks(k) {
  return /** @type {Task[]} */ (["visit", "training", "support"].map(kind => k.net.tasks.filter(t => t.kind === kind).at(-1)).filter(Boolean));
}

/** The next step each system may take now, for buttons and the autopilot. @param {LoopCase} k @param {Clock} c @param {System} who */
export function nextSteps(k, c, who) {
  if (k.poz.closed != null) return [];
  const d = handoverCard(k), st = d ? msgStatus(d, c) : null;
  const failedMine = failedOf(k, c, who).length > 0;
  /** @type {string[]} */
  const out = [];
  if (who === "M") {
    const z = k.zrm;
    if (z && z.arrived == null && k.sor.arrived == null && sensorState(k, c).detected) out.push("scene");
    else if (z && z.arrived != null && z.decided == null) out.push(z.assessed == null ? "zrmAssess" : "zrmDecide");
    if (failedMine) out.push("resend");
  } else if (who === "E") {
    // With a crew on the case the SOR waits for its decision to transport; a child left at the scene never arrives.
    if (k.sor.arrived == null) { if (!k.zrm || k.zrm.decision === "transport") out.push("arrive"); }
    else if (k.sor.triaged == null) out.push("triage");
    else if (k.sor.assessed == null) out.push("assess");
    else if (k.sor.decided == null) out.push(k.scenario === "hypo" && !k.sor.findings ? "observe" : "decide");
    else if (k.sor.discharged == null) out.push(needsGuardian(k) && lastGuardian(k)?.result !== "ok" ? "guardian" : "discharge");
    if (failedMine || (k.sor.triaged == null && failedOf(k, c, "K").some(m => m.kind === "summary"))) out.push("resend");
  } else if (who === "K") {
    if (st === "delivered") out.push("read");
    if (st === "read") out.push("accept");
    if (d?.accepted != null && k.net.dispatched == null) out.push("dispatch");
    if (d?.accepted != null && k.poz.contact.at(-1)?.result !== "ok") out.push("contact");
    if (k.poz.contact.at(-1)?.result === "ok" && k.net.confirmed != null) out.push("close");
    if (failedMine || currentTasks(k).some(t => taskStatus(t, c) === "failed")) out.push("resend");
  } else if (who === "N") {
    for (const t of currentTasks(k)) if (["overdue", "declined", "failed"].includes(taskStatus(t, c))) out.push("escalate:" + t.id);
    if (k.net.dispatched != null && k.net.confirmed == null && currentTasks(k).every(t => t.done != null)) out.push("confirm");
  } else {
    for (const t of currentTasks(k)) {
      if (t.role !== who) continue;
      const ts = taskStatus(t, c);
      if (ts === "delivered" || ts === "overdue") out.push("take:" + t.id, "decline:" + t.id);
      if (ts === "taken") out.push("done:" + t.id, "decline:" + t.id);
    }
  }
  return out;
}
