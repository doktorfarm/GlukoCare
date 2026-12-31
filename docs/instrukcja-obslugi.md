# GlukoCare: instrukcja obsługi i wdrożenia

Dokument dla osoby, która chce pokazać system albo go wdrożyć, bez znajomości programowania. Wszystko działa wyłącznie na danych fikcyjnych. Pacjenci są opisani tylko wiekiem („Osoba, 12 lat”). System nie wysyła SMS-ów ani powiadomień, nie dzwoni na 112 i nie podaje dawek.

## Czy potrzebny jest klucz OpenAI?

**Nie.** Nie jest potrzebny klucz OpenAI ani żaden inny klucz do modeli językowych (Claude, Gemini i podobnych). Sprawdzono cały kod repozytorium: serwer (`worker/index.js`) i moduły w `lib/` nie łączą się z żadną usługą sztucznej inteligencji. Jedyne ustawienia, jakich serwer używa, to logowanie Cloudflare Access i baza D1 (część 2).

- **Model przewidywania hipoglikemii** (trening badawczy na danych PEDAP i DCLP5) nie jest podłączony do aplikacji. Strona startowa pokazuje tylko jego wyniki jako liczby z zastrzeżeniami (93 i 85 spadków na 100). Alarmy w symulacji wynikają ze stałych progów glikemii (ATTD 2019, ISPAD 2022), nie z modelu.
- **Wiadomości** w aplikacji to zwykły czat między rolami, bez automatycznych odpowiedzi.
- **Wyjątek opcjonalny: „Podsumowanie sprawy dla SOR”** (karta na pulpicie SOR, zmiana w przygotowaniu). Bez klucza karta składa podsumowanie z zapisów sprawy według szablonu, oznaczone „szablon, bez AI”, i niczego nie wysyła na zewnątrz. Dopiero gdy na Cloudflare dodasz sekret `OPENAI_API_KEY` albo `ANTHROPIC_API_KEY`, tekst pisze model językowy, oznaczony „wygenerowane przez AI, do weryfikacji przez lekarza”. Każde takie wywołanie jest płatne. Do pokazu nie jest to potrzebne.
- Do pokazu na GitHub Pages nie trzeba żadnych kluczy. Do wdrożenia na Cloudflare potrzebny jest tylko token Cloudflare (część 2), nie klucz modelu językowego.

## Część 1. Jak używać systemu

### Gdzie to jest

Wersja pokazowa działa już teraz na GitHub Pages, bez logowania. Każdy, kto zna adres, może ją otworzyć (dane są fikcyjne).

Jedna główna ścieżka: **Start → Pokaz → zakładki ról**. Ten adres wysyłaj w mailu:

| Co | Adres |
|---|---|
| Strona startowa (adres do maila) | https://doktorfarm.github.io/GlukoCare/ |
| Pokaz: pulpity ról z automatycznym odtworzeniem sprawy | https://doktorfarm.github.io/GlukoCare/pulpit.html?start=1 |
| Pokaz krok po kroku (sprawa czeka na „Dalej”) | https://doktorfarm.github.io/GlukoCare/pulpit.html?start=1&tempo=krok |

Pozostałe strony są w menu **Więcej** na górnym pasku każdej strony:

| Co | Adres |
|---|---|
| Widok techniczny: poradnia i SOR | https://doktorfarm.github.io/GlukoCare/przychodnia-sor.html |
| Aplikacja telefonu: pacjent, opiekunowie, dyżur | https://doktorfarm.github.io/GlukoCare/telefon.html |
| Wszystkie role telefonu obok siebie | https://doktorfarm.github.io/GlukoCare/razem.html |

Stare adresy dalej działają: `start.html` prowadzi na stronę startową, `jak-to-dziala.html` na pokaz krok po kroku, a stary link do aplikacji z `#opiekun` (albo innym widokiem) na `telefon.html`.

Najlepiej działa w Chrome, Edge albo Safari na komputerze z ekranem od 1280 px szerokości. Na GitHub Pages stan sprawy jest zapisany w pamięci przeglądarki: widzą go inne karty tej samej przeglądarki, ale nie inne urządzenia. Wspólny stan na kilku telefonach daje dopiero wdrożenie na Cloudflare (część 2).

