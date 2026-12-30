// "Monitor ZRM" on the SOR dashboard: what the ambulance crew hands the SOR before the child arrives, and where the ambulance
// is on its way. Before this module the SOR saw the crew's card only once the child was in the room, and had no idea where
// the ambulance was. Now the crew's pre-notification reaches the SOR from the transport decision on:
// - glucose: the sensor's alarm value (marked as the alarm's, never as today's) and the crew's own control measurement;
// - what was given: glucagon before the crew came, with the window it happened in (alarm → crew on the scene), as recorded;
//   the crew's own treatment stays in its paper card, because the system records no drug and no dose;
// - the child's state as the crew recorded it (AVPU, eating, vomiting, seizure, injury, cause) and the vital signs;
// - the ambulance on the drawn district map from the scene to the SOR, with a demo arrival time.
// Before the transport decision the SOR sees only the stage (on the way, on the scene): no place of the child, which only the
// crew and the clinic see, and no findings of a child who may stay at home. A child left at the scene is "not coming", with
// no clinical data. The vital-sign numbers are fictional demo values matching the crew's "w normie / poza normą" record; the
// system classifies none of them. Map positions are drawing units, never GPS. No dependencies beyond the district drawing.

/** @typedef {{x:number, y:number}} Pt */

/** Demo transport time from the scene to the SOR, in ms of the demo clock (the dashboard's autopilot waits the same). */
export const TRANSPORT_MS = 2600;
/** After this many ms of the demo clock the crew's last measurement is shown as old: the SOR should ask for a new one. */
export const MEASURE_OLD_MS = 6000;

/**
 * Fictional vital signs shown on the monitor, chosen only by the crew's record (vitalsNormal) and an adult or a child.
 * Display values of the demo, not thresholds: the system does not judge them.
 */
export const DEMO_VITALS = Object.freeze({
  child: Object.freeze({ normal: Object.freeze({ hr: 102, spo2: 98, rr: 20, sys: 104, dia: 66 }), abnormal: Object.freeze({ hr: 138, spo2: 94, rr: 28, sys: 92, dia: 54 }) }),
  adult: Object.freeze({ normal: Object.freeze({ hr: 84, spo2: 97, rr: 16, sys: 126, dia: 78 }), abnormal: Object.freeze({ hr: 118, spo2: 93, rr: 24, sys: 98, dia: 58 }) }),
});

export const STAGE_TEXT = Object.freeze({
  none: "Brak zgłoszenia ZRM w tej sprawie.",
  noCrew: "Bez karetki: rodzice przywiozą pacjenta. Nie ma czego śledzić.",
  dispatched: "Zespół ZRM jedzie do pacjenta. Miejsce pacjenta widzą tylko zespół i poradnia.",
  scene: "Zespół ZRM jest przy pacjencie i ocenia stan. Dane przyjdą z decyzją o transporcie.",
  assessed: "Zespół ZRM zapisał ocenę i decyduje. Dane przyjdą z decyzją o transporcie.",
  transport: "Karetka wiezie pacjenta na SOR. Dane z karty zespołu poniżej.",
  stay: "Pacjent nie przyjeżdża: został na miejscu pod opieką dorosłego. Karta zespołu poszła do poradni, nie do SOR.",
  handed: "Pacjent przekazany na SOR. Dane zespołu zostają w karcie jako stan sprzed przyjęcia.",
});

/** The part of the route from the scene to its end (the SOR). @param {readonly Pt[]} route @param {Pt|undefined} scene @returns {Pt[]} */
export function legToSor(route, scene) {
  if (!route.length) return [];
  let i = scene ? route.findIndex(p => p.x === scene.x && p.y === scene.y) : -1;
  if (i < 0) i = Math.floor((route.length - 1) / 2);
  const leg = route.slice(i);
  return leg.length > 1 ? leg : route.slice(-2);
}

/** The point at fraction f (0–1) of the way along a polyline. @param {readonly Pt[]} pts @param {number} f @returns {Pt} */
export function along(pts, f) {
  if (pts.length < 2) return pts[0] ?? { x: 0, y: 0 };
  const L = []; let tot = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); tot += d; }
  let want = tot * Math.max(0, Math.min(1, f));
  for (let j = 0; j < L.length; j++) {
    if (want <= L[j]) { const t = L[j] ? want / L[j] : 0; return { x: pts[j].x + (pts[j + 1].x - pts[j].x) * t, y: pts[j].y + (pts[j + 1].y - pts[j].y) * t }; }
    want -= L[j];
  }
  return pts[pts.length - 1];
}

/**
 * The monitor as the SOR sees it.
 * @param {{
 *   scenario:"hypo"|"dka", now:number, adultPatient:boolean,
 *   detected:{at:number, mgdl:number}|null,
 *   zrm:{arrived:number|null, assessed:number|null, decided:number|null, decision:"transport"|"stay"|null, findings:Record<string, unknown>|null}|null,
 *   sorArrived:number|null,
 *   glucagonPlan:"given"|"expired"|"none"|undefined,
 *   by:string, scene:{id:string, name:string, x:number, y:number}|undefined, sor:{id:string, name:string, x:number, y:number}|undefined,
 *   route:readonly Pt[], destination:string,
 *   avpuText:Readonly<Record<string, string>>, causeText:Readonly<Record<string, string>>,
 *   kind:(mgdl:number) => string|null, kindText:Readonly<Record<string, string>>
 * }} o
 */
