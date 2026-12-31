// Ścieżka postępowania krok po kroku: the decision tree behind the variants. Where the variants of lib/care-loop.mjs tell
// one story each, this tree branches from the very first minute: is there glucagon, is it in date, is there a kit nearby,
// does 112 answer, does the family answer, does the crew leave the child at the scene, may the SOR discharge. Some choices
// go back to an earlier step (the kit was expired, so look for another one; the low came back at night, so start again).
// Every step names who acts and how long it takes in real life; every choice that a finding rules out is shown, but
// blocked, with the reason (for example: discharge is impossible while ketoacidosis needs intravenous treatment).
//
// Boundaries (CLAUDE.md): fictional, educational, never medical advice. No dose, no fluid volume, no order. Times are real
// figures where a source gives them (art. 24 of the PRM act, the SOR triage categories) and are marked as an estimate
// otherwise. A contact is never proof of help; without a confirmed contact the case stays open. No dependency; the
// functions at the bottom travel into the page as their own source (lib/pathway-page.mjs), so the page and the module
// compute the same walk (tests/pathway.mjs checks).

export const PATHWAY_AS_OF = "2026-12-17";

export const DISCLAIMER = "Demo edukacyjne na danych fikcyjnych. To nie jest porada medyczna ani wytyczne: nie zastępuje planu leczenia od zespołu diabetologicznego, szkolenia z pierwszej pomocy ani decyzji lekarza i dyspozytora. W nagłym przypadku dzwoń 112.";

/** Phases, in the order a case moves through them. */
export const PHASES = Object.freeze([
  { id: "scene", label: "Na miejscu" },
  { id: "help", label: "Glukagon i wezwanie pomocy" },
  { id: "zrm", label: "Zespół ratownictwa (ZRM)" },
  { id: "sor", label: "SOR" },
  { id: "ward", label: "Oddział" },
  { id: "clinic", label: "Poradnia i zamknięcie" },
].map(p => Object.freeze(p)));

export const ROLES = Object.freeze({
  witness: "Osoba na miejscu (opiekun, nauczyciel, przechodzień)", parent: "Rodzic albo opiekun", dispatcher: "Dyspozytor 112",
  relative: "Bliska osoba albo opiekunka (dorosły pacjent)", crew: "Załoga samolotu i rodzic", zrm: "Zespół ZRM", sor: "Lekarz i zespół SOR", ward: "Oddział szpitalny", clinic: "Poradnia diabetologiczna", system: "System GlukoCare (demo)",
});

/** How a case ends up; the most serious one reached on the way is kept. */
export const DISPOSITIONS = Object.freeze({
  home: "Zostaje w domu lub szkole pod opieką dorosłego",
  discharge: "Wypis z SOR do domu",
  admit: "Przyjęcie na oddział",
  transfer: "Przeniesienie do innego szpitala",
  picu: "Oddział intensywnej terapii dziecięcej",
});
export const DISPOSITION_ORDER = Object.freeze(["home", "discharge", "admit", "transfer", "picu"]);
export const ENDINGS = Object.freeze({
  closed: "Pętla zamknięta: poradnia potwierdziła kontakt z rodziną i plan",
  open: "Sprawa otwarta: brak kontaktu, pętla bezpieczeństwa ponawia eskalację",
});

/**
 * Sources the steps cite. certainty: PT read in full text, S read in part or in a summary, M from the model's knowledge, not
 * read (shown as such). Forum and parents' accounts are not evidence; they are listed apart as real situations (REAL).
 */
export const SOURCES = Object.freeze({
  isped: { title: "ISPED 2024: hipoglikemia u dzieci z cukrzycą typu 1 (Zucchini i wsp., Front Endocrinol 2024;15:1387537)", url: "https://doi.org/10.3389/fendo.2024.1387537", certainty: "PT", checked: "2026-12-16",
    says: "Ciężka hipoglikemia wymaga pomocy innej osoby; w domu i w szkole leczona od razu glukagonem; po leczeniu pomiar i węglowodany co 15 minut; nudności i wymioty po glukagonie są częste; w szpitalu glukoza dożylnie przedłużana przy nawrotach; powrót do siebie do 36 godzin; po wysiłku ryzyko późnej hipoglikemii 7–12 godzin." },
  ispadHypo: { title: "ISPAD 2022: hipoglikemia u dzieci i młodzieży (Abraham i wsp.), wersja francuska, rozdz. 1–7", url: null, certainty: "PT", checked: "2026-12-16",
    says: "Glukagon łatwo dostępny dla przeszkolonych opiekunów; glukometr zawsze pod ręką; gdy odczyt czujnika nie pasuje do stanu dziecka, pomiar z palca." },
  ispadDka: { title: "ISPAD 2022: kwasica ketonowa i stan hiperglikemiczno-hiperosmolalny (Glaser i wsp., Pediatr Diabetes 2022;23:835-856)", url: "https://doi.org/10.1111/pedi.13406", certainty: "PT", checked: "2026-12-14",
    says: "Rozpoznanie wymaga trzech warunków: glukoza >200 mg/dl, pH <7,3 lub HCO₃ <18, ketony ≥3 mmol/l; postać ciężka pH <7,1 lub HCO₃ <5." },
  bjaDka: { title: "Wright M, Body S, Lutman D. Management of diabetic ketoacidosis in children. BJA Education 2023;23(9):364-370", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10433311", certainty: "S", checked: "2026-12-17",
    says: "Glukoza, pH, HCO₃ i ketony co najmniej co 2–4 godziny; dzieci poniżej 2 lat albo z pH <7,1 pod opieką 1:1, najlepiej na oddziale wzmożonego nadzoru; objawy ostrzegawcze obrzęku mózgu: nagły ból głowy, spadek tętna, nadciśnienie, zmiana stanu neurologicznego, nieprawidłowy oddech. Oparte na BSPED 2021 i ISPAD 2018." },
  cuh: { title: "Cambridge University Hospitals NHS: Treating severe hypoglycaemia, ulotka dla rodziców (zatwierdzona 2026-08)", url: "https://www.cuh.nhs.uk/patient-information/treating-severe-hypoglycaemia-information-for-childrenyoung-people-and-parentscarers/", certainty: "PT", checked: "2026-12-17",
    says: "Pozycja bezpieczna, wezwanie karetki, pomiar z palca, glukagon według instrukcji; wymioty po glukagonie to częsta reakcja; jeśli po 15 minutach dziecko nadal jest nieprzytomne, ulotka dopuszcza kolejne podanie." },
  starship: { title: "Starship Children's Health (Nowa Zelandia): Severe hypoglycaemia", url: "https://www.starship.org.nz/severe-hypoglycaemia/", certainty: "PT", checked: "2026-12-17",
    says: "Na bok, nic do ust, pomiar glikemii, wezwanie karetki; glukagon działa po 5–10 minutach; gdy glikemia jest prawidłowa, a dziecko nie reaguje, rozważ inną przyczynę (np. uraz głowy); szpital zwykle niepotrzebny, gdy glukagon dobrze zadziałał." },
  mp: { title: "Medycyna Praktyczna: Hipoglikemia polekowa (mp.pl, 2020)", url: "https://www.mp.pl/cukrzyca/leczenie/223648,hipoglikemia-polekowa", certainty: "PT", checked: "2026-12-17",
    says: "Nieprzytomnemu nic słodkiego do ust; niezwłocznie wezwać pogotowie (112 lub 999); dalsze postępowanie ustala zespół ratownictwa, może być potrzebny pobyt w szpitalu." },
  mpHypo: { title: "Interna – mały podręcznik (Medycyna Praktyczna): Hipoglikemia polekowa, aktualizacja 30.07.2026 (dorośli)", url: null, certainty: "PT", checked: "2026-12-17",
    says: "Ciężka hipoglikemia: zaburzenia świadomości, potrzebna pomoc innej osoby. Przytomny, połyka: węglowodany proste, kontrola po 15 minutach (reguła 15/15); pompa z pętlą zamkniętą: mniej węglowodanów i kontrola w CGM po 15 minutach; przy pompie czasowo wstrzymać wlew podstawowy. Nieprzytomny poza szpitalem: glukagon podany przez przeszkolonych bliskich, przy braku poprawy można powtórzyć po 10 minutach; po odzyskaniu przytomności węglowodany doustnie, żeby zapobiec nawrotowi; z utratą przytomności: glukoza dożylnie i szpital. Insuliny długo działające: nawrót nawet po 16–20 godzinach. Glukagon przeciwwskazany w hipoglikemii po alkoholu. Rozdział dla dorosłych, oparty na PTD." },
  mpDka: { title: "Interna – mały podręcznik (Medycyna Praktyczna): Cukrzycowa kwasica i śpiączka ketonowa, aktualizacja 30.07.2026 (dorośli, tabela wg PTD 2026)", url: null, certainty: "PT", checked: "2026-12-17",
    says: "Wyprowadzanie z kwasicy stopniowo, przez wiele godzin, bez pośpiechu i gwałtownego obniżania glikemii, aby uniknąć obrzęku mózgu. Monitorowanie: glikemia co godzinę; ciśnienie, tętno, oddech, świadomość i bilans płynów co 1–2 godziny; potas i gazometria co 4 godziny. Nasilenie (dorośli): łagodna pH 7,25–7,30, umiarkowana 7,00–7,24, ciężka poniżej 7,0 z otępieniem lub śpiączką. U dzieci objętość płynów mniejsza, wyrównanie w ciągu 48 godzin. Przejście na insulinę podskórną bez luki: insulina bazowa przed odłączeniem wlewu; pompę wznawia się, gdy chory jest przytomny, stabilny i sam ją obsłuży, także przed odłączeniem wlewu. Szukać przyczyny (np. zakażenie, przerwana insulinoterapia)." },
  mpHhs: { title: "Interna – mały podręcznik (Medycyna Praktyczna): Zespół hiperglikemiczno-hiperosmolalny, aktualizacja 30.07.2026 (dorośli, tabela wg PTD 2026)", url: null, certainty: "PT", checked: "2026-12-17",
    says: "Bardzo duża glikemia (powyżej 600 mg/dl), osmolalność powyżej 320, znaczne odwodnienie, brak kwasicy i ciał ketonowych (najwyżej ślad); głównie cukrzyca typu 2, możliwy w typie 1; śmiertelność 5–10%. Osmolalność obniżać powoli; profilaktyka przeciwzakrzepowa; szukać przyczyny; monitorowanie jak w kwasicy. Możliwa postać mieszana: kwasica ketonowa z hiperosmolalnością." },
  ercBls: { title: "Wytyczne ERC 2025: podstawowe zabiegi resuscytacyjne u dorosłych (BLS), polskie wydanie PRR", url: "https://www.prc.krakow.pl", certainty: "PT", checked: "2026-12-17",
    says: "Do każdej nieprzytomnej osoby od razu dzwoń pod numer alarmowy, w trybie głośnomówiącym; oddech oceniaj w czasie łączenia, nie dłużej niż 10 sekund. Wolny, ciężki oddech, westchnienia (oddech agonalny) traktuj jak zatrzymanie krążenia; na początku zatrzymania mogą być krótkie drgawki, po nich oceń oddech. W razie wątpliwości zacznij RKO; dyspozytor prowadzi i wskazuje najbliższy AED. Sam, bez telefonu albo zasięgu: wołaj o pomoc, a jeśli nikt nie przyjdzie, odejdź, żeby wezwać pomoc. U dzieci osoba przeszkolona w PBLS zaczyna od 5 oddechów ratowniczych (rozdział dziecięcy osobno, nie czytaliśmy)." },
  ercFirstAid: { title: "Wytyczne ERC 2025: pierwsza pomoc, polskie wydanie PRR (s. 8–11)", url: "https://www.prc.krakow.pl/wp-content/uploads/2026/10/wytyczne-ERC-2025_pierwsza-pomoc_i_C.pdf", certainty: "PT", checked: "2026-12-17",
    says: "Hipoglikemię podejrzewa się u osoby z cukrzycą z nagłym zaburzeniem świadomości lub zachowania. Przytomna i połyka: glukoza doustnie, pomiar, jeśli jest glukometr, powtórzenie po 15 minutach bez poprawy, potem przekąska. Dziecko, które nie chce połykać: cukier pod język. Glukagon podaje chory albo przeszkolona osoba (wstrzykiwacz albo donosowo). Nieprzytomnemu nic doustnie; 112, gdy jest nieprzytomny albo nie ma poprawy. Pozycja bezpieczna dla osoby z obniżoną świadomością, która nie wymaga RKO; nie przy oddechu agonalnym ani urazie; potem ponowna ocena oddechu, przy zanikającym oddechu RKO. Przeczytano s. 1–16 rozdziału." },
  ercEpals: { title: "Wytyczne ERC 2025: zaawansowane zabiegi u dzieci (EPALS), kluczowe informacje i algorytmy, polskie wydanie PRR (rozdział w przygotowaniu)", url: "https://www.prc.krakow.pl/wp-content/uploads/2025/10/Kluczowe_EPALS.pdf", certainty: "PT", checked: "2026-12-17",
    says: "Ocena ABCDE u każdego ciężko chorego dziecka; w D: świadomość (AVPU), drgawki i glikemia. Pomoc wzywa się, gdy tylko rozpozna się nieprzytomność. Zatrzymanie krążenia u dziecka: 5 oddechów ratowniczych, potem uciśnięcia i oddechy 15:2 (ratownicy przeszkoleni). Pełnego rozdziału o resuscytacji dzieci w polskim wydaniu jeszcze nie ma." },
  prm24: { title: "Ustawa o Państwowym Ratownictwie Medycznym, art. 24 (tekst jednolity Dz.U. 2024 poz. 652)", url: "https://api.sejm.gov.pl/eli/acts/DU/2024/652/text.pdf", certainty: "PT", checked: "2026-12-15",
    says: "Czas dotarcia ZRM: w mieście powyżej 10 tys. mieszkańców mediana do 8 minut, maksymalnie 15; poza miastem mediana do 15, maksymalnie 20 minut. NIK (2026) stwierdziła, że w części regionów czasy są przekraczane." },
  prm3: { title: "Ustawa o PRM po nowelizacji Dz.U. 2025 poz. 637: art. 3 pkt 7 (pierwsza pomoc)", url: null, certainty: "PT", checked: "2026-12-16",
    says: "Od 30 maja 2025 pierwsza pomoc obejmuje użycie produktów leczniczych dostępnych na miejscu zdarzenia (glukagon nie jest wymieniony z nazwy)." },
  sorTriage: { title: "pacjent.gov.pl: SOR, kategorie pilności po segregacji", url: "https://pacjent.gov.pl/print/pdf/node/6969", certainty: "PT", checked: "2026-12-17",
    says: "Czerwony: natychmiast; pomarańczowy: do 10 minut; żółty: do 60; zielony: do 120; niebieski: do 240 minut od segregacji do kontaktu z lekarzem." },
  ema: { title: "EMA: Baqsimi (glukagon donosowy), charakterystyka produktu", url: "https://www.ema.europa.eu/en/documents/product-information/baqsimi-epar-product-information_en.pdf", certainty: "PT", checked: "2026-12-15",
    says: "Okres ważności 2 lata, przechowywanie do 30 °C. Producent nie podaje danych o działaniu po terminie." },
  nasemso: { title: "NASEMSO 2017: kryteria pozostawienia na miejscu po leczeniu hipoglikemii (dorośli), za NAEMSP", url: null, certainty: "S", checked: "2026-12-16",
    says: "Pozostawienie rozważa się, gdy spełnione są wszystkie warunki: świadomość wróciła, glikemia kontrolna w normie, może jeść, dorosły zostaje, bez drgawek i urazu, przyczyna znana. Model dla dorosłych; dla dzieci kryteriów zwalidowanych brak." },
  erc: { title: "Wytyczne resuscytacji ERC 2025 (polskie wydanie PRR)", url: "https://www.prc.krakow.pl/wp-content/uploads/2026/01/WytResusc2025_20a.pdf", certainty: "M", checked: "2026-12-17",
    says: "Osoba nieprzytomna, która nie oddycha prawidłowo: 112, resuscytacja i AED. Rozdziału „Pierwsza pomoc” (hipoglikemia, s. 93) nie udało się przeczytać; krok opiera się na ogólnych zasadach BLS." },
});

