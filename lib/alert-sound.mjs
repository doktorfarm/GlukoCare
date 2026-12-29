// Sound, voice and notification for the AI pages ("Sfera AI" /sfera and "Komunikator AI" /komunikator).
// A short tone made in the browser (Web Audio), a Polish spoken message (the browser's own speechSynthesis), a system
// notification while the tab is in the background (Notification API, only after a tap and the browser's permission)
// and a vibration where the phone supports it. Everything happens in this browser tab: no network, no key, no paid
// voice service, no SMS or push from a server, nothing sent anywhere. Off until the person turns it on with a tap
// (browsers block sound without one), can be silenced at once, never loops without end.
// This is a prototype on fictional data: the sound is not a medical alarm and does not replace the sensor or 112.
// The spoken words are the page's own texts (lib/sphere.mjs, lib/assistant.mjs), already held to the project rules:
// no doses, nothing that claims help was given, an emergency says 112.
// The functions are copied into the pages as source, so each one must stay self-contained.

/**
 * What the voice calls out loud to the people around while an alert is open (nobody has taken it, or nobody made
 * contact): ask for help, for the glucagon kit and for 112. A call for help only: no dose and no instruction to give
 * a drug; what to do with the kit stays with the plan from the doctor and the 112 dispatcher.
 */
export const BYSTANDER_CALL = "Uwaga! Potrzebna pomoc. Osoba z cukrzycą ma niski odczyt glukozy. Przynieś glukagon i dzwoń pod 112.";

/** How long after an alarm tone it is played again while the same alarm is still open, in ms (demo parameter). */
export const ALERT_REPEAT_MS = 15000;
/** How many times the alarm tone is played again at most (then it stops by itself; "Wycisz" stops it sooner). */
export const ALERT_REPEATS = 2;

/**
 * @typedef {"alarm"|"warn"|"soft"|"none"} Sound
 * @typedef {{key: string, sound: Sound, say: string, again?: string, title: string, notify: boolean, vibrate: number[], repeat: boolean}} Cue
 *   again: said again with each repeated alarm tone (the call to the people around)
 * @typedef {{tone: string, offline: boolean, title: string, detail: string, owner: string}} ViewLike
 */

/**
 * What to play when the sphere's view changes (lib/sphere.mjs sphereView). Called only with views built from states
 * accepted by newerState, so a late answer cannot bring a cue back. Nothing for the calm tone (silence while nothing
 * needs a person), a distinct sound for alarm, a warning for a lost sensor, a soft chime after a confirmed contact.
 * A lost server gets its own soft cue and keeps the alarm: it is never announced as a lost sensor.
 * @param {ViewLike|null|undefined} prev the view the last cue was computed for (null: nothing announced yet)
 * @param {ViewLike} next
 * @returns {Cue|null}
 */
export function sphereCue(prev, next) {
  const key = (/** @type {ViewLike} */ v) => v.tone + "|" + v.title + "|" + v.owner;
  if (next.offline) {
    if (prev && prev.offline) return null;
    return { key: "offline", sound: "soft", title: "GlukoCare (demo): brak połączenia z serwerem",
      say: "Brak połączenia z serwerem. Pokazujemy ostatni znany stan, oznaczony jako stary. To nie jest utrata danych z sensora.",
      notify: true, vibrate: [60], repeat: false };
  }
  if (prev && !prev.offline && key(prev) === key(next)) return null;
  if (prev && prev.offline && key(prev) === key(next)) return null; // back online with nothing new: silent
  if (next.tone === "alarm") {
    const open = next.title !== "Alarm przejęty"; // someone has to act: the tone comes back a few times
    return { key: key(next), sound: open ? "alarm" : "warn", title: "GlukoCare (demo): " + next.title,
      say: open ? BYSTANDER_CALL + " To pokaz GlukoCare na danych fikcyjnych. " + next.title + ". " + next.detail :
        next.title + ". " + next.detail + " W prawdziwym zagrożeniu dzwoń 112.",
      again: open ? BYSTANDER_CALL : "",
      notify: true, vibrate: open ? [400, 200, 400, 200, 400] : [250, 120, 250], repeat: open };
  }
  if (next.tone === "sensor") {
    return { key: key(next), sound: "warn", title: "GlukoCare (demo): " + next.title,
      say: next.title + ". " + next.detail + " " + next.owner + ".", notify: true, vibrate: [250, 120, 250], repeat: false };
  }
  if (next.tone === "after") {
    return { key: key(next), sound: "soft", title: "GlukoCare (demo): " + next.title,
      say: next.title + ". " + next.detail, notify: true, vibrate: [60], repeat: false };
  }
  return null;
}

