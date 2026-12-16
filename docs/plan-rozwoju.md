# Plan rozwoju GlukoCare: analizy i decyzje

Stan na **2026-12-08**. To propozycje do decyzji właściciela, nie decyzje podjęte.

Ustalenia właściciela z 2026-12-08:
- HIPAA, RODO i wymagania dla wyrobu medycznego (MDR) pomijamy na tym etapie. Wrócą przed jakimkolwiek kontaktem z prawdziwymi danymi.
- ZRM i przychodnie: tylko symulacja na fikcyjnych danych. Prawdziwe połączenia to osobny, późniejszy projekt.
- Obliczenia bez dawek: aplikacja opisuje stan i posiłek, nie zaleca dawki insuliny ani leku.
- Wiadomości bezpieczne dla dzieci:
  - dozwolone kanały: rodzina–rodzina, rodzina–zespół, pacjent–zespół;
  - pacjent–pacjent tylko w moderowanych grupach nastolatków, za zgodą rodzica.
- Platforma: najpierw PWA, potem aplikacja mobilna na tym samym kodzie TypeScript.

Zasady z `CLAUDE.md` obowiązują bez zmian: tylko dane fikcyjne, bez prawdziwych SMS, push i zgłoszeń do służb, bez automatycznego dawkowania, bez przepisywania projektu od zera.

Pewność źródeł oznaczam jak w `docs/badania/wytyczne.md`:
- **PT**: potwierdzone w pełnym tekście;
- **S**: potwierdzone w streszczeniu albo w wynikach wyszukiwania;
- **M**: z wiedzy modelu, do sprawdzenia.

---

## 1. Kolejność budowy

| Etap | Co | Stan |
|---|---|---|
| 1 | Kalkulatory bez dawek: API `/api/calc/*` i karta w interfejsie | **zrobione** (`lib/diabetes-calc.mjs`, `/api/calc/*`) |
| 2 | Wiadomości z kanałami bezpiecznymi dla dzieci (symulacja, fikcyjne osoby) | **zrobione** (`lib/chat.mjs`, `/api/chat/*`) |
| 3 | Symulowana eskalacja do ZRM i widok najbliższej stacji ZRM i przychodni (fikcyjna mapa) | **zrobione** (`lib/zrm.mjs`, `/api/places`, `/api/zrm/*`) |
| 4 | PWA: manifest, praca offline dla kalkulatorów, ekran instalacji | **zrobione** (`pwa/sw.js`, `/manifest.webmanifest`); szczegóły w README |
| 5 | Funkcje oparte na modelach językowych (rozdział 4): najpierw te bez wpływu na bezpieczeństwo | po decyzji o kluczu API i hostingu |

Każdy etap kończy się testami:
- jednostkowymi (`tests/*.mjs`);
- testem API i klienta w `tests/smoke.mjs`, także na silniku hostowanym (`tests/hosted.mjs`);
- testami mutacyjnymi (celowo psujemy kod i sprawdzamy, że testy to wykrywają);
- przejściem przez interfejs w przeglądarce (Playwright).

Potem idzie osobny PR z CI.

---

## 2. Kalkulatory (etap 1, zrobione)

Moduł `lib/diabetes-calc.mjs`, tabele WHO w `lib/who-bmi.mjs`, testy w `tests/calc.mjs`.

