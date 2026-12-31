# Proces obsługi alertu: diagramy UML

Stan na 2026-12-08. Diagramy opisują to, co robi kod w `worker/index.js`, a nie docelowy proces kliniczny. Wszystkie dane są fikcyjne, a czasy to parametry demo. Zgodność dokumentu z kodem sprawdza `tests/process.mjs`: fazy, stany dyżuru, adresy akcji i parametry czasowe. Jeśli zmienisz kod, test pokaże, który diagram trzeba poprawić.

Diagramy zapisano w Mermaid, który GitHub wyświetla jako rysunki. Mermaid nie ma diagramu przypadków użycia ani diagramu aktywności w notacji UML, więc te dwa narysowano jako schematy blokowe w uproszczonej notacji.

Spis:
1. Diagram stanów sprawy (tryb ręczny)
2. Diagram stanów kolejki dyżuru
3. Diagram sekwencji: odtwarzany scenariusz „Alert nie dotarł”
4. Diagram sekwencji: dwa telefony naraz i spóźniona wiadomość
5. Diagram przypadków użycia: role i uprawnienia
6. Diagram aktywności: odczyt zestawu i eksport do badania

## Parametry czasowe (demo)

| Parametr | Wartość | Znaczenie |
|---|---|---|
| `DELAY` | 6,4 s | od startu symulacji do zapisania alertu na serwerze (stała seria odczytów; gdy pacjent sam wybiera kierunek odczytu, alert powstaje przy trzeciej z rzędu próbce poniżej 70 mg/dL albo wcale, `lib/patient-trend.mjs`) |
| `DEMO_WINDOW` | 10 s | czas na przejęcie alertu przez wskazanego opiekuna (najpierw A, potem B) |
| `FAMILY_CONTACT_WINDOW` | 12 s | czas od przejęcia do zapisania wyniku kontaktu przez opiekuna |
| `DESK_WINDOW` | 20 s | czas dyżuru na każdy krok: przejęcie, próbę kontaktu, wynik |
| `STALE_AFTER` | 2 s | od ostatniej próbki do uznania odczytu za nieaktualny |
| `SAFETY_REPEAT` | 15 s | odstęp między rundami pętli bezpieczeństwa (`lib/safety-loop.mjs`) |
| `ZRM_WINDOW` | 15 s | od przekazania symulowanego zgłoszenia do zapisania braku potwierdzenia od dyspozytora |

## 1. Diagram stanów sprawy (tryb ręczny)

Faza (`phase`) jest liczona przy każdym odczycie stanu z zapisanych znaczników czasu, więc nie da się jej „cofnąć” wiadomością, która przyszła później. Faza `accepted` występuje z polem `acceptedBy` (A albo B); na diagramie to dwa osobne stany.

```mermaid
stateDiagram-v2
    direction TB
    state "idle – brak symulacji" as idle
    state "monitoring – odczyty z sensora demo" as monitoring
    state "sensor_stale – dane z sensora nieaktualne, bez alertu" as sensor_stale
    state "alert – wskazany opiekun A" as alert
    state "accepted (A) – sprawa u opiekuna A" as accepted_A
    state "backup – wskazany opiekun B" as backup
    state "accepted (B) – sprawa u opiekuna B" as accepted_B
    state "contacted – kontakt potwierdzony, obieg zakończony" as contacted
    state "no_contact – brak kontaktu, sprawa otwarta" as no_contact
    state "unclaimed – nikt nie przejął, sprawa otwarta" as unclaimed
    state "kolejka dyżuru (diagram 2)" as desk

    [*] --> idle
    idle --> monitoring : start
    monitoring --> sensor_stale : pacjent symuluje utratę sensora przed 6,4 s, po 2 s bez próbki
    monitoring --> alert : 6,4 s od startu, alert zapisany na serwerze
    alert --> accepted_A : A przejmuje
    alert --> backup : 10 s bez przejęcia
    accepted_A --> contacted : A potwierdza kontakt w ciągu 12 s
    accepted_A --> backup : A zapisuje brak kontaktu albo mija 12 s bez wyniku
    backup --> accepted_B : B przejmuje
    backup --> no_contact : 10 s bez przejęcia, A wcześniej przejął bez kontaktu
    backup --> unclaimed : 10 s bez przejęcia, nikt wcześniej nie przejął
    accepted_B --> contacted : B potwierdza kontakt w ciągu 12 s
    accepted_B --> no_contact : B zapisuje brak kontaktu albo mija 12 s bez wyniku
    no_contact --> desk
    unclaimed --> desk
    contacted --> [*]
    sensor_stale --> [*]

    note right of sensor_stale
        Utrata danych z sensora to nie utrata serwera.
        Trend się zatrzymuje, ostatnia próbka
        zachowuje swój czas, alert nie powstaje
        z nieaktualnych danych.
    end note
    note right of contacted
        Kontakt nie jest dowodem udzielenia pomocy.
    end note
```