/** Real situations from parents' and patients' accounts: why the branches exist. Not evidence, not advice. */
export const REAL = Object.freeze({
  maiden: { title: "Maiden P. Parents' perspectives on glucagon kits (ankieta 879 rodziców, Wielka Brytania, 2015)", url: "https://diabetesonthenet.com/diabetes-care-children-young-people/parents-perspectives-on-the-provision-of-glucagon-injection-kits-for-the-treatment-of-hypoglycaemic-events/",
    says: "Co czwarta rodzina nigdy nie nosiła glukagonu przy dziecku; 22% rodziców słyszało, że szpital nie przeszkoli szkoły; części mówiono, żeby nie podawać glukagonu i czekać na karetkę." },
  bt1Night: { title: "Beyond Type 1: „I Think We Saved Our Son’s Life Last Night” (relacja rodzica)", url: "https://beyondtype1.org/i-think-we-saved-our-sons-life-last-night/",
    says: "Nocne drgawki przy niskiej glikemii; rodzic ze strachu podał mniej glukagonu, niż mówiła instrukcja, drgawki nie ustąpiły od razu, a karetkę odwołał." },
  bt1dRecur: { title: "Forum Breakthrough T1D: hipoglikemia, mini-glukagon i agresja (wątek rodziców, 2022)", url: "https://forum.breakthrought1d.org/t/hypoglycemia-and-mini-glucagon-and-rage/72340",
    says: "Nawroty niskich glikemii co kilka tygodni; dziecko w szybkim spadku odmawia jedzenia i picia, więc leczenie doustne zawodzi." },
  bt1dExpired: { title: "Forum Breakthrough T1D: „Have you had to use glucagon for a severe low?” (2022)", url: "https://forum.breakthrought1d.org/t/have-you-had-to-use-glucagon-for-a-severe-low/71925",
    says: "Zestaw wymieniany dopiero po upływie terminu; po glukagonie glikemia potrafi wyskoczyć wysoko w ciągu godziny." },
  mpSchool: { title: "Medycyna Praktyczna: „Nauczyciele boją się opieki nad dziećmi chorymi na cukrzycę typu 1” (wywiad, 2018)", url: "https://www.mp.pl/cukrzyca/wywiady/179425,nauczyciele-boja-sie-opieki-nad-dziecmi-chorymi-na-cukrzyce-typu-1",
    says: "W szkołach brakuje pielęgniarek, nauczyciele boją się przejąć opiekę, często rodzic dyżuruje pod salą." },
});

/** Findings that rule out a choice; each says why and on what it rests ([] means: no source in the register, demo logic). */
export const FLAGS = Object.freeze({
  seizure: { text: "drgawki w czasie epizodu", src: ["nasemso"] },
  vomit: { text: "wymioty po glukagonie: nie może bezpiecznie jeść i pić", src: ["isped", "nasemso"] },
  oralUnsafe: { text: "na miejscu nie może bezpiecznie jeść i pić (wymioty, senność)", src: ["nasemso"] },
  noResponse: { text: "brak reakcji na glukagon albo resuscytacja", src: ["nasemso"] },
  noAdult: { text: "przy dziecku nie ma dorosłego, który zostanie i będzie obserwował", src: ["nasemso"] },
  noGuardian: { text: "nie ma komu przekazać dziecka przy wypisie (brak kontaktu z opiekunem prawnym)", src: [] },
  injury: { text: "uraz w czasie epizodu (np. uraz głowy)", src: ["nasemso", "starship"] },
  recurrence: { text: "nawrót hipoglikemii mimo leczenia", src: ["isped"] },
  noFluids: { text: "nie przyjmuje doustnie albo wymiotuje", src: ["isped"] },
  neuro: { text: "świadomość nie wraca mimo prawidłowej glikemii", src: ["isped", "starship"] },
  longInsulin: { text: "pomyłka z insuliną o przedłużonym działaniu: ryzyko nawrotu nawet przez 16–20 godzin", src: ["mpHypo"] },
  dka: { text: "kwasica ketonowa wymaga leczenia dożylnego i monitorowania w szpitalu", src: ["ispadDka", "bjaDka"] },
  dkaSevere: { text: "ciężka kwasica (pH < 7,1) albo zaburzenia świadomości", src: ["ispadDka", "bjaDka"] },
  hhs: { text: "stan hiperglikemiczno-hiperosmolalny: nawadnianie dożylne i monitorowanie w szpitalu", src: ["mpHhs", "ispadDka"] },
  newOnset: { text: "nowo rozpoznana cukrzyca: rozpoczęcie leczenia i edukacja rodziny w szpitalu", src: [] },
  noCareHome: { text: "po wypisie nikt nie zostanie z pacjentem w domu (mieszka sam, bez opieki)", src: ["isped"] },
});

const STAY_BLOCK = Object.freeze(["seizure", "vomit", "oralUnsafe", "noResponse", "noAdult", "injury", "recurrence", "longInsulin"]);
// A child nobody of the family can take home is not discharged: it stays on the ward and the case stays open (the same as
// the dashboards, where the hospital records the contact before the discharge). Offered only while that finding stands.
const NO_GUARDIAN_STAYS = Object.freeze({ k: "brak-rodziny", label: "Nadal brak kontaktu z rodziną: dziecko zostaje na oddziale, bez wypisu", to: "e-open", only: ["noGuardian"] });
const HYPO_DISCHARGE_BLOCK = Object.freeze(["recurrence", "noFluids", "neuro", "noGuardian", "noCareHome", "longInsulin", "injury"]);
const DKA_DISCHARGE_BLOCK = Object.freeze(["dka", "hhs", "noFluids", "newOnset", "noGuardian"]);

/**
 * One step. dur: real minutes the step itself takes, [min, max], or null when its time sits on the choice (the wait it causes).
 * A choice may carry time (the wait it causes, e.g. the crew's drive), set (findings it adds), block (findings that rule it out).
 * @typedef {{k:string, label:string, to:string, time?:readonly [number, number]|null, timeNote?:string, timeSrc?:readonly string[], set?:readonly string[], block?:readonly string[], only?:readonly string[], back?:boolean, disp?:keyof typeof DISPOSITIONS}} Choice
 * @typedef {{id:string, phase:string, who:keyof typeof ROLES, title:string, do:readonly string[], dur:readonly [number, number]|null, src:readonly string[],
 *   real?:readonly string[], note?:string, mark?:string, owner?:string, disp?:keyof typeof DISPOSITIONS, end?:keyof typeof ENDINGS, link?:string, choices:readonly Choice[]}} Step
 */

