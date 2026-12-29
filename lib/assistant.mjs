// "Komunikator AI": a guide to the GlukoCare show that answers questions in Polish. It is rule-based: the answers are
// written here and picked by key words, so it works without a server, on GitHub Pages and offline. No language model, no
// key, nothing sent or kept. It never gives a dose or changes treatment, never calls or notifies anyone, and does not
// change clinical rules: it only explains what the show does and where to see it.
//
// answerFor() is copied into the page as source (lib/assistant-page.mjs), so it must stay self-contained: it may use only
// its arguments and plain JavaScript.

/** Page keys an answer can link to; the page turns them into worker paths or file names (lib/site-nav.mjs). */
/** @typedef {"show"|"step"|"tech"|"phone"|"all"|"city"|"path"|"start"} LinkKey */
/** @typedef {"calm"|"alarm"|"refuse"|"info"} Tone */
/** @typedef {{id:string, tone:Tone, keys:string[], text:string, links:{label:string,to:LinkKey}[]}} Topic */
/** @typedef {{id:string, tone:Tone, text:string, links:{label:string,to:LinkKey}[], chips:string[]}} Answer */

/** Questions offered as chips under the input. */
export const ASSISTANT_CHIPS = Object.freeze([
  "Od czego zacząć pokaz?",
  "Jak działa alarm?",
  "Czym różni się odbiór od kontaktu?",
  "Dlaczego ZRM nie jedzie?",
  "Co gdy rodzic jest nieosiągalny?",
  "Gdzie jest glukagon w mieście?",
]);

/** What the guide says before the first question. */
export const ASSISTANT_HELLO =
  "Cześć, jestem komunikatorem pokazu GlukoCare. Wyjaśnię, jak działa alarm, kto przejmuje sprawę i gdzie to zobaczyć. " +
  "Wszystko tu jest fikcyjne: nie podaję dawek i niczego nie wysyłam.";

// Guards come first and win over topics: a dose question, a real emergency, a request to send something.
/** @type {readonly Topic[]} */
export const ASSISTANT_GUARDS = Object.freeze([
  {
    id: "emergency", tone: "alarm",
    keys: ["nieprzytomn", "nie oddycha", "drgawk", "zemdlal", "zemdlala", "traci przytomnosc", "stracil przytomnosc",
      "stracila przytomnosc", "nie reaguje", "nie moge dobudzic", "nie da sie dobudzic", "ratunku"],
    text: "Jeśli to dzieje się naprawdę: zadzwoń teraz pod 112 i postępuj według planu od lekarza. " +
      "Ten komunikator to pokaz na danych fikcyjnych: nikogo nie wzywa i niczego nie wysyła.",
    links: [{ label: "Ścieżka postępowania (pokaz)", to: "path" }],
  },
  {
    id: "dose", tone: "refuse",
    keys: ["dawk", "ile insulin", "ile jednost", "ile glukagon", "ile podac", "ile dac", "ile mg", "ile ml", "ile cukru",
      "ile glukozy", "ile wstrzyk", "ile wymiennik", "jednostek insulin", "przelicz insulin", "bolus"],
    text: "Nie podaję dawek i nie zmieniam leczenia. Dawki ustala lekarz prowadzący w planie leczenia. " +
      "W pokazie nie ma automatycznego dawkowania, a kalkulatory w aplikacji tylko liczą według wpisanych reguł.",
    links: [],
  },
  {
    id: "send", tone: "info",
    keys: ["wyslij", "zadzwon", "wezwij", "powiadom", "sms", "push", "zglos", "zawiadom", "polacz z"],
    text: "W pokazie nic nie wychodzi na zewnątrz: bez SMS, push, połączeń i zgłoszeń do służb. " +
      "Alarm widać tylko na ekranach pokazu: u pacjenta, opiekunów A i B oraz na fikcyjnym dyżurze.",
    links: [{ label: "Wszystkie role naraz", to: "all" }],
  },
]);