export function sorMonitor(o) {
  const z = o.zrm;
  if (o.scenario !== "hypo" || !z) return { stage: "noCrew", stageText: STAGE_TEXT.noCrew, involved: false, data: null, track: null, events: [] };
  const stage = o.sorArrived != null ? "handed" : z.decision === "stay" ? "stay" : z.decision === "transport" ? "transport" : z.assessed != null ? "assessed" : z.arrived != null ? "scene" : o.detected ? "dispatched" : "none";
  /** @type {{at:number, text:string}[]} */
  const events = [];
  if (o.detected && stage !== "stay") events.push({ at: o.detected.at, text: "Alarm z czujnika: hipoglikemia, wyjazd zleca dyspozytor (poza systemem)" });
  if (z.arrived != null && stage !== "stay") events.push({ at: z.arrived, text: "Zespół ZRM na miejscu" });
  if (z.assessed != null && (stage === "transport" || stage === "handed")) events.push({ at: z.assessed, text: "Ocena zespołu zapisana" });
  if (z.decided != null && (stage === "transport" || stage === "handed")) events.push({ at: z.decided, text: "Decyzja zespołu: transport na SOR" });
  if (stage === "stay" && z.decided != null) events.push({ at: z.decided, text: "Decyzja zespołu: pacjent zostaje na miejscu" });
  if (o.sorArrived != null) events.push({ at: o.sorArrived, text: "Przekazanie na SOR" });
  const base = { stage, stageText: STAGE_TEXT[stage], involved: true, by: o.by, destination: o.destination, events };
  // The findings travel with the transport decision only: a child who stays at home is not the SOR's to know.
  if (stage !== "transport" && stage !== "handed") return { ...base, data: null, track: null };
  const f = z.findings ?? {};
  const gm = typeof f.glucoseMgdl === "number" ? f.glucoseMgdl : null;
  const crewAt = z.assessed ?? z.decided ?? o.now;
  const old = o.sorArrived == null && o.now - crewAt > MEASURE_OLD_MS;
  const given = f.glucagonGiven === true ? "given" : f.glucagonGiven === false ? (o.glucagonPlan === "expired" ? "expired" : "none") : o.glucagonPlan ?? "none";
  const window = o.detected && z.arrived != null ? { from: o.detected.at, to: z.arrived } : null;
  const set = DEMO_VITALS[o.adultPatient ? "adult" : "child"][f.vitalsNormal === false ? "abnormal" : "normal"];
  const yes = (/** @type {unknown} */ v, /** @type {string} */ t, /** @type {string} */ n) => v === true ? t : v === false ? n : "nie zapisano";
  const data = {
    glucose: {
      alarm: o.detected ? { mgdl: o.detected.mgdl, at: o.detected.at, kind: o.kind(o.detected.mgdl), text: "z alarmu czujnika, nie bieżący" } : null,
      crew: gm != null ? { mgdl: gm, at: crewAt, kind: o.kind(gm), kindText: (o.kind(gm) && o.kindText[/** @type {string} */ (o.kind(gm))]) || null, old,
        text: old ? "stary pomiar zespołu: poproś o nowy" : "glikemia kontrolna zespołu ZRM (glukometr)" } : null,
      change: gm != null && o.detected ? gm - o.detected.mgdl : null,
    },
    given: [
      { what: "Glukagon", status: given,
        text: given === "given" ? "podał opiekun przed przyjazdem ZRM, według planu opieki" : given === "expired" ? "nie podano: glukagon na miejscu był przeterminowany" : "nie podano: nikt na miejscu nie mógł podać",
        window: given === "given" ? window : null },
      { what: "Postępowanie zespołu ZRM", status: "card", text: "w karcie medycznych czynności ratunkowych zespołu; system nie zapisuje leków ani dawek", window: null },
    ],
    state: [
      { id: "avpu", label: "Świadomość (AVPU)", value: typeof f.avpu === "string" ? o.avpuText[f.avpu] ?? f.avpu : "nie zapisano", alert: typeof f.avpu === "string" && f.avpu !== "A" },
      { id: "eat", label: "Je i pije", value: yes(f.canEat, "tak", "nie"), alert: f.canEat === false },
      { id: "vomit", label: "Wymioty", value: yes(f.vomiting, "tak", "nie"), alert: f.vomiting === true },
      { id: "seizure", label: "Drgawki", value: yes(f.seizure, "były", "nie"), alert: f.seizure === true },
      { id: "injury", label: "Uraz", value: yes(f.injury, "tak", "nie"), alert: f.injury === true },
      { id: "cause", label: "Prawdopodobna przyczyna", value: typeof f.cause === "string" ? o.causeText[f.cause] ?? f.cause : "nie zapisano", alert: false },
    ],
    vitals: { ...set, at: crewAt, old, crew: f.vitalsNormal === true ? "w normie według zespołu" : f.vitalsNormal === false ? "poza normą według zespołu" : "zespół nie zapisał oceny",
      note: "Liczby symulowane do pokazu (dane fikcyjne), zgodne z oceną zespołu. System ich nie ocenia." },
  };
  if (stage === "handed") return { ...base, data, track: { phase: "handed", from: o.scene?.name ?? "", to: o.destination, leg: null, since: z.decided, durationMs: TRANSPORT_MS, fraction: 1, etaMs: 0 } };
  const leg = legToSor(o.route, o.scene);
  const since = z.decided ?? o.now, fraction = Math.max(0, Math.min(1, (o.now - since) / TRANSPORT_MS));
  return { ...base, data, track: { phase: "transport", from: o.scene?.name ?? "", to: o.destination, leg, since, durationMs: TRANSPORT_MS, fraction, etaMs: Math.max(0, since + TRANSPORT_MS - o.now),
    at: along(leg, fraction), note: "Pozycja na schemacie dzielnicy (symulacja, bez GPS). Czas przyjazdu w tempie pokazu; prawdziwy czas podaje zespół." } };
}
