# GlukoCare • Symulator CGM

**Instrukcja obsługi i wdrożenia dla osób nietechnicznych: [docs/instrukcja-obslugi.md](docs/instrukcja-obslugi.md).** Do pokazu nie jest potrzebny klucz OpenAI ani żaden inny klucz do modeli językowych.

Kod demonstracyjnego prototypu GlukoCare, wersja z 5 grudnia 2026:
- fikcyjny strumień CGM, płynny trend, nieaktualne odczyty i eksport demonstracyjny FHIR;
- widoki pacjenta, A, B i fikcyjnego dyżuru; tryb ręczny i scenariusze do pokazu;
- rozdzielone dostarczenie, przejęcie, próba kontaktu oraz wynik;
- testy automatyczne i migracje SQLite.

### Strona startowa i pulpity (nowy wygląd)
- **Strona startowa** (`/start`): przelot kamery 3D przez czytnik CGM i dwa monitory LCD (poradnia, SOR), sterowany przewijaniem (Three.js i GSAP, dołączone do strony, bez zewnętrznych skryptów). Wszystkie trzy ekrany rysuje jeden stan sprawy w tej samej klatce. Dalej zegar „Każda minuta się liczy”, droga sprawy, role i wyniki modelu z zastrzeżeniami.
- **Zapytaj AI** (na pulpitach poradni, SOR i ZRM w `/pulpit`): przycisk otwiera pomoc w miejscu, obok pracy, z pytaniem tej roli i polem na własne pytanie. Odpowiedzi z gotowych reguł (`lib/assistant.mjs`), bez modelu i klucza; najpierw zabezpieczenia (nagły stan: 112, pytanie o dawkę: odmowa, prośba o wysłanie: nic nie jest wysyłane). Strona startowa, menu i aplikacja na telefonie nie mają komunikatora; stary adres `/komunikator?pytanie=…` otwiera pulpit poradni z odpowiedzią na to pytanie.
- **Glukagon jak AED** (na `/start`): program miejski na planie Gdańska (10, 30 albo 60 zestawów, wyliczone z `lib/gdansk.mjs` przez `scripts/build-landing-city.mjs` do `lib/landing-city.mjs`), jak dołączyć (szkoła, apteka, miasto, mieszkańcy) i zastrzeżenie prawne.

  ![Strona startowa 3D](docs/media/start-3d.gif)
- **Pulpity ról** (`/pulpit`, `?rola=centrum|poradnia|sor|zrm|pacjent`, `?start=1` odtwarza sprawę, `?tempo=krok` czeka na „Dalej” po każdym kroku; Centrum zaczyna od siedmiu stacji sprawy ze szkoły): każda rola widzi tę samą sprawę przez własny widok serwera. Poradnia i SOR na monitorach LCD, ZRM z nocną mapą schematu dzielnicy (bez GPS), pacjent z czytnikiem, szkoła jako droga sprawy przez placówki. Dane fikcyjne: „Osoba, 12 lat”.

  ![Pulpity: poradnia, SOR, ZRM, pacjent, szkoła](docs/media/pulpity.gif)

  | Centrum | Poradnia | SOR |
  |---|---|---|
  | ![Centrum](docs/media/pulpit-centrum.jpg) | ![Poradnia](docs/media/pulpit-poradnia.jpg) | ![SOR](docs/media/pulpit-sor.jpg) |
  | **ZRM** | **Pacjent** | **Szkoła** |
  | ![ZRM](docs/media/pulpit-zrm.jpg) | ![Pacjent](docs/media/pulpit-pacjent.jpg) | ![Szkoła](docs/media/pulpit-szkola.jpg) |

- **Logowanie (makieta)** (`/logowanie`, na Pages `logowanie.html`, link „Zaloguj” w górnym pasku): sześć poziomów dostępu: przychodnia (POZ), SOR, poradnia diabetologiczna, ZRM, pacjent (czujnik CGM, telefon, opaska) i opiekunowie (A, B i dyżur demo, na telefonie). Po wyborze osoby albo urządzenia każda rola trafia do swojego, już istniejącego widoku (pulpit, widok techniczny albo aplikacja na telefon), a karta mówi, co ta rola widzi, a czego nie. Nie ma kont ani haseł, strona niczego nie wysyła ani nie zapisuje; prawdziwe logowanie (np. Cloudflare Access) to osobny krok wdrożenia. Opaska nie używa rzeczywistego GPS: miejsce jest tylko punktem na fikcyjnym schemacie, a osobnego widoku opaski jeszcze nie ma. `?poziom=sor` otwiera od razu dany poziom. Na laptopie logowanie jest w makiecie telefonu, na telefonie strona jest ekranem.

  ![Logowanie z poziomami ról](docs/media/logowanie.jpg)

Każda strona ma ten sam górny pasek (`lib/site-nav.mjs`): Start, Pokaz, Aplikacja rodziny i „Menu” w czterech grupach: Ekrany produktu (Pulpity i integracje, Pulpit poradni, Pulpit SOR, Tablet ZRM), Glukagon w mieście, Wiedza (Ścieżka postępowania, Koncept alarmu) i Dla zespołu (Integracja poradnia ⇄ SOR, Tryb prezentera, Eksport do badania). Zrzuty poniżej, w opisie strony `/przychodnia-sor`, to **widok techniczny** (Menu → Integracja poradnia ⇄ SOR): ten sam serwer i ta sama sprawa, bez grafiki pulpitów.

