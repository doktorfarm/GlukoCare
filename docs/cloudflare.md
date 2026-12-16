# Wdrożenie na Cloudflare (Workers + D1 + Access)

Ten sam serwer, który działa lokalnie (`local.mjs`) i w testach, może działać na Cloudflare Workers ze wspólną bazą D1. Wtedy pacjent, opiekunowie A i B oraz dyżur widzą ten sam stan na różnych telefonach, **o ile wszystkie telefony są zalogowane tym samym adresem e-mail** (patrz niżej).

Wdrożenie to osobna decyzja właściciela (`CLAUDE.md`). Nic nie wdraża się samo: workflow `.github/workflows/cloudflare.yml` uruchamia się tylko ręcznie. Dane pozostają fikcyjne. Nie wprowadzaj do wdrożonego demo danych prawdziwych pacjentów.

## Kto może wejść

Demo nie jest publiczne. Przed serwerem stoi **Cloudflare Access**: wpuszcza tylko adresy e-mail, które dodasz do zasady. Po zalogowaniu Access dołącza do każdego żądania podpisany token. Serwer (`lib/access.mjs`) sam sprawdza:

- podpis kluczami Twojego zespołu,
- wystawcę,
- tag aplikacji (AUD),
- ważność tokenu.

Żądanie, które ominie Access, na przykład wejście wprost na adres `workers.dev`, dostaje odmowę „Zaloguj się do prywatnego demo.”.

Konto w bazie to identyfikator użytkownika z Access, nie adres e-mail. Adresy nie są nigdzie zapisywane.

**Jedno logowanie to jedna symulacja.** Stan demo (alert, wiadomości, ZRM) jest zapisany osobno dla każdego konta Access. Każda zaproszona osoba, która zaloguje się własnym adresem, dostaje więc własne, osobne demo i nie widzi spraw innych osób. Żeby pokazać jedną sprawę z perspektywy pacjenta, A, B i dyżuru na kilku telefonach, zaloguj wszystkie telefony tym samym adresem e-mail, a widok wybierz na każdym z nich. Widok nie jest uprawnieniem: na wspólnym koncie każdy telefon może przełączyć się na dowolną rolę. To ograniczenie demo, nie model docelowych kont.

## Co przygotować (jednorazowo)

Nazwy przycisków w panelu Cloudflare mogą się różnić od podanych tutaj, bo panel się zmienia.

1. **Konto Cloudflare.** Plan darmowy powinien wystarczyć dla demo: Workers, D1 i Zero Trust do 50 osób. Przy pierwszym wejściu w *Workers & Pages* wybierz subdomenę `workers.dev`. Demo będzie pod adresem `https://glukocare.<subdomena>.workers.dev`.
2. **Baza D1.** W *Storage & Databases → D1* utwórz bazę `glukocare-demo` i skopiuj jej identyfikator (UUID). Tabele założy workflow z plików w `drizzle/`.
3. **Zespół Zero Trust.** W *Zero Trust* wybierz nazwę zespołu (na przykład `glukodemo`). Daje ona adres `glukodemo.cloudflareaccess.com`.
4. **Aplikacja Access.** W *Zero Trust → Access → Applications* dodaj aplikację typu *Self-hosted*:
   - domena: `glukocare.<subdomena>.workers.dev`;
   - zasada: *Allow*, z listą adresów e-mail osób zaproszonych do demo;
   - po zapisaniu skopiuj **Application Audience (AUD) Tag**: 64 znaki.

   Tę drogę wybierz przy pierwszym wdrożeniu. Cloudflare ma też przełącznik w ustawieniach samego Workera (*Workers & Pages →* Worker *→ Access* albo zakładka *Domains*, zależnie od wersji panelu). Ten przełącznik pojawia się dopiero dla już wdrożonego Workera, a workflow nie wdroży Workera bez tagu AUD. Aplikację utworzoną ręcznie możesz przygotować wcześniej, bo wymaga tylko adresu. Jeśli później włączysz przełącznik Workera, powstanie nowa aplikacja z innym tagiem AUD: wpisz go wtedy do zmiennej `CLOUDFLARE_ACCESS_AUD` i uruchom workflow ponownie.