/** @type {readonly Step[]} */
const HYPO = [
  { id: "h-alarm", phase: "scene", who: "parent", owner: "Rodzic", title: "Alarm niskiej glikemii z czujnika dziecka u rodzica", dur: [0, 3], src: ["ispadHypo"],
    do: ["Aplikacja pokazuje alarm z czujnika dziecka (dane fikcyjne).", "Dziecko poza domem: rodzic dzwoni do dziecka, potem do dorosłego, który jest obok.", "Dziecko w domu: rodzic idzie do dziecka i mierzy glikemię glukometrem, zwłaszcza gdy czujnik przestał przesyłać albo odczyt nie pasuje do stanu dziecka."],
    choices: [
      { k: "glukometr", label: "Dziecko w domu, czujnik przestał przesyłać: glukometr potwierdza niską glikemię, dziecko nie reaguje", to: "h-scene" },
      { k: "przytomne", label: "Dziecko odbiera: przytomne, mówi składnie", to: "h-mild" },
      { k: "nie-reaguje", label: "Ktoś obok odbiera: dziecko nie reaguje", to: "h-scene" },
      { k: "nikt", label: "Nikt nie odbiera, odczyty przestały dochodzić", to: "h-lost", set: ["noAdult"] },
    ] },
  { id: "h-mild", phase: "scene", who: "witness", title: "Przytomne: leczenie doustne według planu", dur: [15, 20], src: ["isped", "mpHypo", "ercFirstAid"],
    do: ["Węglowodany szybko działające według planu leczenia dziecka.", "Pomiar glikemii po 15 minutach; jeśli nadal nisko, powtórzyć według planu (reguła 15/15).", "Pompa: postępowanie z wlewem według planu zespołu; przy pętli zamkniętej plan zwykle przewiduje mniej węglowodanów i kontrolę w CGM po 15 minutach.", "Dziecko przytomne, które nie chce połykać: ERC 2025 dopuszcza cukier pod język. Brak poprawy albo senność: 112.", "Gdy glikemia wraca: posiłek i obserwacja."],
    real: ["bt1dRecur"],
    choices: [
      { k: "wraca", label: "Glikemia wraca, dziecko czuje się dobrze", to: "h-clinic", disp: "home" },
      { k: "gorzej", label: "Pogarsza się, przestaje reagować", to: "h-scene", back: true },
    ] },
  { id: "h-lost", phase: "scene", who: "system", title: "Utrata kontaktu: brak danych to nie poprawa", dur: [1, 3], src: [],
    do: ["System pokazuje ostatni odczyt jako stary; nie zakłada, że glikemia wróciła.", "Rodzic dzwoni pod 112 i podaje ostatnie znane miejsce (w demo punkt na schemacie, bez GPS).", "Sprawa jest otwarta, dopóki ktoś nie potwierdzi kontaktu z dzieckiem."],
    note: "Chwilowa utrata serwera to nie utrata danych z czujnika: w tej gałęzi milknie telefon dziecka.",
    choices: [{ k: "zrm", label: "Dyspozytor wysyła ZRM w ostatnie znane miejsce", to: "h-wait" }] },
  { id: "h-scene", phase: "scene", who: "witness", owner: "Osoba przy dziecku", title: "Osoba z cukrzycą nie reaguje albo ma drgawki", dur: [0, 2], src: ["ercBls", "ercFirstAid", "mp", "starship", "cuh"],
    do: ["Bezpieczeństwo: odsuń niebezpieczne przedmioty.", "Od razu dzwoń pod 112 w trybie głośnomówiącym; w czasie łączenia oceń oddech, nie dłużej niż 10 sekund.", "Wolny, chrapliwy oddech albo pojedyncze westchnienia to nie jest prawidłowy oddech. Po drgawkach oceń oddech jeszcze raz.", "Nic do ust: grozi zachłyśnięciem. Gdy oddycha prawidłowo i nie ma urazu: pozycja bezpieczna; co chwilę sprawdzaj oddech, a gdy zanika, zacznij resuscytację.", "Jeśli możesz, zmierz glikemię glukometrem."],
    note: "ERC 2025: do każdej nieprzytomnej osoby dzwoni się od razu, bez potwierdzania oddechu przed połączeniem.",
    choices: [
      { k: "oddycha", label: "Oddycha, obok jest dorosły opiekun, który zna plan", to: "h-call" },
      { k: "sama", label: "Oddycha, obok tylko przechodzień, nikt bliski", to: "h-call", set: ["noAdult"] },
      { k: "rowiesnicy", label: "Oddycha, obok tylko rówieśnicy (np. impreza), żaden dorosły", to: "h-call", set: ["noAdult"] },
      { k: "drgawki", label: "Drgawki", to: "h-call", set: ["seizure"] },
      { k: "upadek", label: "Upadek, uraz głowy, nie wiadomo, co było pierwsze (bez pozycji bezpiecznej: nie ruszaj, pilnuj oddechu)", to: "h-call", set: ["injury"] },
      { k: "upadek-przechodzien", label: "Upadek w miejscu publicznym, obok tylko przechodzień: uraz głowy, nie wiadomo, co było pierwsze", to: "h-call", set: ["injury", "noAdult"] },
      { k: "nie-oddycha", label: "Nie oddycha prawidłowo", to: "h-cpr", set: ["noResponse"] },
    ] },
  { id: "h-cpr", phase: "scene", who: "witness", title: "Nie oddycha: resuscytacja", dur: [1, 2], src: ["ercBls", "ercEpals", "erc"],
    do: ["Telefon na głośnik, rozpocznij resuscytację; w razie wątpliwości też zacznij.", "Dziecko: osoba przeszkolona w resuscytacji dzieci zaczyna od 5 oddechów ratowniczych, potem 15 uciśnięć na 2 oddechy; pozostali robią to, co mówi dyspozytor.", "Druga osoba biegnie po AED; dyspozytor wskazuje najbliższy.", "Resuscytacja trwa do przyjazdu ZRM, według instrukcji dyspozytora i AED."],
    note: "Pełnego rozdziału ERC 2025 o resuscytacji dzieci w polskim wydaniu jeszcze nie ma (EPALS „w przygotowaniu”); kroki dla dziecka pochodzą z kluczowych informacji i algorytmów EPALS. Technikę uciśnięć pokazuje kurs, nie aplikacja.",
    choices: [{ k: "czekamy", label: "Resuscytacja trwa, ZRM w drodze", to: "h-wait" }] },
  { id: "h-call", phase: "help", who: "witness", mark: "Zgłoszenie 112", title: "Wezwij 112", dur: [1, 3], src: ["ercFirstAid", "mp", "starship"],
    do: ["Powiedz: cukrzyca typu 1, nieprzytomne (albo drgawki), dokładne miejsce, czy jest glukagon.", "Jeśli jest druga osoba: jedna dzwoni i zostaje przy dziecku, druga szuka glukagonu.", "Osoba na miejscu dzwoni też do rodziny."],
    choices: [
      { k: "ok", label: "Dyspozytor przyjął zgłoszenie, ZRM w drodze", to: "h-glucagon" },
      { k: "brak-zasiegu", label: "Nie można się dodzwonić, brak zasięgu", to: "h-nosignal" },
    ] },
  { id: "h-nosignal", phase: "help", who: "witness", title: "Brak połączenia z 112", dur: [1, 5], src: ["ercBls"],
    do: ["Ponawiaj połączenie, zmień miejsce, użyj telefonu innej osoby lub innej sieci.", "Wołaj o pomoc; jeśli jest druga osoba, wyślij ją po pomoc.", "Jeśli jesteś sam i nikt nie przyjdzie, musisz odejść, żeby wezwać pomoc (ERC 2025); wcześniej ułóż na boku.", "W tym czasie sprawdź glukagon."],
    choices: [
      { k: "polaczono", label: "Udało się połączyć: wróć do zgłoszenia", to: "h-call", back: true },
      { k: "dalej", label: "Nadal brak połączenia: druga osoba biegnie po pomoc, działamy dalej", to: "h-glucagon" },
    ] },
  { id: "h-glucagon", phase: "help", who: "witness", title: "Czy jest glukagon i czy jest ważny?", dur: [0, 2], src: ["isped", "ispadHypo"],
    do: ["Sprawdź zestaw przy dziecku, w plecaku i w apteczce na miejscu.", "Sprawdź datę ważności na opakowaniu."],
    real: ["maiden", "mpSchool"],
    choices: [
      { k: "jest", label: "Jest, w terminie", to: "h-give" },
      { k: "po-terminie", label: "Jest, ale po terminie", to: "h-expired" },
      { k: "brak", label: "Nie ma glukagonu", to: "h-city" },
    ] },
  { id: "h-expired", phase: "help", who: "witness", title: "Glukagon po terminie: szukaj innego", dur: [0, 1], src: ["ema", "prm3"],
    do: ["Producent podaje działanie tylko do daty na opakowaniu: nie licz na przeterminowany zestaw jako jedyny plan.", "Powiedz dyspozytorowi, że glukagon jest po terminie.", "Druga osoba szuka ważnego zestawu w pobliżu."],
    note: "Czy użyć przeterminowanego, gdy nic innego nie ma, system nie rozstrzyga: decyduje osoba na miejscu razem z dyspozytorem.",
    real: ["bt1dExpired"],
    choices: [
      { k: "szukamy", label: "Wróć do szukania: ktoś biegnie po ważny zestaw w mieście", to: "h-city", back: true },
      { k: "czekamy", label: "Nie ma kogo wysłać: czekamy na ZRM", to: "h-wait" },
    ] },
  { id: "h-city", phase: "help", who: "witness", title: "Najbliższy ważny zestaw w mieście", dur: null, src: ["prm3"], link: "glukagon",
    do: ["Najbliższy punkt z zestawem jak AED: szkolna portiernia, apteka, dworzec (koncepcja GlukoCare, mapa „Glukagon w mieście”).", "Pierwsza osoba zostaje przy dziecku i rozmawia z dyspozytorem."],
    choices: [
      { k: "przyniesiono", label: "Przyniesiono ważny zestaw", to: "h-give", time: [4, 10], timeNote: "dojście i powrót, szacunek demo" },
      { k: "zamkniety", label: "Punkt zamknięty albo zestaw nieważny", to: "h-wait", time: [4, 10], timeNote: "stracony czas na dojście, szacunek demo" },
      { k: "nikt", label: "Nie ma kogo wysłać", to: "h-wait" },
    ] },
  { id: "h-give", phase: "help", who: "witness", mark: "Glukagon podany", title: "Glukagon według planu i instrukcji zestawu", dur: [1, 3], src: ["isped", "mpHypo", "starship", "cuh"],
    do: ["Według instrukcji w zestawie i planu leczenia dziecka; system nie podaje dawek.", "Dziecko zostaje na boku; zapisz godzinę podania dla ZRM."],
    real: ["bt1Night"],
    choices: [
      { k: "wraca", label: "Odzyskuje przytomność", to: "h-recover", time: [5, 15], timeNote: "glukagon zaczyna działać po 5–10 minutach", timeSrc: ["starship"] },
      { k: "wymioty", label: "Odzyskuje przytomność, ale wymiotuje", to: "h-recover", time: [5, 15], set: ["vomit"], timeSrc: ["starship"] },
      { k: "brak-reakcji", label: "Brak reakcji po 15 minutach", to: "h-noresp", time: [15, 15], set: ["noResponse"], timeSrc: ["cuh"] },
    ] },
  { id: "h-noresp", phase: "help", who: "witness", title: "Brak reakcji na glukagon", dur: [0, 2], src: ["cuh", "mpHypo", "starship"],
    do: ["Na boku, kontrola oddechu, powiedz dyspozytorowi o braku reakcji.", "Kolejne podanie tylko, jeśli przewiduje je plan leczenia albo instrukcja (Interna MP u dorosłych: po 10 minutach; ulotka CUH dla dzieci: po 15).", "Gdy glikemia jest prawidłowa, a dziecko nie reaguje: myśl o innej przyczynie (uraz głowy, napad padaczkowy)."],
    choices: [{ k: "czekamy", label: "Czekamy na ZRM przy dziecku", to: "h-wait" }] },
  { id: "h-recover", phase: "help", who: "witness", title: "Odzyskuje przytomność: co dalej na miejscu", dur: [15, 30], src: ["isped", "mpHypo", "cuh"],
    do: ["Gdy połyka: węglowodany doustnie, żeby zapobiec nawrotowi; pomiar co 15 minut, potem posiłek.", "Nudności i wymioty po glukagonie są częste.", "Nie zostawiaj dziecka samego; zawiadom rodzinę."],
    choices: [
      { k: "rodzic", label: "Rodzic odebrał i jedzie", to: "h-wait" },
      { k: "na-miejscu", label: "Rodzic jest na miejscu (dom)", to: "h-wait" },
      { k: "brak-kontaktu", label: "Brak kontaktu z rodziną", to: "h-family" },
    ] },
  { id: "h-family", phase: "help", who: "system", title: "Brak kontaktu z rodziną", dur: [5, 30], src: ["isped"],
    do: ["Szkoła dzwoni na zapasowe numery ze szkolnego planu cukrzycy.", "System oznacza: brak kontaktu; sprawa pozostaje otwarta. Kontakt to nie dowód pomocy.", "Dziecko nie zostaje bez dorosłego."],
    choices: [
      { k: "zapasowy", label: "Kontakt zapasowy (np. babcia) jedzie", to: "h-wait" },
      { k: "nadal-brak", label: "Nadal brak kontaktu z nikim z rodziny", to: "h-wait", set: ["noAdult", "noGuardian"] },
    ] },
  { id: "h-wait", phase: "zrm", who: "dispatcher", title: "Dojazd ZRM", dur: null, src: ["prm24"],
    do: ["Osoba na miejscu, jeśli jest, zostaje przy pacjencie, obserwuje oddech i świadomość.", "Przygotuj dla ZRM: zestaw glukagonu (jeśli był), godziny, plan leczenia, opakowania insulin."],
    choices: [
      { k: "miasto", label: "Miasto powyżej 10 tys. mieszkańców", to: "h-zrm", time: [8, 15], timeNote: "mediana do 8, maksymalnie 15 minut (art. 24); NIK: w części regionów przekraczane", timeSrc: ["prm24"] },
      { k: "poza", label: "Poza miastem", to: "h-zrm", time: [15, 20], timeNote: "mediana do 15, maksymalnie 20 minut (art. 24)", timeSrc: ["prm24"] },
      { k: "lpr", label: "Droga nieprzejezdna: dyspozytor wysyła śmigłowiec LPR", to: "h-zrm", time: null, timeNote: "czas dolotu zależy od pogody i bazy; system go nie zakłada" },
    ] },
  { id: "h-zrm", phase: "zrm", who: "zrm", owner: "ZRM", mark: "ZRM przy pacjencie", title: "ZRM: ocena, leczenie i decyzja", dur: [10, 25], src: ["nasemso", "isped", "mpHypo", "ercEpals"],
    do: ["Ocena ABCDE; w D świadomość (AVPU), drgawki i glikemia.", "Leczenie według procedur ZRM (glukoza dożylnie albo glukagon).", "System pokazuje, które kryteria transportu są spełnione; decyduje kierownik zespołu."],
    note: "Kryteria pozostawienia na miejscu pochodzą z protokołów dla dorosłych; dla dzieci nie ma zwalidowanych kryteriów. Źródła się różnią: Interna MP (dorośli) przy utracie przytomności wskazuje glukozę dożylnie i szpital, a ulotki dziecięce (Starship, CUH) dopuszczają dom po dobrej reakcji na glukagon. Decyduje kierownik zespołu.",
    choices: [
      { k: "zostaje", label: "Pozostaje na miejscu pod opieką dorosłego", to: "h-stay", block: STAY_BLOCK },
      { k: "sor", label: "Transport na SOR", to: "h-handover", time: [10, 30], timeNote: "transport, szacunek demo" },
      { k: "sor-doustnie", label: "Nie może bezpiecznie jeść i pić (wymioty, senność): transport na SOR", to: "h-handover", time: [10, 30], set: ["oralUnsafe"], timeNote: "transport, szacunek demo" },
      { k: "inny-szpital", label: "Najbliższy SOR nie przyjmuje: jedziemy do innego szpitala", to: "h-handover", time: [20, 45], timeNote: "dłuższy transport, szacunek demo" },
      { k: "nawrot", label: "Nawrót hipoglikemii w karetce", to: "h-handover", time: [10, 30], set: ["recurrence"] },
    ] },
  { id: "h-handover", phase: "sor", who: "zrm", title: "Przekazanie pacjenta: ZRM → SOR", dur: [5, 15], src: [],
    do: ["Kierownik ZRM przekazuje ustnie i na piśmie: godziny, glikemie, czy i kiedy podano glukagon, leczenie w karetce, kontakt z rodziną.", "Do chwili, gdy SOR potwierdzi przyjęcie, za pacjenta odpowiada ZRM.", "Karta z poradni idzie do SOR osobno: dostarczona to jeszcze nie odczytana."],
    note: "Kolejność przekazania to model demo; wzoru polskiej karty medycznych czynności ratunkowych nie czytaliśmy.",
    choices: [
      { k: "przyjete", label: "SOR potwierdza przyjęcie pacjenta", to: "h-triage" },
      { k: "czeka", label: "SOR przepełniony: pacjent czeka na przyjęcie pod opieką ZRM", to: "h-triage", time: [15, 120], timeNote: "szacunek demo; przez ten czas odpowiada ZRM" },
    ] },
  { id: "h-stay", phase: "zrm", who: "zrm", owner: "Osoba przy dziecku", title: "Zostaje na miejscu z dorosłym", dur: [5, 10], src: ["isped"], disp: "home",
    do: ["ZRM przekazuje dziecko dorosłemu, który zostaje; karta z wyjazdu ZRM trafia do poradni.", "Dorosły obserwuje i mierzy glikemię według planu; po ciężkim epizodzie powrót do siebie trwa do 36 godzin.", "Po wysiłku ryzyko późnej hipoglikemii 7–12 godzin, także w nocy."],
    real: ["bt1dRecur"],
    choices: [
      { k: "spokoj", label: "Spokojnie do rana", to: "h-clinic", time: [360, 720], timeNote: "obserwacja w domu" },
      { k: "nawrot", label: "Nawrót po kilku godzinach: znowu nie reaguje", to: "h-scene", back: true, time: [60, 720], set: ["recurrence"], timeNote: "późna hipoglikemia, np. w nocy", timeSrc: ["isped"] },
    ] },
  { id: "h-triage", phase: "sor", who: "sor", owner: "SOR", title: "SOR: segregacja i karta z poradni", dur: [5, 15], src: ["sorTriage"],
    do: ["Segregacja: kategoria pilności nadaje czas do kontaktu z lekarzem.", "GlukoCare odsyła kartę pacjenta z danych poradni (zgoda w danych demo), także poza godzinami poradni; dostarczona to nie odczytana."],
    choices: [
      { k: "czerwony", label: "Czerwony: nieprzytomny albo drgawki", to: "h-obs", time: [0, 0], timeNote: "natychmiast", timeSrc: ["sorTriage"] },
      { k: "pomaranczowy", label: "Pomarańczowy: przytomny po leczeniu, pilna ocena", to: "h-obs", time: [0, 10], timeNote: "do 10 minut", timeSrc: ["sorTriage"] },
      { k: "zolty", label: "Żółty: stabilny", to: "h-obs", time: [0, 60], timeNote: "do 60 minut", timeSrc: ["sorTriage"] },
    ] },
  { id: "h-obs", phase: "sor", who: "sor", mark: "Lekarz SOR przy pacjencie", title: "SOR: leczenie, przyczyna i obserwacja", dur: [120, 360], src: ["isped", "mpHypo"],
    do: ["Glikemia kontrolna; glukoza dożylnie, przedłużana przy nawrotach.", "Przyczyna: wysiłek, posiłek, pomyłka z insuliną, alkohol, uraz. Insulina długo działająca: nawrót możliwy nawet po 16–20 godzinach.", "Czy je i pije; czy świadomość wróciła (zwykle w ciągu godziny od wyrównania)."],
    note: "Czas obserwacji to szacunek demo, nie reguła kliniczna.",
    choices: [
      { k: "stabilne", label: "Stabilne: je, pije, świadomość w normie", to: "h-decide" },
      { k: "nawrot", label: "Nawrót hipoglikemii mimo leczenia", to: "h-decide", set: ["recurrence"] },
      { k: "nie-je", label: "Nie przyjmuje doustnie, wymiotuje", to: "h-decide", set: ["noFluids"] },
      { k: "insulina", label: "Przyczyna: pomyłka z insuliną o przedłużonym działaniu", to: "h-decide", set: ["longInsulin"] },
      { k: "swiadomosc", label: "Świadomość nie wraca mimo prawidłowej glikemii", to: "h-neuro", set: ["neuro"] },
    ] },
  { id: "h-neuro", phase: "sor", who: "sor", title: "SOR: szukanie innej przyczyny", dur: [30, 120], src: ["isped", "starship"],
    do: ["Lekarz rozważa uraz głowy, napad padaczkowy, zatrucie; badania obrazowe według decyzji lekarza.", "Konsultacja specjalisty, jeśli szpital go nie ma: przeniesienie."],
    choices: [{ k: "dalej", label: "Wyniki do decyzji lekarza", to: "h-decide" }] },
  { id: "h-decide", phase: "sor", who: "sor", title: "SOR: decyzja lekarza", dur: [5, 30], src: ["isped"],
    do: ["System pokazuje, które kryteria przyjęcia są spełnione; decyduje lekarz SOR.", "Wypis wymaga bezpiecznej opieki w domu: dorosłej osoby, która zostanie z pacjentem, i ważnego glukagonu."],
    choices: [
      { k: "wypis", label: "Wypis do domu z kartą dla poradni", to: "h-discharge", block: HYPO_DISCHARGE_BLOCK },
      { k: "przyjecie", label: "Przyjęcie na oddział (dziecko: diabetologia dziecięca albo pediatria)", to: "h-consult" },
      { k: "przyjecie-dorosly", label: "Przyjęcie na oddział (dorosły: choroby wewnętrzne albo diabetologia)", to: "a-ward" },
      { k: "przeniesienie", label: "Przeniesienie do szpitala z oddziałem dziecięcym albo neurologią", to: "h-transfer", time: [30, 90], timeNote: "transport między szpitalami, szacunek demo" },
    ] },
  { id: "h-discharge", phase: "sor", who: "sor", title: "Wypis z SOR", dur: [15, 60], src: ["isped"], disp: "discharge",
    do: ["Karta informacyjna do poradni; rodzic odbiera dziecko.", "Nowy glukagon, jeśli zestaw zużyty albo po terminie."],
    choices: [{ k: "poradnia", label: "Poradnia dostaje kartę", to: "h-clinic", time: [1440, 4320], timeNote: "1–3 dni, szacunek demo" }] },
  { id: "h-consult", phase: "sor", who: "sor", title: "Lekarz SOR uzgadnia przyjęcie z oddziałem", dur: [15, 90], src: [],
    do: ["Lekarz SOR dzwoni na oddział: diabetologia dziecięca albo pediatria.", "Oddział potwierdza wolne miejsce i przyjmuje pacjenta; do tej chwili pacjent jest na SOR i odpowiada SOR."],
    note: "Czas oczekiwania na miejsce to szacunek demo.",
    choices: [
      { k: "diabetologia", label: "Diabetologia dziecięca przyjmuje", to: "h-diab" },
      { k: "pediatria", label: "Brak miejsca na diabetologii: pediatria z konsultacją diabetologa", to: "h-ward" },
      { k: "inny-szpital", label: "Brak miejsca w szpitalu: przeniesienie do szpitala z diabetologią dziecięcą", to: "h-transfer" },
    ] },
  { id: "h-diab", phase: "ward", who: "ward", owner: "Diabetologia dziecięca", mark: "Przyjęcie na oddział", title: "Oddział diabetologii dziecięcej", dur: [720, 2880], src: ["isped"], disp: "admit",
    do: ["Monitorowanie glikemii; glukoza dożylnie, aż dziecko je samo.", "Wyjaśnienie przyczyny epizodu i korekta planu leczenia przez zespół.", "Edukacja rodziny przed wypisem: rozpoznanie ciężkiej hipoglikemii, glukagon, plan dla szkoły."],
    choices: [
      { k: "wypis", label: "Stan stabilny, rodzina przeszkolona: wypis", to: "h-out", block: ["noGuardian"] },
      NO_GUARDIAN_STAYS,
    ] },
  { id: "h-ward", phase: "ward", who: "ward", owner: "Pediatria", mark: "Przyjęcie na oddział", title: "Pediatria z konsultacją diabetologa", dur: [720, 2880], src: ["isped"], disp: "admit",
    do: ["Monitorowanie glikemii i leczenie według zaleceń konsultującego diabetologa.", "Bez opiekuna szpital szuka kontaktu z rodziną; dziecko nie wychodzi samo."],
    choices: [
      { k: "wypis", label: "Stan stabilny: wypis z oddziału", to: "h-out", block: ["noGuardian"] },
      NO_GUARDIAN_STAYS,
      { k: "na-diabetologie", label: "Zwolniło się miejsce: przeniesienie na diabetologię", to: "h-diab", time: [240, 1440], timeNote: "szacunek demo" },
    ] },
  { id: "h-transfer", phase: "ward", who: "sor", title: "Przeniesienie do innego szpitala", dur: [60, 240], src: [], disp: "transfer",
    do: ["Lekarz uzgadnia przyjęcie ze szpitalem docelowym; transport medyczny z dokumentacją i kartą z poradni.", "Prowadzenie przechodzi dopiero, gdy szpital docelowy przyjmie pacjenta."],
    choices: [
      { k: "diabetologia", label: "Szpital docelowy przyjął: diabetologia dziecięca", to: "h-diab" },
      { k: "neurologia", label: "Szpital docelowy przyjął: neurologia albo neurochirurgia dziecięca", to: "h-neuroward" },
    ] },
  { id: "h-neuroward", phase: "ward", who: "ward", owner: "Neurologia dziecięca (inny szpital)", mark: "Przyjęcie na oddział", title: "Oddział neurologii dziecięcej", dur: [1440, 7200], src: [], disp: "transfer",
    do: ["Diagnostyka innej przyczyny utraty przytomności; diabetolog konsultuje leczenie cukrzycy."],
    choices: [{ k: "wypis", label: "Wypis z oddziału", to: "h-out" }] },
  { id: "h-out", phase: "ward", who: "ward", title: "Wypis ze szpitala do poradni", dur: [30, 120], src: [],
    do: ["Karta informacyjna z rozpoznaniem, przyczyną i zmianami w planie leczenia.", "Termin wizyty w poradni diabetologicznej; recepta na nowy zestaw glukagonu.", "Informacja dla lekarza rodzinnego (POZ): kopia karty; prowadzenie cukrzycy zostaje w poradni.", "Poradnia dostaje kartę; prowadzenie przechodzi, gdy ją przejmie."],
    choices: [{ k: "poradnia", label: "Karta trafia do poradni", to: "h-clinic", time: [1440, 4320], timeNote: "1–3 dni, szacunek demo" }] },
  // A grown-up patient: an older person alone at home, or one with dementia found by a carer. The tree is otherwise for
  // children; these steps carry no child, school or parent, and the adult sources say so (Interna MP is for adults).
  { id: "a-alarm", phase: "scene", who: "relative", owner: "Córka (zdalnie)", title: "Alarm u córki: osoba starsza sama w mieszkaniu nie odbiera", dur: [1, 5], src: ["ercBls"],
    do: ["Aplikacja pokazuje córce alarm niskiej glikemii z czujnika (dane fikcyjne).", "Córka dzwoni; osoba nie odbiera. Brak odpowiedzi to nie poprawa.", "Córka dzwoni pod 112 i podaje adres; aplikacja udostępnia ratownikom miejsce mieszkania (symulacja, bez GPS).", "Sprawa jest otwarta, dopóki ktoś nie potwierdzi kontaktu z osobą."],
    note: "Nikt nie może podać glukagonu przed przyjazdem ZRM. Kryteria pozostawienia w domu pochodzą z protokołów dla dorosłych.",
    choices: [{ k: "zrm", label: "Dyspozytor wysyła ZRM pod adres; w mieszkaniu nie ma nikogo", to: "h-wait", set: ["noAdult", "noCareHome"] }] },
  { id: "a-carer", phase: "scene", who: "relative", owner: "Opiekunka", title: "Opiekunka znajduje osobę z otępieniem nieprzytomną", dur: [1, 3], src: ["ercBls", "ercFirstAid", "mp"],
    do: ["Osoba nie pamięta, czy wzięła insulinę; prawdopodobnie wzięła ją drugi raz.", "Od razu 112 w trybie głośnomówiącym; oddech oceń w czasie łączenia, nie dłużej niż 10 sekund.", "Nic do ust. Gdy oddycha prawidłowo i nie ma urazu: pozycja bezpieczna.", "Glukagonu w domu nie ma: powiedz o tym dyspozytorowi; przygotuj dla ZRM opakowania insulin i zapis podań."],
    choices: [{ k: "112", label: "Dyspozytor wysyła ZRM, opiekunka zostaje przy osobie", to: "h-wait" }] },
  { id: "a-ward", phase: "ward", who: "ward", owner: "Oddział chorób wewnętrznych", mark: "Przyjęcie na oddział", title: "Oddział chorób wewnętrznych albo diabetologii (dorośli)", dur: [720, 4320], src: ["mpHypo"], disp: "admit",
    do: ["Monitorowanie glikemii; glukoza dożylnie, aż pacjent je sam. Insulina długo działająca: nawrót możliwy nawet po 16–20 godzinach.", "Wyjaśnienie przyczyny epizodu i korekta planu leczenia przez lekarza prowadzącego.", "Przed wypisem z rodziną i opiekunami: kto dostaje alarmy czujnika, kto podaje i zapisuje insulinę, gdzie jest glukagon i kto umie go podać."],
    choices: [{ k: "wypis", label: "Stan stabilny, opieka w domu ustalona: wypis", to: "h-out" }] },
  // In the air: no 112 and no ambulance until the plane lands; the crew and the captain decide, outside the system.
  { id: "f-plane", phase: "scene", who: "crew", owner: "Załoga i rodzic", title: "W samolocie: utrata przytomności w czasie lotu", dur: [1, 5], src: ["isped", "cuh", "starship"],
    do: ["Rodzic mówi załodze: cukrzyca typu 1, ciężka hipoglikemia; glukagon i glukometr są w bagażu podręcznym.", "Glukagon według planu i instrukcji zestawu; nieprzytomnemu nic do ust; na bok, jeśli pozwala miejsce.", "Załoga przynosi apteczkę pokładową i pyta, czy na pokładzie jest lekarz.", "Kapitan decyduje o lądowaniu awaryjnym; lotnisko wzywa ZRM na płytę.", "Pokładowe Wi-Fi przerywa: brak odczytów z czujnika to nie poprawa."],
    note: "Procedur linii lotniczych nie czytaliśmy: kolejność kroków na pokładzie to model demo. Decyzje załogi i kapitana zapadają poza systemem.",
    choices: [
      { k: "wymioty", label: "Odzyskuje przytomność po glukagonie, ale wymiotuje", to: "f-land", time: [5, 15], set: ["vomit"], timeSrc: ["starship"] },
      { k: "brak-reakcji", label: "Brak reakcji po 15 minutach", to: "f-land", time: [15, 15], set: ["noResponse"], timeSrc: ["cuh"] },
    ] },
  { id: "f-land", phase: "zrm", who: "crew", title: "Lądowanie awaryjne: ZRM czeka na płycie", dur: null, src: [],
    do: ["Rodzic i załoga zostają przy dziecku i obserwują oddech i świadomość.", "Przygotuj dla ZRM: godzinę podania glukagonu, zestaw, plan leczenia."],
    choices: [{ k: "ladowanie", label: "Samolot ląduje, zespół ZRM wchodzi na pokład", to: "h-zrm", time: null, timeNote: "czas do lądowania zależy od trasy i lotniska; system go nie zakłada" }] },
  { id: "h-clinic", phase: "clinic", who: "clinic", owner: "Poradnia", mark: "Poradnia przejmuje", title: "Poradnia: przejęcie karty i plan", dur: [15, 60], src: ["isped", "ispadHypo"],
    do: ["Poradnia przejmuje kartę: dostarczona, odczytana i przejęta to trzy różne kroki.", "Przegląd planu: przyczyna epizodu, glukagon w terminie, szkolenie bliskich i opiekunów.", "Kontakt z rodziną potwierdza, że plan dotarł; nie jest dowodem udzielenia pomocy."],
    choices: [
      { k: "kontakt", label: "Kontakt z rodziną potwierdzony", to: "e-closed" },
      { k: "brak", label: "Brak kontaktu z rodziną", to: "e-open" },
    ] },
];