### Co można pokazać
- **Tryb pokazu** (widok pacjenta): gotowe scenariusze odtwarzane jednym kliknięciem, w tym „Eskalacja do dyżuru” — A i B nie nawiązują kontaktu, dyżur demo przejmuje sprawę, zapisuje próbę i potwierdza kontakt (co nie jest potwierdzeniem udzielenia pomocy) — oraz „Dyżur bez kontaktu”, po którym sprawa zostaje otwarta i dyżur może przygotować symulowane zgłoszenie do ZRM.
- **Tryb ręczny**: „Uruchom symulację” i reagowanie z widoków A, B oraz dyżuru demo.
- **Utrata sensora w trybie ręcznym**: w widoku pacjenta, przed alertem, przycisk „Symuluj utratę sensora”. Trend się zatrzymuje, po 2 s bez próbek odczyt jest oznaczany jako nieaktualny i nie powstaje z niego alert.
- **Wszystkie role na jednym ekranie** (`/razem`, w menu „Więcej” górnego paska): pacjent, opiekun A, opiekun B i dyżur demo obok siebie, na tej samej symulacji. Każda kolumna to zwykła strona widoku w ramce (`?osadzony=1`, bez nagłówka, zakładek, kalkulatorów i rejestru źródeł), więc pokazuje dokładnie to, co dana osoba widzi na telefonie. Scenariusz uruchamia się w kolumnie „Pacjent”. Od 1280 px są cztery kolumny, węższy ekran ma dwie. Widoku badacza tu nie ma, bo nie widzi on odczytów. Strona nie ma własnego skryptu, a ramki mogą pochodzić tylko z tego samego adresu (`frame-src 'self'`).
- **Pokaz: jedna sprawa, trzy urządzenia** (`/makieta`, na Pages `makieta.html`, w pasku „Pokaz”, przycisk „Zacznij pokaz” na Starcie): jedna sprawa z pulpitów na trzech narysowanych urządzeniach obok siebie, na laptopie bez przewijania. Telefon pokazuje ekran Oli z Aplikacji rodziny albo, po przełączniku „Ola / Rodzic”, ekran rodzica; laptop to pulpit poradni diabetologicznej; tablet to pulpit zespołu ZRM, a po przyjęciu na SOR sam przechodzi na pulpit SOR. Nad urządzeniami tylko wybór sytuacji, „▶ Zacznij pokaz” i pasek „Teraz”; pod nimi linki „Co dzieje się w systemie”: Pulpity i integracje (`/pulpit?start=1`: siedem stacji, poradnia ⇄ SOR, liczniki), Sfera (`/sfera`) i Ścieżka (`/sciezka`). Spóźniona odpowiedź serwera nie cofa telefonu rodzica do wcześniejszego kroku, a brak serwera jest opisany jako brak serwera, z ostatnim odczytem. Testy: `tests/mockup.mjs`, `tests/mockup-browser.mjs`.
- **Sfera AI** (`/sfera`, na Pages `sfera.html`, w menu jako „Koncept alarmu”): makieta telefonu pacjenta z pastelową sferą, która czyta tę samą symulację co aplikacja i pulpity (`GET /api/state`, widok pacjenta). Gdy nic nie wymaga reakcji, strona jest spokojna i jasna. Gdy serwer zapisze alert, sfera ożywa (puls, fale), a cała strona przechodzi na kontrastową paletę alarmu: czerń, czerwień, biel. Przejęcie alertu nie wycisza alarmu, bo to jeszcze nie kontakt. Jasna paleta wraca dopiero po potwierdzonym kontakcie, z dopiskiem, że kontakt nie jest potwierdzeniem udzielenia pomocy. Utrata danych z sensora ma osobną, bursztynową paletę i opis „stary odczyt”. Brak połączenia z serwerem (przycisk „Symuluj brak serwera”) nie uspokaja kolorów: zostaje ostatni znany stan, wyszarzony i opisany jako stary. Odpowiedź serwera, która dotrze później niż nowsza, jest pomijana, więc nie przywraca poprzedniego właściciela ani spokojnej palety. „AI” to nazwa wyglądu: kolor wynika z reguł stanu w `lib/sphere.mjs` (test `tests/sphere.mjs`), nie z modelu. Animacja wyłącza się przy „ogranicz ruch”.

  ![Sfera AI: spokój, alarm, kontakt potwierdzony, brak danych z sensora, brak serwera](docs/media/sfera-stany.jpg)

