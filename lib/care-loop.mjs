// Two systems, one goal: a fictional diabetes clinic (przychodnia, view K) and a fictional emergency department (SOR,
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
// After the clinic takes the discharge over, it hands tasks to its care network: a primary-care point (Q), a team of
// trained carers (Z) and a volunteer (W), watched by a supervisor (N). Each task keeps the same separations: sent,
// delivered, taken, done or declined. A task nobody takes within the window is overdue; only the supervisor moves it to
// the next participant, and the old one is withdrawn, so a late "taken" or "done" from it is refused. A volunteer gets
// no clinical data and no clinical task. The loop closes only after the supervisor confirmed every task done.

export class LoopError extends Error {
  /** @param {string} message @param {number} [status] */
  constructor(message, status = 400) { super(message); this.status = status; }
}

/** @typedef {"K"|"E"|"Q"|"Z"|"W"|"N"} System  K przychodnia prowadząca, E SOR, Q punkt POZ, Z zespół opiekunów, W wolontariusz, N nadzór */
/** @typedef {"Q"|"Z"|"W"} TaskRole */
/** @typedef {"visit"|"training"|"support"} TaskKind */
/** @typedef {{id:string, name:string, openNow?:boolean|null}} Participant */
/** @typedef {{id:string, kind:TaskKind, role:TaskRole, to:string, toName:string, sent:number, linkDown:boolean, taken:number|null, done:number|null, declined:number|null, withdrawn:number|null, attempt:number}} Task */
/** @typedef {"hypo"|"dka"} Scenario */
/** @typedef {"request"|"summary"|"discharge"} MsgKind */
/** @typedef {{id:string, kind:MsgKind, from:System, to:System, sent:number, linkDown:boolean, read:number|null, accepted:number|null, attempt:number}} Msg */
/** @typedef {{at:number, who:System|"system", what:string, net?:boolean}} LogEntry */
/**
 * @typedef {object} LoopCase
 * @property {string} id
 * @property {number} version
 * @property {Scenario} scenario
 * @property {number} created
 * @property {System} owner
 * @property {boolean} linkDown
 * @property {Msg[]} msgs
 * @property {{arrived:number|null, triaged:number|null, triageWithClinicData:boolean|null, assessed:number|null, labs:Record<string, unknown>|null, discharged:number|null}} sor
 * @property {{contact:{at:number, result:"ok"|"none"}[], followUp:number|null, closed:number|null}} poz
 * @property {{dispatched:number|null, confirmed:number|null, tasks:Task[]}} net
 * @property {LogEntry[]} log
 * @property {SensorState} [sensor]  absent in cases stored before the sensor stage
 * @property {Entry[]} [entries]  manual entries in the clinic system; absent in cases stored before them
 */
/** @typedef {"glucose"|"diagnosis"|"meal"} EntryType */
/** @typedef {{id:string, at:number, type:EntryType, input:Record<string, unknown>}} Entry */
/** @typedef {{start:number, gaps:{from:number, to:number|null}[]}} SensorState */
/** @typedef {{veryLow:number, low:number, high:number, veryHigh:number}} GlucoseThresholds */
/**
 * The clock of the demo. sensorEvery: ms between two replayed readings (each stands for 5 minutes); sensorStale: after
 * this long without a reading the last one is shown as old; glucose: the consensus thresholds in mg/dl, passed in by the
 * worker from lib/cgm-metrics.mjs so this module adds no clinical rule of its own.
 * @typedef {{now:number, delivery:number, timeout:number, taskWindow?:number, sensorEvery?:number, sensorStale?:number, glucose?:GlucoseThresholds}} Clock
 */