/** @type {readonly Topic[]} */
export const ASSISTANT_TOPICS = Object.freeze([
  // Specific topics first: on a tie the earlier one wins, so "co to jest alarm" answers about the alarm.
  {
    id: "alarm", tone: "calm",
    keys: ["alarm", "eskalac", "kolejnosc", "kto dostaje", "opiekun", "dyzur", "rezerw", "powiadomien"],
    text: "Alarm najpierw dostaje opiekun A. Gdy nikt go nie przejmie w czasie, idzie do opiekuna B, potem na fikcyjny dyżur. " +
      "Sprawa jest otwarta, dopóki ktoś nie potwierdzi kontaktu z pacjentem; czasy w pokazie są skrócone i to tylko parametry demo.",
    links: [{ label: "Wszystkie role naraz", to: "all" }, { label: "Pokaz", to: "show" }],
  },
  {
    id: "states", tone: "calm",
    keys: ["odbior", "odebral", "dostarcz", "dostaw", "przejec", "przejal", "kontakt", "status", "roznic", "potwierdz"],
    text: "To pięć różnych rzeczy: czeka na dostawę, błąd dostawy, odebrane (ktoś zobaczył), przejęte (ktoś bierze sprawę) i kontakt " +
      "(ktoś rozmawiał z pacjentem). Kontakt nie jest dowodem, że pomoc została udzielona. Bez kontaktu albo wyniku sprawa zostaje otwarta.",
    links: [{ label: "Widok techniczny", to: "tech" }],
  },
  {
    id: "owner", tone: "calm",
    keys: ["wlasciciel", "kto prowadzi", "spozni", "stara wiadomosc", "kolejnosc wiadomosci", "reset"],
    text: "Sprawę prowadzi ten, kto ją przejął. Spóźniona wiadomość, na przykład stare przejęcie, nie może zmienić właściciela " +
      "ani zresetować sprawy: serwer porównuje wersje i odrzuca starsze.",
    links: [{ label: "Widok techniczny", to: "tech" }],
  },
  {
    id: "stale", tone: "calm",
    keys: ["stary odczyt", "swiez", "odczyt", "czujnik", "sensor", "brak danych", "serwer", "offline", "internet", "zasieg"],
    text: "Odczyt ma znacznik czasu: świeży pokazujemy normalnie, stary jest wyszarzony z wiekiem odczytu. " +
      "Chwilowa utrata serwera to coś innego niż utrata danych z czujnika: przy pierwszej pokazujemy ostatni stan jako niepewny, przy drugiej alarm o braku danych.",
    links: [{ label: "Aplikacja na telefon", to: "phone" }],
  },
  {
    id: "zrm", tone: "calm",
    keys: ["zrm", "karetk", "ratownic", "pogotow", "nie jedzie", "dlaczego nie"],
    text: "ZRM jedzie, gdy ścieżka tego wymaga, na przykład gdy pacjent nie może bezpiecznie przyjąć nic doustnie albo nie ma kontaktu. " +
      "Gdy objawy ustępują i jest dorosły na miejscu, ścieżka może prowadzić bez karetki. Na pulpicie okno „Dlaczego” podaje powód w danej chwili.",
    links: [{ label: "Ścieżka krok po kroku", to: "path" }, { label: "Pokaz", to: "show" }],
  },
  {
    id: "sor", tone: "calm",
    keys: ["sor", "szpital", "oddzial", "wypis", "przekazan", "podsumowan"],
    text: "SOR dostaje kartę przekazania z poradni i podsumowanie sprawy. Wypis jest możliwy dopiero, gdy jest komu przekazać " +
      "pacjenta. Podsumowanie oznaczone jako AI jest do weryfikacji przez lekarza.",
    links: [{ label: "Pokaz", to: "show" }, { label: "Ścieżka krok po kroku", to: "path" }],
  },
  {
    id: "school", tone: "calm",
    keys: ["szkol", "nauczyciel", "rodzic", "nieosiagaln", "nikt nie odbiera", "opiekun prawny", "brak rodziny"],
    text: "W wariancie szkoła rodzic jest nieosiągalny. Pacjent nie zostaje wypisany do nikogo: przed wypisem trzeba ustalić opiekuna, " +
      "a dopóki go nie ma, sprawa zostaje otwarta.",
    links: [{ label: "Ścieżka krok po kroku", to: "path" }],
  },
  {
    id: "city", tone: "calm",
    keys: ["glukagon", "miasto", "mapa", "aed", "punkt", "najblizsz", "zestaw"],
    text: "Glukagon w mieście to pomysł publicznych zestawów jak AED: mapa punktów, godziny otwarcia i najbliższy zestaw. " +
      "Punkty i odległości są fikcyjne.",
    links: [{ label: "Glukagon w mieście", to: "city" }],
  },
  {
    id: "data", tone: "calm",
    keys: ["dane", "prywatn", "rodo", "gps", "lokaliz", "prawdziw", "pacjent"],
    text: "Wszystkie osoby i odczyty są fikcyjne. Nie ma prawdziwego GPS, danych pacjentów ani kluczy. Pokaz nie zapisuje niczego poza " +
      "stanem demo w tej przeglądarce albo na serwerze demo.",
    links: [],
  },
  {
    id: "phone", tone: "calm",
    keys: ["telefon", "aplikac", "ios", "iphone", "android", "widok pacjenta", "role"],
    text: "Aplikacja na telefon ma widoki: pacjent, opiekun A, opiekun B i fikcyjny dyżur. Wszystkie naraz zobaczysz obok siebie.",
    links: [{ label: "Aplikacja na telefon", to: "phone" }, { label: "Wszystkie role naraz", to: "all" }],
  },
  {
    id: "hypo", tone: "calm",
    keys: ["hipoglikem", "niski cukier", "niska glukoz", "spadek", "hiperglikem", "wysoki cukier", "kwasic"],
    text: "Hipoglikemia to zbyt niski poziom glukozy we krwi. Progi i kolejne kroki w pokazie pochodzą z rejestru źródeł i ich tu nie zmieniam. " +
      "Kroki dla danej sytuacji zobaczysz na ścieżce postępowania.",
    links: [{ label: "Ścieżka krok po kroku", to: "path" }],
  },
  {
    id: "start", tone: "calm",
    keys: ["zaczac", "start", "pokaz", "pokazac", "od czego", "jak uzywac", "jak to dziala", "prezentac", "demo"],
    text: "Najprościej przycisk Pokaz: jedna sprawa przechodzi przez wszystkie role po kolei, a okna mówią, co się dzieje i dlaczego. " +
      "Chcesz spokojniej, wybierz tryb krok po kroku.",
    links: [{ label: "Pokaz", to: "show" }, { label: "Krok po kroku", to: "step" }],
  },
  {
    id: "what", tone: "calm",
    keys: ["co to", "czym jest", "glukocare", "o co chodzi", "do czego", "po co"],
    text: "GlukoCare to prototyp sieci opieki przy cukrzycy typu 1: gdy czujnik pokazuje niski poziom glukozy, alarm trafia do " +
      "opiekunów, potem do fikcyjnego dyżuru, a w razie potrzeby sprawa idzie dalej: poradnia, ZRM, SOR. Dane są fikcyjne.",
    links: [{ label: "Start", to: "start" }],
  },
  {
    id: "self", tone: "info",
    keys: ["kim jestes", "jestes ai", "sztuczn", "chatgpt", "model", "komunikator", "jak odpowiadasz"],
    text: "Odpowiadam z wbudowanej wiedzy o pokazie, dobranej po słowach kluczowych. Nie używam modelu językowego, " +
      "nie wysyłam pytań nigdzie i nic nie zapisuję.",
    links: [],
  },
  {
    id: "thanks", tone: "calm",
    keys: ["dziek", "super", "ok", "czesc", "hej", "dzien dobry", "witaj"],
    text: "Proszę bardzo. Zapytaj o alarm, role, ZRM albo SOR, a pokażę, gdzie to zobaczyć.",
    links: [],
  },
]);