| Kalkulator | Adres | Wzór i źródło | Uwagi |
|---|---|---|---|
| eA1c i GMI ze średniej glikemii | `/api/calc/a1c` | ADAG: eAG = 28,7 × HbA1c − 46,7; GMI wg Bergenstala | Oba wyniki, żeby było widać różnicę; nie zastępują HbA1c z laboratorium |
| Wymienniki WW i WBT | `/api/calc/meal` | 1 WW = 10 g węglowodanów przyswajalnych (ogółem minus błonnik); 1 WBT = 100 kcal z białka i tłuszczu | Opis posiłku. Bez przeliczania na insulinę |
| BMI i centyle dzieci | `/api/calc/bmi` | WHO 2007, 5–19 lat, metoda LMS z korektą powyżej \|z\| > 3, interpolacja między miesiącami | Wynik zgodny z oprogramowaniem WHO (anthroplus) dla wszystkich 919 przypadków z jego zestawu testowego. Poniżej 5 lat odmowa (inna siatka WHO). Polskie siatki OLAF: do decyzji |
| eGFR | `/api/calc/egfr` | CKD-EPI 2021 bez rasy (≥ 18 lat); przyłóżkowy Schwartz 0,413 × wzrost / kreatynina (< 18 lat) | Stałe potwierdzone na stronie NKF i w pracy CKiD (S) |
| Ryzyko nerkowe | `/api/calc/kidney` | Siatka KDIGO: kategoria G z eGFR i A z albuminurii (UACR) | Kategoria z siatki, nie prognoza dla osoby |
| HOMA-IR | `/api/calc/homa` | glukoza [mg/dl] × insulina [µU/ml] / 405 | Odmowa, gdy osoba przyjmuje insulinę: wynik nie miałby sensu |

Metryki CGM (TIR, TBR, TAR, CV, GMI, AGP) są już w `lib/cgm-metrics.mjs` i nie powtarzam ich tutaj.

Zabezpieczenia przed dawkowaniem:
- **Żadna funkcja nie przyjmuje danych potrzebnych do dawki:** przelicznika, współczynnika wrażliwości ani glikemii docelowej.
- **Test pilnuje kodu:** sprawdza, że kod modułu nie zawiera takich nazw.
- **Test pilnuje wyników:** sprawdza, że żaden wynik nie mówi o dawce ani o jednostkach insuliny.
- **Uprawnienia:** kalkulatory działają w widokach pacjenta, opiekunów i dyżuru. Widok badacza dostaje 403, bo badacz widzi tylko dane pod pseudonimem.
- **Bez bazy danych:** kalkulatory niczego nie zapisują, więc działają też bez bazy. Ułatwi to pracę offline w PWA.

---

## 3. Czy rozwiązanie asynchroniczne jest zasadne

Wniosek: **tak, ale tylko tam, gdzie zdarzenie musi przetrwać brak odbiorcy albo upływ czasu.** Obliczenia i odczyt stanu zostają synchroniczne.

| Obszar | Asynchronicznie? | Dlaczego | Jak |
|---|---|---|---|
| Alert i jego eskalacja (A → B → dyżur → ZRM) | **Tak** | Każdy krok zależy od upływu czasu i od odpowiedzi, która może nie przyjść. Proces nie może zależeć od tego, czy ktoś ma otwartą kartę | Kolejka zdarzeń z trwałym zapisem i budzik po stronie serwera (np. Durable Objects z alarmem albo Cloudflare Queues). Dziś demo liczy kroki i pętlę bezpieczeństwa (`lib/safety-loop.mjs`) z zapisanych czasów, także bez otwartej karty, ale niczego nie wysyła, co wystarcza tylko do pokazu |
| Dostarczanie powiadomień | **Tak** | Wysłanie, przyjęcie przez kanał, dostarczenie, odczyt i przejęcie to osobne zdarzenia (zasada z `CLAUDE.md`). Potwierdzenia przychodzą później i w dowolnej kolejności | Dostawa „co najmniej raz” z kluczem deduplikacji. Każde potwierdzenie to osobny wpis. Spóźnione potwierdzenie nie zmienia właściciela sprawy (już jest zapis warunkowy) |
| Wiadomości (czat) | **Tak** | Odbiorca bywa offline | Skrzynka po stronie serwera i kursor „przeczytane do”. Na żywo przez SSE albo WebSocket, a gdy połączenie znika, wracamy do odpytywania serwera |
| Moderacja wiadomości nastolatków | **Synchronicznie przed wysłaniem, z limitem czasu** | Wiadomość do grupy dzieci nie może wyjść przed oceną | Ocena trwa do ~2 s. Po przekroczeniu limitu wiadomość czeka na moderatora (człowieka) i nie wychodzi automatycznie |
| Podsumowania przez model językowy (tygodniowe) | **Tak, wsadowo** | Nikt nie czeka na wynik od razu | Batch API: 50% taniej, wynik w ciągu doby |
| Pytania zespołu do bazy wytycznych (EBM) | Strumieniowo | Człowiek czeka, ale długa odpowiedź nie powinna blokować | Strumieniowanie odpowiedzi |
| Kalkulatory | **Nie** | Czyste funkcje, ułamek milisekundy | Zwykłe żądanie; w PWA może liczyć nawet bez sieci |
| Odczyt stanu alertu | **Nie** | Odczyt bieżącego stanu | Zwykłe żądanie; później zdarzenia przez SSE zamiast odpytywania co 0,4–1 s |

