// "Sfera AI": what the sphere and the page palette show for one live state of the demo case (GET /api/state).
// The sphere is calm (soft pastel palette) while nothing needs a person, and the whole page switches to a high-contrast
// alarm palette as soon as the server has raised an alert that nobody has closed with a confirmed contact. It goes back
// to the soft palette only after a confirmed contact, and then it says that contact is not proof that help was given.
// "AI" names the look (a listening sphere); the tone is computed by these rules, not by a model, and nothing is sent.
// The functions are copied into the page as source (lib/sphere-page.mjs), so they must stay self-contained.

/**
 * The fields of the live state this module reads (worker/env.d.ts LiveState).
 * @typedef {{
 *   phase?: string, now?: number, run?: string, started?: number, samples?: number[], sampleObservedAt?: number,
 *   acceptedBy?: string|null, deliveryA?: string, failedA?: number|null|boolean, sensorLost?: number|null,
 *   deskPhase?: string|null, safety?: {closedAt: number|null, closedBy: string|null}|null, scenario?: string
 * }} SphereInput
 * @typedef {"calm"|"alarm"|"sensor"|"after"} Tone
 * @typedef {{tone: Tone, offline: boolean, title: string, detail: string, owner: string,
 *   reading: {value: number|null, label: string, fresh: boolean}}} SphereView
 */

/** How old a reading may be and still be called fresh, in ms of server time (demo parameter, not a clinical rule). */
export const FRESH_MS = 2000;

/**
 * Should the page show `next` instead of `prev`? An answer that left the server earlier (a late response) never
 * replaces a newer one, so it cannot reset the owner of the alert or bring the calm palette back.
 * @param {SphereInput|null|undefined} prev @param {SphereInput} next @returns {boolean}
 */
export function newerState(prev, next) {
  if (!prev) return true;
  if ((next.now ?? 0) < (prev.now ?? 0)) return false;
  // A different run is accepted only if it started later than the one on screen (a new simulation, not an old one).
  if (next.run !== prev.run && prev.run != null) return (next.started ?? -Infinity) > (prev.started ?? -Infinity);
  return true;
}

/**
 * @param {SphereInput|null} v the last state accepted with newerState
 * @param {{online: boolean, ageMs?: number}} link online: the last request reached the server; ageMs: time since that
 *   answer on this device (only used while offline)
 * @returns {SphereView}
 */
