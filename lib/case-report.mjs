// The case history of one demo run, for the "Przebieg sprawy" card and its printout (GET /api/demo/report).
// Every step stays a step of its own: the channel accepting an alert, a confirmed delivery failure, someone taking the
// alert, an attempted contact and its result are never merged. Only a confirmed contact closes the flow, and even then
// the report says it is not proof that help was given. With no contact or no result the case stays open.
// It only reads the state that /api/state already answers; it decides nothing and changes no rule or time.

/**
 * The fields of the live state this module reads (worker/env.d.ts LiveState).
 * @typedef {{
 *   phase: string, now: number, run?: string, scenario?: string, started?: number,
 *   received?: number|null, accepted?: number|null, acceptedBy?: string|null, contacted?: number|null,
 *   backupAt?: number|null, failedA?: number|null, firstAccepted?: number|null, failedB?: number|null,
 *   timedA?: number|null, timedB?: number|null, sensorLost?: number|null, sensorStale?: boolean,
 *   deskPhase?: string|null, deskStart?: number|null, deskTaken?: number|null, deskAttempt?: number|null,
 *   deskEnded?: number|null, deskLate?: boolean, deskMissed?: number|null,
 *   safety?: import("./safety-loop.mjs").SafetyLoop|null, safetyConfirmed?: number|null,
 *   timeline?: {at: number, offset: number, actor: string, label: string}[], patientSeen?: number|null
 * }} CaseState
 * @typedef {{at: number, actor: string, text: string}} CaseRow
 * @typedef {{state: "none"|"open"|"closed", status: string, rows: CaseRow[], notes: string[], run: string|null,
 *   scenario: string|null, generatedAt: number}} CaseReport
 */

/** Names of the scripted scenarios, as the patient view lists them. */
export const SCENARIO_NAMES = Object.freeze({
  manual: "Tryb ręczny", quick: "Szybka reakcja", delivery: "Alert nie dotarł", no_contact: "Przejęty bez kontaktu",
  sensor_loss: "Utrata danych z sensora", desk: "Eskalacja do dyżuru", desk_fail: "Dyżur bez kontaktu",
  unknown: "Brak potwierdzenia dostawy",
});

export const CASE_NOTES = Object.freeze([
  "Wyłącznie dane fikcyjne z symulacji demo. Czasy reakcji to parametry pokazu, nie zasady kliniczne.",
  "Przyjęcie alertu przez kanał, jego dostarczenie, przejęcie, próba kontaktu i wynik to osobne kroki.",
  "Potwierdzony kontakt nie jest dowodem udzielenia pomocy.",
]);

/**
 * Rows of a manual run, from the fields /api/state sets; scripted scenarios carry their own timeline.
 * @param {CaseState} v @returns {CaseRow[]}
 */
function manualRows(v) {
  /** @type {CaseRow[]} */
  const rows = [];
  /** @param {number|null|undefined} at @param {string} actor @param {string} text */
  const add = (at, actor, text) => { if (at != null) rows.push({ at, actor, text }); };
  add(v.started, "System", "Uruchomiono fikcyjny sensor (tryb ręczny)");
  add(v.sensorLost, "System", "Ostatnie dane z sensora demo");
  add(v.received, "System", "Alert zapisany na serwerze. Dostarczenie do telefonu nie jest w trybie ręcznym potwierdzane.");
  add(v.patientSeen, "Pacjent", "Potwierdza na telefonie, że widzi alarm. To nie jest kontakt z opiekunem i nie zamyka sprawy.");
  // A took the alert and later recorded no contact (or ran out of time): that take-over is kept as its own step.
  add(v.firstAccepted ?? (v.acceptedBy === "A" ? v.accepted : null), "Opiekun A", "Przejmuje alert");
  add(v.failedA, "Opiekun A", "Nie nawiązano kontaktu");
  add(v.timedA, "System", "Opiekun A: brak wyniku w terminie");
  add(v.backupAt, "System", "Alert przekazany do opiekuna B");
  add(v.acceptedBy === "B" ? v.accepted : null, "Opiekun B", "Przejmuje alert");
  add(v.failedB, "Opiekun B", "Nie nawiązano kontaktu");
  add(v.timedB, "System", "Opiekun B: brak wyniku w terminie");
  add(v.contacted, "Opiekun " + (v.acceptedBy ?? "A"), "Potwierdza kontakt. To nie jest potwierdzenie udzielenia pomocy.");
  add(v.deskStart, "System", "Sprawa trafia do kolejki dyżuru GlukoCare");
  add(v.deskTaken, "Dyżur GlukoCare", "Przejmuje sprawę");
  add(v.deskAttempt, "Dyżur GlukoCare", "Zapisuje próbę kontaktu");
  add(v.deskMissed, "System", "Dyżur GlukoCare: brak wyniku w terminie");
  if (v.deskEnded != null) add(v.deskEnded, "Dyżur GlukoCare", (v.deskPhase === "confirmed" ? "Potwierdza kontakt. To nie jest potwierdzenie udzielenia pomocy." : "Nie nawiązano kontaktu") + (v.deskLate ? " (po terminie)" : ""));
  return rows.sort((a, b) => a.at - b.at);
}