Zasady, których diagram nie pokazuje strzałkami:
- „Uruchom od nowa” (`/api/start`) z dowolnego stanu zaczyna nowy przebieg z nowym identyfikatorem `run`. Akcje z poprzedniego przebiegu dostają 409.
- Przejąć może tylko opiekun, który jest teraz wskazany (pole `target`). Wynik kontaktu zapisuje tylko ten, kto przejął.
- Tryb ręczny nie modeluje dostawy powiadomień. Stany „próba dostarczenia”, „błąd dostawy” i „brak potwierdzenia dostawy” występują tylko w odtwarzanych scenariuszach (diagram 3).
- Brak łączności z serwerem demo nie zmienia fazy. Klient pokazuje „Brak łączności” i ostrzega, że widoczne dane mogą być nieaktualne.

## 2. Diagram stanów kolejki dyżuru

Kolejka startuje, gdy sprawa jest w fazie `no_contact` albo `unclaimed`. Faza sprawy się wtedy nie zmienia, a postęp pokazuje pole `deskPhase`. Termin każdego kroku liczy się od ostatniego zapisanego kroku: wejścia do kolejki, przejęcia albo próby kontaktu.

```mermaid
stateDiagram-v2
    direction TB
    state "waiting – czeka na dyżur" as waiting
    state "owned – dyżur przejął sprawę" as owned
    state "attempted – zapisano próbę kontaktu" as attempted
    state "confirmed – kontakt potwierdzony" as confirmed
    state "unresolved – dyżur nie nawiązał kontaktu" as unresolved
    state "unattended – nikt z dyżuru nie przejął" as unattended
    state "no_result – minął termin bez wyniku" as no_result

    [*] --> waiting : brak kontaktu u A i B albo nikt nie przejął
    waiting --> owned : dyżur przejmuje w ciągu 20 s
    waiting --> unattended : 20 s bez przejęcia
    owned --> attempted : próba kontaktu w ciągu 20 s od przejęcia
    owned --> no_result : 20 s bez próby
    attempted --> confirmed : kontakt potwierdzony w ciągu 20 s od próby
    attempted --> unresolved : zapisano brak kontaktu
    attempted --> no_result : 20 s bez wyniku
    no_result --> confirmed : spóźniony wynik, tylko po zapisanej próbie, oznaczony po terminie
    no_result --> unresolved : spóźniony brak kontaktu, oznaczony po terminie
    confirmed --> [*]

    note right of unresolved
        unresolved, unattended i no_result:
        sprawa pozostaje otwarta.
        Demo nie wysyła zgłoszeń do służb.
    end note
```

### Pętla bezpieczeństwa

Gdy sprawa zostaje otwarta i nikt nad nią nie pracuje (`unresolved`, `unattended`, `no_result`), zaczyna się pętla bezpieczeństwa: co `SAFETY_REPEAT` (15 s w demo) kolejna runda ponawia powiadomienie. Runda 1 obejmuje opiekuna A, opiekuna B i dyżur GlukoCare, od rundy 2 także fikcyjny nadzór dyżuru. Pętla trwa, aż opiekun A, B albo dyżur zapisze kontakt (`/api/safety-confirm`) albo dyżur wpisze spóźnione potwierdzenie. Sama nigdy nie zamyka sprawy.

Rundy wynikają z zapisanych znaczników czasu, tak jak fazy, więc liczą się także wtedy, gdy żadna karta nie jest otwarta: następny odczyt stanu pokazuje wszystkie rundy, które minęły. W prototypie runda to tylko wpis w stanie i w przebiegu sprawy. Nie wysyła SMS, push ani zgłoszenia do służb. Prawdziwe wysyłanie wymaga osobnej decyzji właściciela, a w produkcji także budzika po stronie serwera (np. Cloudflare Durable Objects alarm), który wyśle powiadomienie bez czekania na odczyt. Potwierdzony kontakt nie jest dowodem udzielenia pomocy.