/** @type {readonly Step[]} */
const DKA_STEPS = [
  { id: "d-start", phase: "scene", who: "parent", owner: "Rodzice", title: "Wysoka glikemia, złe samopoczucie w domu", dur: [10, 30], src: ["ispadDka"],
    do: ["Pomiar ketonów (krew albo mocz) według planu dnia choroby od zespołu diabetologicznego.", "Telefon do zespołu diabetologicznego, jeśli plan tak mówi."],
    note: "Rozdziału ISPAD 2022 o dniu choroby nie udało się przeczytać: system nie podaje progów ketonów dla domu.",
    choices: [
      { k: "niskie", label: "Ketony niskie, pije, bez wymiotów", to: "d-sick" },
      { k: "wysokie", label: "Ketony wysokie albo wymioty, ból brzucha, senność, szybki oddech", to: "d-go" },
      { k: "pompa", label: "Pompa: glikemia rośnie mimo korekt", to: "d-pump" },
      { k: "nie-dziala", label: "Glikemia rośnie mimo podań insuliny, wymioty: insulina mogła stracić działanie (np. w upale)", to: "d-go" },
    ] },
  { id: "d-new", phase: "scene", who: "parent", owner: "Rodzice", title: "Dużo pije, często oddaje mocz, chudnie; dziś wymioty", dur: [0, 30], src: ["ispadDka"],
    do: ["Cukrzyca nierozpoznana: nie ma czujnika, planu ani karty w poradni.", "Pilnie do szpitala; przy senności albo szybkim oddechu 112."],
    choices: [{ k: "dalej", label: "Jedziemy do szpitala", to: "d-go", set: ["newOnset"] }] },
  { id: "d-pump", phase: "scene", who: "parent", title: "Podejrzenie awarii pompy", dur: [15, 60], src: [],
    do: ["Sprawdzenie zestawu infuzyjnego; zapasowy sposób podawania insuliny według planu zespołu.", "Ponowna ocena ketonów i samopoczucia."],
    choices: [
      { k: "ponownie", label: "Po zmianie: ocena od nowa", to: "d-start", back: true },
      { k: "wymioty", label: "Wymioty, senność", to: "d-go" },
    ] },
  { id: "d-sick", phase: "scene", who: "parent", title: "Dzień choroby w domu według planu", dur: [120, 480], src: [],
    do: ["Płyny, pomiary glikemii i ketonów według planu zespołu.", "Kontakt z zespołem diabetologicznym przy pogorszeniu."],
    choices: [
      { k: "poprawa", label: "Poprawa: ketony spadają", to: "d-clinic", disp: "home" },
      { k: "gorzej", label: "Ketony rosną albo wymioty mimo planu", to: "d-go" },
      { k: "niepewnie", label: "Brak kontaktu z zespołem, rodzic niepewny", to: "d-go" },
    ] },
  { id: "d-go", phase: "help", who: "parent", title: "Do szpitala", dur: null, src: ["prm24"],
    do: ["Rodzice wiozą na SOR albo, przy senności i szybkim oddechu, 112.", "Zabierz plan leczenia, glukometr, pen albo pompę."],
    choices: [
      { k: "rodzice", label: "Rodzice wiozą na SOR", to: "d-triage", time: [10, 40], timeNote: "dojazd, szacunek demo" },
      { k: "112", label: "Senne, szybki oddech: 112", to: "d-zrm", time: [8, 15], timeNote: "dojazd ZRM w mieście (art. 24)", timeSrc: ["prm24"] },
    ] },
  { id: "d-zrm", phase: "zrm", who: "zrm", owner: "ZRM", mark: "ZRM przy pacjencie", title: "ZRM: ocena i transport", dur: [10, 25], src: [],
    do: ["Ocena stanu, glikemia, parametry życiowe; leczenie według procedur ZRM.", "Transport na SOR z informacją o podejrzeniu kwasicy."],
    choices: [{ k: "transport", label: "Transport na SOR", to: "d-handover", time: [10, 30], timeNote: "transport, szacunek demo" }] },
  { id: "d-handover", phase: "sor", who: "zrm", title: "Przekazanie pacjenta: ZRM → SOR", dur: [5, 15], src: [],
    do: ["Kierownik ZRM przekazuje ustnie i na piśmie: godziny, glikemie, czy i kiedy podano glukagon, leczenie w karetce, kontakt z rodziną.", "Do chwili, gdy SOR potwierdzi przyjęcie, za pacjenta odpowiada ZRM.", "Karta z poradni idzie do SOR osobno: dostarczona to jeszcze nie odczytana."],
    note: "Kolejność przekazania to model demo; wzoru polskiej karty medycznych czynności ratunkowych nie czytaliśmy.",
    choices: [
      { k: "przyjete", label: "SOR potwierdza przyjęcie pacjenta", to: "d-triage" },
      { k: "czeka", label: "SOR przepełniony: pacjent czeka na przyjęcie pod opieką ZRM", to: "d-triage", time: [15, 120], timeNote: "szacunek demo; przez ten czas odpowiada ZRM" },
    ] },
  { id: "d-triage", phase: "sor", who: "sor", owner: "SOR", mark: "SOR: segregacja i badania", title: "SOR: segregacja i badania", dur: [30, 90], src: ["ispadDka", "mpDka", "mpHhs", "sorTriage"],
    do: ["Glukoza, gazometria (pH, HCO₃) i ketony; kwasicę rozpoznaje się przy wszystkich trzech kryteriach.", "Ocena odwodnienia i świadomości; osmolalność, gdy glikemia jest bardzo wysoka; karta z poradni, jeśli dziecko ją ma."],
    note: "Progi nasilenia różnią się: u dzieci (ISPAD) ciężka kwasica to pH poniżej 7,1, u dorosłych (Interna MP, PTD 2026) poniżej 7,0.",
    choices: [
      { k: "ketoza", label: "Ketoza bez kwasicy", to: "d-ketosis" },
      { k: "umiarkowana", label: "Kwasica łagodna albo umiarkowana", to: "d-dka", set: ["dka"] },
      { k: "ciezka", label: "Kwasica ciężka (pH < 7,1) albo zaburzenia świadomości", to: "d-picu", set: ["dka", "dkaSevere"] },
      { k: "hhs", label: "Bardzo wysoka glikemia, duże odwodnienie, bez kwasicy: stan hiperosmolalny", to: "d-hhs", set: ["hhs"] },
    ] },
  { id: "d-hhs", phase: "sor", who: "sor", mark: "Leczenie stanu hiperosmolalnego", title: "Stan hiperglikemiczno-hiperosmolalny: leczenie w szpitalu", dur: [60, 180], src: ["mpHhs", "ispadDka"],
    do: ["Rozpoznanie: bardzo wysoka glikemia, wysoka osmolalność, znaczne odwodnienie, bez kwasicy i ketonów (najwyżej ślad).", "Nawadnianie dożylne według protokołu szpitala; osmolalność obniża się powoli. System nie podaje płynów ani dawek.", "Szukanie przyczyny (zakażenie, odwodnienie); ocena nerek; możliwa postać mieszana z kwasicą.", "Wypis z SOR jest niemożliwy: potrzebne leczenie dożylne i monitorowanie."],
    note: "Interna MP opisuje dorosłych (głównie cukrzyca typu 2, możliwy w typie 1). Części ISPAD 2022 o tym stanie u dzieci nie czytaliśmy: kroki dziecięce to model demo.",
    choices: [
      { k: "wypis", label: "Wypis do domu", to: "d-discharge", block: DKA_DISCHARGE_BLOCK },
      { k: "przyjecie", label: "Przyjęcie na oddział", to: "d-consult" },
    ] },
  { id: "d-ketosis", phase: "sor", who: "sor", title: "Ketoza: leczenie i obserwacja", dur: [180, 480], src: [],
    do: ["Leczenie według protokołu szpitala; system nie podaje dawek ani płynów.", "Czy pije, czy ketony spadają, czy rodzina poprowadzi dzień choroby w domu."],
    choices: [
      { k: "lepiej", label: "Ketony spadają, pije, rodzina zna plan", to: "d-decide" },
      { k: "nie-pije", label: "Wymioty, nie pije", to: "d-decide", set: ["noFluids"] },
    ] },
  { id: "d-decide", phase: "sor", who: "sor", title: "SOR: decyzja lekarza", dur: [5, 30], src: ["ispadDka"],
    do: ["System pokazuje, co wyklucza wypis; decyduje lekarz SOR."],
    choices: [
      { k: "wypis", label: "Wypis z planem dnia choroby", to: "d-discharge", block: DKA_DISCHARGE_BLOCK },
      { k: "przyjecie", label: "Przyjęcie na oddział", to: "d-consult" },
    ] },
  { id: "d-dka", phase: "sor", who: "sor", mark: "Leczenie kwasicy", title: "Kwasica ketonowa: leczenie w szpitalu", dur: [60, 180], src: ["ispadDka", "bjaDka", "mpDka"],
    do: ["Leczenie według protokołu szpitala (płyny i insulina dożylnie); system nie podaje dawek ani płynów.", "Wyprowadzanie z kwasicy stopniowo, przez wiele godzin, bez gwałtownego obniżania glikemii: pośpiech zwiększa ryzyko obrzęku mózgu.", "Glikemia co godzinę; tętno, ciśnienie, oddech i świadomość co 1–2 godziny; gazometria i elektrolity co 2–4 godziny.", "Szukanie przyczyny: zakażenie, przerwana insulina, awaria pompy.", "Wypis z SOR jest niemożliwy: kwasica wymaga leczenia dożylnego."],
    choices: [
      { k: "wypis", label: "Wypis do domu", to: "d-discharge", block: DKA_DISCHARGE_BLOCK },
      { k: "bez-objawow", label: "Bez objawów ostrzegawczych: przyjęcie na oddział", to: "d-consult" },
      { k: "obrzek", label: "Ból głowy, spadek tętna, zmiana świadomości", to: "d-edema", set: ["neuro"] },
    ] },
  { id: "d-consult", phase: "sor", who: "sor", title: "Lekarz SOR uzgadnia przyjęcie: diabetologia czy OIT", dur: [15, 60], src: ["bjaDka"],
    do: ["Lekarz SOR uzgadnia miejsce: diabetologia dziecięca albo, przy kryteriach z wytycznych, oddział intensywnej terapii.", "Do przyjęcia przez oddział leczenie i monitorowanie trwają na SOR."],
    choices: [
      { k: "diabetologia", label: "Diabetologia dziecięca przyjmuje", to: "d-ward" },
      { k: "oit", label: "Dziecko poniżej 2 lat albo pogorszenie: OIT dziecięcy", to: "d-picu", set: ["dkaSevere"] },
    ] },
  { id: "d-edema", phase: "sor", who: "sor", title: "Objawy ostrzegawcze obrzęku mózgu", dur: [5, 30], src: ["bjaDka"],
    do: ["Pilne leczenie według protokołu szpitala; wezwanie zespołu intensywnej terapii.", "Objawy ostrzegawcze: nagły ból głowy, spadek tętna, nadciśnienie, zmiana stanu neurologicznego, nieprawidłowy oddech."],
    choices: [{ k: "oit", label: "Przeniesienie na OIT dziecięcy", to: "d-picu" }] },
  { id: "d-picu", phase: "ward", who: "ward", owner: "OIT dziecięcy", mark: "OIT dziecięcy", title: "Oddział intensywnej terapii dziecięcej", dur: [1440, 4320], src: ["bjaDka"], disp: "picu",
    do: ["Dzieci poniżej 2 lat albo z pH < 7,1: opieka 1:1, najlepiej na oddziale wzmożonego nadzoru.", "Także: wstrząs, zaburzenia świadomości, ryzyko obrzęku mózgu."],
    choices: [{ k: "stabilizacja", label: "Stan się stabilizuje: przeniesienie z OIT na diabetologię", to: "d-ward" }] },
  { id: "d-ward", phase: "ward", who: "ward", owner: "Diabetologia dziecięca", mark: "Przyjęcie na oddział", title: "Diabetologia dziecięca: leczenie i edukacja", dur: [1440, 4320], src: ["mpDka"], disp: "admit",
    do: ["Przejście na insulinę podskórną bez luki: insulina bazowa albo pompa zaczyna działać, zanim odłączy się wlew dożylny.", "Pompa wraca, gdy dziecko jest przytomne, stabilne, a dziecko albo rodzic obsłuży ją samodzielnie.", "Przy nowym rozpoznaniu: edukacja rodziny i szkoły przed wypisem."],
    choices: [{ k: "wypis", label: "Stan stabilny, rodzina przeszkolona: wypis", to: "d-out" }] },
  { id: "d-out", phase: "ward", who: "ward", title: "Wypis ze szpitala do poradni", dur: [30, 120], src: [],
    do: ["Karta informacyjna z rozpoznaniem i planem leczenia (przy nowym rozpoznaniu: plan od początku).", "Termin wizyty w poradni diabetologicznej, plan dnia choroby, zapasy.", "Informacja dla lekarza rodzinnego (POZ): kopia karty; prowadzenie cukrzycy zostaje w poradni.", "Poradnia dostaje kartę; prowadzenie przechodzi, gdy ją przejmie."],
    choices: [{ k: "poradnia", label: "Karta trafia do poradni", to: "d-clinic", time: [1440, 4320], timeNote: "1–3 dni, szacunek demo" }] },
  { id: "d-discharge", phase: "sor", who: "sor", title: "Wypis z SOR z planem dnia choroby", dur: [15, 60], src: [], disp: "discharge",
    do: ["Karta informacyjna do poradni; rodzic odbiera dziecko i plan."],
    choices: [{ k: "poradnia", label: "Poradnia dostaje kartę", to: "d-clinic", time: [1440, 4320], timeNote: "1–3 dni, szacunek demo" }] },
  { id: "d-clinic", phase: "clinic", who: "clinic", owner: "Poradnia", mark: "Poradnia przejmuje", title: "Poradnia: przejęcie karty i plan dnia choroby", dur: [15, 60], src: [],
    do: ["Poradnia przejmuje kartę i przegląda plan dnia choroby (lub pompy) z rodziną.", "Kontakt z rodziną potwierdza, że plan dotarł; nie jest dowodem udzielenia pomocy."],
    choices: [
      { k: "kontakt", label: "Kontakt z rodziną potwierdzony", to: "e-closed" },
      { k: "brak", label: "Brak kontaktu z rodziną", to: "e-open" },
    ] },
];