/**
 * What to play for one answer of the guide (lib/assistant.mjs answerFor). The answer is read aloud; an emergency gets
 * the alarm sound (its text says to call 112), a refused dose question a warning, everything else a soft chime.
 * @param {{id: string, tone: string, text: string}} a
 * @returns {Cue}
 */
export function assistantCue(a) {
  const alarm = a.tone === "alarm";
  return { key: a.id, sound: alarm ? "alarm" : a.tone === "refuse" ? "warn" : "soft",
    title: alarm ? "Komunikator AI (demo): w prawdziwym zagrożeniu dzwoń 112" : "Komunikator AI (demo)",
    say: a.text, notify: alarm, vibrate: alarm ? [400, 200, 400, 200, 400] : a.tone === "refuse" ? [120] : [], repeat: false };
}

/**
 * The browser part: builds the player and wires the controls of SOUND_CONTROLS (ids snd*). Runs in the page only.
 * @param {{page: string, repeatMs: number, repeats: number, onEnable?: () => (Cue|null)}} o
 */
export function soundSetup(o) {
  var w = /** @type {any} */ (globalThis), d = w.document, nav = w.navigator;
  var $ = function (/** @type {string} */ id) { return /** @type {any} */ (d.getElementById(id)); };
  var on = false, vol = 0.6, ctx = /** @type {any} */ (null), nodes = /** @type {any[]} */ ([]), timers = /** @type {any[]} */ ([]);
  var hasSpeech = "speechSynthesis" in w && typeof w.SpeechSynthesisUtterance === "function";
  var hasNote = "Notification" in w, hasAudio = !!(w.AudioContext || w.webkitAudioContext), hasVibe = typeof nav.vibrate === "function";
  var voice = /** @type {any} */ (null);
  function pickVoice() {
    if (!hasSpeech) return;
    var list = w.speechSynthesis.getVoices() || [];
    voice = list.filter(function (/** @type {any} */ v) { return /^pl(-|_|$)/i.test(v.lang); })[0] || null;
    status();
  }
  if (hasSpeech) { pickVoice(); if (w.speechSynthesis.addEventListener) w.speechSynthesis.addEventListener("voiceschanged", pickVoice); }
  function audio() {
    if (!hasAudio) return null;
    if (!ctx) { try { ctx = new (w.AudioContext || w.webkitAudioContext)(); } catch (e) { ctx = null; } }
    if (ctx && ctx.state === "suspended" && ctx.resume) ctx.resume();
    return ctx;
  }
  /** A few short notes: [frequency Hz, start s, length s]. Quiet by design: at most 0.3 of full scale. */
  function notes(/** @type {number[][]} */ list, /** @type {string} */ type) {
    var c = audio(); if (!c || vol <= 0) return 0;
    var t0 = c.currentTime + 0.02, end = 0;
    list.forEach(function (n) {
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = type; osc.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, t0 + n[1]);
      g.gain.exponentialRampToValueAtTime(0.3 * vol, t0 + n[1] + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + n[2]);
      osc.connect(g); g.connect(c.destination); osc.start(t0 + n[1]); osc.stop(t0 + n[1] + n[2] + 0.05);
      nodes.push(osc); end = Math.max(end, n[1] + n[2]);
    });
    return end;
  }
  /** @param {string} s @returns {number} seconds the sound takes */
  function tone(s) {
    if (s === "alarm") return notes([[880, 0, .18], [660, .22, .18], [880, .44, .18], [660, .66, .18], [880, .88, .18], [660, 1.1, .18]], "square");
    if (s === "warn") return notes([[740, 0, .25], [554, .3, .35]], "triangle");
    if (s === "soft") return notes([[660, 0, .5], [990, .15, .7]], "sine");
    return 0;
  }
  function speak(/** @type {string} */ text) {
    if (!hasSpeech || !text || vol <= 0) return;
    var u = new w.SpeechSynthesisUtterance(text);
    u.lang = "pl-PL"; if (voice) u.voice = voice; u.volume = vol; u.rate = 1;
    w.speechSynthesis.speak(u);
  }
  function notify(/** @type {any} */ c, /** @type {boolean} */ always) {
    if (!hasNote || !c.notify || w.Notification.permission !== "granted") return;
    if (!always && d.visibilityState !== "hidden") return;
    // Shown by this tab only. Some phones (Android Chrome) allow it only from an installed app: then nothing is shown.
    try { new w.Notification(c.title, { body: c.say + " (Prototyp na danych fikcyjnych, nic nie zostało wysłane.)", tag: "glukocare-" + o.page }); } catch (e) { /* not allowed here */ }
  }
  function stop() {
    timers.forEach(function (t) { w.clearTimeout(t); }); timers = [];
    nodes.forEach(function (n) { try { n.stop(); } catch (e) { /* already stopped */ } }); nodes = [];
    if (hasSpeech) w.speechSynthesis.cancel();
    if (hasVibe) try { nav.vibrate(0); } catch (e) { /* blocked */ }
    $("sndMute").disabled = true;
  }
  /** @param {any} c @param {boolean=} test */
  function play(c, test) {
    if (!c || (!on && !test)) return;
    stop();
    var len = tone(c.sound);
    if (hasVibe && c.vibrate && c.vibrate.length) try { nav.vibrate(c.vibrate); } catch (e) { /* blocked */ }
    timers.push(w.setTimeout(function () { speak(c.say); }, Math.round(len * 1000) + 150));
    notify(c, !!test);
    $("sndMute").disabled = false;
    if (c.repeat) for (var i = 1; i <= o.repeats; i++) timers.push(w.setTimeout(function () {
      // Each repeat: the tone, then the short call to the people around (anything still being said is cut first).
      if (hasSpeech) w.speechSynthesis.cancel();
      var l = tone(c.sound);
      if (c.again) timers.push(w.setTimeout(function () { speak(c.again); }, Math.round(l * 1000) + 150));
    }, i * o.repeatMs));
    timers.push(w.setTimeout(function () { if (!(hasSpeech && w.speechSynthesis.speaking)) $("sndMute").disabled = true; }, (c.repeat ? o.repeats * o.repeatMs : 0) + Math.round(len * 1000) + 400));
  }
  function status() {
    var b = $("sndOn"); if (!b) return;
    b.setAttribute("aria-pressed", String(on));
    b.textContent = on ? "Dźwięk i powiadomienia: włączone" : "Dźwięk i powiadomienia: wyłączone";
    var parts = [];
    if (!on) parts.push("Wyłączone. Włącz jednym dotknięciem: przeglądarka nie pozwala na dźwięk bez niego.");
    else {
      parts.push(hasAudio ? "Dźwięk: tak" : "Dźwięk: niedostępny");
      parts.push(!hasSpeech ? "Głos: niedostępny w tej przeglądarce" : voice ? "Głos: polski" : "Głos: brak polskiego głosu w systemie");
      parts.push(!hasNote ? "Powiadomienie: niedostępne (np. iPhone bez instalacji na ekranie)" :
        w.Notification.permission === "granted" ? "Powiadomienie: gdy karta jest w tle" :
        w.Notification.permission === "denied" ? "Powiadomienie: zablokowane w przeglądarce" : "Powiadomienie: brak zgody");
      if (hasVibe) parts.push("Wibracje: tak");
    }
    $("sndNote").textContent = parts.join(" · ");
  }
  $("sndOn").addEventListener("click", function () {
    if (on) { stop(); on = false; status(); return; }
    on = true; audio();
    // Asked only now, after the tap; a refusal changes nothing else.
    if (hasNote && w.Notification.permission === "default" && w.Notification.requestPermission) {
      try { var p = w.Notification.requestPermission(status); if (p && p.then) p.then(status, status); } catch (e) { /* old API */ }
    }
    status();
    var c = o.onEnable ? o.onEnable() : null;
    play(c || { key: "on", sound: "soft", title: "", say: "Dźwięk i powiadomienia włączone. Dane fikcyjne.", notify: false, vibrate: [60], repeat: false });
  });
  $("sndMute").addEventListener("click", stop);
  $("sndTest").addEventListener("click", function () {
    play({ key: "test", sound: "alarm", title: "GlukoCare (demo): test dźwięku",
      say: "Test dźwięku GlukoCare. Dane fikcyjne. To nie jest alarm medyczny.", notify: on, vibrate: [200], repeat: false }, true);
  });
  $("sndVol").addEventListener("input", function () { vol = Math.max(0, Math.min(1, Number($("sndVol").value) / 100)); });
  d.addEventListener("visibilitychange", function () { if (d.visibilityState === "visible" && w.Notification && on) status(); });
  status();
  return { play: play, stop: stop, isOn: function () { return on; } };
}

