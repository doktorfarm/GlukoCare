// Rescue supplies of the fictional patient: where glucagon and spare insulin are kept, and whether each is still in
// date. The guideline basis is only that glucagon should be at hand at home and at school for a severe hypoglycaemia
// (evidence "isped-2024-hypo"); everything else here is bookkeeping: expiry dates against today's date. No doses, no
// instructions to give anything: who gives what follows the child's own care plan, agreed with the diabetes team.
// Places are ids of lib/district.mjs; positions come in from the caller, so this module has no imports (hosted/build.mjs
// inlines each module on its own).

/** Days before expiry when an item counts as "kończy się": a demo parameter, not a rule of storage. */
export const SUPPLY_WARN_DAYS = 30;

/** @typedef {"glucagon"|"insulin"} SupplyKind */
/** @typedef {{id:string, place:string, kind:SupplyKind, name:string, keeper:string, days:number}} Supply  days: expiry, counted from today */

/** The fictional stock. Expiry is relative to today, so the demo always shows one item out of date and two close to it. @type {readonly Supply[]} */
export const SUPPLIES = Object.freeze([
  { id: "dom-glukagon", place: "dom", kind: "glucagon", name: "Glukagon, zestaw ratunkowy", keeper: "rodzice", days: 210 },
  { id: "dom-insulina", place: "dom", kind: "insulin", name: "Insulina, zapas w lodówce", keeper: "rodzice", days: 95 },
  { id: "szkola-glukagon", place: "szkola", kind: "glucagon", name: "Glukagon, zestaw ratunkowy", keeper: "gabinet pielęgniarki", days: -6 },
  { id: "zespol-glukagon", place: "zespol-szkola", kind: "glucagon", name: "Glukagon w torbie zespołu", keeper: "Zespół: szkoła", days: 18 },
  { id: "poradnia-glukagon", place: "poradnia", kind: "glucagon", name: "Glukagon, zapas poradni", keeper: "poradnia", days: 300 },
  { id: "poradnia-insulina", place: "poradnia", kind: "insulin", name: "Insulina, zapas poradni", keeper: "poradnia", days: 12 },
  { id: "nocna-glukagon", place: "nocna", kind: "glucagon", name: "Glukagon, nocna opieka", keeper: "nocna opieka", days: 160 },
]);

export const SUPPLY_STATUS_TEXT = Object.freeze({ ok: "ważny", soon: "kończy się termin", expired: "przeterminowany" });

const DAY = 86400000;
/** @param {number} ms @returns {string} YYYY-MM-DD in UTC */
const isoDay = ms => new Date(ms).toISOString().slice(0, 10);

/**
 * Expiry status of one item on a given day. An item is still in date on its expiry day itself.
 * @param {string} expires YYYY-MM-DD @param {string} today YYYY-MM-DD @param {number} [warnDays]
 * @returns {{status:"ok"|"soon"|"expired", daysLeft:number}}
 */