Warunki, bez których asynchroniczność szkodzi:
- **Idempotencja:** każde zdarzenie ma identyfikator, a ponowne doręczenie nic nie zmienia.
- **Monotoniczny właściciel sprawy:** zapis warunkowy, spóźniona wiadomość nie resetuje stanu. Już działa w `worker/index.js`.
- **Jawny stan „nie wiadomo”:** brak potwierdzenia to nie sukces ani porażka, tylko otwarta sprawa.
- **Odróżnianie dwóch utrat:** utraty połączenia z serwerem od utraty danych z sensora. Już działa w demo.

---

## 4. Funkcje oparte na modelach językowych

### 4.1 Zasady

- **Bez wpływu na decyzje kliniczne:** model nie podejmuje decyzji klinicznej, nie podaje dawek i nie zastępuje alarmu.
- **Bez modelu na drodze alertu:** alert hipoglikemii idzie wyłącznie przez deterministyczny kod.
- **Dane:** na razie tylko fikcyjne. Klucz API po stronie serwera, nigdy w repozytorium ani w przeglądarce. Przed prawdziwymi danymi potrzebna decyzja o RODO, umowie powierzenia i regionie.
- **Liczby z kodu:** model dostaje gotowe metryki policzone w `lib/`, nie liczy ich sam. Pisze tylko tekst.

### 4.2 Propozycje funkcji

| # | Funkcja | Dla kogo | Model (propozycja) | Dlaczego ten |
|---|---|---|---|---|
| F1 | Tygodniowe podsumowanie CGM językiem rodziny: co się zmieniło, o czym porozmawiać z zespołem. Bez zaleceń leczenia | rodzina, zespół | Claude Haiku 5.5, wsadowo | Prosty tekst z gotowych liczb; najtańszy model wystarcza |
| F2 | Moderacja grup nastolatków: nękanie, dane osobowe, prośby o spotkanie, porady dawkowania od rówieśników | grupy nastolatków | Claude Haiku 5.5 | Klasyfikacja w czasie rzeczywistym, krótka odpowiedź, wynik w formacie JSON |
| F3 | Asystent EBM dla zespołu: odpowiedzi tylko z zamkniętej bazy wytycznych, z cytatem i poziomem dowodu; odmowa, gdy w bazie nie ma odpowiedzi | zespół | Claude Opus 5.5 (domyślnie) albo Claude Sonnet 5.5 (taniej) | Wymaga dokładnego czytania długich dokumentów i cytowań |
| F4 | Szacunek węglowodanów ze zdjęcia posiłku: wynik w WW do potwierdzenia przez użytkownika, z widocznym zakresem niepewności | rodzina, nastolatek | Claude Sonnet 5.5 | Rozpoznawanie obrazu. To szacunek, który użytkownik poprawia, i nigdy nie trafia do obliczeń dawki |
| F5 | Uproszczenie wiadomości zespołu do poziomu dziecka (np. 10 lat), z zachowaniem treści | dziecko | Claude Haiku 5.5 | Krótki tekst, przepisanie bez nowych informacji |
| F6 | Wstępne sortowanie wiadomości do zespołu: pilne, rutynowe, administracyjne. Pilne zawsze trafia też do człowieka | zespół | Claude Haiku 5.5 | Klasyfikacja. Nie zastępuje przycisku alarmowego ani 112 |

