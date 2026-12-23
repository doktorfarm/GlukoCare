// "Przewodnik AI na żywo" on the landing page /start: the Komunikator walks a visitor through the working systems. It
// talks on the left and drives the real dashboards (/pulpit, framed beside it) on the right: it starts a fictional case on
// the demo server, pauses and resumes it, moves one step at a time and switches between centre, patient, clinic, ZRM and
// SOR. The frame and the page talk by postMessage, same origin only (lib/desk.mjs "guide bridge").
//
// Rule-based like lib/assistant.mjs: commands are picked by key words, no language model, no key, no network beyond the
// demo server the dashboards already use. Guards first (emergency → 112, dose → refuse, send → nothing is sent), then
// commands, then the Komunikator's answers. guideCommand() is copied into the page as source, so it stays self-contained.

/** @typedef {"city"|"start"|"pause"|"resume"|"next"|"back"|"step"|"live"|"stepMode"|"role"|"status"|"tour"|"open"|"help"} Cmd */
/** @typedef {{cmd:Cmd, arg?:string}} Command */
/** @typedef {"S"|"C"|"K"|"M"|"E"} Role */
/** @typedef {{id:string, role:Role, title:string, text:string}} Stage */

/** The tour: one stage per system. The case itself runs on the server; a stage only says where to look and why. */
/** @type {readonly Stage[]} */
export const GUIDE_TOUR = Object.freeze([
  { id: "start", role: "S", title: "Centrum: sprawa rusza",
    text: "Centrum pokazuje siedem stacji i to, kto prowadzi sprawę teraz. Okna, które wyskakują, mówią, co się stało i kto decyduje." },
  { id: "patient", role: "C", title: "Pacjent i czujnik",
    text: "Tak widzi to pacjent: czytnik z odczytem i jedno zdanie o tym, kto pomaga. Odczyt ma znacznik czasu; stary jest wyszarzony, a chwilowa utrata serwera to nie utrata czujnika." },
  { id: "clinic", role: "K", title: "Poradnia",
    text: "Poradnia widzi zapis z czujnika i sama wysyła na SOR kartę przekazania. Wysłanie nie znaczy dostarczenia: dostarczenie, odczyt i przejęcie to osobne kroki." },
  { id: "zrm", role: "M", title: "ZRM",
    text: "Karetkę wysyła dyspozytor 112, poza systemem. Zespół ocenia pacjenta po glukagonie, a o transporcie decyduje kierownik zespołu; kryteria tylko wskazują kierunek." },
  { id: "sor", role: "E", title: "SOR",
    text: "SOR przyjmuje z kartą z poradni, robi triaż i obserwację. Wypis jest możliwy dopiero, gdy jest komu przekazać pacjenta. Decyduje lekarz SOR." },
  { id: "end", role: "S", title: "Centrum: zamknięcie pętli",
    text: "Na koniec poradnia przejmuje dalsze prowadzenie i wysyła zadania do sieci opieki. Pętla zamyka się dopiero po potwierdzeniu kontaktu i wykonania zadań; sam kontakt nie jest dowodem pomocy." },
]);

/** Buttons under the conversation, as the commands they send. */
export const GUIDE_CHIPS = Object.freeze(["Start", "Pauza", "Wznów", "Dalej", "Wróć", "Krok", "Co się dzieje?", "Pokaż SOR", "Glukagon w mieście"]);

export const GUIDE_HELLO =
  "Cześć, poprowadzę Cię przez działający system GlukoCare. Obok (na telefonie pod rozmową) jest prawdziwy pulpit na serwerze demo, nie nagranie. " +
  "Napisz „start” albo naciśnij przycisk, a uruchomię fikcyjną sprawę i przejdziemy razem przez pacjenta, poradnię, ZRM i SOR.";

export const GUIDE_HELP =
  "Rozumiem polecenia: start, pauza, wznów, dalej (następny system), wróć (poprzedni system), krok (jeden krok sprawy), " +
  "na żywo, krok po kroku, pokaż centrum / pacjenta / poradnię / ZRM / SOR, scenariusz noc / senior / kwasica, co się dzieje, " +
  "glukagon w mieście. " +
  "Możesz też zapytać o alarm, statusy albo dane demo.";

/**
 * Turns one line into a guide command, or null when it is a question for the Komunikator. Self-contained: copied into
 * the page as source. Guards (emergency, dose, send) are not checked here: the page asks the Komunikator's guards first.
 * @param {string} text
 * @returns {Command|null}
 */
