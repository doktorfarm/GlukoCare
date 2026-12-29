# GlukoCare na iPhone (natywna aplikacja, SwiftUI)

Natywna aplikacja iOS z tą samą symulacją co wersja w przeglądarce. **Wyłącznie dane fikcyjne.** Aplikacja działa w całości na telefonie: nie łączy się z siecią, niczego nie wysyła (bez SMS, push, połączeń i zgłoszeń do służb), nie używa GPS ani kluczy i nie podaje dawek. Czasy (np. 10 s na reakcję A, 20 s na krok dyżuru) to parametry pokazu, nie zasady kliniczne.

## Co jest w aplikacji
Jedna aplikacja, dwa telefony rodziny (2026-12-29). Przy pierwszym uruchomieniu aplikacja pyta, kto używa telefonu, i pamięta odpowiedź:
- **Dziecko** („Mój czujnik”): odczyt na pierwszym ekranie, jedno zdanie, co się dzieje, i przebieg alarmu. Dziecko niczego nie musi potwierdzać.
- **Rodzic** („Moje dziecko”, podgląd): ten sam wygląd co telefon rodzica na stronie: odczyt, „Co się dzieje”, „Kto reaguje” (te same zdania co `familyWords()` w `worker/index.js`) i przebieg alarmu. Bez przycisków.
- **Rodzic jako opiekun A**: przycisk „Działam też jako opiekun A” dokłada pod „Kto reaguje” następny dozwolony krok opiekuna A. Rodzic może mieć obie funkcje.
- **Panel pokazu** (przycisk w prawym górnym rogu): symulacja i gotowe scenariusze, zmiana roli telefonu, brak serwera na tym telefonie oraz pozostałe telefony pokazu: Opiekun B, Dyżur demo i „Wszyscy razem”. Na ekranach rodziny nie ma narzędzi pokazu.
- Oba telefony czytają tę samą sprawę z symulowanego serwera, każdy przez własne połączenie.

- **Tryb ręczny** (Panel pokazu → „Uruchom symulację”): alert po 6,4 s trafia do A; bez przejęcia po 10 s do B; bez kontaktu do kolejki dyżuru demo; dyżur przejmuje, zapisuje próbę kontaktu i wynik. Wynik po terminie jest oznaczony „po terminie”.
- **Tryb pokazu**: te same gotowe scenariusze co w przeglądarce (Szybka reakcja, Alert nie dotarł, Brak potwierdzenia dostawy, Przejęty bez kontaktu, Eskalacja do dyżuru, Dyżur bez kontaktu, Utrata danych z sensora).
- **Utrata sensora** (pacjent, przed alertem): trend staje, po 2 s odczyt jest „nieaktualny” i nie powstaje z niego alert.
- **Brak serwera na jednym urządzeniu** („Symuluj brak serwera (8 s)” w każdej zakładce): ten jeden widok zostaje z ostatnią odpowiedzią, opisaną jako „Ostatni odczyt z serwera (może być nieaktualny)”, z godziną ostatniej odpowiedzi i dopiskiem, że to nie utrata danych z sensora. Przyciski są wyłączone. Po przerwie widok pokazuje to, co „serwer” ustalił w międzyczasie.
- **Pętla bezpieczeństwa**: sprawa otwarta, nad którą nikt nie pracuje, co 15 s dostaje kolejną rundę (od 2. rundy z nadzorem dyżuru), aż A, B albo dyżur potwierdzi kontakt. Runda to tylko wpis, nic nie jest wysyłane.
- Kontakt nigdy nie jest przedstawiany jako udzielenie pomocy. Bez kontaktu albo wyniku sprawa zostaje otwarta. Spóźniony albo powtórzony krok (np. A klika po tym, jak B przejął alert, albo krok z poprzedniej symulacji) jest odrzucany i nie zmienia właściciela.

## Jak to jest zbudowane
- `Sources/GlukoCareCore/` — logika sprawy przeniesiona 1:1 z `worker/index.js` (`caseState`, `advanced()`, obsługa `POST /api/<krok>`), `lib/safety-loop.mjs` i `lib/case-report.mjs`, a `FamilyRules.swift` to zdania telefonów rodziny z `familyWords()`. Czysty Swift bez interfejsu, więc testy działają też na Linuksie.
- `Tests/GlukoCareCoreTests/` — testy przypadków z `CLAUDE.md` (logika sprawy i zdania telefonów rodziny, `FamilyRulesTests`).
- `App/` — interfejs SwiftUI (iOS 17+, iPhone i iPad), Swift Charts do trendu.
- `project.yml` — opis projektu Xcode dla XcodeGen.

## Uruchomienie na Macu
Potrzebny Mac z Xcode 16 lub nowszym.

```sh
brew install xcodegen      # jednorazowo
cd ios
xcodegen generate          # tworzy GlukoCare.xcodeproj
open GlukoCare.xcodeproj
```

W Xcode wybierz symulator iPhone i naciśnij ▶︎. Na własnym iPhonie: w ustawieniach celu GlukoCare → Signing & Capabilities wybierz swój zespół (wystarczy darmowe konto Apple), podłącz telefon i naciśnij ▶︎. Publikacja w App Store albo TestFlight wymaga płatnego konta Apple Developer i osobnej decyzji właściciela.

Testy logiki (Mac albo Linux ze Swift 5.9+):

```sh
cd ios && swift test
```

Bez Swifta, z Dockerem: `docker run --rm -v "$PWD/ios":/src -w /src swift:6.1-noble swift test`.

## Czego jeszcze nie ma
- Połączenia z serwerem GlukoCare (Worker): aplikacja ma własny, symulowany serwer w pamięci telefonu. Każde uruchomienie zaczyna od zera.
- Przychodni ⇄ SOR, pulpitów ról, ZRM, kalkulatorów, wiadomości i widoku badacza.
- Ikony aplikacji (Xcode użyje pustej).