### Strona startowa

1. Otwórz stronę startową i przewijaj w dół. Kamera przelatuje przez czytnik CGM oraz monitory poradni i SOR. Wszystkie trzy ekrany pokazują tę samą sprawę w tej samej chwili.
2. Dalej są kolejno: zegar „Każda minuta się liczy”, siedem stacji sprawy (czujnik, rodzic i opiekun, glukagon, 112 i karetka, SOR, poradnia, szkoła), pięć pulpitów ról i wyniki modelu badawczego z zastrzeżeniami.
3. Na dole wybierz:
   - **Wejdź do systemu i odtwórz sprawę**: otwiera pulpity i sam odtwarza sprawę od alarmu do zamknięcia;
   - **Wejdź do systemu**: otwiera pulpity bez odtwarzania;
   - **Integracja poradnia ⇄ SOR** (widok techniczny): ten sam serwer bez grafiki pulpitów.

Górne menu (Szybkość, Dla kogo, Jak działa, Role, Model) przewija do danej części strony.

### Pulpity ról

Na górze pulpitu są zakładki. Każda rola widzi tę samą sprawę, ale tylko swoją część danych.

| Zakładka | Co pokazuje |
|---|---|
| **Centrum systemu** | Siedem stacji sprawy ze szkoły we Wrzeszczu (czujnik, alarm, glukagon, 112 i karetka, SOR, poradnia, szkoła) i cztery liczniki. Przepływ danych, graf powiązań, progi i historia są zwinięte pod „Szczegóły systemu”. Dobry początek pokazu. |
| **Poradnia** | Monitor poradni diabetologicznej: odczyty czujnika, wykres glikemii, rozpoznanie (hipoglikemia poziomu 1 lub 2, glikemia powyżej zakresu), karta przekazania do SOR. Tylko poradnia widzi surowe odczyty. |
| **SOR** | Monitor SOR: przyjęcie, prośba o kartę z poradni, triaż z danymi poradni albo bez nich, wypis. |
| **ZRM** | Nocna mapa schematu dzielnicy z trasą karetki. To schemat, nie GPS. Karetkę wysyła dyspozytor 112, poza systemem. |
| **Pacjent** | Czytnik CGM: aktualna glikemia, trend, informacja, czy odczyt jest świeży czy stary. |

Przyciski na pulpicie:

- **▶ Odtwórz przebieg**: system sam naciska kolejne kroki sprawy, tak jak zrobiłby to człowiek. Można w tym czasie przełączać zakładki.
- **Nowa sprawa: hipoglikemia** albo **Nowa sprawa: kwasica**: zaczyna nową sprawę od zera.
- **Na żywo / Krok po kroku**: w trybie „Krok po kroku” odtwarzanie czeka po każdym kroku na przycisk **Dalej ▶**, a linia pod etapami mówi, na którym etapie jest sprawa. To zastępuje dawną opowieść w pojedynczych ekranach.
- Górny pasek: **Start** wraca na stronę startową, **Więcej** otwiera widok techniczny, aplikację na telefon i wszystkie role naraz.

Konkretną zakładkę można otworzyć adresem, na przykład `pulpit.html?rola=sor`. Dostępne nazwy: `centrum` (zakładka „Przebieg”), `poradnia`, `sor`, `zrm`, `pacjent` (zakładka „Czytnik”); stara nazwa `szkola` otwiera Przebieg. Dopisek `&start=1` od razu odtwarza sprawę, a `&tempo=krok` włącza tryb krok po kroku.

### Jak czytać stany sprawy

System celowo rozdziela kroki, które łatwo pomylić:

- **wysłanie** wiadomości to nie **dostarczenie**, a dostarczenie to nie **odczyt** ani **przejęcie** sprawy;
- **kontakt** z rodziną nie jest dowodem udzielenia pomocy;
- bez potwierdzonego kontaktu albo bez wyniku sprawa zostaje **otwarta**;
- **stary odczyt** (oznaczony jako nieaktualny) to nie świeży odczyt; utrata połączenia z serwerem to nie utrata sygnału czujnika.