Do decyzji: czy F4 w ogóle wchodzi do zakresu. Zła ocena węglowodanów może wpłynąć na decyzję o insulinie podjętą poza aplikacją. Proponuję zacząć od F1, F2 i F5, które nie dotykają leczenia.

### 4.3 Cennik użyty w szacunkach

Ceny z dokumentacji Claude API (stan z listopada 2026; przed decyzją sprawdzić na stronie cennika), w USD za milion tokenów:

| Model | Wejście | Wyjście | Odczyt z pamięci podręcznej | Okno |
|---|---|---|---|---|
| Claude Haiku 5.5 (`claude-haiku-5-5`) | 0,10 (do 100 tys. tokenów zapytania; powyżej 0,50) | 0,50 (powyżej: 2,50) | ok. 0,1 × wejście | 1 mln |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | 2,00 | 10,00 | 0,10 | 1 mln |
| Claude Opus 5.5 (`claude-opus-5-5`) | 4,00 | 20,00 | 0,20 | 1 mln |

Zasady naliczania, z których korzystają szacunki:
- **Zapis do pamięci podręcznej:** 1,25 × cena wejścia przy czasie życia 5 minut, 2 × przy 1 godzinie.
- **Batch API:** 50% taniej za wszystkie tokeny, łącznie z pamięcią podręczną.
- **Minimalny buforowany fragment** dla tych modeli: 512 tokenów.

### 4.4 Szacunek tokenów i kosztu

Założenia:
- 1000 fikcyjnych pacjentów;
- polski tekst liczony orientacyjnie;
- przed wdrożeniem trzeba zmierzyć liczbę tokenów przez `count_tokens` i pole `usage` w odpowiedziach.

„Stałe” to instrukcja i reguły w pamięci podręcznej. „Zmienne” to dane konkretnego zapytania.

| Funkcja | Wolumen / mies. | Stałe (cache) | Zmienne | Wyjście | Model | Koszt / mies. |
|---|---|---|---|---|---|---|
| F1 podsumowanie | 4330 (1000 × 4,33 tyg.) | 3000 | 1500 (metryki JSON) | 500 | Haiku 5.5, wsadowo | ok. 1 USD |
| F1 dla porównania | 4330 | 3000 | 1500 | 500 | Sonnet 5.5, wsadowo | ok. 18 USD |
| F2 moderacja | 30 000 wiadomości | 1500 | 300 (wiadomość i 3 poprzednie) | 20 | Haiku 5.5 | ok. 1,7 USD |
| F3 asystent EBM | 6000 pytań (20 osób × 10 dziennie × 30) | 50 000 (zbiór wytycznych) | 200 | 800 | Opus 5.5 | ok. 160 USD i ok. 70 USD za zapisy do cache |
| F3 dla porównania | 6000 | 50 000 | 200 | 800 | Sonnet 5.5 | ok. 80 USD i ok. 35 USD za zapisy do cache |
| F4 zdjęcie posiłku | 18 000 (20% pacjentów × 3 posiłki × 30) | 800 | ok. 1600 (obraz) | 200 | Sonnet 5.5 | ok. 95 USD |
| F5 uproszczenie | 3000 | 1000 | 300 | 300 | Haiku 5.5 | poniżej 1 USD |

Przykład obliczenia F1 na Haiku 5.5, dla jednego podsumowania:
- dane zmienne: 1500 × 0,10/1 mln = 0,00015 USD;
- odczyt z cache: 3000 × 0,01/1 mln = 0,00003 USD;
- wyjście: 500 × 0,50/1 mln = 0,00025 USD;
- razem 0,00043 USD, a po zniżce wsadowej 0,000215 USD.

To daje ok. 0,93 USD miesięcznie.

W F3 pamięć podręczna 50 tysięcy tokenów wygasa po 5 minutach bez pytań. Przyjąłem 1 zapis na godzinę pracy, 8 godzin przez 22 dni:
- przy Sonnet 5.5 i czasie życia 1 godzina zapis kosztuje 50 000 × 4 USD/1 mln = 0,20 USD;
- 176 zapisów daje ok. 35 USD miesięcznie;
- przy Opus 5.5 dwa razy tyle.