export function supplyStatus(expires, today, warnDays = SUPPLY_WARN_DAYS) {
  const daysLeft = Math.round((Date.parse(expires + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / DAY);
  if (!Number.isFinite(daysLeft)) throw new RangeError("supplyStatus: invalid date");
  return { status: daysLeft < 0 ? "expired" : daysLeft <= warnDays ? "soon" : "ok", daysLeft };
}

/**
 * What the clinic system shows about rescue supplies for a case: every item with its status, the nearest glucagon
 * still in date to where the patient is, and what needs replacing. Out-of-date stock is never offered as the nearest.
 * @param {number} now ms @param {string} at place id where the patient is
 * @param {readonly {id:string, name:string, x:number, y:number}[]} places
 */
export function rescueView(now, at, places) {
  const today = isoDay(now);
  const pos = new Map(places.map(p => [p.id, p]));
  const here = pos.get(at);
  if (!here) throw new RangeError("rescueView: unknown place " + at);
  const items = SUPPLIES.map(s => {
    const p = pos.get(s.place);
    if (!p) throw new RangeError("rescueView: unknown place " + s.place);
    const expires = isoDay(now + s.days * DAY), st = supplyStatus(expires, today);
    return { id: s.id, kind: s.kind, name: s.name, place: s.place, placeName: p.name, keeper: s.keeper, expires, daysLeft: st.daysLeft,
      status: st.status, statusText: SUPPLY_STATUS_TEXT[st.status], distance: Math.round(Math.hypot(p.x - here.x, p.y - here.y)) };
  });
  const usable = items.filter(i => i.kind === "glucagon" && i.status !== "expired").sort((a, b) => a.distance - b.distance);
  const nearest = usable[0] ?? null;
  const replace = items.filter(i => i.status === "expired").map(i => i.name + " (" + i.placeName + "): przeterminowany, do wymiany.");
  const soon = items.filter(i => i.status === "soon").map(i => i.name + " (" + i.placeName + "): termin za " + i.daysLeft + " dni.");
  const local = items.find(i => i.kind === "glucagon" && i.place === at) ?? null;
  return {
    asOf: today, warnDays: SUPPLY_WARN_DAYS, at, atName: here.name, items, nearest, local,
    alerts: [...replace, ...soon], evidence: ["isped-2024-hypo"],
    note: "Glukagon powinien być pod ręką tam, gdzie przebywa pacjent. System pilnuje miejsc i dat ważności; nie podaje dawek. Kto i jak podaje lek, wynika z planu opieki ustalonego z zespołem diabetologicznym.",
  };
}

// ── The city programme: glucagon in public places, like an AED ────────────────────────────────────────────────────
// A CONCEPT, shown on the fictional district: kits kept at public points (school lodge, pharmacies, the railway
// station, a shopping centre, a sports hall), each with its opening hours, expiry and last check. When someone collapses,
// the system names the nearest kit that is in date, open at that hour and not flagged for storage, so a second person
// can fetch it while the first calls 112. It never says to give the drug, never gives a dose and never replaces 112:
// whoever is there decides, following the dispatcher and the leaflet in the kit.
// Checked facts behind it (CITY_SOURCES): Polish law since 30 May 2025 lets anyone at the scene use medicinal products
// available there as first aid, and obliges them to alert the emergency system; it says nothing about placing drugs in
// public. We found no such public programme in Poland; Utah (SB 146, 2025) allows glucagon kits in schools only, for
// trained adults. Glucagon is a prescription drug: who stocks it and on whose order is a legal question this demo does
// not answer. Positions are drawing units of lib/district.mjs (1000 × 620), not coordinates; no GPS.

/** Metres per drawing unit and walking speed: demo parameters for a rough estimate on the schematic, not a route. */
export const CITY_SCALE = Object.freeze({ metresPerUnit: 2.5, walkMetresPerMin: 80 });

/** @typedef {"school"|"pharmacy"|"station"|"mall"|"sport"} PointKind */
/**
 * @typedef {{id:string, kind:PointKind, name:string, keeper:string, x:number, y:number, open:number, close:number,
 *   days:number, checkedDaysAgo:number, storage:"ok"|"hot"}} PublicPoint
 *   open/close: hours of the day (0–24, close may pass midnight: open 5, close 23; 0–24 = always). days: expiry from today.
 *   storage "hot": the cabinet's own thermometer showed more than the leaflet allows, so the kit waits for a check.
 */

/** Fictional public points on the district schematic. Expiry relative to today: one out of date, one close to it, one waiting for a check. @type {readonly PublicPoint[]} */
export const PUBLIC_POINTS = Object.freeze([
  { id: "pp-szkola", kind: "school", name: "Szkoła: portiernia", keeper: "portier, przeszkolony", x: 470, y: 190, open: 7, close: 17, days: 140, checkedDaysAgo: 12, storage: "ok" },
  { id: "pp-apteka-aleja", kind: "pharmacy", name: "Apteka przy alei (całodobowa)", keeper: "farmaceuta dyżurny", x: 735, y: 400, open: 0, close: 24, days: 260, checkedDaysAgo: 3, storage: "ok" },
  { id: "pp-apteka-klonowa", kind: "pharmacy", name: "Apteka Klonowa", keeper: "farmaceuta", x: 360, y: 470, open: 8, close: 20, days: 190, checkedDaysAgo: 20, storage: "ok" },
  { id: "pp-skm", kind: "station", name: "Stacja SKM: punkt informacji", keeper: "obsługa stacji", x: 520, y: 405, open: 5, close: 23, days: -20, checkedDaysAgo: 75, storage: "ok" },
  { id: "pp-centrum", kind: "mall", name: "Centrum handlowe: punkt ochrony", keeper: "ochrona, przeszkolona", x: 610, y: 150, open: 9, close: 21, days: 21, checkedDaysAgo: 8, storage: "ok" },
  { id: "pp-hala", kind: "sport", name: "Hala sportowa przy parku", keeper: "recepcja hali", x: 175, y: 330, open: 6, close: 22, days: 300, checkedDaysAgo: 2, storage: "hot" },
]);

/** Where a fictional collapse can happen on the schematic (the page's choices). */
export const CITY_SPOTS = Object.freeze([
  { id: "park", name: "Park, ławka przy stawie", x: 120, y: 450 },
  { id: "peron", name: "Peron SKM", x: 530, y: 418 },
  { id: "aleja", name: "Aleja przy centrum handlowym", x: 600, y: 360 },
  { id: "osiedle", name: "Osiedle, plac zabaw", x: 250, y: 220 },
  { id: "boisko", name: "Boisko szkolne", x: 500, y: 215 },
]);

/** Times of day the page offers, as hours (a simulation choice, not the device clock). */
export const CITY_TIMES = Object.freeze([
  { id: "dzien", name: "w dzień, 12:00", hour: 12 },
  { id: "wieczor", name: "wieczorem, 21:30", hour: 21.5 },
  { id: "noc", name: "w nocy, 2:00", hour: 2 },
]);

export const CITY_SOURCES = Object.freeze([
  { id: "prm-2025-637", title: "Ustawa o Państwowym Ratownictwie Medycznym po zmianie z 24 kwietnia 2025 r. (Dz.U. 2025 poz. 637; tekst jedn. Dz.U. 2026 poz. 141)",
    says: "Od 30 maja 2025 r. pierwsza pomoc obejmuje użycie produktów leczniczych dostępnych na miejscu zdarzenia, dopuszczonych do obrotu w Polsce (art. 3 pkt 7). Świadek ma obowiązek powiadomić system (art. 4); udzielający pierwszej pomocy korzysta z ochrony jak funkcjonariusz publiczny (art. 5). Ustawa nie mówi o rozmieszczaniu leków w miejscach publicznych.",
    url: "https://api.sejm.gov.pl/eli/acts/DU/2025/637/text.pdf", checked: "2026-12-16" },
  { id: "utah-sb146-2025", title: "Utah SB 146 Glucagon Amendments (2025), w mocy od 1 lipca 2025 r.",
    says: "Przykład z USA: szkoły mogą trzymać zestaw glukagonu dla przeszkolonych dorosłych; dobrowolnie, bez obowiązku posiadania. Nie dotyczy sklepów ani innych miejsc publicznych.",
    url: "https://le.utah.gov/Session/2025/bills/enrolled/SB0146.pdf", checked: "2026-12-16" },
  { id: "isped-2024-hypo", title: "ISPED 2024: ciężka hipoglikemia u dzieci (Front Endocrinol 2024;15:1387537)",
    says: "Ciężką hipoglikemię w domu i w szkole leczy się od razu glukagonem, więc glukagon ma być pod ręką.",
    url: "https://doi.org/10.3389/fendo.2024.1387537", checked: "2026-12-14" },
  { id: "ema-baqsimi", title: "Glukagon donosowy (Baqsimi): charakterystyka produktu leczniczego, EMA",
    says: "Przechowywać w temperaturze do 30 °C; dlatego szafka z termometrem, a przegrzany zestaw czeka na sprawdzenie.",
    url: null, checked: "2026-12-15" },
]);

/** @param {number} hour 0–24 @param {{open:number, close:number}} p */
export function isOpen(hour, p) {
  if (p.open === 0 && p.close === 24) return true;
  return p.open < p.close ? hour >= p.open && hour < p.close : hour >= p.open || hour < p.close;
}

/** @param {number} h @returns {string} 7 → "7:00", 21.5 → "21:30" */
const hhmm = h => Math.floor(h) + ":" + String(Math.round((h % 1) * 60)).padStart(2, "0");

/**
 * What the city view shows for a collapse at a point of the schematic at a given hour: every public point with its
 * state, the nearest kit that can be used, one more as a fallback, and what needs replacing. A kit out of date, closed
 * at that hour or flagged by its thermometer is never named as the one to fetch.
 * @param {number} now ms (for expiry dates) @param {{x:number, y:number}} at @param {number} hour 0–24
 * @param {readonly PublicPoint[]} [points]
 */
export function cityGlucagonView(now, at, hour, points = PUBLIC_POINTS) {
  if (!Number.isFinite(at?.x) || !Number.isFinite(at?.y)) throw new RangeError("cityGlucagonView: invalid place");
  if (!(hour >= 0 && hour < 24)) throw new RangeError("cityGlucagonView: hour out of range");
  const today = isoDay(now);
  const items = points.map(p => {
    const expires = isoDay(now + p.days * DAY), st = supplyStatus(expires, today), open = isOpen(hour, p);
    const metres = Math.round(Math.hypot(p.x - at.x, p.y - at.y) * CITY_SCALE.metresPerUnit / 10) * 10;
    const walkMin = Math.max(1, Math.round(metres / CITY_SCALE.walkMetresPerMin));
    const usable = st.status !== "expired" && open && p.storage === "ok";
    const why = st.status === "expired" ? "przeterminowany" : !open ? "zamknięte o tej porze (" + (p.open === 0 && p.close === 24 ? "całodobowo" : hhmm(p.open) + "–" + hhmm(p.close % 24)) + ")"
      : p.storage !== "ok" ? "szafka przegrzana, zestaw czeka na sprawdzenie" : "dostępny";
    return { id: p.id, kind: p.kind, name: p.name, keeper: p.keeper, x: p.x, y: p.y, hours: p.open === 0 && p.close === 24 ? "całodobowo" : hhmm(p.open) + "–" + hhmm(p.close % 24),
      expires, daysLeft: st.daysLeft, status: st.status, statusText: SUPPLY_STATUS_TEXT[st.status], open, storage: p.storage,
      checkedDaysAgo: p.checkedDaysAgo, metres, walkMin, roundTripMin: 2 * walkMin, usable, why };
  });
  const ranked = items.filter(i => i.usable).sort((a, b) => a.metres - b.metres);
  const nearest = ranked[0] ?? null, fallback = ranked[1] ?? null;
  const closerButNot = nearest ? items.filter(i => !i.usable && i.metres < nearest.metres).sort((a, b) => a.metres - b.metres) : items.filter(i => !i.usable);
  const service = [
    ...items.filter(i => i.status === "expired").map(i => i.name + ": glukagon przeterminowany, do wymiany."),
    ...items.filter(i => i.storage !== "ok").map(i => i.name + ": szafka przegrzana, zestaw do sprawdzenia przed powrotem do użytku."),
    ...items.filter(i => i.status === "soon").map(i => i.name + ": termin za " + i.daysLeft + " dni."),
    ...items.filter(i => i.checkedDaysAgo > 60).map(i => i.name + ": ostatni przegląd " + i.checkedDaysAgo + " dni temu."),
  ];
  return {
    asOf: today, hour, hourText: hhmm(hour), items, nearest, fallback, skipped: closerButNot, service,
    steps: [
      "Zadzwoń pod 112 i mów, co widzisz. Powiadomienie to obowiązek świadka (art. 4 ustawy o PRM).",
      nearest ? "Druga osoba idzie po zestaw: " + nearest.name + ", ok. " + nearest.walkMin + " min pieszo w jedną stronę (szacunek na schemacie)."
        : "Brak dostępnego zestawu w pobliżu o tej porze: zostań przy osobie i czekaj na zespół ratownictwa.",
      "Decyzję, czy użyć leku, podejmuje osoba na miejscu, według dyspozytora 112 i ulotki w zestawie. System nie podaje dawek.",
    ],
    note: "Koncepcja programu na schemacie dzielnicy: punkty, godziny i daty są fikcyjne, odległości to szacunek po linii prostej, nie trasa. Nie korzysta z GPS.",
    sources: CITY_SOURCES.map(s => s.id),
  };
}
