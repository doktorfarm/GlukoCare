// @ts-check
// Wczesny alarm Sfery (2027-01-01: „koncept alarmu… już na etapie, kiedy spadek cukru jest istotny oraz alarmujący”).
// Sfera nie czeka, aż odczyt spadnie poniżej 54 mg/dl: patrzy na to, jak szybko glukoza spada, i na prognozę z trendu.
//
// Skąd reguła: to ta sama reguła porównawcza, którą już liczy badanie hipo30 (research/hipo30/train.py, baseline_score):
//   prognoza za 30 min = obecny odczyt + 6 × (zmiana z 15 min / 3), czyli obecny odczyt + 2 × zmiana z 15 min,
// przy odczycie co 5 minut. Podobnie działa alarm „niedługo niski” w czytnikach CGM. Progi to progi konsensusu,
// które demo już ma (ATTD 2019: <70 poziom 1, <54 poziom 2, >180, >250; lib/cgm-metrics.mjs, przekazywane przez zegar).
// Nie ma tu nowych wartości klinicznych. Prognoza to nie pomiar: Sfera mówi o niej jako o prognozie.
//
// Poziomy Sfery:
//   calm   – spokój: prognoza i odczyt w zakresie;
//   watch  – „Uwaga: spadek istotny”: prognoza za 30 min poniżej 70 (low), odczyt jeszcze co najmniej 70;
//   alarm  – „Alarm: spadek alarmujący”: prognoza poniżej 54 (veryLow) albo odczyt już poniżej 70;
//   low    – odczyt poniżej 54: to samo rozpoznanie, od którego sprawa rusza dalej (lib/care-loop.mjs sensorState);
//   sensor – brak świeżych danych z czujnika: prognozy nie ma, a stary odczyt nie podnosi nowego alarmu;
//   none   – za mało kolejnych odczytów, żeby policzyć zmianę z 15 min.
// Wysokie odczyty (scenariusz kwasicy) dostają tylko istniejące kategorie: >180 uwaga, >250 alarm. Prognozy w górę nie ma.
// Reguły nie zmieniają, kiedy rusza alarm do opiekunów, ZRM ani SOR. Moduł jest samowystarczalny, bo strona kopiuje go jako źródło.

/** Ile odczytów wstecz to 15 minut (odczyt co 5 min). */
export const SLOPE_LAG = 3;
/** Ile odczytów naprzód to 30 minut. */
export const FORECAST_STEPS = 6;

/**
 * @typedef {{i:number, mgdl:number}} Reading  i = numer odczytu (co 5 min); przerwa w numerach to brak odczytów
 * @typedef {{low:number, veryLow:number, high?:number, veryHigh?:number}} Thresholds
 * @typedef {"none"|"sensor"|"calm"|"watch"|"alarm"|"low"} Level
 * @typedef {{level:Level, tone:"calm"|"watch"|"alarm"|"sensor", mgdl:number|null, change15:number|null,
 *   forecast:number|null, early:boolean, title:string, detail:string}} Early
 */

/**
 * @param {readonly Reading[]} readings odczyty, które system już dostał, od najstarszego
 * @param {Thresholds} g progi konsensusu z zegara demo
 * @param {{stale?:boolean, lost?:boolean}} [flags] stale: ostatni odczyt jest stary; lost: czujnik stracił sygnał
 * @returns {Early}
 */