- **Brak serwera na jednym urządzeniu**: w widokach pacjenta, opiekunów i dyżuru, gdy symulacja trwa, przycisk „Symuluj brak serwera (8 s)”. Na tym jednym urządzeniu odczyty, akcje, wiadomości i ZRM przestają docierać tak, jak przy braku sieci; serwer i pozostałe widoki działają dalej. Ostatni odczyt zostaje, ale jest opisany jako „Ostatni odczyt z serwera (może być nieaktualny)” z godziną ostatniej odpowiedzi serwera i dopiskiem, że to brak połączenia, a nie utrata danych z sensora. Przyciski akcji i odliczanie są wyłączone, a odpowiedź, która dotrze w trakcie przerwy, nie jest pokazywana. Po przerwie (albo po „Przywróć połączenie z serwerem”) strona pokazuje to, co serwer ustalił w międzyczasie, np. że alert przeszedł do B. Kalkulatory nie biorą udziału w tej symulacji, bo bez serwera i tak liczą na urządzeniu. 8 s to parametr pokazu. Na stronie `/razem` przerwa dotyczy tylko kolumny, w której ją włączono.
- **Przebieg sprawy** (karta pod alertem w widokach pacjenta, opiekunów i dyżuru, `GET /api/demo/report`, `lib/case-report.mjs`): na żądanie, bez odpytywania co chwilę, lista kroków z godzinami i status. Każdy krok jest osobnym wierszem: zapis alertu, przyjęcie przez kanał (to nie odbiór), błąd dostawy, przekazanie, przejęcie, brak kontaktu, brak wyniku w terminie, wynik dyżuru (także „po terminie”). Bez potwierdzonego kontaktu status brzmi „Sprawa otwarta: …”, a potwierdzony kontakt zawsze ma dopisek, że nie jest potwierdzeniem udzielenia pomocy. Przycisk „Drukuj albo zapisz jako PDF” drukuje tylko tę kartę. Nowa symulacja chowa poprzedni przebieg. Widok badacza nie ma tej karty (403).
- **Przychodnia ⇄ SOR: dwa systemy, jeden cel** (`/przychodnia-sor`, link pod zakładkami): fikcyjna poradnia diabetologiczna i fikcyjny SOR pracują nad jedną sprawą fikcyjnego pacjenta (ciężka hipoglikemia albo kwasica ketonowa). Każda kolumna to osobny system: pyta serwer sam, z własnym widokiem (`K` przychodnia, `E` SOR), i widzi tylko swoje dane oraz to, co do niego dotarło. Środek strony to łącze między systemami: każda kropka to prawdziwa wiadomość sprawy, narysowana tam, gdzie stawia ją zegar (wysłana → dostarczona, albo zatrzymana na czerwono po awarii łącza). „Odtwórz cały przebieg” naciska te same przyciski co człowiek, przez to samo API. `?system=przychodnia` i `?system=sor` pokazują jeden system, na dwa urządzenia.
  - Przebieg: SOR przyjmuje pacjenta i przejmuje prowadzenie → system przychodni sam odsyła kartę przekazania (raport CGM 14 dni i sygnały dla triażu) → triaż z danymi przychodni albo, gdy karta nie doszła, bez nich (zapisane) → wyniki badań porównane z kryteriami wytycznych → wypis i karta informacyjna → przychodnia odczytuje kartę i dopiero własnym krokiem przejmuje prowadzenie → plan opieki przeliczony (wersja 2, nowe zalecenia oznaczone) → kontakt z rodziną, wizyta kontrolna, zamknięcie pętli.
  - Wysłanie ≠ dostarczenie ≠ odczyt ≠ przejęcie; brak kontaktu zostawia sprawę otwartą, a kontakt nie jest dowodem udzielenia pomocy. Krok wysłany na starszej wersji sprawy dostaje 409, więc spóźnione kliknięcie nie cofnie prowadzenia. Awaria łącza: wiadomość po czasie oczekiwania jest „nie dostarczona”, przywrócenie łącza jej nie dostarcza, trzeba wysłać ponownie. Czasy (1,8 s dostarczenie, 5 s oczekiwanie) to parametry pokazu.
  - **Ilustracja „Jak to działa”** na górze strony: narysowany czujnik na ramieniu, telefon, system przychodni i ikony SOR, przychodni, sieci opieki, ZRM, domu i wolontariuszy. Połączenia płyną i zapalają się według stanu bieżącej sprawy; pod ilustracją jest działający system.

  - **Narrator „co się teraz dzieje” i tempo „dwa w jednym”**: przyklejony pasek nad ilustracją mówi prostym językiem, który z 9 kroków trwa (czujnik → rozpoznanie → SOR → triaż → ocena → wypis → przejęcie przez przychodnię → sieć opieki → zamknięcie), a ilustracja obrysowuje bieżące miejsce („TERAZ”). *Czas rzeczywisty* pokazuje zegar sprawy i zmierzone w przeglądarce czasy odpowiedzi serwera i zapisu kroku (ms); 1,8 s przesyłki między systemami jest nazwane wprost parametrem pokazu. *Krok po kroku* (`?tempo=krok`): autopilot przed każdym krokiem pisze, co zrobi, obrysowuje przycisk albo formularz i czeka na „Dalej”; po kliknięciu czyta stan ponownie i wysyła krok tylko, jeśli nadal pasuje.
  - **Wpisy ręczne w systemie przychodni** (widok `K`): glikemia z glukometru (kategoria według progów `lib/cgm-metrics.mjs`; pomiar sprzed ponad 15 minut, parametr pokazu, oznaczony jako stary odczyt), rozpoznanie do sprawdzenia (hipoglikemia: poziomy ATTD/ISPAD, poziom 3 to zdarzenie wymagające pomocy; kwasica: kryteria i postać ISPAD 2022 z `lib/ebm.mjs`), posiłek w WW i WBT (`mealExchanges` z `lib/diabetes-calc.mjs`, gotowe posiłki z wartościami przykładowymi). Każdy wynik ma źródło. Żaden wpis nie daje dawki insuliny. Wartości widzi tylko przychodnia; wspólny przebieg mówi tylko, że wpis powstał. Autopilot potwierdza alarm glukometrem i po powrocie do domu wpisuje obiad.

  ![Krok po kroku z objaśnieniem (widok techniczny)](docs/media/krok-po-kroku.png)
  ![Wpisy ręczne (widok techniczny)](docs/media/wpisy.png)
  - **Czujnik → system → rozpoznanie** (początek każdej sprawy): fikcyjny czujnik CGM wysyła odczyt co 5 minut (w pokazie co 0,7 s) przez telefon pacjenta do systemu przychodni. System rozpoznaje kategorię według progów z `lib/cgm-metrics.mjs` (ATTD 2019 / ISPAD 2022): hipoglikemia poziomu 1 (<70) i 2 (<54), powyżej zakresu (>180) i bardzo wysoka (>250, „sprawdź ketony”). Poziomu 3 i kwasicy czujnik nie rozpoznaje; mówi to wprost. Rozpoznanie powstaje tylko ze świeżego odczytu; „Symuluj utratę sygnału czujnika” zostawia ostatni odczyt, który po chwili jest oznaczony jako nieaktualny, a przerwa nie jest dopisywana. To nie jest awaria serwera. Surowe odczyty dostaje tylko system przychodni; SOR, sieć opieki i wolontariusz ich nie widzą.
  - **Mapa dzielnicy** (`lib/district.mjs`): schemat wzorowany na Gdańsku-Wrzeszczu (aleja, linia SKM, park) z fikcyjnymi placówkami: dom, szkoła, poradnia, SOR, stacja ZRM, punkty POZ, zespoły, wolontariusze, nadzór. Na mapie płyną odczyty czujnika do poradni, jedzie karetka (decyzja dyspozytora, poza systemem) albo rodzice, krążą wiadomości poradnia ⇄ SOR i zadania sieci opieki. Bez GPS i prawdziwych adresów.

  ![Mapa dzielnicy na pulpicie ZRM](docs/media/pulpit-zrm.jpg)
  - **Sieć opieki przychodni**: po przejęciu wypisu przychodnia wysyła zadania: wizyta kontrolna do najbliższego otwartego punktu POZ fikcyjnego miasta (te same punkty i godziny co mapa ZRM w `lib/zrm.mjs`), ćwiczenie dla zespołu przeszkolonych opiekunów (po ciężkiej hipoglikemii: glukagon w szkole; po DKA: dni choroby i ketony) i wsparcie organizacyjne dla wolontariusza. Zadanie ma osobne stany: wysłane, dostarczone, przyjęte, wykonane albo odrzucone. Gdy nikt go nie przyjmie w czasie (7 s, parametr pokazu), czeka na nadzór; tylko nadzór przekazuje je dalej, a spóźniona odpowiedź poprzedniego wykonawcy jest odrzucana. Wolontariusz nie dostaje danych medycznych ani informacji o SOR. Pętlę zamyka przychodnia po kontakcie z rodziną i po potwierdzeniu nadzoru. Każda rola ma swój widok (`?system=punkt`, `zespol`, `wolontariusz`, `nadzor`). Mapa powiązań pokazuje poradnię w środku, w pierwszym kręgu nadzór i zespoły opiekunów, w drugim punkty POZ i wolontariuszy; filtr „tylko aktywne” przygasza uczestników bez zadania, a „Historia połączeń” odtwarza mapę z wybranej chwili na podstawie zapisanych czasów zadań (podgląd, przyciski działają na stanie bieżącym).

  ![Mapa powiązań sieci opieki (widok techniczny)](docs/media/siec-opieki.png)
  - **EBM** (`lib/ebm.mjs`): rekomendacje z raportu CGM względem celów ISPAD 2022, sygnały dla triażu, klasyfikacja DKA według kryteriów ISPAD 2022 (pełny tekst, stopień C przy kryteriach) i poziomów hipoglikemii, zalecenia po epizodzie. Każda pozycja ma rozwijane źródło z rejestru (`lib/evidence.mjs`): cytowanie, DOI, rodzaj dowodu, stopień (tylko gdy widziany w źródle) i pewność odczytu. Bez dawek, płynów, zleceń i kategorii triażu; decyzja należy do człowieka.