/** The answer when nothing matches. */
export const ASSISTANT_FALLBACK = Object.freeze({
  id: "fallback", tone: /** @type {Tone} */ ("info"),
  text: "Na to nie mam gotowej odpowiedzi. Znam pokaz GlukoCare: alarm i role, statusy, ZRM i SOR, szkołę, glukagon w mieście i dane demo.",
  links: [{ label: "Pokaz", to: /** @type {LinkKey} */ ("show") }],
});

/**
 * Picks the answer to one question. Self-contained: copied into the page as source.
 * @param {string} question
 * @param {{guards:readonly Topic[], topics:readonly Topic[], fallback:{id:string,tone:Tone,text:string,links:{label:string,to:LinkKey}[]}, chips:readonly string[]}} kb
 * @returns {Answer}
 */
export function answerFor(question, kb) {
  var q = " " + String(question || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, " ").trim() + " ";
  var chips = kb.chips.slice(0, 3);
  if (q.trim() === "") return { id: "empty", tone: "info", text: "Napisz pytanie albo wybierz jedno z podpowiedzi.", links: [], chips: kb.chips.slice() };
  /** @param {Topic} t */
  var score = function (t) {
    var s = 0;
    for (var i = 0; i < t.keys.length; i++) {
      var k = t.keys[i];
      // Short keys must stand as whole words ("ok", "sor"); longer ones are stems ("przejec" matches "przejęcie").
      if (k.length <= 3 ? q.indexOf(" " + k + " ") >= 0 : q.indexOf(k) >= 0) s += k.length > 6 ? 2 : 1;
    }
    return s;
  };
  for (var g = 0; g < kb.guards.length; g++) {
    var guard = kb.guards[g];
    if (score(guard) > 0) return { id: guard.id, tone: guard.tone, text: guard.text, links: guard.links.slice(), chips: chips };
  }
  var best = null, bestScore = 0;
  for (var j = 0; j < kb.topics.length; j++) {
    var s = score(kb.topics[j]);
    if (s > bestScore) { best = kb.topics[j]; bestScore = s; }
  }
  var hit = best || kb.fallback;
  return { id: hit.id, tone: hit.tone, text: hit.text, links: hit.links.slice(), chips: chips };
}

/** The knowledge the page carries. */
export const ASSISTANT_KB = Object.freeze({ guards: ASSISTANT_GUARDS, topics: ASSISTANT_TOPICS, fallback: ASSISTANT_FALLBACK, chips: ASSISTANT_CHIPS });

/** @param {string} question */
export const answer = (question) => answerFor(question, ASSISTANT_KB);
