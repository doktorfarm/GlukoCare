# Stos technologiczny: obecny i proponowany kierunek

To propozycja do decyzji właściciela, nie wybór dokonany. Agent `glukocare-badania` dopisuje tu decyzje z datą.

## Obecnie (prototyp)
- `worker/index.js` to jeden plik w stylu Cloudflare Worker: API, strona HTML i logika przepływu alertów.
- Pozostałe elementy:
  - baza SQLite/D1 z migracjami w `drizzle/`;
  - lokalny adapter `local.mjs` na `node:sqlite`;
  - wersja hostowana w `hosted/`, czyli ten sam worker w przeglądarce na `minisql`;
  - testy `tests/smoke.mjs` i `tests/hosted.mjs` bez zależności npm, CI na Node 24, publikacja demo na GitHub Pages.

## Kierunek dla wersji badawczej (propozycja, kolejność wg wartości dla badania)
1. **Moduł metryk CGM** — *zrobione 2026-12-06: `lib/cgm-metrics.mjs`, testy `tests/metrics.mjs`; podłączone do widoku odczytu i eksportu FHIR* (czyste funkcje, bez zależności): TIR, TBR (<70 i <54 mg/dl), TAR (>180 i >250 mg/dl), średnia, GMI, CV, odsetek aktywności sensora. Definicje i progi z `wytyczne.md` są zapisane jako wersjonowana konfiguracja ze źródłem. Testy obejmują granice zakresów, luki w danych i jednostki (mg/dl i mmol/l).
2. **Eksport FHIR zgodny z HL7 CGM IG 1.0.0** — *częściowo zrobione 2026-12-06: podgląd w `/api/demo/fhir` używa profili IG (odczyty, panel podsumowania i 6 metryk, fikcyjny Patient). Brakuje walidacji walidatorem HL7 i pakietu `$submit-cgm-bundle` (transaction).* obecny eksport demo przechodzi na profile IG, czyli surowe odczyty i obserwacje podsumowań. Dochodzi walidacja zgodności z profilami w testach, na danych syntetycznych.
3. **Pseudonimizacja i eksport do badania** — *zrobione w demo 2026-12-06: widok „Badacz”, `POST /api/research/export` (CSV i FHIR), losowy pseudonim `GC-XXXX-XXXX` na konto, w eksporcie tylko metryki podsumowania, bez surowych odczytów, a identyfikatory zasobów FHIR są losowe przy każdym eksporcie. W prawdziwym badaniu tabela pseudonimów musi być oddzielona od danych i od zespołu badawczego.* stały pseudonim na uczestnika, minimalny zestaw pól, wersja definicji metryk w każdym eksporcie, format CSV i FHIR Bundle.
4. **Ślad audytowy** — *zrobione w demo 2026-12-06 dla eksportów: lista dopisywana w tabeli `research` z zapisem warunkowym (bez utraty wpisów przy równoczesnych eksportach). Prawdziwa wersja potrzebuje osobnego magazynu tylko do dopisywania i rejestrowania także odczytów danych.* kto, co i kiedy zobaczył lub zmienił. Wpisy wyłącznie dopisywane. Rozszerza istniejącą historię zdarzeń alertu.
4a. **Zestaw syntetyczny 14 dni** — *zrobione 2026-12-06: `lib/synthetic-cgm.mjs`, 4 fikcyjne profile z ustalonym ziarnem, lista i eksport CSV w widoku „Badacz”. Służy do pokazów i testów, nie do wnioskowania klinicznego.*
4b. **Wykres AGP** — *zrobione 2026-12-06 dla zestawu syntetycznego: `agpProfile` (percentyle 5/25/50/75/95, przedziały 15 min, interpolacja liniowa typu 7, bez wygładzania; przedział z <5 odczytami pusty), wykres SVG z odczytem po dotknięciu i tabelą. 2026-12-08: strefa czasowa do wyboru (`agpProfile({timeZone})`): domyślnie czas polski z czasem letnim, do porównania UTC; testy zmiany czasu w marcu i październiku. Do decyzji przy protokole: która strefa obowiązuje w badaniu (czas polski czy czas lokalny uczestnika, np. w podróży), jak traktować noce zmiany czasu, wygładzanie, wersja zgodna z formatem raportu AGP używanym w klinice.*
5. **Role i dostęp**: dziecko, rodzic, zespół, badacz. Badacz widzi tylko dane pseudonimizowane. — *częściowo zrobione w demo 2026-12-07:*
   - jedna tabela uprawnień w `worker/index.js` (`ACCESS`, `denied`). Widok badacza dostaje 403 przy odczytach, osi zdarzeń, podglądzie FHIR i akcjach. Pozostałe widoki dostają 403 przy danych badawczych.
   - rola w treści akcji musi zgadzać się z widokiem.
   - każde wczytanie zestawu syntetycznego trafia do dziennika przed wysłaniem danych; bez wpisu dane nie wychodzą.
   
   *W demo widok wybiera sam użytkownik (nagłówek `X-GlukoCare-View`), więc to minimalizacja danych, nie zabezpieczenie. Prawdziwa wersja potrzebuje kont z przypisaną rolą; wtedy zmienia się tylko `viewOf`, a tabela zostaje. Nie rejestrujemy wczytania samego dziennika.*
5a. **Kalkulatory bez dawek** — *zrobione 2026-12-08: `lib/diabetes-calc.mjs`, `POST /api/calc/*`, karta w interfejsie; źródła w `wytyczne.md`, plan dalszych etapów i analiza technologii w `docs/plan-rozwoju.md`.*
6. **Import (dopiero po bramce 2)**: odczyty CGM przez FHIR (`$submit-cgm-bundle`, SMART on FHIR) albo eksport plików z platform producentów. Bez kluczy w repozytorium.

## Otwarte decyzje właściciela
- Gdzie ma działać wersja z prawdziwymi danymi: serwery szpitala, chmura w UE czy dalej Cloudflare z regionem UE. Każda opcja ma inne konsekwencje dla umowy powierzenia i DPIA.
- Czy zostajemy przy jednym pliku workera, czy wydzielamy moduły. Rekomendacja: wydzielić tylko moduł metryk i eksport, reszta bez zmian.
- Czy do zbierania danych badawczych użyć narzędzia, którego klinika już używa (np. systemu eCRF uczelni), a GlukoCare traktować tylko jako źródło metryk i eksportu.