- **Pętla bezpieczeństwa** (`lib/safety-loop.mjs`, `POST /api/safety-confirm`): gdy sprawa zostaje otwarta i nikt nad nią nie pracuje (dyżur bez kontaktu, bez przejęcia albo bez wyniku), co 15 s demo kolejna runda ponawia powiadomienie: opiekun A, opiekun B i dyżur, od 2. rundy także fikcyjny nadzór dyżuru. Pętla trwa, aż A, B albo dyżur zapisze kontakt; sama nigdy nie zamyka sprawy, a kontakt nie jest dowodem udzielenia pomocy. Eskalacja i rundy są liczone na serwerze z zapisanych czasów, od chwili zapisania alertu, więc biegną także przy zamkniętych kartach. Nic nie jest wysyłane (bez SMS, push i zgłoszeń do służb): runda to wpis w stanie i w przebiegu sprawy.
- **Podsumowanie sprawy dla SOR** (karta na pulpicie SOR, `POST /api/loop/summary`, tylko widok `E`, `lib/sor-summary.mjs`): na przycisk, bez odpytywania, krótka karta przekazania z przebiegu sprawy: glikemia przy rozpoznaniu i trend przed nim (tylko z karty przekazania poradni; zanim dotrze, SOR nie ma danych z czujnika i tekst to mówi), czasy kroków, kto prowadzi, transport, kontakt z rodziną (który nie jest dowodem udzielenia pomocy). Podanie glukagonu lub glukozy nie jest zapisywane w symulacji, więc tekst mówi „brak wpisu”. Bez klucza serwer składa szablon z tych samych zapisów (tak jest na GitHub Pages). Z sekretem `OPENAI_API_KEY` albo `ANTHROPIC_API_KEY` w Workerze tekst pisze model AI i jest oznaczony „wygenerowane przez AI, do weryfikacji przez lekarza”; tekst z potocznym słowem zamiast „glikemia”, dawką, zleceniem albo bez „Osoba, N lat” jest odrzucany i zastępowany szablonem. Zawsze z dopiskiem „Dane fikcyjne”. Ustawienie klucza: `docs/cloudflare.md`.
- **Wynik dyżuru po terminie**: po zapisanej próbie kontaktu dyżur może podać wynik także po upływie czasu; taki wynik jest zawsze oznaczony „po terminie”, a w historii zostaje wiersz o braku wyniku w terminie.

Czasy w demo (np. 10 s na reakcję A, 20 s na krok dyżuru) są wyłącznie parametrami pokazu, nie zasadami klinicznymi.

## Uruchomienie lokalne
Sklonuj repozytorium i otwórz jego folder w terminalu. Do dalszej pracy w Claude Code otwórz ten sam folder. Do uruchomienia demo potrzeba Node.js 24 lub nowszego, bez instalowania pakietów projektu.

```sh
node tests/smoke.mjs
node local.mjs
```

Otwórz http://127.0.0.1:8787. Role można przełączać w kartach tej samej przeglądarki. Serwer wyłącznie lokalny, bez kluczy, kont i dostępu z innych urządzeń. Baza jest w pamięci, więc zatrzymanie procesu usuwa stan demo. Nie wystawiaj lokalnego adaptera do sieci: podstawia on jeden testowy identyfikator tylko po to, aby nie potrzebować logowania w tym pakiecie.

## Aplikacja do zainstalowania (PWA)
Strona serwowana przez worker albo `local.mjs` może być zainstalowana na telefonie i komputerze (Chrome, Edge, Android: przycisk „Zainstaluj” w karcie „Dodaj do ekranu początkowego”; iPhone: Safari → Udostępnij → „Do ekranu początkowego”).
- **Bez połączenia** otwiera się ostatnio zapisana strona, a **kalkulatory liczą na urządzeniu** tym samym kodem co serwer. Wynik ma dopisek „Policzone na tym urządzeniu, bez połączenia z serwerem”.
- **Odczyty, alerty, wiadomości i ZRM nigdy nie są brane z pamięci podręcznej.** Bez sieci aplikacja pokazuje „Brak łączności”, a nie stare dane, które wyglądałyby na aktualne. Zapisywana jest tylko sama strona, bez danych.
- Service worker powstaje z `pwa/sw.js` i modułów kalkulatorów. Po zmianie w `pwa/sw.js`, `lib/diabetes-calc.mjs`, `lib/who-bmi.mjs` albo `lib/evidence.mjs` uruchom `node pwa/build.mjs`; `tests/pwa.mjs` nie przejdzie z nieaktualnym `lib/sw-source.mjs`.
- Wersja hostowana w Claude działa w ramce artefaktu, więc nie ma manifestu ani service workera.
- Nie ma powiadomień push: demo z założenia niczego nie wysyła.

