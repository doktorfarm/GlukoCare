// Two systems, one goal: a fictional diabetes clinic (przychodnia, view K) and a fictional emergency department (SOR,
// view E) working on the same fictional patient. Pure functions, no dependencies. The worker keeps one case per account
// (drizzle/0009_loop.sql) and adds the decision support of lib/ebm.mjs and the citations of lib/evidence.mjs.
//
// What the case never mixes up (CLAUDE.md):
// - a message that is sent is not delivered; a message that failed is not "pending"; delivered is not read; read is not
//   taken over. Only an explicit acceptance moves the lead (owner) from one system to the other;
// - a contact with the family is not proof that help was given, and "no contact" leaves the case open;
// - a request made on an older version of the case is refused (409), so a late click can never move the owner back.
// Delivery and timeout times are demo parameters, passed in by the worker, not clinical rules. Nothing leaves the demo.

export class LoopError extends Error {
  /** @param {string} message @param {number} [status] */
  constructor(message, status = 400) { super(message); this.status = status; }
}

/** @typedef {"K"|"E"} System  K = przychodnia (clinic), E = SOR (emergency department) */
/** @typedef {"hypo"|"dka"} Scenario */
/** @typedef {"request"|"summary"|"discharge"} MsgKind */
/** @typedef {{id:string, kind:MsgKind, from:System, to:System, sent:number, linkDown:boolean, read:number|null, accepted:number|null, attempt:number}} Msg */
/** @typedef {{at:number, who:System|"system", what:string}} LogEntry */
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
 * @property {LogEntry[]} log
 */
/** @typedef {{now:number, delivery:number, timeout:number}} Clock */

export const SYSTEMS = Object.freeze({ K: "Przychodnia", E: "SOR" });
export const SITES = Object.freeze({ K: "Poradnia diabetologiczna dla dzieci (fikcyjna)", E: "SOR, Szpital Demo (fikcyjny)" });
/** Fictional patient per scenario; the 14-day CGM report comes from the synthetic profile named here. */
export const PATIENTS = Object.freeze({
  hypo: Object.freeze({ name: "Ola (fikcyjna)", age: 12, profile: "SYN-02", story: "Nieprzytomna w szkole, przywieziona przez ZRM." }),
  dka: Object.freeze({ name: "Kuba (fikcyjny)", age: 14, profile: "SYN-03", story: "Wymioty i ból brzucha od rana, przywieziony przez rodziców." }),
});
/** Fictional lab results the autopilot enters at the SOR; a person can enter others. */
export const DEMO_LABS = Object.freeze({
  hypo: Object.freeze({ glucoseMgdl: 38, neededAssistance: true }),
  dka: Object.freeze({ glucoseMgdl: 420, ph: 7.18, bicarbonate: 9, ketonesMmol: 4.8 }),
});
export const GOAL = "Wspólny cel: pacjent bezpiecznie wraca do domu z planem, który zmniejsza ryzyko kolejnego epizodu.";
export const MSG_TITLES = Object.freeze({ request: "Zapytanie o kartę pacjenta", summary: "Karta przekazania z przychodni", discharge: "Karta informacyjna z SOR" });

/** @type {readonly {id:string, label:string}[]} */
export const MILESTONES = Object.freeze([
  { id: "arrived", label: "Przyjęcie na SOR" },
  { id: "triage", label: "Triaż z danymi przychodni" },
  { id: "assessed", label: "Ocena według wytycznych" },
  { id: "handback", label: "Przychodnia przejęła wypis" },
  { id: "plan", label: "Plan zaktualizowany" },
  { id: "closed", label: "Kontakt i wizyta kontrolna" },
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
    log: [{ at: now, who: "system", what: "Nowa sprawa: " + PATIENTS[scenario].name + ". Prowadzi przychodnia." }] };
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
 * @param {{who:System, step:string, version:unknown, labs?:unknown, result?:unknown, down?:unknown}} a
 * @param {(labs: Record<string, unknown>, scenario: Scenario) => unknown} assessLabs  throws on bad input (lib/ebm.mjs)
 * @returns {LoopCase}
 */
export function act(k0, c, a, assessLabs) {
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
  /** @param {MsgKind} kind @param {System} from @param {System} to @returns {Msg} */
  const msg = (kind, from, to) => ({ id: "m" + (k.msgs.length + 1), kind, from, to, sent: now, linkDown: k.linkDown, read: null, accepted: null,
    attempt: k.msgs.filter(m => m.kind === kind).length + 1 });

  switch (a.step) {
    case "link": { // demo control in either system: the link between the two systems is down or back up
      if (typeof a.down !== "boolean") throw new LoopError("Podaj stan łącza.");
      if (a.down === k.linkDown) return k0;
      return next(a.down ? "Symulowana awaria łącza między systemami." : "Łącze między systemami przywrócone. Wiadomości, które nie doszły, trzeba wysłać ponownie.", { linkDown: a.down });
    }
    case "arrive": {
      only("E"); need(k.sor.arrived == null, "Pacjent jest już przyjęty na SOR.");
      return next("SOR przyjął pacjenta i przejął prowadzenie. Wysłano zapytanie o kartę do przychodni.", { owner: "E", sor: { ...k.sor, arrived: now }, msgs: [...k.msgs, msg("request", "E", "K")] });
    }
    case "resend": {
      // Only a failed message is sent again; a pending or delivered one is not duplicated. The SOR answers a lost
      // hand-over package by asking again, because the package is the clinic system's answer to its request.
      const failed = failedOf(k, c, who).at(-1) ?? (who === "E" ? failedOf(k, c, "K").find(m => m.kind === "summary") : undefined);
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
    case "schedule": {
      only("K"); need(k.poz.contact.at(-1)?.result === "ok" && k.poz.followUp == null, "Wizytę kontrolną umawia się po potwierdzonym kontakcie.");
      return next("Umówiono wizytę kontrolną w poradni (termin ustala lekarz).", { poz: { ...k.poz, followUp: now } });
    }
    case "close": {
      only("K"); need(k.poz.followUp != null, "Pętlę można zamknąć po potwierdzonym kontakcie i umówionej wizycie.");
      return next("Przychodnia zamknęła pętlę opieki. Obie strony widzą ten sam przebieg.", { poz: { ...k.poz, closed: now } });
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
    arrived: k.sor.arrived != null, triage: k.sor.triaged != null, assessed: k.sor.assessed != null,
    handback: !!d && d.accepted != null, plan: !!d && d.accepted != null, closed: k.poz.closed != null,
  };
  const open = k.poz.contact.at(-1)?.result === "none" && k.poz.closed == null;
  return { milestones: MILESTONES.map(m => ({ ...m, done: done[m.id] })), owner: k.owner, ownerText: SYSTEMS[k.owner],
    open: k.poz.closed == null, noContact: open,
    pending: k.msgs.filter(m => msgStatus(m, c) === "pending").length, failed: failedOf(k, c, "K").length + failedOf(k, c, "E").length };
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
  } else {
    if (st === "delivered") out.push("read");
    if (st === "read") out.push("accept");
    if (d?.accepted != null && k.poz.contact.at(-1)?.result !== "ok") out.push("contact");
    if (k.poz.contact.at(-1)?.result === "ok" && k.poz.followUp == null) out.push("schedule");
    if (k.poz.followUp != null) out.push("close");
    if (failedMine) out.push("resend");
  }
  return out;
}