/** @type {readonly Step[]} */
const ENDS = [
  { id: "e-closed", phase: "clinic", who: "clinic", title: ENDINGS.closed, dur: [0, 0], src: [], end: "closed", do: ["Sprawa zamknięta przez poradnię po potwierdzonym kontakcie."], choices: [] },
  { id: "e-open", phase: "clinic", who: "system", title: ENDINGS.open, dur: [0, 0], src: [], end: "open",
    do: ["Bez potwierdzonego kontaktu sprawa zostaje otwarta.", "Pętla bezpieczeństwa wraca do opiekunów A, B i dyżuru GlukoCare, aż ktoś potwierdzi kontakt (nic nie jest wysyłane naprawdę)."], choices: [] },
];

const freezeStep = (/** @type {Step} */ s) => Object.freeze({ ...s, do: Object.freeze([...s.do]), src: Object.freeze([...s.src]), choices: Object.freeze(s.choices.map(c => Object.freeze({ ...c }))) });

/** The tree of each scenario: its steps by id and where a case may start. */
export const TREES = Object.freeze({
  hypo: Object.freeze({ label: "Ciężka hipoglikemia", starts: Object.freeze(["h-scene", "h-alarm", "a-alarm", "a-carer", "f-plane"]), steps: Object.freeze(Object.fromEntries([...HYPO, ...ENDS].map(s => [s.id, freezeStep(s)]))) }),
  dka: Object.freeze({ label: "Hiperglikemia i kwasica ketonowa", starts: Object.freeze(["d-start", "d-new"]), steps: Object.freeze(Object.fromEntries([...DKA_STEPS, ...ENDS].map(s => [s.id, freezeStep(s)]))) }),
});