/**
 * Rows of the safety loop: the rounds kept in the state (the first and the latest ones), how many there were in all,
 * and who confirmed contact. Each round only says who would be raised again: nothing was sent.
 * @param {CaseState} v @returns {CaseRow[]}
 */
function safetyRows(v) {
  const s = v.safety;
  if (!s) return [];
  /** @type {CaseRow[]} */
  const rows = s.rounds.map(r => ({ at: r.at, actor: "Pętla bezpieczeństwa",
    text: "Runda " + r.n + ": ponowne powiadomienie (" + r.to.join(", ") + "). Symulacja, nic nie wysłano." }));
  const shown = s.rounds.length;
  if (s.count > shown) rows.splice(1, 0, { at: s.rounds[1].at, actor: "Pętla bezpieczeństwa", text: "Pominięto w wydruku " + (s.count - shown) + " rund o tej samej treści (razem " + s.count + ")." });
  if (s.closedAt != null && v.safetyConfirmed != null) rows.push({ at: s.closedAt, actor: s.closedBy ?? "System",
    text: "Potwierdza kontakt w pętli bezpieczeństwa. Pętla zatrzymana. To nie jest potwierdzenie udzielenia pomocy." });
  return rows;
}

/**
 * Why the case is open, or what closed the flow.
 * @param {CaseState} v @returns {[CaseReport["state"], string]}
 */
function statusOf(v) {
  if (v.safety?.closedAt != null && v.safetyConfirmed != null) return ["closed", "Obieg zakończony: " + v.safety.closedBy + " potwierdził kontakt w pętli bezpieczeństwa. To nie jest potwierdzenie udzielenia pomocy."];
  if (v.deskPhase === "confirmed") return ["closed", "Obieg zakończony: dyżur GlukoCare potwierdził kontakt. To nie jest potwierdzenie udzielenia pomocy."];
  if (v.phase === "contacted") return ["closed", "Obieg zakończony: opiekun " + (v.acceptedBy ?? "A") + " potwierdził kontakt. To nie jest potwierdzenie udzielenia pomocy."];
  if (v.received == null) {
    if (v.phase === "sensor_stale" || v.sensorStale) return ["none", "Brak alertu: nie docierają nowe dane z sensora, a ze starego odczytu alert nie powstaje."];
    return ["none", v.phase === "idle" ? "Brak symulacji." : "Brak alertu w tej symulacji."];
  }
  /** @type {Record<string, string>} */
  const desk = {
    waiting: "sprawa czeka w kolejce dyżuru GlukoCare", owned: "dyżur GlukoCare przejął sprawę, bez zapisanej próby kontaktu",
    attempted: "dyżur GlukoCare zapisał próbę kontaktu, bez wyniku", unresolved: "dyżur GlukoCare nie nawiązał kontaktu",
    unattended: "nikt z dyżuru nie przejął sprawy", no_result: "brak wyniku od dyżuru GlukoCare w terminie",
  };
  if (v.deskPhase && desk[v.deskPhase]) return ["open", "Sprawa otwarta: " + desk[v.deskPhase] + "." +
    (v.safety && v.safety.closedAt == null ? " Pętla bezpieczeństwa ponawia powiadomienia (runda " + v.safety.count + ", symulacja)." : "")];
  /** @type {Record<string, string>} */
  const phase = {
    alert: "alert czeka na opiekuna A", backup: "alert czeka na opiekuna B",
    accepted: "opiekun " + (v.acceptedBy ?? "A") + " przejął alert, kontakt nie jest potwierdzony",
    no_contact: "opiekunowie nie potwierdzili kontaktu", unclaimed: "żaden opiekun nie przejął alertu",
  };
  return ["open", "Sprawa otwarta: " + (phase[v.phase] ?? "brak potwierdzonego kontaktu") + "."];
}

/** @param {CaseState} v @param {number} now @returns {CaseReport} */
export function caseReport(v, now) {
  const [state, status] = statusOf(v);
  const scripted = Array.isArray(v.timeline);
  const rows = scripted ? /** @type {NonNullable<CaseState["timeline"]>} */ (v.timeline).map(e => ({ at: e.at, actor: e.actor, text: e.label })) : manualRows(v);
  const loop = safetyRows(v);
  if (loop.length) rows.push(...loop), rows.sort((a, b) => a.at - b.at);
  const scenario = v.run ? (v.scenario ?? "manual") : null;
  return { state, status, rows, notes: [...CASE_NOTES], run: v.run ?? null, scenario, generatedAt: now };
}