/** The controls, the same on both pages. Every id here is read by soundSetup and by tests. */
export const SOUND_CONTROLS = `<div class="snd" id="snd" role="group" aria-label="Dźwięk, głos i powiadomienia">
<div class="snd-row"><button type="button" id="sndOn" aria-pressed="false">Dźwięk i powiadomienia: wyłączone</button>
<button type="button" id="sndMute" disabled>Wycisz</button><button type="button" id="sndTest">Test dźwięku</button>
<label class="snd-vol">Głośność <input type="range" id="sndVol" min="0" max="100" value="60"></label></div>
<p class="snd-note" id="sndNote" aria-live="polite">Wyłączone.</p>
<p class="snd-why">Prototyp na danych fikcyjnych. Dźwięk, głos i powiadomienie działają tylko w tej karcie przeglądarki, nic nie jest wysyłane. To nie jest alarm medyczny i nie zastępuje sensora ani telefonu 112.</p>
</div>`;

/** Layout only; each page keeps its own button look. */
export const SOUND_CSS = `.snd-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#sndOn[aria-pressed=true]{background:var(--snd-on,#1f7a55);color:#fff;border-color:transparent}
.snd-vol{display:inline-flex;align-items:center;gap:8px;font-size:13px}.snd-vol input{width:110px;accent-color:var(--snd-on,#1f7a55)}
.snd-note{margin:8px 0 0;font-size:12.5px;font-weight:600}.snd-why{margin:4px 0 0;font-size:12px;opacity:.8}`;

/** The source the pages embed (all functions above, self-contained). */
export const SOUND_LOGIC = ["var ALERT_REPEAT_MS=" + ALERT_REPEAT_MS + ",ALERT_REPEATS=" + ALERT_REPEATS + ",BYSTANDER_CALL=" + JSON.stringify(BYSTANDER_CALL) + ";",
  sphereCue.toString(), assistantCue.toString(), soundSetup.toString()].join("\n");
if (/<\/script|<!--/i.test(SOUND_LOGIC)) throw new Error("alert-sound: logic must not contain </script or <!--");