### 4.5 Oszczędzanie i wydajność zapytań

Kolejność od tego, co nic nie kosztuje jakościowo:

1. **Pamięć podręczna promptu.**
   - Stała część zawsze na początku i bez zmian: instrukcja, reguły, wytyczne.
   - Zmienne dane na końcu, po znaczniku `cache_control`.
   - Żadnych dat ani identyfikatorów w części stałej.
   - Kontrola: pole `cache_read_input_tokens` musi rosnąć. Jeśli zostaje zerowe, coś unieważnia pamięć.
2. **Batch API** dla F1 i innych zadań, na które nikt nie czeka: 50% taniej.
3. **Krótkie wyjście.**
   - Format JSON przez `output_config.format` dla F2 i F6, z niewielkim limitem tokenów wyjścia.
   - Długość tekstu F1 określona w instrukcji.
4. **Dobór wysiłku** (`output_config.effort`).
   - `low` dla klasyfikacji i prostego tekstu.
   - Wyższy tylko tam, gdzie pomiar na próbce pokaże różnicę jakości (F3).
5. **Najmniejszy model, który przechodzi test jakości.**
   - Zanim zbudujemy kaskadę modeli, sprawdzić jeden model z niższym wysiłkiem.
   - Pamięć podręczna jest osobna dla każdego modelu.
6. **Liczby z kodu, nie z modelu.**
   - Metryki liczy `lib/`, model dostaje gotowy JSON: mniej tokenów i brak błędów rachunkowych.
7. **Zbiór testów jakości** przed wyborem modelu i przy każdej zmianie promptu:
   - fikcyjne przypadki z oczekiwanym zachowaniem, np. „odmów dawki”, „cytuj źródło”, „zablokuj numer telefonu”;
   - koszt mierzony na zakończone zadanie, nie na pojedyncze zapytanie.
8. **Odmowy i awarie.**
   - Sprawdzać `stop_reason`, także `refusal`.
   - Dla Opus 5.5 i Sonnet 5.5 włączyć zapasowy model po stronie serwera (`fallbacks`).
   - Gdy model nie odpowie, aplikacja działa dalej bez tej funkcji: alerty i kalkulatory nie zależą od modelu.

---

## 5. Technologia: React, Vue, TypeScript czy Python w PyCharm

Te opcje leżą na różnych poziomach:
- **React i Vue** to biblioteki interfejsu.
- **TypeScript** to język, którego używa się z każdą z nich.
- **Python** to język, zwykle po stronie serwera albo analizy danych.
- **PyCharm** to edytor, który nie wpływa na architekturę.

| Kryterium | React + TypeScript | Vue + TypeScript | Python (np. FastAPI) |
|---|---|---|---|
| PWA teraz, aplikacja mobilna potem na tym samym kodzie | **Najlepiej**: React Native współdzieli logikę i część komponentów | Dobrze na web; dla mobilnej trzeba innego narzędzia (np. Capacitor albo NativeScript), mniej wspólnego kodu | Nie dotyczy interfejsu |
| Zgodność z obecnym kodem (JavaScript, Cloudflare Worker, moduły `lib/*.mjs`) | Moduły `lib/` działają bez zmian, wystarczy dodać typy | Tak samo | Trzeba przepisać logikę albo utrzymywać dwa języki |
| Dostępność specjalistów i bibliotek (wykresy, dostępność, formularze) | Największa | Duża | Duża po stronie danych |
| Analiza statystyczna badania | Słabo | Słabo | **Najlepiej** (pandas, statsmodels, notatniki) |

Rekomendacja:
- **TypeScript od początku do końca.**
- **Interfejs:** React jako PWA, potem React Native, zgodnie z wyborem właściciela.
- **Serwer:** zostaje na Cloudflare Workers.
- **Python** tylko do analiz badawczych na eksporcie CSV i FHIR, poza aplikacją. Tam PyCharm jest dobrym wyborem.

