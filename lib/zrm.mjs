// Simulated escalation to emergency medical services (ZRM) and the nearest-facility view. Pure functions, no
// dependencies. Everything here is fictional: the town, its stations, clinics, opening hours and positions. Nothing is
// ever sent anywhere; there is no GPS. In Poland the dispatcher (112 / 999) decides whether and which team goes, so the
// app only shows what it *could* hand over, and a dispatcher's acceptance in the demo is not help arriving.
//
// The step exists only after the fictional desk recorded "no contact" (deskPhase "unresolved"), and only the desk
// view (D) takes it. Demo timings are demo parameters (ZRM_WINDOW in worker/index.js), not clinical rules.

export class ZrmError extends Error {
  /** @param {string} message @param {number} [status] */
  constructor(message, status = 400) { super(message); this.status = status; }
}

export const TOWN = "Miasto Demo (fikcyjne)";
/** @typedef {"zrm"|"poz"|"diab"|"night"} PlaceKind */
/** @typedef {{id:string, kind:PlaceKind, name:string, short?:string, x:number, y:number, hours?:string}} Place */
/** @typedef {{id:string, name:string, x:number, y:number}} Position */
/** @typedef {Place & {km:number, openNow:boolean|null}} PlaceWithDistance */
// Plane coordinates in km on a fictional 10 × 10 km map; distance is a straight line, not a driving time.
/** @type {readonly Place[]} */
export const PLACES = Object.freeze([
  { id: "zrm-polnoc", kind: "zrm", name: "Stacja ZRM Północ", x: 3.0, y: 8.5 },
  { id: "zrm-centrum", kind: "zrm", name: "Stacja ZRM Centrum", x: 5.2, y: 5.0 },
  { id: "zrm-poludnie", kind: "zrm", name: "Stacja ZRM Południe", x: 7.5, y: 1.5 },
  { id: "poz-klonowa", kind: "poz", name: "POZ Klonowa", short: "POZ Klonowa", x: 2.4, y: 6.1, hours: "pn–pt 8:00–18:00" },
  { id: "poz-brzozowa", kind: "poz", name: "POZ Brzozowa", short: "POZ Brzozowa", x: 7.8, y: 4.2, hours: "pn–pt 8:00–18:00" },
  { id: "diab-dzieci", kind: "diab", name: "Poradnia diabetologiczna dla dzieci", short: "Poradnia dla dzieci", x: 5.6, y: 6.4, hours: "pn–pt 8:00–15:00" },
  { id: "nocna", kind: "night", name: "Nocna i świąteczna opieka", short: "Nocna opieka", x: 4.9, y: 3.6, hours: "pn–pt 18:00–8:00, sob–nd całą dobę" },
]);
/** @type {Readonly<Record<string, Omit<Position, "id">>>} */
export const POSITIONS = Object.freeze({
  dom: { name: "Dom", x: 2.0, y: 7.0 },
  szkola: { name: "Szkoła", x: 6.0, y: 6.0 },
  basen: { name: "Basen", x: 8.0, y: 3.0 },
  dziadkowie: { name: "U dziadków", x: 4.0, y: 2.0 },
});
export const KIND_NAMES = Object.freeze({ zrm: "stacja ZRM", poz: "punkt POZ", diab: "poradnia diabetologiczna", night: "nocna i świąteczna opieka" });

/** @type {Record<string, (weekday: number, minute: number) => boolean>} */
const OPEN = {
  poz: (d, m) => d <= 5 && m >= 480 && m < 1080,
  diab: (d, m) => d <= 5 && m >= 480 && m < 900,
  night: (d, m) => d >= 6 || m >= 1080 || m < 480,
};

/**
 * Open now by the fictional hours. weekday 1 = Monday … 7 = Sunday, minute of the day in Polish time. Holidays not modelled.
 * @param {Pick<Place, "kind">} place @param {number} weekday @param {number} minute @returns {boolean|null}
 */
export function isOpen(place, weekday, minute) {
  if (!OPEN[place.kind]) return null; // ZRM stations are not "open": the dispatcher sends teams
  return OPEN[place.kind](weekday, minute);
}

/**
 * A named fictional place or a point on the map, checked.
 * @param {unknown} where  a POSITIONS key, or {x, y} in km
 * @returns {Position}
 */
