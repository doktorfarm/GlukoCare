// Child-safe messaging for the demo, as pure functions over one JSON state per account. No dependencies.
//
// Owner's scope (2026-12-08): family–family, family–team and patient–team are open; patient–patient only in a
// moderated teen group, after a parent's consent. Everyone and every name here is fictional. Nothing is pushed:
// "zapisana" means stored on the server, "przeczytana" means a member opened the channel. Neither means someone
// took care of the matter, and a message is never an alarm.
//
// Views: P = patient (fictional teen), A and B = parents, D = the fictional diabetes team, who also moderates.

export class ChatError extends Error {
  /** @param {string} message @param {number} [status] */
  constructor(message, status = 400) { super(message); this.status = status; }
}

export const PEOPLE = Object.freeze({
  P: "Ola (pacjentka, 14 l.)", A: "Opiekun A", B: "Opiekun B", D: "Zespół diabetologiczny",
  K: "Kuba (rówieśnik)", M: "Maja (rówieśniczka)",
});

/** @typedef {keyof typeof PEOPLE} Person */
/** @typedef {{name:string, members:readonly Person[], peek:readonly Person[], moderated?:boolean, moderator?:Person}} Channel */
/** @typedef {"delivered"|"review"|"blocked"|"rejected"} MessageStatus */
/**
 * @typedef {object} Message
 * @property {number} id  rises with every stored message; an approved message gets a new, later id
 * @property {string} channel
 * @property {Person} from
 * @property {string} text
 * @property {number} at
 * @property {MessageStatus} status
 * @property {string[]} reasons
 * @property {number} [heldAs]  the id it had while waiting for the moderator
 * @property {number} [decidedAt]
 */
/** @typedef {{granted:boolean, by:Person, byName:string, at:number}} Consent */
/** @typedef {{seq:number, messages:Message[], read:Record<string, Partial<Record<Person, number>>>, consent:Consent|null}} ChatState */
/** @typedef {"member"|"moderator"|"peek"} Access */

// Members write and read. `peek` sees that a channel exists and how many messages it has, not their content.
/** @type {Readonly<Record<string, Channel>>} */
export const CHANNELS = Object.freeze({
  rodzina: { name: "Rodzina", members: ["P", "A", "B"], peek: [] },
  "rodzina-zespol": { name: "Rodzina i zespół", members: ["A", "B", "D"], peek: [] },
  "pacjent-zespol": { name: "Ola i zespół", members: ["P", "D"], peek: ["A", "B"] },
  grupa: { name: "Grupa nastolatków", members: ["P", "K", "M"], peek: ["A", "B"], moderated: true, moderator: "D" },
});

export const BANNER = "Wiadomość to nie alarm. W nagłej sytuacji użyj alertu albo zadzwoń pod 112.";
export const MAX_TEXT = 500;

/** @returns {ChatState} */
export function emptyChat() {
  return { seq: 0, messages: [], read: {}, consent: null };
}

// --- Moderation rules for the teen group ---------------------------------------------------------------------------
// Deterministic and explainable. "block": never delivered, the sender is told why. "review": held until the
// moderator decides; nothing is delivered automatically. A model-based check (docs/plan-rozwoju.md, F2) may later be
// added in front of these rules, never in place of them.
// JavaScript's \b and \w only know ASCII letters, so "żyć" or "insulinę" would not match. rx() rewrites \b as a
// boundary between letters or digits of any script, and \w as a letter or digit of any script.
const B = String.raw`(?:(?<![\p{L}\d])(?=[\p{L}\d])|(?<=[\p{L}\d])(?![\p{L}\d]))`;
/** @param {string} src */
const rx = src => new RegExp(src.replace(/\\b/g, B).replace(/\\w/g, String.raw`[\p{L}\d]`), "iu");
/** @type {readonly ["block"|"review", string, RegExp][]} */
const RULES = [
  ["block", "numer telefonu", rx(String.raw`(?:\+?\d[\s-]?){9,}`)],
  ["block", "adres e-mail", rx(String.raw`[^\s@]+@[^\s@]+\.[^\s@]+`)],
  ["block", "link", rx(String.raw`\bhttps?:\/\/|\bwww\.|\b[a-z0-9-]+\.(?:pl|com|net|org|eu|io)\b`)],
  ["block", "adres zamieszkania", rx(String.raw`\b(?:ul\.|ulica|ulicy|os\.|osiedle|mieszkam (?:na|przy|w bloku))\s*\S`)],
  ["review", "propozycja spotkania", rx(String.raw`\bspotka(?:jmy|my|ć|c)\b|\bgdzie mieszkasz\b|\bprzyjd[źz]\b|\bsami\b.*\bspotk`)],
  ["review", "porada o leczeniu", rx(String.raw`\bdawk|\bjednost|\bbolus|\binsulin\w*\b.*\b(?:ile|więcej|mniej|pomiń|pomin|zwiększ|zmniejsz)|\bodstaw|\bpomiń\b.*\bposiłek`)],
  ["review", "możliwe nękanie", rx(String.raw`\b(?:głup\w*|idiot\w*|brzyd\w*|grub\w*|nienawidz\w*|zamknij się)\b`)],
  ["review", "zły nastrój", rx(String.raw`\bnie chcę (?:już )?żyć\b|\bzrobić sobie krzywd`)],
];

