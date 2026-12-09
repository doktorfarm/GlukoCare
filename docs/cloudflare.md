# Wdrożenie na Cloudflare (Workers + D1 + Access)

Ten sam serwer, który działa lokalnie (`local.mjs`) i w testach, może działać na Cloudflare Workers ze wspólną bazą D1. Wtedy pacjent, opiekunowie A i B oraz dyżur widzą ten sam stan na różnych telefonach.

Wdrożenie to osobna decyzja właściciela (`CLAUDE.md`). Nic nie wdraża się samo: workflow `.github/workflows/cloudflare.yml` uruchamia się tylko ręcznie. Dane pozostają fikcyjne. Nie wprowadzaj do wdrożonego demo danych prawdziwych pacjentów.

## Kto może wejść

Demo nie jest publiczne. Przed serwerem stoi **Cloudflare Access**: wpuszcza tylko adresy e-mail, które dodasz do zasady. Po zalogowaniu Access dołącza do każdego żądania podpisany token. Serwer (`lib/access.mjs`) sam sprawdza:

- podpis kluczami Twojego zespołu,
- wystawcę,
- tag aplikacji (AUD),
- ważność tokenu.

Żądanie, które ominie Access, na przykład wejście wprost na adres `workers.dev`, dostaje odmowę „Zaloguj się do prywatnego demo.”.

Konto w bazie to identyfikator użytkownika z Access, nie adres e-mail. Adresy nie są nigdzie zapisywane.

## Co przygotować (jednorazowo)

Nazwy przycisków w panelu Cloudflare mogą się różnić od podanych tutaj, bo panel się zmienia.

1. **Konto Cloudflare.** Plan darmowy powinien wystarczyć dla demo: Workers, D1 i Zero Trust do 50 osób. Przy pierwszym wejściu w *Workers & Pages* wybierz subdomenę `workers.dev`. Demo będzie pod adresem `https://glukocare.<subdomena>.workers.dev`.
2. **Baza D1.** W *Storage & Databases → D1* utwórz bazę `glukocare-demo` i skopiuj jej identyfikator (UUID). Tabele założy workflow z plików w `drizzle/`.
3. **Zespół Zero Trust.** W *Zero Trust* wybierz nazwę zespołu (na przykład `glukodemo`). Daje ona adres `glukodemo.cloudflareaccess.com`.
4. **Aplikacja Access.** W *Zero Trust → Access → Applications* dodaj aplikację typu *Self-hosted*:
   - domena: `glukocare.<subdomena>.workers.dev`;
   - zasada: *Allow*, z listą adresów e-mail osób zaproszonych do demo;
   - po zapisaniu skopiuj **Application Audience (AUD) Tag**: 64 znaki.
5. **Token API.** W *My Profile → API Tokens* utwórz token z uprawnieniami konta *Workers Scripts: Edit* i *D1: Edit*, tylko dla tego konta. Skopiuj też **Account ID** (32 znaki, widoczny w panelu Workers).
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
4. nowe migracje z `drizzle/` w D1;
5. wdrożenie Workera z nazwą zespołu i tagiem AUD.

Narzędzie Cloudflare `wrangler` jest pobierane w przypiętej wersji tylko w tym workflow. Nie jest zależnością projektu.

## Czego to nie zmienia

- **Upływ czasu w demo.** Czas nadal przesuwa się przy odczycie. Bez otwartej karty nikt nie „budzi” eskalacji. Prawdziwy budzik po stronie serwera (`docs/plan-rozwoju.md`) to osobny krok.
- **Brak powiadomień.** Demo nie wysyła SMS-ów ani powiadomień push i nie zgłasza niczego do służb.
- **Wylogowanie.** Wylogowanie z Access jest pod adresem `/cdn-cgi/access/logout`.