Jak przejść bez przepisywania projektu od zera (zasada z `CLAUDE.md`):

1. **Typy bez kompilacji.** **Zrobione:** wszystkie `lib/*.mjs` mają typy w JSDoc, sprawdzane w trybie `strict` przez TypeScript 7.0.2 (`npm run typecheck`, osobne zadanie w CI). Kod dalej działa bez kompilacji i bez instalowania pakietów. Od 2026-12-08 także `worker/index.js` i `pwa/sw.js` (tryb `strict`, osobne `tsconfig.json`; w kodzie tylko komentarze z typami i rzutowania tam, gdzie poprawność wynika z innego pola, np. termin dyżuru istnieje zawsze, gdy istnieje faza dyżuru). Treść żądań z `JSON.parse` ma typ `Record<string, unknown>` (każde pole sprawdzane przed użyciem). Od 2026-12-08 także `client/app.js` w trybie `strict`, z typami odpowiedzi serwera wyprowadzonymi z `lib/` i `worker/env.d.ts`. Zostaje bez typu tylko to, co zna wyłącznie HTML: rodzaj elementu zwracanego przez `el()`.
2. **Osobny plik klienta.** **Zrobione:** skrypt strony jest w `client/app.js`. `client/build.mjs` zapisuje go do `lib/client-script.mjs`, a `worker/index.js` wstawia go do strony. Strona działa tak samo jak przed zmianą: różni się tylko komentarzami z typami i jawnym `String(...)` tam, gdzie przeglądarka i tak zamieniała liczbę na tekst. `tests/client.mjs` sprawdza, czy kopia jest aktualna i czy skrypt trafia w całości na stronę i do wersji hostowanej. Typy klienta są sprawdzane w trybie `strict` (zob. punkt 1).
3. **React od nowych ekranów.** Nowe ekrany (wiadomości, ZRM) budować już w React. Obecny ekran alertu przenieść na końcu, gdy testy pokrywają jego stany.
4. **Krok kompilacji (Vite).** Pojawi się dopiero w punkcie 3. To decyzja właściciela, bo dziś projekt nie ma żadnych zależności npm.

---

## 6. EBM: medycyna oparta na dowodach w aplikacji

Proponuję, żeby EBM było widoczne w trzech miejscach:

1. **Rejestr źródeł jako dane, nie tekst.**
   - Każdy próg, wzór i reguła ma identyfikator, źródło, datę sprawdzenia i stopień pewności.
   - Do tego poziom dowodu według źródła, np. ADA i ISPAD używają skali A, B, C, E.
   - Już dziś `lib/cgm-metrics.mjs` (`DEFINITIONS`) i `lib/diabetes-calc.mjs` (`SOURCES`) zapisują źródła.
   - **Zrobione:** wspólny plik `lib/evidence.mjs` z rodzajem źródła, pewnością odczytu (PT, S, M), datą sprawdzenia i terminem przeglądu oraz test `tests/evidence.mjs`, że żaden próg ani źródło w kodzie nie jest bez wpisu i że rejestr zgadza się z `docs/badania/wytyczne.md`.
   - Poziom dowodu według źródła (np. ADA A, B, C, E) wpisujemy tylko wtedy, gdy go widzieliśmy w źródle; dziś żaden wpis go nie ma, więc pole jest puste, a nie zgadywane.
2. **„Na czym to się opiera” w interfejsie.**
   - Pod każdym wynikiem: źródło i ograniczenia. Karta kalkulatorów już to pokazuje.
   - Dla zaleceń ogólnych (np. cel TIR > 70%) także poziom dowodu.
3. **Przegląd i wersjonowanie.**
   - ADA publikuje Standards of Care co roku w grudniu, ISPAD w cyklu kilkuletnim.
   - Przy każdej nowej wersji przegląd rejestru, zapis zmiany i wersja definicji w eksporcie badawczym (już jest `definitions.id`).

