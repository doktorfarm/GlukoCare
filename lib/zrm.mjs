// Simulated escalation to emergency medical services (ZRM) and the nearest-facility view. Pure functions, no
// dependencies. Everything here is fictional: the town, its stations, clinics, opening hours and positions. Nothing is
// ever sent anywhere; there is no GPS. In Poland the dispatcher (112 / 999) decides whether and which team goes, so the
// app only shows what it *could* hand over, and a dispatcher's acceptance in the demo is not help arriving.
//
// The step exists only after the fictional desk recorded "no contact" (deskPhase "unresolved"), and only the desk
// view (D) takes it. Demo timings are demo parameters (ZRM_WINDOW in worker/index.js), not clinical rules.

export class ZrmError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export const TOWN = "Miasto Demo (fikcyjne)";
// Plane coordinates in km on a fictional 10 × 10 km map; distance is a straight line, not a driving time.
export const PLACES = Object.freeze([
  { id: "zrm-polnoc", kind: "zrm", name: "Stacja ZRM Północ", x: 3.0, y: 8.5 },
  { id: "zrm-centrum", kind: "zrm", name: "Stacja ZRM Centrum", x: 5.2, y: 5.0 },
  { id: "zrm-poludnie", kind: "zrm", name: "Stacja ZRM Południe", x: 7.5, y: 1.5 },
  { id: "poz-klonowa", kind: "poz", name: "Przychodnia Klonowa", short: "POZ Klonowa", x: 2.4, y: 6.1, hours: "pn–pt 8:00–18:00" },
  { id: "poz-brzozowa", kind: "poz", name: "Przychodnia Brzozowa", short: "POZ Brzozowa", x: 7.8, y: 4.2, hours: "pn–pt 8:00–18:00" },
  { id: "diab-dzieci", kind: "diab", name: "Poradnia diabetologiczna dla dzieci", short: "Poradnia dla dzieci", x: 5.6, y: 6.4, hours: "pn–pt 8:00–15:00" },
  { id: "nocna", kind: "night", name: "Nocna i świąteczna opieka", short: "Nocna opieka", x: 4.9, y: 3.6, hours: "pn–pt 18:00–8:00, sob–nd całą dobę" },
]);
export const POSITIONS = Object.freeze({
  dom: { name: "Dom", x: 2.0, y: 7.0 },
  szkola: { name: "Szkoła", x: 6.0, y: 6.0 },
  basen: { name: "Basen", x: 8.0, y: 3.0 },
  dziadkowie: { name: "U dziadków", x: 4.0, y: 2.0 },
});
export const KIND_NAMES = Object.freeze({ zrm: "stacja ZRM", poz: "przychodnia", diab: "poradnia diabetologiczna", night: "nocna i świąteczna opieka" });

const OPEN = {
  poz: (d, m) => d <= 5 && m >= 480 && m < 1080,
  diab: (d, m) => d <= 5 && m >= 480 && m < 900,
  night: (d, m) => d >= 6 || m >= 1080 || m < 480,
};

/** Open now by the fictional hours. weekday 1 = Monday … 7 = Sunday, minute of the day in Polish time. Holidays not modelled. */
export function isOpen(place, weekday, minute) {
  if (!OPEN[place.kind]) return null; // ZRM stations are not "open": the dispatcher sends teams
  return OPEN[place.kind](weekday, minute);
}

export function positionOf(where) {
  if (typeof where === "string") {
    if (!Object.hasOwn(POSITIONS, where)) throw new ZrmError("Nieznane miejsce. Dostępne: " + Object.keys(POSITIONS).join(", ") + ".");
    return { id: where, ...POSITIONS[where] };
  }
  const x = Number(where?.x), y = Number(where?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 10 || y < 0 || y > 10)
    throw new ZrmError("Pozycja musi leżeć na mapie demo (0–10 km).");
  return { id: "punkt", name: "Wybrany punkt", x, y };
}

export const km = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 10) / 10;

/** Places sorted by straight-line distance from a position; clinics carry openNow when weekday and minute are given. */
export function nearest(position, { weekday, minute } = {}) {
  const withKm = PLACES.map(p => ({ ...p, km: km(position, p), openNow: weekday == null ? null : isOpen(p, weekday, minute) }))
    .sort((a, b) => a.km - b.km || a.id.localeCompare(b.id));
  return {
    town: TOWN, position,
    zrm: withKm.filter(p => p.kind === "zrm"),
    clinics: withKm.filter(p => p.kind !== "zrm"),
    note: "Odległość w linii prostej na fikcyjnej mapie, nie czas dojazdu. Zespół ZRM wybiera dyspozytor, nie aplikacja.",
  };
}

// --- The simulated report ------------------------------------------------------------------------------------------

