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
    note: "Glukagon powinien być dostępny w domu i w szkole. System pilnuje miejsc i dat ważności; nie podaje dawek. Kto i jak podaje lek, wynika z planu opieki dziecka ustalonego z zespołem diabetologicznym.",
  };
}