/** @param {string} text @returns {{verdict:"allow"|"review"|"block", reasons:string[]}} */
export function moderate(text) {
  const hits = RULES.filter(([, , re]) => re.test(text));
  const block = hits.filter(([v]) => v === "block").map(([, why]) => why);
  if (block.length) return { verdict: "block", reasons: block };
  const review = hits.map(([, why]) => why);
  return review.length ? { verdict: "review", reasons: review } : { verdict: "allow", reasons: [] };
}

// --- Access --------------------------------------------------------------------------------------------------------

/** @param {string} id @returns {Channel} */
function channelOf(id) {
  if (!Object.hasOwn(CHANNELS, id)) throw new ChatError("Nie ma takiego kanału.", 404);
  return CHANNELS[id];
}
/** @param {ChatState} state @param {string} id @param {Person} who @returns {Access|null} */
function access(state, id, who) {
  const ch = channelOf(id);
  if (ch.members.includes(who)) return "member";
  if (ch.moderator === who) return "moderator";
  if (ch.peek.includes(who)) return "peek";
  return null;
}

/** Messages a viewer may see: members see delivered ones and their own held or blocked ones; the moderator sees all. */
/** @param {Message} m @param {Person} who @param {Access} role */
function visible(m, who, role) {
  if (role === "moderator") return true;
  return m.status === "delivered" || m.from === who;
}

/** The channel list, with unread counts, for one viewer. @param {ChatState} state @param {Person} who */
export function overview(state, who) {
  return Object.entries(CHANNELS).flatMap(([id, ch]) => {
    const role = access(state, id, who);
    if (!role) return [];
    const msgs = state.messages.filter(m => m.channel === id);
    const delivered = msgs.filter(m => m.status === "delivered");
    const readUpTo = state.read[id]?.[who] ?? 0;
    return [{
      id, name: ch.name, role,
      count: delivered.length,
      // Only members keep a read marker; the moderator counts what waits for a decision instead.
      unread: role !== "member" ? null : delivered.filter(m => m.id > readUpTo && m.from !== who).length,
      pending: role === "moderator" ? msgs.filter(m => m.status === "review").length : undefined,
      open: !ch.moderated || state.consent?.granted === true,
    }];
  });
}

/**
 * One channel as a viewer sees it. A viewer with only a peek gets the count and no content.
 * @param {ChatState} state @param {string} id @param {Person} who
 */
export function channelView(state, id, who) {
  const ch = channelOf(id), role = access(state, id, who);
  if (!role) throw new ChatError("Ten kanał nie jest dostępny w tym widoku.", 403);
  const open = !ch.moderated || state.consent?.granted === true;
  const delivered = state.messages.filter(m => m.channel === id && m.status === "delivered");
  const base = {
    id, name: ch.name, role, open, banner: BANNER, moderated: !!ch.moderated,
    members: ch.members.map(k => ({ id: k, name: PEOPLE[k] })),
    consent: ch.moderated ? state.consent : undefined,
  };
  if (role === "peek") return { ...base, count: delivered.length, messages: [], canWrite: false,
    note: "Widzisz, że rozmowa istnieje i ile ma wiadomości. Treść widzą tylko jej uczestnicy." };
  const read = state.read[id] || {};
  const messages = state.messages.filter(m => m.channel === id && visible(m, who, role)).map(m => ({
    ...m, fromName: PEOPLE[m.from],
    readBy: m.status === "delivered" ? ch.members.filter(k => k !== m.from && (read[k] ?? 0) >= m.id).map(k => PEOPLE[k]) : [],
  }));
  return { ...base, messages, canWrite: role === "member" && open,
    note: !open ? "Grupa jest zamknięta, dopóki rodzic nie wyrazi zgody." : undefined };
}

// --- Changes (each returns a new state; the caller stores it with a conditional write) -----------------------------

