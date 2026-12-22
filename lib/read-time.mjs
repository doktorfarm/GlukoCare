// How long an explanation stays on screen before a show moves on by itself: one rule for every page.
// 2026-12-22, owner: explanations changed or closed before they could be read. The time now grows with the text:
// a base for finding the text and starting to read, plus a time per word at a slow reading pace for a show
// (about 200 words a minute, read on a screen while something else moves), never shorter than READ_MIN_MS.
// READ_MAX_MS keeps one very long text from stopping a show for long; every window also has a button to go on.
// These are demo display parameters, not clinical times.
export const READ_BASE_MS = 2000, READ_WORD_MS = 300, READ_MIN_MS = 5000, READ_MAX_MS = 25000;

// Written in ES5 on purpose: the inline page scripts get this very function as text (READ_TIME_JS below).
/** @param {unknown} text @returns {number} */
export function readMs(text) {
  var words = String(text == null ? "" : text).split(/\s+/).filter(function (w) { return /[0-9A-Za-zÀ-ž]/.test(w); }).length;
  return Math.min(25000, Math.max(5000, 2000 + words * 300));
}

// For the inline scripts of /pulpit and /przychodnia-sor (no modules there): the same function, defined once.
export const READ_TIME_JS = readMs.toString() + ";";