const ATTEMPTS = [
  ["failedA", "Opiekun A", "nie nawiązał kontaktu"], ["timedA", "Opiekun A", "minął czas na kontakt"],
  ["failedB", "Opiekun B", "nie nawiązał kontaktu"], ["timedB", "Opiekun B", "minął czas na kontakt"],
  ["deskTaken", "Dyżur demo", "przejął sprawę"], ["deskAttempt", "Dyżur demo", "zapisał próbę kontaktu"],
  ["deskEnded", "Dyżur demo", "nie nawiązał kontaktu"],
];

/** What the report would contain, frozen at preparation, from the alert state the server computed. */
export function buildReport(state, position, now) {
  const last = state.samples?.at(-1);
  const attempts = ATTEMPTS.filter(([k]) => state[k] != null).map(([k, who, what]) => ({ at: state[k], who, what }))
    .sort((a, b) => a.at - b.at);
  const station = nearest(position).zrm[0];
  return {
    patient: "Ola, 14 l. (osoba fikcyjna), cukrzyca typu 1",
    lastReading: last == null ? null : {
      value: last, unit: "mg/dL", at: state.sampleObservedAt,
      ageSeconds: Math.max(0, Math.round((now - state.sampleObservedAt) / 1000)),
      stale: state.sensorStale === true,
    },
    attempts,
    position: { name: position.name, x: position.x, y: position.y },
    nearestZrm: { name: station.name, km: station.km },
    note: "Symulacja. Nic nie zostało wysłane. W prawdziwej sytuacji dzwoń pod 112.",
  };
}

// --- The case: prepared → handed over → accepted by the dispatcher | no confirmation (all simulated) ----------------

export const ZRM_PHASES = ["none", "available", "prepared", "handed_over", "accepted", "no_confirmation"];

export function zrmPhase(c, { run, deskPhase, now, window }) {
  if (!c || c.run !== run) return deskPhase === "unresolved" ? "available" : "none";
  if (c.accepted != null) return "accepted";
  if (c.handed != null) return now >= c.handed + window ? "no_confirmation" : "handed_over";
  return "prepared";
}

const COPY = {
  none: null,
  available: ["Możliwe zgłoszenie do ZRM (symulacja)", "Dyżur demo nie nawiązał kontaktu. Dyżur może przygotować zgłoszenie. Aplikacja niczego nie wysyła sama."],
  prepared: ["Zgłoszenie przygotowane (symulacja)", "Nic nie zostało wysłane. Dyżur sprawdza treść przed przekazaniem."],
  handed_over: ["Przekazano dyspozytorowi (symulacja)", "Czekamy na potwierdzenie przyjęcia. Przekazanie nie oznacza przyjęcia."],
  accepted: ["Dyspozytor przyjął zgłoszenie (symulacja)", "To nie oznacza, że pomoc dotarła. Sprawa pozostaje otwarta."],
  no_confirmation: ["Brak potwierdzenia od dyspozytora (symulacja)", "Sprawa pozostaje otwarta. W prawdziwej sytuacji zadzwoń pod 112."],
};

/** The case as every live view sees it. Only the desk gets actions. */
export function zrmView(c, ctx, who) {
  const phase = zrmPhase(c, ctx);
  const own = c && c.run === ctx.run ? c : null;
  const [title, text] = COPY[phase] ?? [null, null];
  const actions = who !== "D" ? [] :
    phase === "available" ? ["prepare"] : phase === "prepared" ? ["handover"] : phase === "handed_over" ? ["dispatcher-accept"] : [];
  return {
    phase, title, text, open: phase !== "none", actions,
    secondsLeft: phase === "handed_over" ? Math.max(0, Math.ceil((own.handed + ctx.window - ctx.now) / 1000)) : null,
    report: own?.report ?? null, prepared: own?.prepared ?? null, handed: own?.handed ?? null, accepted: own?.accepted ?? null,
    disclaimer: "Symulacja. Aplikacja niczego nie wysyła do ZRM. W nagłej sytuacji dzwoń pod 112.",
  };
}

function gate(c, ctx, who, want) {
  if (who !== "D") throw new ZrmError("Zgłoszenie do ZRM przygotowuje i przekazuje tylko dyżur.", 403);
  const phase = zrmPhase(c, ctx);
  if (phase !== want) {
    if (want === "handed_over" && phase === "no_confirmation") throw new ZrmError("Czas minął: zapisano brak potwierdzenia. Sprawa pozostaje otwarta.", 409);
    throw new ZrmError("Ten krok nie jest teraz możliwy.", 409);
  }
}

export function zrmPrepare(c, ctx, { who, place, state }) {
  gate(c, ctx, who, "available");
  const position = positionOf(place);
  return { run: ctx.run, prepared: ctx.now, handed: null, accepted: null, report: buildReport(state, position, ctx.now) };
}
export function zrmHandOver(c, ctx, { who }) {
  gate(c, ctx, who, "prepared");
  return { ...c, handed: ctx.now };
}
/** The dispatcher's answer, played by the desk in the demo. After the window it is refused: a late answer cannot erase "no confirmation". */
export function zrmAccept(c, ctx, { who }) {
  gate(c, ctx, who, "handed_over");
  return { ...c, accepted: ctx.now };
}