Po przejęciu sprawy przez dyżur opiekunowie A i B nie mogą już jej przejąć. `no_result` po przejęciu bez próby kontaktu jest stanem końcowym, bo bez zapisanej próby nie da się wpisać wyniku.

## 3. Diagram sekwencji: odtwarzany scenariusz „Alert nie dotarł”

Scenariusz z katalogu `delivery` (przycisk „Alert nie dotarł”). Pokazuje cztery różne zdarzenia, których nie wolno ze sobą utożsamiać: próbę dostarczenia, błąd dostawy, odbiór i przejęcie. Do tego kontakt, który nie oznacza pomocy. Czasy liczone są od startu scenariusza.

```mermaid
sequenceDiagram
    autonumber
    participant S as Sensor demo
    participant Srv as Serwer demo
    participant A as Telefon A
    participant B as Telefon B
    participant P as Widok pacjenta

    S->>Srv: odczyty co 0,4 s
    Note over Srv: 6,4 s: niski odczyt, alert zapisany
    Srv-)A: próba dostarczenia alertu
    Note over Srv,A: oczekuje na dostawę, to nie jest odbiór
    A--xSrv: 7,7 s: potwierdzony błąd dostawy
    Srv-)B: alert do opiekuna B
    B-->>Srv: 8,5 s: telefon B potwierdził odbiór
    Note over B: odbiór to nie przejęcie
    B->>Srv: 10,3 s: przejmuję alert
    Srv-->>P: sprawa u opiekuna B
    A->>Srv: 12,8 s: A wraca online i otwiera spóźniony alert
    Srv-->>A: tylko podgląd, sprawa nadal należy do B
    B->>Srv: 15,4 s: potwierdzam kontakt
    Srv-->>P: kontakt potwierdzony
    Note over P,Srv: kontakt nie jest dowodem udzielenia pomocy
```

Wariant `unknown` („Sprawdź też brak potwierdzenia dostawy”) różni się krokiem 4. Kanał przyjął alert do wysłania, ale do 9,5 s nie potwierdził dostarczenia. System nie wie, czy A dostał alert, i dlatego próbuje u B.

## 4. Diagram sekwencji: dwa telefony naraz i spóźniona wiadomość

Tryb ręczny na prawdziwych żądaniach HTTP. Każda akcja to warunkowy `UPDATE` w bazie, więc wygrywa dokładnie jedno żądanie, a drugie dostaje 409 i odświeża stan.

```mermaid
sequenceDiagram
    autonumber
    participant A as Telefon A
    participant B as Telefon B
    participant Srv as Serwer demo
    participant DB as Baza D1

    loop co 0,4 s w trakcie przebiegu, potem co 1 s
        A->>Srv: GET /api/state
        Srv-->>A: phase, target, czasy
    end
    Note over Srv: 10 s po alercie A nie przejął, wskazany jest B
    par spóźnione kliknięcie A
        A->>Srv: POST /api/accept (run, rola A)
        Srv->>Srv: target to B, nie A
        Srv-->>A: 409, ten opiekun nie jest już wskazany
    and kliknięcie B
        B->>Srv: POST /api/accept (run, rola B)
        Srv->>DB: UPDATE ... WHERE accepted IS NULL AND failed_a IS ... AND timed_a IS ...
        DB-->>Srv: zmieniono 1 wiersz
        Srv-->>B: phase accepted, acceptedBy B
    end
    A->>Srv: GET /api/state
    Srv-->>A: sprawa u opiekuna B
    Note over A,DB: spóźniona wiadomość nie resetuje właściciela
```

## 5. Diagram przypadków użycia: role i uprawnienia

Uprawnienia zapisano w jednej tabeli `ACCESS` w `worker/index.js`. W demo widok wybiera sam użytkownik (nagłówek `X-GlukoCare-View`), więc tabela ogranicza, kto jakie dane widzi, ale nie jest zabezpieczeniem.