/**
 * Whole variants, from the first minute to the end: a start and the keys of the choices made. Each one differs from the
 * others in where it branches and how it ends; tests/pathway.mjs walks them all.
 * @typedef {{id:string, scenario:"hypo"|"dka", label:string, start:string, keys:readonly string[], variant?:string}} PathDef
 */
export const PATHS = /** @type {readonly PathDef[]} */ (Object.freeze(/** @type {PathDef[]} */ ([
  { id: "szkola-dom", scenario: "hypo", label: "Glukagon w szkole działa, dziecko zostaje z rodzicem", start: "h-scene",
    keys: ["oddycha", "ok", "jest", "wraca", "rodzic", "miasto", "zostaje", "spokoj", "kontakt"] },
  { id: "po-wf-wymioty", scenario: "hypo", variant: "wf", label: "Po WF: wymioty po glukagonie, SOR, wypis", start: "h-scene",
    keys: ["oddycha", "ok", "jest", "wymioty", "rodzic", "miasto", "sor", "przyjete", "pomaranczowy", "stabilne", "wypis", "poradnia", "kontakt"] },
  { id: "po-terminie-czekamy", scenario: "hypo", variant: "noglucagon", label: "Szkoła: glukagon przeterminowany, nikt go nie podał; ZRM leczy i zostawia z dorosłym", start: "h-scene",
    keys: ["oddycha", "ok", "po-terminie", "czekamy", "miasto", "zostaje", "spokoj", "kontakt"] },
  { id: "po-terminie-apteka", scenario: "hypo", label: "Glukagon po terminie: ważny zestaw z apteki obok", start: "h-scene",
    keys: ["oddycha", "ok", "po-terminie", "szukamy", "przyniesiono", "wraca", "rodzic", "miasto", "sor", "przyjete", "zolty", "stabilne", "wypis", "poradnia", "kontakt"] },
  { id: "po-terminie-zamkniete", scenario: "hypo", label: "Glukagon po terminie, punkt zamknięty, wieś: nawrót, pediatria, potem diabetologia", start: "h-scene",
    keys: ["oddycha", "ok", "po-terminie", "szukamy", "zamkniety", "poza", "nawrot", "przyjete", "czerwony", "stabilne", "przyjecie", "pediatria", "na-diabetologie", "wypis", "poradnia", "kontakt"] },
  { id: "sama-w-parku", scenario: "hypo", variant: "alone", label: "Sama w parku, bez glukagonu: ZRM nie może zostawić", start: "h-scene",
    keys: ["sama", "ok", "brak", "nikt", "miasto", "sor", "przyjete", "zolty", "stabilne", "wypis", "poradnia", "kontakt"] },
  { id: "brak-kontaktu-rodzina", scenario: "hypo", variant: "school", label: "Szkoła: brak kontaktu z rodziną, wypis niemożliwy, sprawa otwarta", start: "h-scene",
    keys: ["oddycha", "ok", "jest", "wraca", "brak-kontaktu", "nadal-brak", "miasto", "sor", "przyjete", "zolty", "stabilne", "przyjecie", "diabetologia", "brak-rodziny"] },
  { id: "cisza-czujnika-dom", scenario: "hypo", variant: "cgm", label: "W nocy w domu: czujnik milknie, glukometr potwierdza, glukagon od rodzica", start: "h-alarm",
    keys: ["glukometr", "oddycha", "ok", "jest", "wraca", "na-miejscu", "miasto", "zostaje", "spokoj", "kontakt"] },
  { id: "utrata-sygnalu", scenario: "hypo", label: "Alarm, potem cisza: utrata kontaktu z dzieckiem", start: "h-alarm",
    keys: ["nikt", "zrm", "miasto", "sor", "przyjete", "czerwony", "stabilne", "wypis", "poradnia", "kontakt"] },
  { id: "noc-po-treningu", scenario: "hypo", variant: "night", label: "W nocy po treningu: rodzic podaje glukagon, ZRM zostawia w domu", start: "h-scene",
    keys: ["oddycha", "ok", "jest", "wraca", "na-miejscu", "miasto", "zostaje", "spokoj", "kontakt"] },
  { id: "nawrot-w-nocy", scenario: "hypo", label: "Zostaje w domu, w nocy nawrót: powrót na początek, SOR przepełniony", start: "h-scene",
    keys: ["oddycha", "ok", "jest", "wraca", "rodzic", "miasto", "zostaje", "nawrot", "oddycha", "ok", "brak", "nikt", "miasto", "sor", "czeka", "pomaranczowy", "stabilne", "przyjecie", "diabetologia", "wypis", "poradnia", "kontakt"] },
  { id: "brak-zasiegu-oboz", scenario: "hypo", variant: "camp", label: "Obóz bez zasięgu: ponowne wezwanie, śmigłowiec", start: "h-scene",
    keys: ["oddycha", "brak-zasiegu", "polaczono", "ok", "jest", "wymioty", "rodzic", "lpr", "sor", "przyjete", "zolty", "stabilne", "wypis", "poradnia", "kontakt"] },
  { id: "drgawki-pomylka", scenario: "hypo", variant: "insulinError", label: "Drgawki po pomyłce z piórami w domu: SOR, wypis po obserwacji", start: "h-scene",
    keys: ["drgawki", "ok", "jest", "wraca", "na-miejscu", "miasto", "sor", "przyjete", "czerwony", "stabilne", "wypis", "poradnia", "kontakt"] },
  { id: "dluga-insulina", scenario: "hypo", label: "Drgawki po pomyłce z insuliną o przedłużonym działaniu: przyjęcie", start: "h-scene",
    keys: ["drgawki", "ok", "jest", "wraca", "rodzic", "miasto", "sor", "przyjete", "czerwony", "insulina", "przyjecie", "diabetologia", "wypis", "poradnia", "kontakt"] },
  { id: "hulajnoga-park", scenario: "hypo", variant: "accident", label: "Upadek z hulajnogi w parku, bez glukagonu: świadomość nie wraca, neurologia w innym szpitalu", start: "h-scene",
    keys: ["upadek-przechodzien", "ok", "brak", "nikt", "miasto", "sor-doustnie", "przyjete", "czerwony", "swiadomosc", "dalej", "przeniesienie", "neurologia", "wypis", "poradnia", "kontakt"] },
  { id: "uraz-brak-reakcji", scenario: "hypo", label: "Upadek i brak reakcji na glukagon: przeniesienie na neurologię", start: "h-scene",
    keys: ["upadek", "ok", "jest", "brak-reakcji", "czekamy", "miasto", "sor", "przyjete", "czerwony", "swiadomosc", "dalej", "przeniesienie", "neurologia", "wypis", "poradnia", "kontakt"] },
  { id: "inny-szpital", scenario: "hypo", variant: "redirect", label: "Najbliższy SOR nie przyjmuje: inny szpital", start: "h-scene",
    keys: ["oddycha", "ok", "jest", "wymioty", "rodzic", "miasto", "inny-szpital", "przyjete", "pomaranczowy", "stabilne", "wypis", "poradnia", "kontakt"] },
  { id: "resuscytacja", scenario: "hypo", label: "Nie oddycha: resuscytacja, brak miejsca, inny szpital", start: "h-scene",
    keys: ["nie-oddycha", "czekamy", "miasto", "sor", "przyjete", "czerwony", "swiadomosc", "dalej", "przyjecie", "inny-szpital", "diabetologia", "wypis", "poradnia", "kontakt"] },
  { id: "impreza-alkohol", scenario: "hypo", variant: "alcohol", label: "Po alkoholu u kolegi: obok tylko rówieśnicy, bez glukagonu, SOR", start: "h-scene",
    keys: ["rowiesnicy", "ok", "brak", "nikt", "miasto", "sor-doustnie", "przyjete", "pomaranczowy", "stabilne", "wypis", "poradnia", "kontakt"] },
  { id: "samolot", scenario: "hypo", variant: "flight", label: "W samolocie: glukagon od rodzica, lądowanie awaryjne, ZRM na płycie", start: "f-plane",
    keys: ["wymioty", "ladowanie", "sor", "przyjete", "pomaranczowy", "stabilne", "wypis", "poradnia", "kontakt"] },
  { id: "senior-sama", scenario: "hypo", variant: "senior", label: "Osoba starsza sama w mieszkaniu: alarm u córki, ZRM, przyjęcie na oddział", start: "a-alarm",
    keys: ["zrm", "miasto", "sor", "przyjete", "pomaranczowy", "stabilne", "przyjecie-dorosly", "wypis", "poradnia", "kontakt"] },
  { id: "otepienie", scenario: "hypo", variant: "dementia", label: "Osoba z otępieniem: podwójna insulina, świadomość nie wraca, oddział", start: "a-carer",
    keys: ["112", "miasto", "sor-doustnie", "przyjete", "czerwony", "swiadomosc", "dalej", "przyjecie-dorosly", "wypis", "poradnia", "kontakt"] },
  { id: "lagodna", scenario: "hypo", label: "Alarm, dziecko przytomne: leczenie doustne bez ZRM", start: "h-alarm",
    keys: ["przytomne", "wraca", "kontakt"] },
  { id: "dzien-choroby-dom", scenario: "dka", label: "Dzień choroby w domu: poprawa bez szpitala", start: "d-start",
    keys: ["niskie", "poprawa", "kontakt"] },
  { id: "kwasica-oddzial", scenario: "dka", variant: "sick", label: "Kwasica umiarkowana: wypis niemożliwy, oddział", start: "d-start",
    keys: ["wysokie", "rodzice", "umiarkowana", "bez-objawow", "diabetologia", "wypis", "poradnia", "kontakt"] },
  { id: "upal", scenario: "dka", variant: "heat", label: "Insulina zepsuta w upale: kwasica, wypis niemożliwy, oddział", start: "d-start",
    keys: ["nie-dziala", "rodzice", "umiarkowana", "bez-objawow", "diabetologia", "wypis", "poradnia", "kontakt"] },
  { id: "kwasica-ciezka", scenario: "dka", label: "Kwasica ciężka: OIT dziecięcy", start: "d-start",
    keys: ["wysokie", "112", "transport", "przyjete", "ciezka", "stabilizacja", "wypis", "poradnia", "kontakt"] },
  { id: "pompa", scenario: "dka", variant: "pump", label: "Awaria pompy: zmiana, ocena od nowa, potem SOR", start: "d-start",
    keys: ["pompa", "ponownie", "wysokie", "rodzice", "umiarkowana", "bez-objawow", "diabetologia", "wypis", "poradnia", "kontakt"] },
  { id: "obrzek-mozgu", scenario: "dka", label: "Kwasica i objawy obrzęku mózgu w trakcie leczenia", start: "d-start",
    keys: ["wysokie", "112", "transport", "czeka", "umiarkowana", "obrzek", "oit", "stabilizacja", "wypis", "poradnia", "kontakt"] },
  { id: "hiperosmolalny", scenario: "dka", label: "Nastolatek, bardzo wysoka glikemia bez kwasicy: stan hiperosmolalny, oddział", start: "d-start",
    keys: ["wysokie", "rodzice", "hhs", "przyjecie", "diabetologia", "wypis", "poradnia", "kontakt"] },
  { id: "nowe-rozpoznanie", scenario: "dka", variant: "newOnset", label: "Pierwsze objawy: ketoza, przyjęcie mimo poprawy", start: "d-new",
    keys: ["dalej", "rodzice", "ketoza", "lepiej", "przyjecie", "diabetologia", "wypis", "poradnia", "kontakt"] },
  { id: "ketoza-wypis-brak-kontaktu", scenario: "dka", label: "Ketoza, wypis, potem brak kontaktu: sprawa otwarta", start: "d-start",
    keys: ["wysokie", "rodzice", "ketoza", "lepiej", "wypis", "poradnia", "brak"] },
]).map(p => Object.freeze({ ...p, keys: Object.freeze([...p.keys]) }))));