## Wersja hostowana w Claude
`node hosted/build.mjs` buduje do `hosted/dist/` wersję demo dla GitHub Pages: `index.html` to strona startowa, `telefon.html` aplikacja telefonu, `start.html` i `jak-to-dziala.html` przekierowują ze starych adresów. Jako artefakt Claude publikuje się `telefon.html` (jako stronę główną) i `worker.js`. To ten sam `worker/index.js`, uruchomiony w przeglądarce:
- zapytania SQL obsługuje `hosted/minisql.js`, mały silnik z dokładnie tym podzbiorem SQL, którego używa worker; nieobsługiwane zapytanie kończy się błędem;
- w Claude stan demo jest zapisywany prywatnie dla zalogowanej osoby (`data/users/<id>/glukocare` w bazie artefaktu), więc widoki na jej innych urządzeniach widzą tę samą symulację; bez bazy Claude (np. na GitHub Pages) stan jest w pamięci przeglądarki, więc widzą go karty tej samej przeglądarki, ale nie inne urządzenia; strona zawsze mówi, który tryb działa;
- strona wszystkich ról naraz to `razem.html` obok `telefon.html`; jej ramki wskazują widok przez `#` i dzielą stan przez pamięć przeglądarki, tak jak karty. Działa na GitHub Pages; w artefakcie Claude (jeden adres) link jest ukrywany;
- widoki przełącza się przez `#pacjent`, `#opiekun`, `#rezerwowy`, `#dyzur`, `#badacz`; pseudonim i dziennik eksportów są zapisywane razem ze stanem demo; podgląd FHIR otwiera się w okienku.

Ta sama strona może być opublikowana na GitHub Pages przez `.github/workflows/pages.yml`, ale tylko ręcznie (Actions → GitHub Pages → Run workflow) i dopiero gdy przejdą testy. Scalenie do `main` niczego nie publikuje: publikacja jest osobną decyzją właściciela. Pages jest publiczne: każdy z adresem widzi demo (wyłącznie fikcyjne dane).

`node tests/hosted.mjs` porównuje silnik z prawdziwym SQLite i uruchamia na nim cały zestaw `tests/smoke.mjs`. Zapis na koncie działa w trybie „ostatni zapis wygrywa”: dwie osoby klikające na dwóch urządzeniach w tej samej chwili nie mają tu takiej gwarancji jak atomowe zapytania w D1.

## Agent do rozwoju wersji badawczej
`.claude/agents/glukocare-badania.md` to agent Claude Code, który pomaga rozwijać GlukoCare w stronę aplikacji do badań w klinice diabetologii dziecięcej. W Claude Code w tym folderze poproś np. „użyj agenta glukocare-badania, żeby zaplanował moduł metryk CGM”. Agent:
- czyta `CLAUDE.md` i pliki w `docs/badania/`: rejestr źródeł z datami (`wytyczne.md`), źródła danych do trenowania algorytmów (`dane-treningowe.md`), bramki przed użyciem prawdziwych danych (`bramki.md`) i propozycję stosu technologicznego (`stack.md`);
- przed funkcją opartą na wytycznych sprawdza w sieci, czy źródło jest aktualne, i aktualizuje rejestr;
- dodaje test przed zmianą i w podsumowaniu oddziela to, co sprawdzone, od tego, czego nie sprawdzono;
- zatrzymuje się na bramkach (komisja bioetyczna, DPIA, status wyrobu medycznego) zamiast je obchodzić.

### Metryki CGM do badań
`lib/cgm-metrics.mjs` liczy z odczytów CGM: odsetek odczytów w zakresach (<54, 54–69, 70–180 i 70–140, 181–250, >250 mg/dl albo odpowiednie progi w mmol/l), średnią, SD, CV, GMI, aktywność sensora oraz to, czy danych jest wystarczająco (14 dni, ≥70%). Definicje są wersjonowane i mają źródła (`docs/badania/wytyczne.md`). Moduł podaje liczby, nie ocenia leczenia konkretnego dziecka. Testy: `node tests/metrics.mjs`, tylko dane syntetyczne. W demo pod wykresem widać podsumowanie z odczytów symulatora. Ponieważ pokaz trwa kilka sekund, zawsze jest ono oznaczone jako „za mało danych do oceny” i nie pokazuje CV ani GMI. Utrata sensora obniża „aktywność sensora”, zamiast znikać z wyników.

„Podgląd danych FHIR demo” używa profili HL7 FHIR CGM IG 1.0.0: zawiera fikcyjnego pacjenta bez identyfikatorów, odczyty oraz panel podsumowania z sześcioma metrykami, a każdy zasób jest oznaczony jako syntetyczny. To pakiet `collection` do podglądu. Nie jest to transakcja `$submit-cgm-bundle` i nie przeszedł walidatora HL7.

### Eksport do badania (widok „Badacz”)
Zakładka „Badacz” (`?widok=badacz`, w wersji hostowanej `#badacz`) pozwala pobrać podsumowanie bieżącej symulacji jako CSV albo FHIR (profile HL7 CGM IG):
- przy pierwszym eksporcie konto dostaje losowy pseudonim `GC-XXXX-XXXX`, który nie zmienia się przy ponownym uruchomieniu symulacji;
- eksport zawiera tylko metryki podsumowania pod pseudonimem: bez imienia, identyfikatora konta, identyfikatora symulacji i surowych odczytów; identyfikatory zasobów FHIR są nowe przy każdym eksporcie;
- każdy eksport trafia do dziennika dostępu widocznego w tej zakładce; wpisów nie da się zmienić ani usunąć przez API, a równoczesne eksporty nie gubią wpisów.