```mermaid
flowchart LR
    P[/"Pacjent"/]
    A[/"Opiekun A"/]
    B[/"Opiekun B"/]
    D[/"Dyżur GlukoCare"/]
    R[/"Badacz"/]

    subgraph live["Symulacja na żywo: P, A, B, D"]
        UC1(["Podgląd stanu i osi zdarzeń"])
        UC2(["Uruchom symulację: /api/start"])
        UC3(["Podgląd FHIR z odczytami"])
        UC4(["Symuluj utratę sensora: /api/sensor-loss"])
        UC22(["Zmień kierunek odczytu: /api/trend"])
        UC23(["Widzę alarm (pacjent): /api/patient-seen"])
        UC5(["Przejmij alert: /api/accept"])
        UC6(["Potwierdź kontakt: /api/contact"])
        UC7(["Zapisz brak kontaktu: /api/failed-contact"])
        UC8(["Przejmij sprawę: /api/desk-accept"])
        UC9(["Zapisz próbę kontaktu: /api/desk-attempt"])
        UC10(["Zapisz wynik: /api/desk-confirm, /api/desk-fail"])
        UC21(["Kontakt w pętli bezpieczeństwa: /api/safety-confirm"])
    end
    subgraph research["Dane badawcze: tylko R"]
        UC11(["Wczytaj zestaw syntetyczny i AGP"])
        UC12(["Eksport metryk pod pseudonimem: CSV, FHIR"])
        UC13(["Dziennik dostępu"])
    end
    subgraph calc["Kalkulatory bez dawek: P, A, B, D"]
        UC14(["Oblicz: /api/calc/a1c, meal, bmi, egfr, kidney, homa"])
    end
    subgraph chat["Wiadomości: P, A, B, D"]
        UC15(["Czytaj i pisz: /api/chat/kanał/send, /api/chat/kanał/read"])
        UC16(["Zgoda rodzica na grupę: /api/chat/consent"])
        UC17(["Decyzja moderatora: /api/chat/decide"])
    end
    subgraph zrmsim["ZRM i placówki (symulacja): P, A, B, D"]
        UC18(["Mapa i najbliższe placówki: /api/places, stan zgłoszenia: /api/zrm"])
        UC19(["Przygotuj i przekaż zgłoszenie: /api/zrm/prepare, /api/zrm/handover"])
        UC20(["Pokaz odpowiedzi dyspozytora: /api/zrm/dispatcher-accept"])
    end

    P --- UC1 & UC2 & UC3 & UC4 & UC22 & UC23
    A --- UC1 & UC2 & UC3 & UC5 & UC6 & UC7
    B --- UC1 & UC2 & UC3 & UC5 & UC6 & UC7
    D --- UC1 & UC2 & UC3 & UC8 & UC9 & UC10
    A & B & D --- UC21
    R --- UC11 & UC12 & UC13
    P & A & B & D --- UC14
    P & A & B & D --- UC15
    A & B --- UC16
    D --- UC17
    P & A & B & D --- UC18
    D --- UC19 & UC20
    UC11 -. "zawsze z wpisem" .-> UC13
    UC12 -. "zawsze z wpisem" .-> UC13
```

Warunki przy przypadkach użycia:
- **Utrata sensora:** tylko pacjent, przed zapisaniem alertu.
- **Przejęcie alertu:** tylko wskazany opiekun.
- **Kontakt i brak kontaktu:** tylko ten, kto przejął, w ciągu 12 s.
- **Kroki dyżuru:** tylko w kolejności z diagramu 2.
- **Zgodność roli z widokiem:** rola w treści akcji musi zgadzać się z widokiem, inaczej 403.
- **Brak widoku:** żądanie bez widoku albo z nieznanym widokiem dostaje 400.
- **Kalkulatory:** nic nie zapisują i nie podają dawek. Widok badacza dostaje 403.
- **Wiadomości:** kanały rodzina (P, A, B), rodzina i zespół (A, B, D), pacjent i zespół (P, D; rodzice widzą tylko liczbę wiadomości), grupa nastolatków (P i fikcyjni rówieśnicy; otwarta dopiero po zgodzie A albo B; reguły blokują dane kontaktowe, a porady o leczeniu, propozycje spotkań i możliwe nękanie czekają na decyzję D). Wiadomość to nie alarm.

## 6. Diagram aktywności: odczyt zestawu i eksport do badania