export function sphereView(v, link) {
  const phase = v?.phase || "idle";
  const d = v?.deskPhase ?? null;
  const closed = v?.safety?.closedAt != null || d === "confirmed";
  const who = (/** @type {string|null|undefined} */ r) => (r === "A" ? "Opiekun A" : r === "B" ? "Opiekun B" : r === "D" ? "Dyżur GlukoCare" : "");
  const samples = v?.samples || [];
  const value = samples.length ? samples[samples.length - 1] : null;
  const age = v?.sampleObservedAt != null && v.now != null ? Math.max(0, v.now - v.sampleObservedAt) : null;
  const stale = phase === "sensor_stale" || (v?.sensorLost != null && age != null && age > FRESH_MS);
  /** @type {Tone} */
  let tone = "calm";
  let title = "Wszystko spokojnie", detail = "Uruchom symulację. Sfera nasłuchuje fikcyjnego sensora.", owner = "Nikt nie musi reagować";
  if (phase === "monitoring") {
    title = "Monitorowanie";
    detail = v?.sensorLost != null ? "Brak nowej próbki z sensora. Czekamy, zanim uznamy odczyt za nieaktualny." : "Fikcyjny sensor przekazuje odczyty. Alertu nie ma.";
  } else if (phase === "sensor_stale") {
    tone = "sensor"; title = "Brak danych z sensora";
    detail = "Ostatni odczyt jest stary. To utrata danych z sensora, nie awaria serwera. Alert na starym odczycie nie powstaje.";
    owner = "Sprawdź sensor i telefon pacjenta";
  } else if (phase === "alert" || phase === "backup") {
    tone = "alarm";
    const to = phase === "alert" ? "A" : "B";
    title = "Alarm: niski odczyt";
    detail = phase === "backup" && v?.deliveryA === "failed" ? "Potwierdzony błąd dostawy do A. Alert czeka na opiekuna B." :
      phase === "backup" && v?.deliveryA === "unknown" ? "Nie potwierdzono dostarczenia do A. Alert czeka na opiekuna B." :
      phase === "backup" && v?.failedA ? "Opiekun A nie nawiązał kontaktu. Alert czeka na opiekuna B." :
      phase === "backup" ? "Opiekun A nie zareagował. Alert czeka na opiekuna B." :
      v?.deliveryA === "pending" ? "Trwa próba dostarczenia do A. Odbiór nie jest jeszcze potwierdzony." : "Alert czeka na opiekuna A. Nikt go jeszcze nie przejął.";
    owner = "Czeka na: Opiekun " + to;
  } else if (phase === "accepted") {
    tone = "alarm"; title = "Alarm przejęty";
    detail = "Przejęcie to nie kontakt. Sprawa jest otwarta, dopóki ktoś nie potwierdzi kontaktu.";
    owner = "Prowadzi: " + (who(v?.acceptedBy) || "Opiekun A");
  } else if (phase === "unclaimed" || phase === "no_contact") {
    tone = "alarm";
    title = phase === "unclaimed" ? "Nikt nie przejął alertu" : "Brak kontaktu";
    const desk = /** @type {Record<string, string>} */ ({
      waiting: "Sprawa czeka na dyżur GlukoCare.", owned: "Dyżur GlukoCare przejął sprawę. Kontaktu jeszcze nie ma.",
      attempted: "Dyżur GlukoCare zapisał próbę kontaktu. Wyniku jeszcze nie ma.", unattended: "Dyżur GlukoCare nie przejął sprawy w czasie demo.",
      no_result: "Dyżur GlukoCare nie zapisał wyniku w czasie demo.", unresolved: "Dyżur GlukoCare nie nawiązał kontaktu."
    })[/** @type {string} */ (d)];
    detail = (desk ? desk + " " : "") + "Sprawa zostaje otwarta.";
    owner = d === "owned" || d === "attempted" ? "Prowadzi: Dyżur GlukoCare" : d ? "Czeka na: Dyżur GlukoCare" : "Sprawa otwarta";
  } else if (phase === "contacted") {
    tone = "after"; title = "Kontakt potwierdzony";
    detail = "Alarm wyciszony, bo ktoś jest w kontakcie. To nie jest potwierdzenie udzielenia pomocy.";
    owner = "Kontakt: " + (who(v?.acceptedBy) || "opiekun");
  }
  if (closed && tone === "alarm") {
    tone = "after"; title = "Kontakt potwierdzony";
    detail = "Kontakt zapisał " + (v?.safety?.closedBy || "Dyżur GlukoCare") + ". To nie jest potwierdzenie udzielenia pomocy.";
    owner = "Kontakt: " + (v?.safety?.closedBy || "Dyżur GlukoCare");
  }
  const offline = !link.online;
  const reading = value == null ? { value: null, label: "Brak odczytu", fresh: false } :
    offline ? { value, label: "Stary odczyt: brak połączenia z serwerem od " + Math.round((link.ageMs || 0) / 1000) + " s", fresh: false } :
    stale ? { value, label: "Stary odczyt: sensor nie przysyła danych", fresh: false } :
    { value, label: "Świeży odczyt", fresh: true };
  if (offline) {
    // A lost server is not a lost sensor and not a reason to calm down: the last known tone stays, marked as old.
    detail = "Brak połączenia z serwerem. Pokazujemy ostatni znany stan sprzed " + Math.round((link.ageMs || 0) / 1000) + " s. To nie jest utrata danych z sensora.";
  }
  return { tone, offline, title, detail, owner, reading };
}