export function positionOf(where) {
  if (typeof where === "string") {
    if (!Object.hasOwn(POSITIONS, where)) throw new ZrmError("Nieznane miejsce. Dostępne: " + Object.keys(POSITIONS).join(", ") + ".");
    return { id: where, ...POSITIONS[where] };
  }
  const point = /** @type {{x?: unknown, y?: unknown} | null | undefined} */ (where);
  const x = Number(point?.x), y = Number(point?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 10 || y < 0 || y > 10)
    throw new ZrmError("Pozycja musi leżeć na mapie demo (0–10 km).");
  return { id: "punkt", name: "Wybrany punkt", x, y };
}

/** @type {(a: {x:number, y:number}, b: {x:number, y:number}) => number} */
export const km = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 10) / 10;

/**
 * Places sorted by straight-line distance from a position; clinics carry openNow when weekday and minute are given.
 * @param {Position} position @param {{weekday?: number, minute?: number}} [when]
 */
export function nearest(position, { weekday, minute } = {}) {
  /** @type {PlaceWithDistance[]} */
  const withKm = PLACES.map(p => ({ ...p, km: km(position, p), openNow: weekday == null ? null : isOpen(p, weekday, /** @type {number} */ (minute)) }))
    .sort((a, b) => a.km - b.km || a.id.localeCompare(b.id));
  return {
    town: TOWN, position,
    zrm: withKm.filter(p => p.kind === "zrm"),
    clinics: withKm.filter(p => p.kind !== "zrm"),
    note: "Odległość w linii prostej na fikcyjnej mapie, nie czas dojazdu. Zespół ZRM wybiera dyspozytor, nie aplikacja.",
  };
}

// --- The simulated report ------------------------------------------------------------------------------------------

/** @type {readonly [string, string, string][]} */
const ATTEMPTS = [
  ["failedA", "Opiekun A", "nie nawiązał kontaktu"], ["timedA", "Opiekun A", "minął czas na kontakt"],
  ["failedB", "Opiekun B", "nie nawiązał kontaktu"], ["timedB", "Opiekun B", "minął czas na kontakt"],
  ["deskTaken", "Dyżur GlukoCare", "przejął sprawę"], ["deskAttempt", "Dyżur GlukoCare", "zapisał próbę kontaktu"],
  ["deskEnded", "Dyżur GlukoCare", "nie nawiązał kontaktu"],
];

/**
 * The parts of the alert state (worker/index.js) the report reads. Attempt times are under the keys of ATTEMPTS.
 * @typedef {{samples?: number[], sampleObservedAt?: number, sensorStale?: boolean} & Record<string, unknown>} AlertState
 */
/**
 * What the report would contain, frozen at preparation, from the alert state the server computed.
 * @param {AlertState} state @param {Position} position @param {number} now
 */