W tej samej zakładce jest **zestaw syntetyczny: 14 dni, 4 fikcyjne osoby** (`lib/synthetic-cgm.mjs`). Krzywe są generowane programowo z ustalonym ziarnem, więc zawsze dają te same liczby. Nie pochodzą od prawdziwych osób i nie modelują fizjologii. Zestaw pokazuje metryki na pełnym okresie: trzy przypadki z wystarczającymi danymi (przebieg umiarkowany, częste niskie w nocy, wysokie po posiłkach) i jeden z przerwami w noszeniu sensora (aktywność 62%, czyli „za mało danych do oceny”). Można go wyeksportować jako jeden plik CSV; eksport trafia do dziennika. Każda osoba ma wykres AGP (dobowy profil glikemii z 14 dni): pasma 5.–95. i 25.–75. percentyla, mediana i linie 70 oraz 180 mg/dl. Dotknięcie albo najechanie na wykres pokazuje wartości dla danej pory dnia, a pod wykresem jest tabela dla pełnych godzin. Percentyle są liczone w 15-minutowych przedziałach pory dnia, bez wygładzania (`agpProfile` w `lib/cgm-metrics.mjs`).

Pora dnia jest domyślnie liczona w czasie polskim (`Europe/Warsaw`), z uwzględnieniem czasu letniego. Przełącznik „Pora dnia” pokazuje te same dane w UTC; adres to `/api/research/synthetic?strefa=UTC`. Metryki nie zależą od strefy. Przy zmianie czasu:
- w nocy przestawienia zegarów do przodu przedziały 02:00–03:00 nie dostają odczytów z tej nocy;
- w nocy cofnięcia zegarów dostają je dwukrotnie.

Każde wczytanie zestawu zapisuje w dzienniku, w jakiej strefie je pokazano.

Widoki w demo nie są logowaniem: każdy na tym samym koncie może przełączyć się na „Badacza”. Prawdziwe badanie wymaga kont, kontroli dostępu i oddzielenia tabeli pseudonimów od danych (`docs/badania/bramki.md`).

`node tests/agent.mjs` sprawdza, że definicja agenta jest poprawna i wskazuje istniejące pliki.

## Proces: diagramy UML
`docs/proces.md` opisuje obsługę alertu w sześciu diagramach (Mermaid, GitHub wyświetla je jako rysunki):
1. stany sprawy;
2. stany kolejki dyżuru;
3. sekwencję scenariusza „Alert nie dotarł”;
4. sekwencję dwóch telefonów naraz i spóźnionej wiadomości;
5. przypadki użycia ról;
6. aktywność przy odczycie i eksporcie danych badawczych.

`tests/process.mjs` pilnuje, żeby diagramy zgadzały się z kodem: fazy, stany dyżuru, adresy akcji, czasy i uprawnienia.

## Pokój pokazu (kilka kont, jedna symulacja)
Za Cloudflare Access każde zalogowane konto ma własną symulację, więc telefony zalogowane jako różne osoby nic o sobie nie wiedzą. Karta „Pokój pokazu” (widoki pacjenta, opiekunów i dyżuru; `/api/room`, migracja `0009_room.sql`) to rozwiązuje:
- gospodarz klika „Utwórz pokój” i dostaje kod `XXXX-XXXX` (8 znaków, 40 bitów losowości), ważny 2 godziny (parametr demo);
- inne konto wpisuje kod i „Dołącz”: od tej chwili widzi i steruje symulacją gospodarza, jego wiadomościami i zgłoszeniem ZRM; strona przeładowuje się, żeby nie mieszać stanów;
- dane badawcze (pseudonim, dziennik, eksport) zostają przy każdym koncie;
- „Nowy kod” unieważnia stary od razu, „Zamknij pokój” i „Opuść pokój” przywracają własne symulacje; po wygaśnięciu też. Akcja wysłana później do symulacji gospodarza z konta, które już nie jest w pokoju, nie przechodzi.
Każdy, kto ma kod i dostęp przez Access, może sterować symulacją gospodarza; to demo na fikcyjnych danych, nie kontrola dostępu. Lokalnie (`local.mjs`) jest jedno konto, a w wersji statycznej (Pages, artefakt) serwer działa w przeglądarce dla jednej osoby, więc tam karty nie ma albo nie ma do kogo dołączyć.

## Role i dostęp
Każdy endpoint pyta jedną tabelę uprawnień (`ACCESS` w `worker/index.js`). Widok jest wysyłany w nagłówku `X-GlukoCare-View`: `P`, `A`, `B`, `D` lub `R`. Link do podglądu FHIR przekazuje widok parametrem `?widok=`.

| Widok | Odczyty, oś zdarzeń, podgląd FHIR, akcje | Pseudonim, dziennik, zestaw syntetyczny, eksport |
|---|---|---|
| Pacjent, Opiekun A i B, Dyżur | tak | nie (403) |
| Badacz | nie (403) | tak, a każde wczytanie zestawu jest zapisywane w dzienniku |

Dodatkowe zasady:
- Rola w treści akcji musi zgadzać się z widokiem.
- Brak widoku albo nieznany widok daje 400.

**Uwaga:** w demo widok wybiera sam użytkownik, więc to minimalizacja danych, nie zabezpieczenie. Prawdziwe badanie wymaga kont z przypisaną rolą.

## Wygląd
Ciemny motyw ze szklanymi panelami. Wszystkie style są w pliku workera: bez CDN i zewnętrznych skryptów, strona daje się powiększać, etykiety są po polsku.
- **Fala w karcie odczytu** jest ozdobna (`aria-hidden`). Jej kolor i ruch wynikają tylko z prawdziwego stanu (`waveState`):
  - otwarta sprawa: czerwony;
  - ktoś przejął alert: fiolet;
  - obieg zakończony: spokojny turkus, bez sugestii, że udzielono pomocy;
  - nieaktualne dane z sensora albo brak serwera: szara i zatrzymana.
  
  Przy „ogranicz ruch” fala jest statyczna, a gdy karta przeglądarki jest ukryta, animacja się zatrzymuje.