export const SYSTEMS = Object.freeze({ K: "Przychodnia", E: "SOR", Q: "Punkt POZ", Z: "Zespół opiekunów", W: "Wolontariusz", N: "Nadzór" });
/** Fictional people of the care network. The primary-care points come from the fictional town of lib/zrm.mjs (the worker passes them). */
export const TEAMS = Object.freeze([
  Object.freeze({ id: "zespol-szkola", name: "Zespół opiekunów: szkoła (fikcyjny)" }),
  Object.freeze({ id: "zespol-dom", name: "Zespół opiekunów: dom (fikcyjny)" }),
]);
export const VOLUNTEERS = Object.freeze([
  Object.freeze({ id: "wolontariusz-ania", name: "Wolontariuszka Ania (fikcyjna)" }),
  Object.freeze({ id: "wolontariusz-marek", name: "Wolontariusz Marek (fikcyjny)" }),
]);
export const SUPERVISOR = Object.freeze({ id: "nadzor", name: "Nadzór koordynacji (fikcyjny)" });
/** What each task asks; the trained-carer task follows the episode (EBM recommendation ep-hypo3 or ep-dka). */
export const TASK_TEXT = Object.freeze({
  visit: "Wizyta kontrolna po pobycie na SOR; plan opieki w wersji 2 jest w systemie przychodni.",
  training: Object.freeze({ hypo: "Ćwiczenie z opiekunami w szkole: rozpoznanie ciężkiej hipoglikemii i podanie glukagonu.", dka: "Ćwiczenie z rodziną: zasady dni choroby i pomiar ketonów." }),
  support: "Wsparcie organizacyjne rodziny: przypomnienie o wizycie i dojazd. Bez czynności medycznych i bez danych medycznych.",
});
export const TASK_TITLES = Object.freeze({ visit: "Wizyta kontrolna", training: "Ćwiczenie z opiekunami", support: "Wsparcie organizacyjne" });
const ROLE_OF = /** @type {const} */ ({ visit: "Q", training: "Z", support: "W" });
export const SITES = Object.freeze({ K: "Poradnia diabetologiczna dla dzieci (fikcyjna)", E: "SOR, Szpital Demo (fikcyjny)" });
/** Fictional patient per scenario; the 14-day CGM report comes from the synthetic profile named here. */
export const PATIENTS = Object.freeze({
  hypo: Object.freeze({ name: "Osoba", age: 12, profile: "SYN-02", story: "Nieprzytomna w szkole, przywieziona przez ZRM." }),
  dka: Object.freeze({ name: "Osoba", age: 14, profile: "SYN-03", story: "Wymioty i ból brzucha od rana, przywieziony przez rodziców." }),
});
/** Fictional lab results the autopilot enters at the SOR; a person can enter others. */
export const DEMO_LABS = Object.freeze({
  hypo: Object.freeze({ glucoseMgdl: 38, neededAssistance: true }),
  dka: Object.freeze({ glucoseMgdl: 420, ph: 7.18, bicarbonate: 9, ketonesMmol: 4.8 }),
});
export const GOAL = "Wspólny cel: pacjent bezpiecznie wraca do domu z planem, który zmniejsza ryzyko kolejnego epizodu.";
export const MSG_TITLES = Object.freeze({ request: "Zapytanie o kartę pacjenta", summary: "Karta przekazania z przychodni", discharge: "Karta informacyjna z SOR" });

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
  { id: "arrived", label: "Przyjęcie na SOR" },
  { id: "triage", label: "Triaż z danymi przychodni" },
  { id: "assessed", label: "Ocena według wytycznych" },
  { id: "handback", label: "Przychodnia przejęła wypis i plan" },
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
  return { ...k, msgs: [...msgs, summary], log: [...k.log, { at, who: "system", what: "System przychodni automatycznie odesłał kartę przekazania (zgoda pacjenta w danych demo)." }] };
}

/**
 * @param {string} id @param {Scenario|unknown} scenario @param {number} now @returns {LoopCase}
 */