export function buildReport(state, position, now) {
  const last = state.samples?.at(-1);
  const attempts = ATTEMPTS.filter(([k]) => state[k] != null).map(([k, who, what]) => ({ at: /** @type {number} */ (state[k]), who, what }))
    .sort((a, b) => a.at - b.at);
  const station = nearest(position).zrm[0];
  return {
    patient: "Osoba, 14 lat, cukrzyca typu 1 (dane fikcyjne)",
    lastReading: last == null ? null : {
      value: last, unit: "mg/dL", at: state.sampleObservedAt,
      ageSeconds: Math.max(0, Math.round((now - Number(state.sampleObservedAt)) / 1000)),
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
/** @typedef {"none"|"available"|"prepared"|"handed_over"|"accepted"|"no_confirmation"} ZrmPhase */
/** @typedef {ReturnType<typeof buildReport>} ZrmReport */
/** @typedef {{run:string|null, prepared:number, handed:number|null, accepted:number|null, report:ZrmReport}} ZrmCase  stored as JSON */
/** @typedef {{run:string|null, deskPhase:string|null, now:number, window:number}} ZrmContext */
/** @typedef {"P"|"A"|"B"|"D"|"R"|"K"|"E"|"M"|"C"|"Q"|"Z"|"W"|"N"} View  K, E, M, C, Q, Z, W, N: clinic, SOR, ambulance crew, child of the case and care network of the two-systems page */

/** @param {ZrmCase|null} c @param {ZrmContext} ctx @returns {ZrmPhase} */
export function zrmPhase(c, { run, deskPhase, now, window }) {
  if (!c || c.run !== run) return deskPhase === "unresolved" ? "available" : "none";
  if (c.accepted != null) return "accepted";
  if (c.handed != null) return now >= c.handed + window ? "no_confirmation" : "handed_over";
  return "prepared";
}

/** @type {Record<ZrmPhase, [string, string] | null>} */
const COPY = {
  none: null,
  available: ["Możliwe zgłoszenie do ZRM (symulacja)", "Dyżur GlukoCare nie nawiązał kontaktu. Dyżur może przygotować zgłoszenie. Aplikacja niczego nie wysyła sama."],
  prepared: ["Zgłoszenie przygotowane (symulacja)", "Nic nie zostało wysłane. Dyżur sprawdza treść przed przekazaniem."],
  handed_over: ["Przekazano dyspozytorowi (symulacja)", "Czekamy na potwierdzenie przyjęcia. Przekazanie nie oznacza przyjęcia."],
  accepted: ["Dyspozytor przyjął zgłoszenie (symulacja)", "To nie oznacza, że pomoc dotarła. Sprawa pozostaje otwarta."],
  no_confirmation: ["Brak potwierdzenia od dyspozytora (symulacja)", "Sprawa pozostaje otwarta. W prawdziwej sytuacji zadzwoń pod 112."],
};

/**
 * The case as every live view sees it. Only the desk gets actions.
 * @param {ZrmCase|null} c @param {ZrmContext} ctx @param {View|null} who
 */
export function zrmView(c, ctx, who) {
  const phase = zrmPhase(c, ctx);
  const own = c && c.run === ctx.run ? c : null;
  const [title, text] = COPY[phase] ?? [null, null];
  const actions = who !== "D" ? [] :
    phase === "available" ? ["prepare"] : phase === "prepared" ? ["handover"] : phase === "handed_over" ? ["dispatcher-accept"] : [];
  return {
    phase, title, text, open: phase !== "none", actions,
    secondsLeft: phase === "handed_over" ? Math.max(0, Math.ceil((Number(own?.handed) + ctx.window - ctx.now) / 1000)) : null,
    report: own?.report ?? null, prepared: own?.prepared ?? null, handed: own?.handed ?? null, accepted: own?.accepted ?? null,
    disclaimer: "Symulacja. Aplikacja niczego nie wysyła do ZRM. W nagłej sytuacji dzwoń pod 112.",
  };
}

/** @param {ZrmCase|null} c @param {ZrmContext} ctx @param {View|null} who @param {ZrmPhase} want */
function gate(c, ctx, who, want) {
  if (who !== "D") throw new ZrmError("Zgłoszenie do ZRM przygotowuje i przekazuje tylko dyżur.", 403);
  const phase = zrmPhase(c, ctx);
  if (phase !== want) {
    if (want === "handed_over" && phase === "no_confirmation") throw new ZrmError("Czas minął: zapisano brak potwierdzenia. Sprawa pozostaje otwarta.", 409);
    throw new ZrmError("Ten krok nie jest teraz możliwy.", 409);
  }
}

/**
 * @param {ZrmCase|null} c @param {ZrmContext} ctx @param {{who: View|null, place: unknown, state: AlertState}} args
 * @returns {ZrmCase}
 */
export function zrmPrepare(c, ctx, { who, place, state }) {
  gate(c, ctx, who, "available");
  const position = positionOf(place);
  return { run: ctx.run, prepared: ctx.now, handed: null, accepted: null, report: buildReport(state, position, ctx.now) };
}
/** @param {ZrmCase|null} c @param {ZrmContext} ctx @param {{who: View|null}} args @returns {ZrmCase} */
export function zrmHandOver(c, ctx, { who }) {
  gate(c, ctx, who, "prepared");
  return { .../** @type {ZrmCase} */ (c), handed: ctx.now };
}
/**
 * The dispatcher's answer, played by the desk in the demo. After the window it is refused: a late answer cannot erase "no confirmation".
 * @param {ZrmCase|null} c @param {ZrmContext} ctx @param {{who: View|null}} args @returns {ZrmCase}
 */
export function zrmAccept(c, ctx, { who }) {
  gate(c, ctx, who, "handed_over");
  return { .../** @type {ZrmCase} */ (c), accepted: ctx.now };
}
