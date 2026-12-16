// A schematic map of one district for the clinic ⇄ SOR page: the layout is loosely modelled on Gdańsk-Wrzeszcz (a main
// avenue, the suburban railway line beside it, a park on the hill side), but it is a drawing, not a map: no real
// addresses, no coordinates, no GPS, and every facility on it is fictional. Positions are in drawing units of a
// 1000 × 620 canvas. No dependencies (hosted/build.mjs inlines each module on its own).

/** @typedef {{x:number, y:number}} Pt */
/** @typedef {{id:string, kind:"home"|"school"|"public"|"clinic"|"sor"|"zrm"|"poz"|"night"|"team"|"volunteer"|"supervisor", name:string, x:number, y:number}} MapPlace */

export const DISTRICT = Object.freeze({
  name: "Wrzeszcz (schemat dzielnicy)",
  note: "Schemat wzorowany na układzie Gdańska-Wrzeszcza: aleja, linia SKM, park. Wszystkie placówki, osoby i przejazdy są fikcyjne; mapa nie korzysta z GPS ani prawdziwych adresów.",
  width: 1000,
  height: 620,
  /** Areas drawn first: the park on the hill side and blocks of flats. @type {readonly {kind:"park"|"blocks", label?:string, pts:readonly Pt[]}[]} */
  areas: Object.freeze([
    { kind: "park", label: "park na wzgórzu", pts: [{ x: 20, y: 300 }, { x: 150, y: 260 }, { x: 260, y: 330 }, { x: 250, y: 470 }, { x: 120, y: 560 }, { x: 20, y: 540 }] },
    { kind: "blocks", pts: [{ x: 150, y: 170 }, { x: 330, y: 150 }, { x: 345, y: 240 }, { x: 170, y: 270 }] },
    { kind: "blocks", pts: [{ x: 380, y: 120 }, { x: 560, y: 95 }, { x: 575, y: 175 }, { x: 395, y: 205 }] },
    { kind: "blocks", pts: [{ x: 600, y: 300 }, { x: 760, y: 280 }, { x: 775, y: 345 }, { x: 615, y: 365 }] },
    { kind: "blocks", pts: [{ x: 330, y: 420 }, { x: 520, y: 400 }, { x: 530, y: 470 }, { x: 345, y: 495 }] },
  ]),
  /** Streets; the first one is the main avenue. @type {readonly {kind:"avenue"|"street", label?:string, pts:readonly Pt[]}[]} */
  roads: Object.freeze([
    { kind: "avenue", label: "aleja główna", pts: [{ x: 30, y: 120 }, { x: 980, y: 510 }] },
    { kind: "street", pts: [{ x: 250, y: 207 }, { x: 240, y: 290 }] },
    { kind: "street", pts: [{ x: 520, y: 318 }, { x: 470, y: 190 }, { x: 445, y: 60 }] },
    { kind: "street", pts: [{ x: 300, y: 140 }, { x: 470, y: 190 }, { x: 640, y: 140 }, { x: 820, y: 180 }] },
    { kind: "street", pts: [{ x: 640, y: 140 }, { x: 650, y: 380 }] },
    { kind: "street", pts: [{ x: 820, y: 180 }, { x: 880, y: 445 }] },
    { kind: "street", pts: [{ x: 340, y: 255 }, { x: 330, y: 600 }] },
    { kind: "street", pts: [{ x: 560, y: 340 }, { x: 590, y: 600 }] },
  ]),
  /** The suburban railway, beside the avenue. @type {{label:string, pts:readonly Pt[], station:Pt & {name:string}}} */
  rail: Object.freeze({ label: "linia SKM", pts: [{ x: 30, y: 200 }, { x: 980, y: 590 }], station: { name: "stacja SKM", x: 520, y: 405 } }),
  /** @type {readonly MapPlace[]} */
  places: Object.freeze([
    { id: "dom", kind: "home", name: "Dom pacjenta", x: 240, y: 290 },
    { id: "szkola", kind: "school", name: "Szkoła", x: 470, y: 190 },
    { id: "park", kind: "public", name: "Park na wzgórzu (alejka)", x: 150, y: 420 },
    { id: "dom-senior", kind: "home", name: "Mieszkanie osoby starszej", x: 560, y: 430 },
    { id: "mieszkanie-kolegi", kind: "public", name: "Mieszkanie kolegi (impreza)", x: 720, y: 480 },
    { id: "oboz", kind: "public", name: "Obóz harcerski (poza miastem)", x: 60, y: 600 },
    { id: "sor2", kind: "sor", name: "SOR, Szpital Rejonowy", x: 960, y: 60 },
    { id: "lotnisko", kind: "public", name: "Lotnisko (płyta, lądowanie awaryjne)", x: 975, y: 330 },
    { id: "poradnia", kind: "clinic", name: "Poradnia diabetologiczna", x: 650, y: 380 },
    { id: "sor", kind: "sor", name: "SOR, Szpital Demo", x: 820, y: 180 },
    { id: "zrm", kind: "zrm", name: "Stacja ZRM", x: 880, y: 445 },
    { id: "poz-klonowa", kind: "poz", name: "POZ Klonowa", x: 330, y: 520 },
    { id: "poz-brzozowa", kind: "poz", name: "POZ Brzozowa", x: 590, y: 560 },
    { id: "nocna", kind: "night", name: "Nocna opieka", x: 445, y: 60 },
    { id: "zespol-szkola", kind: "team", name: "Zespół: szkoła", x: 545, y: 230 },
    { id: "zespol-dom", kind: "team", name: "Zespół: dom", x: 335, y: 300 },
    { id: "wolontariusz-ania", kind: "volunteer", name: "Wolontariusz 1", x: 300, y: 380 },
    { id: "wolontariusz-marek", kind: "volunteer", name: "Wolontariusz 2", x: 760, y: 560 },
    { id: "nadzor", kind: "supervisor", name: "Nadzór koordynacji", x: 760, y: 300 },
  ]),
  /**
   * The ambulance's fictional way to each place where a scenario variant can start, and back to the SOR (lib/care-loop.mjs
   * VARIANTS names the place). The way to the school is the one of the default hypoglycaemia case.
   * @type {Readonly<Record<string, readonly Pt[]>>}
   */
  zrmRoutes: Object.freeze({
    szkola: [{ x: 880, y: 445 }, { x: 820, y: 180 }, { x: 640, y: 140 }, { x: 470, y: 190 }, { x: 640, y: 140 }, { x: 820, y: 180 }],
    dom: [{ x: 880, y: 445 }, { x: 820, y: 180 }, { x: 640, y: 140 }, { x: 470, y: 190 }, { x: 300, y: 140 }, { x: 250, y: 207 }, { x: 240, y: 290 },
      { x: 250, y: 207 }, { x: 300, y: 140 }, { x: 470, y: 190 }, { x: 640, y: 140 }, { x: 820, y: 180 }],
    park: [{ x: 880, y: 445 }, { x: 340, y: 255 }, { x: 330, y: 420 }, { x: 150, y: 420 }, { x: 330, y: 420 }, { x: 340, y: 255 }, { x: 470, y: 297 },
      { x: 520, y: 318 }, { x: 470, y: 190 }, { x: 640, y: 140 }, { x: 820, y: 180 }],
    "mieszkanie-kolegi": [{ x: 880, y: 445 }, { x: 720, y: 480 }, { x: 880, y: 445 }, { x: 820, y: 180 }],
    // The camp is beyond the road the ambulance can use: the dispatcher sends the helicopter, which flies straight.
    oboz: [{ x: 960, y: 60 }, { x: 60, y: 600 }, { x: 820, y: 180 }],
    // The nearest SOR takes no one now: the crew drives the child from the school to the other hospital.
    // After the emergency landing the airport crew takes the child from the plane and drives to the SOR.
    lotnisko: [{ x: 975, y: 330 }, { x: 975, y: 330 }, { x: 880, y: 445 }, { x: 820, y: 180 }],
    "szkola>sor2": [{ x: 880, y: 445 }, { x: 820, y: 180 }, { x: 640, y: 140 }, { x: 470, y: 190 }, { x: 640, y: 140 }, { x: 820, y: 180 }, { x: 960, y: 60 }],
    "dom-senior": [{ x: 880, y: 445 }, { x: 590, y: 600 }, { x: 560, y: 430 }, { x: 560, y: 340 }, { x: 520, y: 318 }, { x: 470, y: 190 }, { x: 640, y: 140 }, { x: 820, y: 180 }],
  }),
  /**
   * Where the patient is before the SOR, and the fictional way there along the streets. For the hypoglycaemia the
   * dispatcher sends a ZRM team (outside this system); for the DKA the parents drive.
   * @type {Readonly<Record<"hypo"|"dka", {at:string, by:string, route:readonly Pt[]}>>}
   */
  trips: Object.freeze({
    hypo: { at: "szkola", by: "Karetka ZRM (decyzja dyspozytora, poza systemem)",
      route: [{ x: 880, y: 445 }, { x: 820, y: 180 }, { x: 640, y: 140 }, { x: 470, y: 190 }, { x: 640, y: 140 }, { x: 820, y: 180 }] },
    dka: { at: "dom", by: "Rodzice jadą z dzieckiem na SOR",
      route: [{ x: 240, y: 290 }, { x: 250, y: 207 }, { x: 470, y: 297 }, { x: 520, y: 318 }, { x: 470, y: 190 }, { x: 640, y: 140 }, { x: 820, y: 180 }] },
  }),
});