5. **Token API.** W *My Profile → API Tokens* utwórz token z uprawnieniami konta *Workers Scripts: Edit* i *D1: Edit*, tylko dla tego konta. Jeśli wdrożenie zgłosi brak uprawnień, zacznij od szablonu *Edit Cloudflare Workers* i dodaj *D1: Edit* (tego nie sprawdzono na prawdziwym koncie). Skopiuj też **Account ID** (32 znaki, widoczny w panelu Workers).
6. **GitHub.** W *Settings → Secrets and variables → Actions* repozytorium dodaj:
   - sekret `CLOUDFLARE_API_TOKEN`: token z punktu 5;
   - zmienną `CLOUDFLARE_ACCOUNT_ID`: Account ID;
   - zmienną `CLOUDFLARE_D1_ID`: identyfikator bazy z punktu 2;
   - zmienną `CLOUDFLARE_ACCESS_TEAM`: sama nazwa zespołu, bez `.cloudflareaccess.com`;
   - zmienną `CLOUDFLARE_ACCESS_AUD`: tag AUD z punktu 4.

   Żadna z tych wartości nie trafia do repozytorium. W `wrangler.toml` jest tylko zerowy identyfikator bazy, który nie wskazuje żadnej bazy.
7. *(Zalecane.)* W *Settings → Environments* utwórz środowisko `cloudflare` i włącz *Required reviewers*. Wtedy każde wdrożenie czeka na Twoje zatwierdzenie.

## Wdrożenie

W zakładce *Actions → Cloudflare (wdrożenie) → Run workflow* workflow wykonuje kolejno:

1. testy (`smoke`, `edges`, `access`, `requests`);
2. sprawdzenie, czy ustawienia z punktu 6 są kompletne i mają właściwy format;
3. zbudowanie Workera bez wdrażania (błąd budowania zatrzymuje wszystko, zanim cokolwiek się zmieni);
4. nowe migracje z `drizzle/` w D1; (od pokoju pokazu jest ich 10, ostatnia `0009_room.sql`);
5. wdrożenie Workera z nazwą zespołu i tagiem AUD.

Narzędzie Cloudflare `wrangler` jest pobierane w przypiętej wersji tylko w tym workflow. Nie jest zależnością projektu.

## Klucz AI do podsumowania sprawy dla SOR (opcjonalnie)

Pulpit SOR (`/pulpit?rola=sor`) ma przycisk „Przygotuj podsumowanie”. Bez klucza pokazuje szablon złożony z zapisów sprawy (tak działa też GitHub Pages i `node local.mjs`). Żeby tekst pisał model AI:

1. Załóż klucz API u dostawcy: OpenAI (platform.openai.com → *API keys*) albo Anthropic (console.anthropic.com → *API keys*). Ustaw tam limit wydatków.
2. W panelu Cloudflare: *Workers & Pages → glukocare → Settings → Variables and Secrets → Add*, typ **Secret**, nazwa `OPENAI_API_KEY` (albo `ANTHROPIC_API_KEY`), wartość: klucz. Klucz nie trafia do repozytorium ani do GitHuba.
3. *(Opcjonalnie)* zwykła zmienna `AI_MODEL` z nazwą modelu; domyślnie `gpt-6-luna` (OpenAI) albo `claude-opus-5-5` (Anthropic).

Gdy ustawione są oba klucze, używany jest OpenAI. Do modelu trafiają tylko fikcyjne fakty sprawy (bez imion: „Osoba, 12 lat”). Tekst AI jest oznaczony „wygenerowane przez AI, do weryfikacji przez lekarza”; jeśli łamie sprawdzane zasady (potoczne słowo zamiast „glikemia”, dawka, zlecenie, brak „Osoba, N lat”, brak informacji o otwartej sprawie), serwer pokazuje szablon i podaje powód. Jedno wywołanie na wersję sprawy.

## Czego to nie zmienia

- **Upływ czasu w demo.** Eskalacja (A → B → dyżur) i pętla bezpieczeństwa są liczone na serwerze z zapisanych czasów, od chwili, w której serwer zapisał alert, więc biegną także przy zamkniętych kartach. Nic jednak nie jest wysyłane: zmianę widać dopiero przy następnym otwarciu strony. Prawdziwe powiadomienie bez otwartej strony wymaga budzika po stronie serwera (`docs/plan-rozwoju.md`) i osobnej decyzji właściciela.
- **Brak powiadomień.** Demo nie wysyła SMS-ów ani powiadomień push i nie zgłasza niczego do służb.
- **Wygaśnięcie logowania.** Gdy sesja Access wygaśnie przy otwartej karcie, zapytania do serwera dostają przekierowanie do logowania. Strona pokaże wtedy prawdopodobnie utratę połączenia z serwerem, a nie prośbę o zalogowanie (nie sprawdzono). Odśwież stronę, żeby zalogować się ponownie.
- **Wylogowanie.** Wylogowanie z Access jest pod adresem `/cdn-cgi/access/logout`.