// ---- Pure functions. They use only their arguments and travel into the page as source: no module names inside. ----

/**
 * The choices at a step, given the findings so far: each one blocked or not, with the reasons.
 * @param {{steps:Record<string, any>}} tree @param {string} id @param {readonly string[]} flags @param {Record<string, {text:string, src:readonly string[]}>} flagInfo
 */
export function choicesAt(tree, id, flags, flagInfo) {
  const step = tree.steps[id];
  if (!step) throw new RangeError("Nieznany krok: " + id);
  // A choice with "only" is offered just while all those findings stand (a child no one of the family can take home).
  return step.choices.filter((/** @type {any} */ c) => (c.only || []).every((/** @type {string} */ f) => flags.indexOf(f) >= 0)).map((/** @type {any} */ c) => {
    const why = (c.block || []).filter((/** @type {string} */ f) => flags.indexOf(f) >= 0);
    return { k: c.k, label: c.label, to: c.to, back: !!c.back, time: c.time === undefined ? undefined : c.time, timeNote: c.timeNote || "", blocked: why.length > 0,
      reasons: why.map((/** @type {string} */ f) => ({ flag: f, text: flagInfo[f].text, src: flagInfo[f].src })) };
  });
}

/**
 * Walks a tree from a start along chosen keys. Returns every step with the time it adds and the running total (a range in
 * real minutes; unknown once a wait has no figure, e.g. a helicopter), the first time each marked moment was reached (ZRM on site, the SOR doctor), the findings, the most serious disposition and the ending.
 * A key that does not exist at a step, or a choice ruled out by the findings, stops the walk with an error.
 * @param {{steps:Record<string, any>, starts:readonly string[]}} tree @param {string} start @param {readonly string[]} keys
 * @param {Record<string, {text:string, src:readonly string[]}>} flagInfo @param {readonly string[]} dispOrder
 */