/** @param {unknown} text @returns {string} */
function clean(text) {
  if (typeof text !== "string") throw new ChatError("Wiadomość musi być tekstem.");
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) throw new ChatError("Wiadomość jest pusta.");
  if (t.length > MAX_TEXT) throw new ChatError("Wiadomość może mieć najwyżej " + MAX_TEXT + " znaków.");
  return t;
}

/**
 * @param {ChatState} state @param {{channel:string, text:unknown, who:Person, now:number}} args
 * @returns {{state:ChatState, message:Message}}
 */
export function send(state, { channel, text, who, now }) {
  const ch = channelOf(channel), role = access(state, channel, who);
  if (role !== "member") throw new ChatError("W tym kanale możesz tylko czytać albo nie masz do niego dostępu.", 403);
  if (ch.moderated && state.consent?.granted !== true) throw new ChatError("Grupa jest zamknięta, dopóki rodzic nie wyrazi zgody.", 403);
  const body = clean(text);
  const check = ch.moderated ? moderate(body) : { verdict: "allow", reasons: [] };
  const status = check.verdict === "allow" ? "delivered" : check.verdict === "block" ? "blocked" : "review";
  /** @type {Message} */
  const msg = { id: state.seq + 1, channel, from: who, text: body, at: now, status, reasons: check.reasons };
  return { state: { ...state, seq: msg.id, messages: [...state.messages, msg] }, message: msg };
}

/**
 * Marks a channel read up to a message id. Never moves backwards, so a late request cannot "unread" anything.
 * @param {ChatState} state @param {{channel:string, upTo:unknown, who:Person}} args
 * @returns {{state:ChatState, changed:boolean}}
 */
export function markRead(state, { channel, upTo, who }) {
  const role = access(state, channel, who);
  if (role !== "member") throw new ChatError("Ten kanał nie jest dostępny w tym widoku.", 403);
  if (typeof upTo !== "number" || !Number.isInteger(upTo) || upTo < 0) throw new ChatError("Nieprawidłowy numer wiadomości.");
  const last = Math.max(0, ...state.messages.filter(m => m.channel === channel && m.status === "delivered").map(m => m.id));
  const before = state.read[channel]?.[who] ?? 0, next = Math.max(before, Math.min(upTo, last));
  if (next === before) return { state, changed: false };
  return { state: { ...state, read: { ...state.read, [channel]: { ...state.read[channel], [who]: next } } }, changed: true };
}

// Fictional peers, so the group is not empty in the demo. Added once, at the first consent.
/** @type {readonly [Person, string][]} */
const PEER_SEED = [["K", "Cześć! Ktoś też ma dziś WF po południu?"], ["M", "Ja mam. Zawsze biorę coś słodkiego do szatni."]];

/** @param {ChatState} state @param {{granted:unknown, who:Person, now:number}} args @returns {ChatState} */
export function setConsent(state, { granted, who, now }) {
  if (who !== "A" && who !== "B") throw new ChatError("Zgodę na grupę może wyrazić tylko rodzic.", 403);
  if (typeof granted !== "boolean") throw new ChatError("Nieprawidłowe żądanie.");
  let next = { ...state, consent: { granted, by: who, byName: PEOPLE[who], at: now } };
  if (granted && !state.messages.some(m => m.channel === "grupa")) {
    let seq = state.seq;
    /** @type {Message[]} */
    const seeded = PEER_SEED.map(([from, text], i) => ({ id: ++seq, channel: "grupa", from, text, at: now + i, status: "delivered", reasons: [] }));
    next = { ...next, seq, messages: [...state.messages, ...seeded] };
  }
  return next;
}

/** @param {ChatState} state @param {{id:unknown, decision:unknown, who:Person, now:number}} args @returns {ChatState} */
export function decide(state, { id, decision, who, now }) {
  if (who !== CHANNELS.grupa.moderator) throw new ChatError("Decyzję o wiadomości podejmuje moderator z zespołu.", 403);
  if (decision !== "approve" && decision !== "reject") throw new ChatError("Nieprawidłowa decyzja.");
  const msg = state.messages.find(m => m.id === id);
  if (!msg || msg.channel !== "grupa") throw new ChatError("Nie ma takiej wiadomości.", 404);
  if (msg.status !== "review") throw new ChatError("Ta wiadomość nie czeka na decyzję.", 409);
  // An approved message gets a new, later number: members who already read past its old number still see it as unread.
  if (decision === "reject") return { ...state, messages: state.messages.map(m => m === msg ? { ...m, status: "rejected", decidedAt: now } : m) };
  /** @type {Message} */
  const moved = { ...msg, id: state.seq + 1, heldAs: msg.id, status: "delivered", decidedAt: now };
  return { ...state, seq: moved.id, messages: [...state.messages.filter(m => m !== msg), moved] };
}