- **Przyciski scenariuszy** mają opisy zgodne z tym, co dany skrypt naprawdę odtwarza.
- **Paski w zestawie syntetycznym** pokazują odsetek odczytów w pięciu zakresach (<54, 54–69, 70–180, 181–250, >250 mg/dL). Szerokości pasków to dokładnie metryki z `cgmMetrics`.
- **Na ekranie od 1024 px** układ ma dwie kolumny.

## Kalkulatory bez dawek
Karta „Obliczenia przy cukrzycy” w widokach pacjenta, opiekunów i dyżuru (widok badacza jej nie ma). Liczy po stronie serwera (`POST /api/calc/<nazwa>`), nic nie zapisuje i działa bez bazy:
- `a1c`: szacowane HbA1c (ADAG) i GMI ze średniej glikemii;
- `meal`: wymienniki WW i WBT oraz energia posiłku;
- `bmi`: BMI, dla 5–19 lat centyl i z-score według WHO 2007 (zgodne z oprogramowaniem WHO);
- `egfr`: CKD-EPI 2021 dla dorosłych, przyłóżkowy Schwartz dla dzieci;
- `kidney`: kategoria ryzyka nerkowego z siatki KDIGO;
- `homa`: HOMA-IR, z odmową u osób przyjmujących insulinę.

Pod wynikiem widać źródło wzoru i ograniczenia. Żaden kalkulator nie przyjmuje przelicznika ani współczynnika i nie podaje dawki; pilnuje tego test w `tests/calc.mjs`.

## Na czym to się opiera (rejestr EBM)
`lib/evidence.mjs` zapisuje jako dane każdy próg CGM, wzór i kategorię używane w kodzie: źródło (DOI lub PMC), rodzaj źródła (wytyczne, konsensus, wzór z badania, tabela referencyjna, konwencja), pewność odczytu (PT pełny tekst, S streszczenie lub wyszukiwanie, M do sprawdzenia), datę sprawdzenia i termin przeglądu.
- Pod każdym wynikiem kalkulatora widać „Podstawa: …” z tymi informacjami (także bez sieci).
- Karta „Na czym to się opiera” we wszystkich widokach (`GET /api/evidence`) pokazuje cały rejestr i oznacza wpisy „przegląd po terminie”.
- `tests/evidence.mjs` nie przejdzie, gdy w kodzie pojawi się próg albo źródło bez wpisu, gdy wpis wskazuje nieistniejącą funkcję albo gdy data lub pewność różni się od `docs/badania/wytyczne.md`.
- Rejestr niczego nie zmienia w regułach: wartości są w `lib/cgm-metrics.mjs` i `lib/diabetes-calc.mjs`.

## Wiadomości
Karta „Wiadomości” (`/api/chat/*`, osoby fikcyjne):
- kanały: rodzina (pacjent i rodzice), rodzina i zespół, pacjent i zespół (rodzice widzą tylko liczbę wiadomości);
- grupa nastolatków: otwarta dopiero po zgodzie rodzica. Dane kontaktowe są blokowane, a porady o leczeniu, propozycje spotkań i możliwe nękanie czekają na decyzję zespołu;
- każda wiadomość pokazuje „zapisana” i kto ją przeczytał. Przeczytanie nie oznacza, że ktoś zajął się sprawą;
- każdy kanał przypomina, że wiadomość to nie alarm.

## ZRM i placówki (symulacja)
Karta „Pomoc w okolicy” w widokach pacjenta, opiekunów i dyżuru (badacz jej nie ma). Aplikacja niczego nie wysyła do ZRM i nie używa GPS:
- fikcyjna mapa „Miasto Demo” 10 × 10 km: trzy stacje ZRM, przychodnie POZ, poradnia diabetologiczna dla dzieci i nocna opieka z godzinami otwarcia (`GET /api/places?miejsce=dom|szkola|basen|dziadkowie`);
- odległość w linii prostej, nie czas dojazdu; zespół wybiera dyspozytor, nie aplikacja;
- po scenariuszu „Dyżur bez kontaktu” dyżur może przygotować zgłoszenie (fikcyjna pacjentka, ostatni odczyt i jego wiek, kolejne próby kontaktu, najbliższa stacja), przekazać je dyspozytorowi i w pokazie zagrać jego odpowiedź (`/api/zrm/prepare`, `/handover`, `/dispatcher-accept`);
- brak odpowiedzi w 15 s (parametr demo) daje „brak potwierdzenia”, którego spóźniona odpowiedź nie kasuje. Nawet „przyjęte” nie oznacza, że pomoc dotarła; sprawa zostaje otwarta.

Analizy i plan dalszych etapów (wiadomości, symulacja ZRM, PWA, modele językowe, EBM): `docs/plan-rozwoju.md`.

## Wdrożenie na Cloudflare (przygotowane, nie wdrożone)

Serwer jest gotowy do uruchomienia na Cloudflare Workers ze wspólną bazą D1. Wtedy pacjent, A, B i dyżur widzą ten sam stan na różnych telefonach. Wejście chroni Cloudflare Access: tylko zaproszone adresy e-mail. Serwer sam sprawdza podpisany token Access (`lib/access.mjs`, test `tests/access.mjs`).

Konfiguracja jest w `wrangler.toml`. Wdrożenie uruchamia wyłącznie właściciel, ręcznie, przez workflow *Cloudflare (wdrożenie)*. Kroki przygotowania konta opisuje `docs/cloudflare.md`.

## Typy (TypeScript)
Moduły w `lib/` mają typy zapisane w komentarzach JSDoc. Kompilator TypeScript je sprawdza (tryb `strict`), ale niczego nie generuje, więc aplikacja i testy dalej działają bez instalowania pakietów. Do sprawdzenia typów potrzebny jest jeden pakiet deweloperski (przypięta wersja w `package-lock.json`):