export function newCase(id, scenario, now) {
  if (scenario !== "hypo" && scenario !== "dka") throw new LoopError("Nieznany scenariusz. Wybierz „hipoglikemia” albo „kwasica ketonowa”.");
  return { id, version: 1, scenario, created: now, owner: "K", linkDown: false, msgs: [],
    sor: { arrived: null, triaged: null, triageWithClinicData: null, assessed: null, labs: null, discharged: null },
    poz: { contact: [], followUp: null, closed: null },
    net: { dispatched: null, confirmed: null, tasks: [] }, sensor: { start: now, gaps: [] },
    log: [{ at: now, who: "system", what: "Nowa sprawa: " + PATIENTS[scenario].name.toLowerCase() + ", " + PATIENTS[scenario].age + " lat. Czujnik przesyła odczyty do systemu przychodni. Prowadzi przychodnia." }] };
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
  const s = k.sensor, every = c.sensorEvery, trace = SENSOR_TRACES[k.scenario];
  const n = Math.min(trace.length, Math.floor((c.now - s.start) / every) + 1), out = [];
  for (let i = 0; i < n; i++) {
    const at = s.start + i * every;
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

/**
 * One step of one system. Returns the new case; throws LoopError (409 for an older version or a step out of order).
 * @param {LoopCase|null} k0
 * @param {Clock} c
 * @param {{who:System, step:string, version:unknown, labs?:unknown, result?:unknown, down?:unknown, task?:unknown, entry?:unknown, points?:readonly Participant[]}} a
 * @param {(labs: Record<string, unknown>, scenario: Scenario) => unknown} assessLabs  throws on bad input (lib/ebm.mjs)
 * @param {(type: EntryType, input: Record<string, unknown>, at: number) => unknown} [checkEntry]  throws on bad input
 * @returns {LoopCase}
 */
export function act(k0, c, a, assessLabs, checkEntry) {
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
  const pool = role => role === "Q" ? (a.points ?? []) : role === "Z" ? TEAMS : VOLUNTEERS;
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
      return next("Przychodnia: nowy wpis ręczny (" + ENTRY_TITLES[type] + "). Wartości widzi tylko system przychodni.",
        { entries: [...list, { id: "e" + (list.length + 1), at: now, type, input }] });
    }
    case "arrive": {
      only("E"); need(k.sor.arrived == null, "Pacjent jest już przyjęty na SOR.");
      return next("SOR przyjął pacjenta i przejął prowadzenie. Wysłano zapytanie o kartę do przychodni.", { owner: "E", sor: { ...k.sor, arrived: now }, msgs: [...k.msgs, msg("request", "E", "K")] });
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
      if (m.kind === "summary" && who === "E") return next("SOR ponowił zapytanie o kartę, bo karta z przychodni nie doszła.", { msgs: [...k.msgs, msg("request", "E", "K")] });
      return next("Ponowna wysyłka: " + MSG_TITLES[m.kind] + ".", { msgs: [...k.msgs, msg(m.kind, m.from, m.to)] });
    }
    case "triage": {
      only("E"); need(k.sor.arrived != null && k.sor.triaged == null, "Triaż jest możliwy raz, po przyjęciu.");
      const s = lastOf(k, "summary"), has = !!s && ["delivered", "read", "accepted"].includes(msgStatus(s, c));
      // Using the package in triage is the SOR taking it into its own documentation: read and taken over.
      const msgs = has ? k.msgs.map(m => m === s ? { ...m, read: m.read ?? now, accepted: now } : m) : k.msgs;
      return next(has ? "Triaż wykonany z kartą z przychodni." : "Triaż wykonany bez danych z przychodni (karta nie dotarła).",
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
    case "discharge": {
      only("E"); need(k.sor.assessed != null && k.sor.discharged == null, "Wypis jest możliwy po ocenie, raz.");
      return next("SOR wypisał pacjenta i wysłał kartę informacyjną. Prowadzi nadal SOR, dopóki przychodnia nie przejmie wypisu.",
        { sor: { ...k.sor, discharged: now }, msgs: [...k.msgs, msg("discharge", "E", "K")] });
    }
    case "read": case "accept": {
      only("K");
      const d = lastOf(k, "discharge"), st = d ? msgStatus(d, c) : null;
      if (a.step === "read") {
        need(st === "delivered", st === "pending" ? "Karta informacyjna jeszcze nie dotarła." : st === "failed" ? "Karta nie dotarła; SOR musi ją wysłać ponownie." : "Nie ma nowej karty do odczytania.");
        return next("Przychodnia odczytała kartę informacyjną z SOR.", { msgs: k.msgs.map(m => m === d ? { ...m, read: now } : m) });
      }
      need(st === "read", st === "delivered" ? "Najpierw odczytaj kartę." : "Nie ma odczytanej karty do przejęcia.");
      return next("Przychodnia przejęła dalsze prowadzenie. Plan opieki przeliczony z uwzględnieniem epizodu.", { owner: "K", msgs: k.msgs.map(m => m === d ? { ...m, accepted: now } : m) });
    }
    case "contact": {
      only("K"); const d = lastOf(k, "discharge");
      need(!!d && d.accepted != null, "Kontakt z rodziną zapisuje przychodnia po przejęciu wypisu.");
      if (a.result !== "ok" && a.result !== "none") throw new LoopError("Wynik kontaktu: „ok” albo „none”.");
      return next(a.result === "ok" ? "Przychodnia potwierdziła kontakt z rodziną (to nie jest dowód, że plan wdrożono)." : "Przychodnia nie nawiązała kontaktu z rodziną. Sprawa zostaje otwarta.",
        { poz: { ...k.poz, contact: [...k.poz.contact, { at: now, result: a.result }] } });
    }
    case "dispatch": {
      only("K"); const d = lastOf(k, "discharge");
      need(!!d && d.accepted != null && k.net.dispatched == null, "Zadania dla sieci opieki przychodnia wysyła raz, po przejęciu wypisu.");
      const points = a.points ?? [];
      need(points.length > 0, "Brak punktów POZ w sieci.");
      const point = points.find(p => p.openNow) ?? points[0];
      const tasks = [task("visit", point), { ...task("training", TEAMS[0]), id: "t2" }, { ...task("support", VOLUNTEERS[0]), id: "t3" }];
      return netNext("Przychodnia wysłała zadania do sieci opieki: " + tasks.map(t => t.toName).join(", ") + ".", { net: { ...k.net, dispatched: now, tasks } });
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
      return next("Przychodnia zamknęła pętlę opieki. Wszyscy uczestnicy widzą ten sam przebieg.", { poz: { ...k.poz, closed: now } });
    }
    default: throw new LoopError("Nieznany krok.", 404);
  }
}

/**
 * Which milestones of the shared goal are reached, and who leads now.
 * @param {LoopCase} k @param {Clock} c
 */
export function progress(k, c) {
  const d = lastOf(k, "discharge");
  /** @type {Record<string, boolean>} */
  const done = {
    detected: !!sensorState(k, c).detected, arrived: k.sor.arrived != null, triage: k.sor.triaged != null, assessed: k.sor.assessed != null,
    handback: !!d && d.accepted != null, network: k.net.confirmed != null, closed: k.poz.closed != null,
  };
  const open = k.poz.contact.at(-1)?.result === "none" && k.poz.closed == null;
  return { milestones: MILESTONES.map(m => ({ ...m, done: done[m.id] })), owner: k.owner, ownerText: SYSTEMS[k.owner],
    open: k.poz.closed == null, noContact: open,
    pending: k.msgs.filter(m => msgStatus(m, c) === "pending").length, failed: failedOf(k, c, "K").length + failedOf(k, c, "E").length + currentTasks(k).filter(t => taskStatus(t, c) === "failed").length };
}
/** The latest attempt of each task kind. @param {LoopCase} k @returns {Task[]} */
export function currentTasks(k) {
  return /** @type {Task[]} */ (["visit", "training", "support"].map(kind => k.net.tasks.filter(t => t.kind === kind).at(-1)).filter(Boolean));
}

/** The next step each system may take now, for buttons and the autopilot. @param {LoopCase} k @param {Clock} c @param {System} who */
export function nextSteps(k, c, who) {
  if (k.poz.closed != null) return [];
  const d = lastOf(k, "discharge"), st = d ? msgStatus(d, c) : null;
  const failedMine = failedOf(k, c, who).length > 0;
  /** @type {string[]} */
  const out = [];
  if (who === "E") {
    if (k.sor.arrived == null) out.push("arrive");
    else if (k.sor.triaged == null) out.push("triage");
    else if (k.sor.assessed == null) out.push("assess");
    else if (k.sor.discharged == null) out.push("discharge");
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
