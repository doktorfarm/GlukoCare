// Safety loop ("pętla bezpieczeństwa"): an open case that nobody is working on is raised again, round after round,
// until someone confirms contact. It is computed from the stored times when the state is read, so it moves on while
// every tab is closed: the next read finds all the rounds that have passed. Nothing is sent: in this prototype a
// round is a line in the state and in the case history, never an SMS, a push or a report to emergency services.
// The loop never closes the case by itself, and a confirmed contact is not proof that help was given.
// SAFETY_REPEAT is a demo parameter, not a clinical rule.

/** Demo time between rounds, in milliseconds. */
export const SAFETY_REPEAT = 15000;
/** Rounds kept in the answer (the first one and the latest ones); `count` always gives the full number. */
export const SAFETY_KEEP = 4;

const FIRST = Object.freeze(["Opiekun A", "Opiekun B", "Dyżur GlukoCare"]);
const LATER = Object.freeze([...FIRST, "Nadzór dyżuru GlukoCare"]);

/**
 * The fields of the live state this module reads (worker/env.d.ts LiveState).
 * @typedef {{
 *   deskPhase?: string|null, deskEnded?: number|null, deskMissed?: number|null, deskDeadline?: number|null,
 *   safetyConfirmed?: number|null, safetyBy?: string|null
 * }} LoopInput
 * @typedef {{n: number, at: number, to: readonly string[]}} SafetyRound
 * @typedef {{since: number, count: number, rounds: SafetyRound[], nextAt: number|null, nextSeconds: number|null,
 *   closedAt: number|null, closedBy: string|null, simulated: true}} SafetyLoop
 */

/**
 * When the case became open with nobody working on it, or null while someone still has a step to take.
 * @param {LoopInput} v @returns {number|null}
 */
export function openSince(v) {
  const d = v.deskPhase;
  if (d === "unattended" || d === "no_result") return v.deskDeadline ?? null;
  // A result recorded after the deadline: the case was already open from the deadline on.
  if (d === "unresolved") return v.deskMissed ?? v.deskEnded ?? null;
  // A late confirmation still keeps the rounds that ran before it.
  if (d === "confirmed" && v.deskMissed != null) return v.deskMissed;
  return null;
}

/** @param {number} n */
export const recipients = n => (n === 1 ? FIRST : LATER);

/** @param {string|null|undefined} role */
export const roleName = role => (role === "D" ? "Dyżur GlukoCare" : role === "A" || role === "B" ? "Opiekun " + role : "System");

/**
 * @param {LoopInput} v @param {number} now @returns {SafetyLoop|null}
 */
export function safetyLoop(v, now) {
  const since = openSince(v);
  if (since == null || now < since) return null;
  const closedAt = v.safetyConfirmed ?? (v.deskPhase === "confirmed" ? v.deskEnded ?? null : null);
  const closedBy = v.safetyConfirmed != null ? roleName(v.safetyBy) : closedAt != null ? "Dyżur GlukoCare" : null;
  const end = closedAt ?? now;
  const count = end < since ? 0 : Math.floor((end - since) / SAFETY_REPEAT) + 1;
  /** @type {number[]} */
  const keep = count <= SAFETY_KEEP ? Array.from({ length: count }, (_, i) => i + 1)
    : [1, ...Array.from({ length: SAFETY_KEEP - 1 }, (_, i) => count - SAFETY_KEEP + 2 + i)];
  const rounds = keep.map(n => ({ n, at: since + (n - 1) * SAFETY_REPEAT, to: recipients(n) }));
  const nextAt = closedAt == null ? since + count * SAFETY_REPEAT : null;
  return { since, count, rounds, nextAt, nextSeconds: nextAt == null ? null : Math.max(0, Math.ceil((nextAt - now) / 1000)),
    closedAt, closedBy, simulated: true };
}

/** One line for the status card. @param {SafetyLoop} s */
export function safetyLine(s) {
  if (s.closedAt != null) return "Pętla bezpieczeństwa zatrzymana: kontakt potwierdził " + s.closedBy + " po " + s.count + " " + rundy(s.count) + ". To nie jest potwierdzenie udzielenia pomocy.";
  return "Pętla bezpieczeństwa: runda " + s.count + ", następna za " + s.nextSeconds + " s. Powiadamia: " + recipients(s.count + 1).join(", ") + " (symulacja, nic nie jest wysyłane).";
}

/** @param {number} n */
function rundy(n) {
  if (n === 1) return "rundzie";
  return "rundach";
}