Czasy w pokazie (na przykład 1,8 s na dostarczenie wiadomości, 10 s na reakcję opiekuna A) są przyspieszone. To parametry pokazu, nie zasady kliniczne.

### Widok techniczny (poradnia i SOR)

Strona `przychodnia-sor.html` pokazuje poradnię i SOR jako dwa osobne systemy, a pośrodku łącze między nimi. Każda kropka na łączu to prawdziwa wiadomość sprawy.

1. Zacznij sprawę przyciskiem **Nowa sprawa: ciężka hipoglikemia** albo wybierz kwasicę ketonową, a potem kliknij **▶ Odtwórz cały przebieg**.
2. Pasek „co się teraz dzieje” u góry mówi prostym językiem, który z 9 kroków trwa: czujnik, rozpoznanie, SOR, triaż, ocena, wypis, przejęcie przez poradnię, sieć opieki, zamknięcie.
3. Tempo: **czas rzeczywisty** pokazuje zmierzone czasy odpowiedzi serwera; **krok po kroku** (`?tempo=krok`) zatrzymuje się przed każdym krokiem, objaśnia go i czeka na **Dalej**. Ten tryb jest najlepszy dla lekarzy oglądających system pierwszy raz.
4. W systemie poradni można wpisać ręcznie glikemię z glukometru, rozpoznanie do sprawdzenia i posiłek w WW/WBT. Każdy wynik ma źródło. Żaden wpis nie daje dawki insuliny.
5. Przyciski awarii: **Symuluj utratę sygnału czujnika** i **Symuluj awarię łącza** między systemami. Pokazują, że system nie udaje, że wszystko doszło.

Jeden system na jednym urządzeniu: `?system=przychodnia` albo `?system=sor`.

### Aplikacja telefonu (pacjent, opiekun A, opiekun B, dyżur GlukoCare)

Strona `telefon.html` (menu **Więcej → Aplikacja na telefon**) to widok telefonu. Zakładki u góry przełączają rolę: Pacjent, Opiekun A, Opiekun B, Dyżur GlukoCare (i Badacz, który nie widzi odczytów).

1. W widoku pacjenta kliknij **Uruchom symulację** albo w **Trybie pokazu** wybierz gotowy scenariusz, na przykład „Eskalacja do dyżuru” albo „Dyżur bez kontaktu”.
2. Przełącz się na opiekuna A, B albo dyżur i reaguj na alert.
3. Pod alertem karta **Przebieg sprawy** pokazuje kroki z godzinami. Przycisk „Drukuj albo zapisz jako PDF” drukuje tylko tę kartę.
4. Przyciski **Symuluj utratę sensora** i **Symuluj brak serwera (8 s)** pokazują różnicę między utratą danych z czujnika a chwilowym brakiem połączenia.

Strona `razem.html` (**Menu → Dla zespołu → Tryb prezentera**) pokazuje wszystkie cztery role obok siebie, na jednej symulacji. Scenariusz uruchamia się w kolumnie „Pacjent”.

## Część 2. Wdrożenie na Cloudflare krok po kroku

Po co: na Cloudflare pacjent, opiekunowie i dyżur mogą być na różnych telefonach i widzieć tę samą sprawę. Wejść mogą tylko zaproszone adresy e-mail (Cloudflare Access). GitHub Pages nadal działa niezależnie.

Wdrożenie to Twoja decyzja. Nic nie wdraża się samo: uruchamiasz je ręcznie przyciskiem w GitHubie. Przygotowanie zajmuje około 30–45 minut i robi się je raz. Nazwy przycisków w panelu Cloudflare mogą się nieco różnić, bo panel się zmienia.

Na kartce albo w notatniku zapisuj pięć wartości, które zbierzesz po drodze:

| Wartość | Wygląd | Skąd |
|---|---|---|
| Account ID | 32 znaki (cyfry i litery a–f) | krok 1 |
| Identyfikator bazy D1 | `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` | krok 2 |
| Nazwa zespołu | małe litery, np. `glukodemo` | krok 3 |
| Tag AUD | 64 znaki | krok 4 |
| Token API | długi ciąg znaków, **tajny** | krok 5 |

### Krok 1. Konto Cloudflare