Asystent EBM (F3) korzysta z tego samego rejestru:
- odpowiada tylko z dokumentów w bazie, z funkcją cytowań (Citations), i podaje poziom dowodu;
- gdy w bazie nie ma odpowiedzi, mówi to wprost;
- nie odpowiada na pytania o dawkę dla konkretnej osoby.

Uwaga do F3: ceny i przykłady liczyłem dla zbioru około 50 tys. tokenów, czyli kilku rozdziałów wytycznych, nie całych dokumentów.

---

## 7. Systemy i reguły dla aplikacji nadzorującej cukrzycę

Do rejestru `docs/badania/wytyczne.md` dopisuję tylko to, co sprawdziłem w tej sesji. Reszta jest oznaczona jako **M**.

| Obszar | Reguła lub standard | Znaczenie dla GlukoCare | Pewność |
|---|---|---|---|
| Cele CGM | Konsensus TIR 2019, ISPAD 2022/2024 | Progi w `lib/cgm-metrics.mjs` | S (w rejestrze) |
| Standardy opieki | ADA Standards of Care 2026 (8.12.2025). Wydania 2027 nie znalazłem w wyszukiwaniu 2026-12-08; ADA ogłasza na luty 2027 konferencję o aktualizacji | Sprawdzić ponownie w grudniu | S |
| Poziomy hipoglikemii | Poziom 1 < 70 mg/dl, poziom 2 < 54 mg/dl, poziom 3 jako zdarzenie ciężkie (IHSG 2017, przyjęte przez ADA) | Alert demo działa na niskim odczycie; trzeci poziom to zdarzenie kliniczne, nie próg | M |
| Funkcja nerek | CKD-EPI 2021, przyłóżkowy Schwartz 2009, kategorie KDIGO | `lib/diabetes-calc.mjs` | S |
| Wzrastanie dzieci | WHO 2007, 5–19 lat | `lib/who-bmi.mjs` | PT (tabela i wyniki WHO) |
| Wymiana danych | HL7 FHIR CGM IG 1.0.0 | Eksport demo | S (w rejestrze) |
| Alarmy | IEC 60601-1-8: priorytety alarmów, eskalacja, potwierdzanie | Wzorzec projektowy dla stanów alertu i eskalacji. Formalną zgodność pomijamy razem z MDR | M |
| Oprogramowanie medyczne | IEC 62304 (cykl życia oprogramowania), ISO 14971 (ryzyko), MDR reguła 11 | Pominięte decyzją właściciela. Wrócą przed użyciem klinicznym | M |
| Ratownictwo w Polsce | Ustawa o Państwowym Ratownictwie Medycznym (2006); numery 112 i 999; dyspozytor medyczny decyduje o wysłaniu ZRM | Aplikacja nigdy nie zastępuje telefonu na 112. Symulacja ZRM pokazuje tylko, co aplikacja *mogłaby* przekazać dyspozytorowi | M |
| Dostępność | WCAG 2.2 AA | Kontrast, cele dotyku ≥ 44 px, czytniki ekranu; karta kalkulatorów ma pola 44 px | M |
| Ochrona dzieci w sieci | Projektowanie odpowiednie do wieku (np. brytyjski Age Appropriate Design Code jako wzorzec) | Domyślnie prywatnie, brak wyszukiwania obcych, moderacja, zgoda rodzica | M |

---

## 8. Wiadomości i ZRM: projekt etapów 2 i 3

### Wiadomości (etap 2, zrobione)

W demo moderację robią jawne reguły (`lib/chat.mjs`, `moderate`), bez modelu językowego:
- dane kontaktowe (telefon, e-mail, link, adres) są blokowane i nie wychodzą;
- porady o leczeniu, propozycje spotkań, możliwe nękanie i sygnały złego nastroju czekają na decyzję moderatora z zespołu.

Model (F2) można później dodać przed regułami, nigdy zamiast nich. Rodzice widzą w kanale „Pacjent i zespół” i w grupie tylko liczbę wiadomości, nie treść; to ustawienie domyślne do decyzji (rozdział 9, punkt 6).