Dane badawcze nie wychodzą z serwera bez wpisu w dzienniku. Dziennik jest tylko dopisywany: zapis się udaje wyłącznie wtedy, gdy nikt w międzyczasie nie zmienił listy.

```mermaid
flowchart TD
    start(["Żądanie badacza"]) --> v{"Widok to badacz?"}
    v -- nie --> e403["403: dane badawcze tylko w widoku badacza"]
    v -- tak --> kind{"Co?"}
    kind -- "zestaw syntetyczny" --> tz{"Znana strefa: Europe/Warsaw albo UTC?"}
    tz -- nie --> e400["400: nieznana strefa, bez wpisu"]
    tz -- tak --> ps1["Utwórz pseudonim, jeśli go nie ma"]
    ps1 --> log1["Dopisz wpis: odczyt i strefa, do 3 prób"]
    log1 --> ok1{"Zapisano?"}
    ok1 -- nie --> e409a["409: dane nie zostały udostępnione"]
    ok1 -- tak --> send1(["Metryki i AGP 4 fikcyjnych osób"])
    kind -- "eksport" --> which{"Zestaw syntetyczny?"}
    which -- "tak, tylko CSV" --> ps2
    which -- "nie, ta symulacja" --> data{"Są odczyty?"}
    data -- nie --> e409b["409: uruchom symulację"]
    data -- tak --> ps2["Utwórz pseudonim, jeśli go nie ma"]
    ps2 --> log2["Dopisz wpis: eksport, format, wersja definicji, 1 próba"]
    log2 --> ok2{"Zapisano?"}
    ok2 -- nie --> e409c["409: dziennik zmienił się, spróbuj ponownie"]
    ok2 -- tak --> send2(["Plik: tylko metryki, pod pseudonimem albo identyfikatorem SYN, bez odczytów i identyfikatorów konta"])
```

## 7. Diagram stanów: symulowane zgłoszenie do ZRM

Krok dostępny tylko po tym, jak dyżur zapisze brak kontaktu (`unresolved` z diagramu 2), i tylko w widoku dyżuru. Zgłoszenie jest związane z bieżącym przebiegiem symulacji: nowy start zaczyna bez zgłoszenia. Aplikacja niczego nie wysyła. Przyjęcie przez dyspozytora nie oznacza, że pomoc dotarła, więc sprawa pozostaje otwarta we wszystkich stanach.

```mermaid
stateDiagram-v2
    state "Brak kroku ZRM" as none
    state "Możliwe zgłoszenie (dyżur bez kontaktu)" as available
    state "Przygotowane – nic nie wysłano" as prepared
    state "Przekazane dyspozytorowi (symulacja)" as handed_over
    state "Przyjęte przez dyspozytora (symulacja)" as accepted
    state "Brak potwierdzenia – sprawa otwarta" as no_confirmation
    [*] --> none
    none --> available : dyżur zapisuje brak kontaktu
    available --> prepared : dyżur przygotowuje zgłoszenie
    prepared --> handed_over : dyżur przekazuje (symulacja)
    handed_over --> accepted : odpowiedź dyspozytora w ciągu 15 s
    handed_over --> no_confirmation : 15 s bez odpowiedzi
    note right of no_confirmation : Spóźniona odpowiedź jest odrzucana
```

Treść zgłoszenia zapisana przy przygotowaniu: fikcyjna pacjentka, ostatni odczyt i jego wiek, czy odczyt jest nieaktualny, kolejne próby kontaktu z czasami, wybrane fikcyjne miejsce i najbliższa stacja ZRM w linii prostej.

## Czego diagramy nie obejmują
- **Docelowego procesu klinicznego:** kto naprawdę dyżuruje, jakie są czasy reakcji, kiedy dzwoni się po pomoc. To decyzje kliniczne, a nie parametry demo.
- **Prawdziwych kanałów powiadomień:** demo nie wysyła SMS-ów ani powiadomień push.
- **Prawdziwego ZRM:** nie ma połączenia z dyspozytorem, numerem 112 ani GPS. Mapa i placówki są fikcyjne.
- **Logowania i kont:** w demo widok wybiera sam użytkownik.
- **Importu danych z prawdziwych sensorów:** to dopiero po bramce 2 (`docs/badania/bramki.md`).