1. Załóż konto na https://dash.cloudflare.com (plan darmowy wystarczy do demo).
2. Wejdź w **Workers & Pages**. Przy pierwszym wejściu Cloudflare poprosi o wybór subdomeny `workers.dev`, na przykład `twojanazwa`. Demo będzie potem pod adresem `https://glukocare.twojanazwa.workers.dev`.
3. Skopiuj **Account ID**. Jest widoczny w panelu Workers & Pages (po prawej stronie) albo w adresie strony po `dash.cloudflare.com/`.

### Krok 2. Baza danych D1

1. Wejdź w **Storage & Databases → D1** i kliknij **Create**.
2. Nazwa bazy: `glukocare-demo` (dokładnie tak).
3. Po utworzeniu skopiuj **Database ID**. Tabele założy później automat, nic więcej tu nie rób.

### Krok 3. Zespół Zero Trust

1. Wejdź w **Zero Trust** (menu po lewej). Przy pierwszym wejściu Cloudflare poprosi o nazwę zespołu i wybór planu (Free, do 50 osób).
2. Wpisz nazwę, na przykład `glukodemo`. Daje ona adres `glukodemo.cloudflareaccess.com`.
3. Zapisz **samą nazwę** (`glukodemo`), bez `.cloudflareaccess.com`.

Cloudflare może przy planie Free poprosić o dane karty płatniczej. Plan darmowy nie powinien nic pobierać, ale tego nie sprawdzono.

### Krok 4. Aplikacja Access (kto może wejść)

1. W **Zero Trust → Access → Applications** kliknij **Add an application** i wybierz **Self-hosted**.
2. Nazwa: `GlukoCare demo`. Domena: `glukocare.twojanazwa.workers.dev` (Twoja subdomena z kroku 1).
3. Dodaj zasadę (policy): akcja **Allow**, warunek **Emails**, wpisz adresy osób zaproszonych do demo, w tym swój.
4. Zapisz. Otwórz aplikację ponownie i skopiuj **Application Audience (AUD) Tag** (64 znaki).

Cloudflare ma też przełącznik „Protect this Worker behind Access” w ustawieniach samego Workera (zakładka Access). Pojawia się on dopiero po pierwszym wdrożeniu, a automat nie wdroży bez tagu AUD, dlatego za pierwszym razem użyj drogi opisanej powyżej. Jeśli później włączysz przełącznik, powstanie nowa aplikacja z nowym tagiem AUD: wpisz go wtedy w kroku 6 i uruchom wdrożenie jeszcze raz.

### Krok 5. Token API

1. Kliknij ikonę profilu w prawym górnym rogu → **My Profile → API Tokens → Create Token**.
2. Wybierz **Create Custom Token** i dodaj dwa uprawnienia konta (Account):
   - **Workers Scripts: Edit**,
   - **D1: Edit**.
3. W **Account Resources** wybierz tylko swoje konto.
4. Kliknij **Continue to summary → Create Token** i skopiuj token. **Cloudflare pokaże go tylko raz.** Nie wysyłaj go mailem ani na czacie.

Jeśli wdrożenie zgłosi później brak uprawnień, utwórz token z szablonu **Edit Cloudflare Workers** i dodaj do niego **D1: Edit**.

### Krok 6. Wpisanie wartości w GitHubie

1. Otwórz https://github.com/doktorfarm/glukocare/settings/secrets/actions (Settings → Secrets and variables → Actions).
2. Zakładka **Secrets → New repository secret**:
   - Name: `CLOUDFLARE_API_TOKEN`, Secret: token z kroku 5.
3. Zakładka **Variables → New repository variable**, cztery razy:

| Name | Value |
|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | Account ID z kroku 1 |
| `CLOUDFLARE_D1_ID` | identyfikator bazy z kroku 2 |
| `CLOUDFLARE_ACCESS_TEAM` | sama nazwa zespołu z kroku 3 |
| `CLOUDFLARE_ACCESS_AUD` | tag AUD z kroku 4 |

Wpisuj bez spacji i cudzysłowów. Żadna z tych wartości nie trafia do kodu w repozytorium. Token jest sekretem i po zapisaniu GitHub go już nie pokazuje.