export function earlyAlarm(readings, g, flags) {
  var f = flags || {};
  var last = readings.length ? readings[readings.length - 1] : null;
  var out = function (/** @type {Level} */ level, /** @type {string} */ title, /** @type {string} */ detail, /** @type {number|null} */ change15, /** @type {number|null} */ forecast) {
    var tone = level === "low" || level === "alarm" ? "alarm" : level === "watch" ? "watch" : level === "sensor" ? "sensor" : "calm";
    // early: alarm albo uwaga z samej prognozy, zanim odczyt spadł poniżej 70
    var early = !!last && (level === "watch" || level === "alarm") && last.mgdl >= g.low && forecast != null && forecast < g.low;
    return /** @type {Early} */ ({ level: level, tone: tone, mgdl: last ? last.mgdl : null, change15: change15, forecast: forecast, early: early, title: title, detail: detail });
  };
  if (!last) return out("none", "Sfera czeka na odczyty", "Czujnik nie przysłał jeszcze odczytu.", null, null);
  if (f.lost || f.stale) return out("sensor", "Brak świeżych danych z czujnika", "Ostatni odczyt jest stary. Prognozy nie liczymy, a stary odczyt nie podnosi nowego alarmu. To nie jest awaria serwera.", null, null);
  if (last.mgdl < g.veryLow) return out("low", "Alarm: bardzo niska glikemia", "Odczyt " + last.mgdl + " mg/dl, poniżej 54: hipoglikemia poziomu 2. Ciężką (poziom 3) ocenia człowiek, nie czujnik.", null, null);
  if (g.veryHigh != null && last.mgdl > g.veryHigh) return out("alarm", "Alarm: bardzo wysoka glikemia", "Odczyt " + last.mgdl + " mg/dl, powyżej 250: sprawdź ketony według planu.", null, null);
  if (g.high != null && last.mgdl > g.high) return out("watch", "Uwaga: glikemia powyżej zakresu", "Odczyt " + last.mgdl + " mg/dl, powyżej 180.", null, null);
  var before = null;
  for (var j = readings.length - 2; j >= 0; j--) if (readings[j].i === last.i - SLOPE_LAG) { before = readings[j]; break; }
  var change15 = before ? last.mgdl - before.mgdl : null;
  var forecast = change15 == null ? null : Math.round(last.mgdl + FORECAST_STEPS * change15 / SLOPE_LAG);
  var fall = change15 == null ? "" : "Zmiana z 15 min: " + (change15 > 0 ? "+" : "") + change15 + " mg/dl. ";
  var fc = forecast == null ? "" : "Prognoza z trendu za 30 min: " + forecast + " mg/dl (to prognoza, nie pomiar).";
  if (last.mgdl < g.low) return out("alarm", "Alarm: niski odczyt", "Odczyt " + last.mgdl + " mg/dl, poniżej 70: hipoglikemia poziomu 1. " + fall + fc, change15, forecast);
  if (forecast == null) return out("none", "Sfera nasłuchuje", "Za mało kolejnych odczytów, żeby policzyć zmianę z 15 min. Odczyt " + last.mgdl + " mg/dl.", null, null);
  if (forecast < g.veryLow) return out("alarm", "Alarm: spadek alarmujący", "Glukoza spada szybko. " + fall + fc + " Poniżej 54 mg/dl.", change15, forecast);
  if (forecast < g.low) return out("watch", "Uwaga: spadek istotny", "Glukoza spada. " + fall + fc + " Poniżej 70 mg/dl.", change15, forecast);
  return out("calm", "Spokój", "Odczyt " + last.mgdl + " mg/dl. " + fall + fc, change15, forecast);
}

/**
 * Co zagrać, gdy poziom Sfery się zmienia (w formacie lib/alert-sound.mjs soundSetup().play). Spokój jest cichy.
 * Wczesny alarm z prognozy nie woła o glukagon ani 112, bo odczyt nie jest jeszcze niski: mówi o spadku i prognozie.
 * Dopiero odczyt poniżej 54 dostaje wezwanie osób obok (bystander), tak jak na stronie Sfery.
 * @param {Early|null|undefined} prev @param {Early} next @param {string} [bystander]
 * @returns {null|{key:string, sound:"alarm"|"warn"|"soft", say:string, again:string, title:string, notify:boolean, vibrate:number[], repeat:boolean}}
 */
export function earlyCue(prev, next, bystander) {
  if (prev && prev.level === next.level) return null;
  var base = "To pokaz GlukoCare na danych fikcyjnych. " + next.title + ". " + next.detail;
  if (next.level === "low") return { key: "low", sound: "alarm", say: (bystander ? bystander + " " : "") + base, again: "", title: "GlukoCare (demo): " + next.title, notify: true, vibrate: [400, 200, 400, 200, 400], repeat: false };
  if (next.level === "alarm") return { key: "alarm", sound: "alarm", say: base, again: "", title: "GlukoCare (demo): " + next.title, notify: true, vibrate: [400, 200, 400], repeat: false };
  if (next.level === "watch") return { key: "watch", sound: "warn", say: base, again: "", title: "GlukoCare (demo): " + next.title, notify: true, vibrate: [250, 120, 250], repeat: false };
  if (next.level === "sensor") return { key: "sensor", sound: "warn", say: base, again: "", title: "GlukoCare (demo): " + next.title, notify: true, vibrate: [250], repeat: false };
  return null;
}

/** Źródło do wklejenia w stronę (funkcje powyżej, samowystarczalne). */
export const EARLY_LOGIC = ["var SLOPE_LAG=" + SLOPE_LAG + ",FORECAST_STEPS=" + FORECAST_STEPS + ";", earlyAlarm.toString(), earlyCue.toString()].join("\n");
if (/<\/script|<!--/i.test(EARLY_LOGIC)) throw new Error("early-alarm: logic must not contain </script or <!--");

/**
 * Pierwszy odczyt, przy którym Sfera podniosła wczesny alarm z prognozy (poziom alarm, odczyt jeszcze co najmniej 70),
 * liczony tak, jak system widział odczyty w chwili ich przyjścia (każdy był wtedy świeży). Pozwala pokazać ten krok
 * także temu, kto spojrzał na pulpit już po nim. Null, gdy takiego odczytu nie było.
 * @param {readonly (Reading & {at:number})[]} readings @param {Thresholds} g
 * @returns {null|{at:number, mgdl:number, change15:number, forecast:number}}
 */
export function firstEarly(readings, g) {
  for (let n = 1; n <= readings.length; n++) {
    const e = earlyAlarm(readings.slice(0, n), g);
    if (e.level === "alarm" && e.early && e.change15 != null && e.forecast != null) return { at: readings[n - 1].at, mgdl: readings[n - 1].mgdl, change15: e.change15, forecast: e.forecast };
  }
  return null;
}