export function walk(tree, start, keys, flagInfo, dispOrder) {
  if (tree.starts.indexOf(start) < 0) throw new RangeError("Nieznany początek: " + start);
  /** @type {string[]} */ const flags = [];
  /** @type {any[]} */ const steps = [];
  /** @type {string[]} */ const seen = [];
  /** @type {{label:string, at:number[]|null}[]} */ const marks = [];
  /** @type {{from:string|null, to:string, at:number[]|null}[]} */ const handovers = [];
  /** @type {string|null} */ let owner = null;
  let at = start, lo = 0, hi = 0, unknown = false, disp = null, error = null;
  const add = (/** @type {readonly number[]|null|undefined} */ t) => { if (t === null) unknown = true; else if (t) { lo += t[0]; hi += t[1]; } };
  for (let i = 0; ; i++) {
    const step = tree.steps[at];
    if (!step) { error = "Nieznany krok: " + at; break; }
    const prev = steps[steps.length - 1];
    const back = !!(prev && prev.choice && prev.choice.back), revisit = seen.indexOf(at) >= 0;
    seen.push(at);
    if (step.disp && (disp === null || dispOrder.indexOf(step.disp) > dispOrder.indexOf(disp))) disp = step.disp;
    if (step.owner && step.owner !== owner) { if (owner !== null) handovers.push({ from: owner, to: step.owner, at: unknown ? null : [lo, hi] }); owner = step.owner; }
    if (step.mark && !marks.some((/** @type {any} */ m) => m.label === step.mark)) marks.push({ label: step.mark, at: unknown ? null : [lo, hi] });
    const entry = { id: at, back, revisit, owner, from: unknown ? null : [lo, hi], flags: flags.slice(), choice: /** @type {any} */ (null) };
    if (step.dur) add(step.dur);
    steps.push(entry);
    if (step.end || i >= keys.length) break;
    const opts = choicesAt(tree, at, flags, flagInfo);
    const c = opts.find((/** @type {any} */ o) => o.k === keys[i]);
    if (!c) { error = "Krok „" + step.title + "”: nie ma wyboru " + keys[i]; break; }
    if (c.blocked) { error = "Krok „" + step.title + "”: wybór „" + c.label + "” jest niemożliwy (" + c.reasons.map((/** @type {any} */ r) => r.text).join("; ") + ")"; break; }
    entry.choice = c;
    const raw = step.choices.find((/** @type {any} */ x) => x.k === c.k);
    add(raw.time);
    if (raw.disp && (disp === null || dispOrder.indexOf(raw.disp) > dispOrder.indexOf(disp))) disp = raw.disp;
    (raw.set || []).forEach((/** @type {string} */ f) => { if (flags.indexOf(f) < 0) flags.push(f); });
    at = c.to;
  }
  const last = tree.steps[at];
  return { steps, at, flags, total: [lo, hi], unknown, marks, owner, handovers, disp, end: last && last.end ? last.end : null, error,
    returns: steps.filter((/** @type {any} */ s) => s.back).length };
}

/** A range of real minutes in words: "5–15 min", "2–6 h", "1–3 dni". @param {readonly number[]|null|undefined} t */
export function fmtRange(t) {
  if (t === null) return "czas nieznany";
  if (!t) return "";
  const one = (/** @type {number} */ m, /** @type {string} */ unit) => unit === "min" ? String(m) : unit === "h" ? String(Math.round(m / 6) / 10).replace(".", ",") : String(Math.round(m / 144) / 10).replace(".", ",");
  const unit = t[1] < 120 ? "min" : t[1] < 2880 ? "h" : "dni";
  const a = one(t[0], unit), b = one(t[1], unit);
  return (a === b ? a : a + "–" + b) + " " + unit;
}

/** For each variant of lib/care-loop.mjs that has a whole path here, that path: the case links to its step-by-step pathway. */
export const PATH_OF_VARIANT = Object.freeze({
  hypo: Object.freeze(Object.fromEntries(PATHS.filter(p => p.scenario === "hypo" && p.variant).map(p => [p.variant, p.id]))),
  dka: Object.freeze(Object.fromEntries(PATHS.filter(p => p.scenario === "dka" && p.variant).map(p => [p.variant, p.id]))),
});