4. *(Zalecane.)* W **Settings → Environments** otwórz albo utwórz środowisko `cloudflare` i zaznacz **Required reviewers** ze swoim kontem. Wtedy każde wdrożenie czeka na Twoje kliknięcie „Approve”.

### Krok 7. Uruchomienie wdrożenia

1. Otwórz https://github.com/doktorfarm/glukocare/actions i po lewej wybierz **Cloudflare (wdrożenie)**.
2. Kliknij **Run workflow** → gałąź `main` → **Run workflow**.
3. Jeśli w kroku 6 włączono zatwierdzanie, kliknij **Review deployments → Approve**.
4. Automat po kolei: uruchamia testy, sprawdza pięć wartości z kroku 6, buduje serwer bez wdrażania, zakłada tabele w bazie D1 i wdraża serwer. Trwa to kilka minut.
5. Zielony znaczek oznacza sukces. Czerwony: kliknij przebieg i przeczytaj pierwszy błąd. Najczęstsze:
   - „Brak sekretu CLOUDFLARE_API_TOKEN” albo komunikat o formacie jednej ze zmiennych: popraw wartość w kroku 6;
   - błąd uprawnień (`Authentication error`, `403`): token nie ma uprawnień z kroku 5.

Uruchomienie z czerwonym wynikiem na kroku sprawdzania ustawień niczego nie zmienia na Cloudflare.

### Krok 8. Sprawdzenie

1. Otwórz `https://glukocare.twojanazwa.workers.dev/start`.
2. Cloudflare poprosi o adres e-mail i wyśle kod. Po wpisaniu kodu otworzy się strona startowa.
3. Wejście z adresu spoza listy z kroku 4 kończy się odmową. Tak ma być.

Te same strony co na GitHub Pages, ale bez `.html`: `/start`, `/pulpit`, `/przychodnia-sor`, `/razem`, `/` (aplikacja telefonu). Stary adres `/jak-to-dziala` prowadzi na `/pulpit?start=1&tempo=krok`. Wylogowanie: `/cdn-cgi/access/logout`.

### Ważne po wdrożeniu

- **Jedno logowanie to jedna symulacja.** Każdy zaproszony adres e-mail ma własną, osobną sprawę. Żeby pokazać jedną sprawę na kilku telefonach, użyj **Pokoju pokazu** w aplikacji telefonu: jedna osoba klika **Utwórz pokój**, pozostałe wpisują **Kod pokoju** (8 znaków) i klikają **Dołącz**. Druga możliwość: zaloguj wszystkie telefony tym samym adresem.
- **Eskalacja biegnie też przy zamkniętej stronie, ale niczego nie wysyła.** Serwer liczy kolejne kroki i rundy pętli bezpieczeństwa z zapisanych czasów, więc po ponownym otwarciu widać wszystko, co w tym czasie minęło. Nikt nie dostaje jednak SMS ani powiadomienia na telefon.
- **Wygaśnięcie logowania** przy otwartej karcie może wyglądać jak brak połączenia z serwerem. Odśwież stronę i zaloguj się ponownie (tego nie sprawdzono na prawdziwym koncie).
- **Nowa wersja.** Po każdej zmianie w kodzie uruchom krok 7 ponownie. Ustawień z kroków 1–6 nie trzeba powtarzać.
- **Nie wprowadzaj danych prawdziwych pacjentów.** To nadal symulacja.

Szczegóły techniczne tego samego wdrożenia: [docs/cloudflare.md](cloudflare.md).

## Co sprawdzono, a czego nie

Sprawdzono w kodzie: brak połączeń z usługami modeli językowych w `main` (jedyny wyjątek to opcjonalna karta podsumowania dla SOR, opisana wyżej), lista adresów stron, nazwy przycisków, pięć ustawień wymaganych przez automat wdrożenia i komunikaty jego błędów. Testy `node tests/smoke.mjs` przechodzą (16 grudnia 2026).

Nie sprawdzono na prawdziwym koncie Cloudflare: dokładnych nazw przycisków w panelu, wymogu karty płatniczej, minimalnego zestawu uprawnień tokenu ani zachowania strony po wygaśnięciu logowania. Wdrożenie na Cloudflare nie zostało jeszcze nigdy uruchomione z kompletnymi ustawieniami.