export function guideCommand(text) {
  var q = " " + String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, " ").trim() + " ";
  var has = function (/** @type {string[]} */ list) { for (var i = 0; i < list.length; i++) if (q.indexOf(" " + list[i]) >= 0) return true; return false; };
  if (q.trim() === "") return null;
  // A question about something ("co to jest SOR?") is not a command; "co się dzieje" is.
  if (has(["co sie dzieje", "gdzie jestesmy", "na jakim etapie", "jaki etap", "status sprawy", "co teraz"])) return { cmd: "status" };
  if (has(["pomoc", "polecenia", "co umiesz", "jak cie uzywac", "help"])) return { cmd: "help" };
  // The city programme (glucagon kits like an AED) is a section of the landing page and two pages of its own.
  if (has(["glukagon w miesc", "glukagon w gdansk", "program miejsk", "program spoleczn", "jak aed", "szafk", "rozmieszcz"])) return { cmd: "city" };
  // Any other question goes to the Komunikator: "co gdy rodzic jest w szkole nieosiągalny?" must not start a case.
  if (/\?/.test(String(text)) || /^ (co|jak|dlaczego|czemu|czy|kiedy|gdzie|kto|kogo|czym|ile|po co|skad|jaki|jaka|jakie) /.test(q)) return null;
  if (has(["krok po kroku", "tryb krok", "wolniej", "powoli"])) return { cmd: "stepMode" };
  if (has(["na zywo", "szybciej", "sam leci", "automatycznie"])) return { cmd: "live" };
  // Scenarios: a new case of that variant.
  if (has(["kwasic", "dka", "ketonow"])) return { cmd: "start", arg: "dka:sick" };
  if (has(["noc", "w nocy", "trening"])) return { cmd: "start", arg: "hypo:night" };
  if (has(["senior", "starsz", "sama w domu", "sam w domu"])) return { cmd: "start", arg: "hypo:senior" };
  if (has(["szkol", "wf", "w f "])) return { cmd: "start", arg: "hypo:wf" };
  if (has(["start", "uruchom", "wlacz", "zacznij", "zaczynamy", "rozpocznij", "nowa sprawa", "od nowa", "jeszcze raz", "odtworz", "graj", "play"])) return { cmd: "start", arg: "hypo:wf" };
  if (has(["pauz", "stop", "zatrzymaj", "wstrzymaj", "zastopuj", "stoj", "czekaj", "poczekaj"])) return { cmd: "pause" };
  if (has(["wznow", "kontynuuj", "jedz dalej", "lec dalej", "odpauzuj", "puszczaj"])) return { cmd: "resume" };
  if (has(["nastepny krok", "jeden krok", "krok "])) return { cmd: "step" };
  if (has(["wroc", "cofnij", "poprzedni", "wstecz", "z powrotem"])) return { cmd: "back" };
  if (has(["dalej", "nastepny", "nastepna", "kolejny", "idz", "ok dalej"])) return { cmd: "next" };
  // Which system to show. "pokaz"/"otworz"/"przelacz" + a system, or the bare system name as a short command.
  var roles = [["sor", "E"], ["szpital", "E"], ["zrm", "M"], ["karetk", "M"], ["ratownic", "M"], ["poradni", "K"], ["przychodni", "K"],
    ["lekarz prowadz", "K"], ["pacjent", "C"], ["czytnik", "C"], ["dziecko", "C"], ["centrum", "S"], ["calosc", "S"], ["wszystko", "S"]];
  var verb = has(["pokaz", "otworz", "przelacz", "przejdz", "zobacz", "widok"]);
  var words = q.trim().split(" ").length;
  for (var r = 0; r < roles.length; r++) if ((verb || words <= 2) && q.indexOf(roles[r][0]) >= 0) return { cmd: "role", arg: roles[r][1] };
  if (has(["rodzic", "aplikacj", "telefon"]) && (verb || words <= 2)) return { cmd: "open", arg: "phone" };
  if (has(["sfer"]) && (verb || words <= 3)) return { cmd: "open", arg: "sphere" };
  if (has(["sciezk", "drzewo"]) && (verb || words <= 3)) return { cmd: "open", arg: "path" };
  if (has(["oprowadz", "przewodnik", "wycieczk", "prowadz"])) return { cmd: "tour" };
  return null;
}

/** Role letters as the dashboards' ?rola= names and as words. */
export const GUIDE_ROLES = Object.freeze({ S: "centrum", C: "pacjent", K: "poradnia", M: "zrm", E: "sor" });
export const GUIDE_ROLE_NAMES = Object.freeze({ S: "Centrum", C: "Pacjent", K: "Poradnia", M: "ZRM", E: "SOR" });