```sh
npm ci --ignore-scripts
npm run typecheck
```

Wejścia z sieci (np. pola kalkulatorów) mają typ `unknown`, dopóki kod ich nie sprawdzi.

Skrypt strony jest w `client/app.js` i też jest sprawdzany w trybie `strict` (`client/tsconfig.json`). Odpowiedzi serwera mają typy wyprowadzone z kodu, który je buduje (`client/globals.d.ts`), więc rozjazd strony i serwera wychodzi przy sprawdzaniu typów. Elementy strony z `el()` mają typ `any`, bo jaki to element (przycisk, pole, wykres), wie tylko HTML. Po zmianie `client/app.js` uruchom `node client/build.mjs`; skrypt zapisze `lib/client-script.mjs`, który `worker/index.js` wstawia do strony. `node tests/client.mjs` nie przejdzie, gdy ta kopia jest nieaktualna. `worker/index.js` (`worker/tsconfig.json`, typy wierszy bazy w `worker/env.d.ts`) i szablon `pwa/sw.js` (`pwa/tsconfig.json`) są sprawdzane w trybie `strict`. Treść każdego żądania z `JSON.parse` ma typ `Record<string, unknown>`: każde pole trzeba sprawdzić, zanim kod go użyje.

## Testy na GitHubie
Każdy pull request i każda zmiana w `main` uruchamia `node tests/smoke.mjs`, `node tests/hosted.mjs`, `node tests/agent.mjs`, `node tests/metrics.mjs`, `node tests/process.mjs`, `node tests/calc.mjs`, `node tests/chat.mjs`, `node tests/zrm.mjs`, `node tests/pwa.mjs`, `node tests/evidence.mjs`, `node tests/client.mjs`, `node tests/requests.mjs`, `node tests/access.mjs` (logowanie przez Cloudflare Access i konfiguracja wdrożenia), `node tests/edges.mjs` (ścieżki serwera, których nie sprawdzał żaden inny test: pacjent nie wykona kroku opiekuna, stare przyjęcie bez `accepted_by` należy do A, przegrany wyścig zapisu czatu kończy się 409, brak lub awaria bazy daje 503 bez szczegółów), sprawdzanie typów (`npm run typecheck`) i budowanie wersji hostowanej na Node 24 (`.github/workflows/test.yml`). Wynik widać w zakładce Checks pull requesta. Gdy zmieniasz zachowanie, dodaj test tego przypadku do `tests/smoke.mjs`.

Osobne zadania „Przeglądarki (chromium)” i „Przeglądarki (webkit)” (obok siebie) uruchamiają `tests/browsers.mjs`: prawdziwe przeglądarki, każdy scenariusz na świeżym `local.mjs`. Strony dostają ustawienie „ogranicz ruch”, więc ozdobne animacje stoją: bez karty graficznej WebKit na CI rysuje każdą klatkę programowo i scenariusze z kilkoma stronami przekraczały czasy oczekiwania. Dwa scenariusze (lista `MOTION`) idą z pełnym ruchem. Scenariusze: obieg alertu od pacjenta do kontaktu opiekuna A, kalkulatory, wiadomości z moderacją, ZRM po dyżurze bez kontaktu, badania z AGP, praca bez serwera (service worker) i wersja hostowana z Pages. WebKit to silnik Safari i każdej przeglądarki na iPhonie; uruchamiamy go w widoku iPhone'a 13. To nadal emulacja, nie prawdziwy telefon. Lokalnie (potrzebny pakiet deweloperski `playwright` i jego przeglądarki):

```sh
npm ci --ignore-scripts
npx playwright install chromium webkit
BROWSERS=chromium,webkit node tests/browsers.mjs
```

`ONLY=<fragment nazwy>` uruchamia tylko pasujące scenariusze.

## Pliki
- `worker/index.js`: interfejs (HTML i CSS), API i stan obiegu.
- `client/app.js`: skrypt strony; `client/build.mjs` kopiuje go do `lib/client-script.mjs`.
- `drizzle/`: migracje; zachowaj kolejność istniejących. Nową migrację dopisz też do listy w `tests/smoke.mjs` i do `drizzle/meta/_journal.json`.
- `tests/smoke.mjs`: testy API i logiki widoków.
- `lib/`: czyste moduły: metryki CGM, zestaw syntetyczny, kalkulatory (`diabetes-calc.mjs`), tabele WHO (`who-bmi.mjs`), wiadomości (`chat.mjs`) symulacja ZRM z fikcyjną mapą (`zrm.mjs`), rejestr źródeł (`evidence.mjs`), strona wszystkich ról naraz (`all-roles.mjs`), przebieg sprawy (`case-report.mjs`), ikony aplikacji (`pwa-icons.mjs`) i wygenerowany service worker (`sw-source.mjs`, nie edytuj ręcznie).
- `pwa/`: źródło service workera (`sw.js`) i jego budowanie (`build.mjs`).
- `local.mjs`: osobny lokalny adapter HTTP i SQLite.
- `hosted/`: wersja do opublikowania jako artefakt Claude (silnik SQL, warstwa strony, budowanie).
- `.github/workflows/test.yml`: automatyczne testy na GitHubie.
- `wrangler.toml`, `lib/access.mjs`, `.github/workflows/cloudflare.yml`: konfiguracja Cloudflare, logowanie przez Access i ręczne wdrożenie (`docs/cloudflare.md`).
- `CLAUDE.md`: zakres, reguły bezpieczeństwa i kryteria odbioru.

Pakiet nie zawiera danych kont Cloudflare (identyfikatory i token są w ustawieniach repozytorium na GitHubie), danych pacjentów ani kluczy. Zmiany lokalne ani scalenie do `main` nie aktualizują hostowanego demo w Claude ani na GitHub Pages; aktualizacja wymaga osobnej decyzji właściciela i zastosowania nowych migracji w bazie. To nie jest narzędzie kliniczne i nie zawiera integracji z prawdziwymi sensorami, dyżurami ani systemami alarmowymi.