Kanały i kto może pisać:

| Kanał | Uczestnicy | Moderacja |
|---|---|---|
| Rodzina–rodzina | członkowie jednej rodziny (np. rodzic A, rodzic B, dziadkowie) | brak |
| Rodzina–zespół | rodzina i zespół diabetologiczny | zespół widzi całość; odpowiedź nie jest gwarantowana w czasie, a interfejs to mówi |
| Pacjent–zespół | pacjent (nastolatek) i zespół | rodzic widzi, że rozmowa istnieje; treść tylko za zgodą (do decyzji) |
| Grupa nastolatków | pacjenci 13–17 lat | tylko za zgodą rodzica; ocena przed wysłaniem (F2 albo reguły); bez zdjęć, numerów telefonów, adresów i linków; moderator-człowiek |

Zasady:
- **Wiadomość to nie alarm.** Pilne sprawy idą przyciskiem alertu albo pod 112, a każdy kanał to przypomina.
- **Osobne stany:** wysłana, dostarczona i przeczytana. „Przeczytana” nie oznacza „zajęto się sprawą”.
- **Dane w demo:** fikcyjne osoby, bez prawdziwych powiadomień push.

### ZRM i placówki (etap 3)

- **Kiedy powstaje:** kolejny krok eskalacji po dyżurze, i tylko gdy dyżur zapisze „brak kontaktu”.
- **Co pokazuje symulacja:**
  - „przygotowano zgłoszenie (symulacja)”;
  - co zawierałoby zgłoszenie: fikcyjne dane, ostatni odczyt i jego wiek, kto i kiedy próbował kontaktu;
  - jasny komunikat, że nic nie zostało wysłane.
- **Stany zgłoszenia:** przygotowane, przekazane (symulacja), przyjęte przez dyspozytora (symulacja), brak potwierdzenia. Brak potwierdzenia zostawia sprawę otwartą.
- **Najbliższa stacja ZRM i przychodnia:**
  - fikcyjna mapa z fikcyjnymi punktami;
  - fikcyjna pozycja pacjenta wybierana przez użytkownika, bez GPS;
  - odległość w linii prostej z dopiskiem, że to nie czas dojazdu;
  - dyspozytor i tak sam wybiera zespół.
- **Jak to wdrożono:**
  - mapa to fikcyjna siatka 10 × 10 km, więc odległość liczymy na płaszczyźnie (Pitagoras), a nie wzorem haversine. Haversine będzie potrzebny dopiero przy prawdziwych współrzędnych;
  - kroki zgłoszenia wykonuje tylko widok dyżuru (D); pacjentka, A i B widzą stan bez przycisków;
  - „przyjął” od dyspozytora gra w demo dyżur. Po 15 s bez odpowiedzi (`ZRM_WINDOW`, parametr demo) zapisuje się „brak potwierdzenia”, a spóźnione „przyjął” jest odrzucane;
  - zgłoszenie jest związane z przebiegiem symulacji; nowy przebieg zaczyna bez niego;
  - godziny otwarcia przychodni liczone w czasie polskim; święta nie są uwzględnione.

---

## 9. Otwarte decyzje właściciela

1. Siatki centylowe: WHO 2007 (wdrożone) czy polskie siatki OLAF (wymagają licencji i tabel źródłowych).
2. Czy F4 (węglowodany ze zdjęcia) wchodzi do zakresu.
3. Model dla F3: Opus 5.5 (domyślnie, dokładniej) czy Sonnet 5.5 (około połowy kosztu). Decyzja po teście jakości na fikcyjnych pytaniach.
4. React i krok kompilacji (rozdział 5, punkt 3). Zdecydowano 2026-12-08: TypeScript teraz tylko jako narzędzie do sprawdzania typów; React osobną decyzją.
5. Kto moderuje grupy nastolatków i w jakich godzinach. Poza tymi godzinami grupa jest tylko do odczytu.
6. Czy rodzic widzi treść rozmowy nastolatka z zespołem.
