# Bramki: co musi się wydarzyć przed kolejnym etapem

Agent `glukocare-badania` zatrzymuje pracę na każdej bramce. Opisuje, czego brakuje, i nie obchodzi bramki technicznie, np. „tymczasowym” importem prawdziwych danych.

Żaden punkt tej listy nie jest poradą prawną. Rozstrzygają wskazane osoby i instytucje.

## Etap 0: prototyp na danych fikcyjnych (obecny)
Dozwolone:
- symulacja, generowane dane CGM, widoki ról, przepływ alertów;
- metryki liczone na danych syntetycznych;
- eksport FHIR na danych syntetycznych;
- testy, CI, publikacja demo z danymi fikcyjnymi.

## Bramka 1 → etap 1: przygotowanie badania (nadal bez danych pacjentów)
Wymaga decyzji właściciela i zespołu kliniki:
- [ ] Pytanie badawcze i typ badania (obserwacyjne, interwencyjne, użyteczność). Ustala zespół badawczy.
- [ ] Wstępna ocena, czy funkcje będą wyrobem medycznym (MDR reguła 11) i czy obowiązuje wyjątek art. 5 ust. 5. Ustala regulatory lub prawnik.
- [ ] Wybór infrastruktury: serwery szpitala lub dostawca w UE z umową powierzenia. Ustalają właściciel, IT szpitala i IOD.
- [ ] Zakres danych minimalnych (lista pól) i schemat pseudonimizacji. Ustalają badacz i IOD.

Agent na tym etapie pisze dokumentację, specyfikacje i testy zgodności z definicjami, wciąż na danych syntetycznych.

## Bramka 2 → etap 2: dane prawdziwe w badaniu
Wszystkie punkty muszą być spełnione i potwierdzone na piśmie przez właściciela:
- [ ] Pozytywna opinia właściwej komisji bioetycznej dla protokołu.
- [ ] DPIA (RODO art. 35) zatwierdzona z udziałem IOD placówki.
- [ ] Podstawa prawna przetwarzania oraz wzory zgody rodzica i akceptacji dziecka zatwierdzone przez komisję.
- [ ] Rozstrzygnięty status regulacyjny (wyrób medyczny / in-house / poza MDR) i wynikające z niego obowiązki: dokumentacja IEC 62304, zarządzanie ryzykiem ISO 14971, ocena użyteczności IEC 62366-1.
- [ ] Jeśli są funkcje AI/ML: ocena obowiązków z AI Act w brzmieniu z Dz.Urz. UE.
- [ ] Bezpieczeństwo: test penetracyjny, kopie zapasowe, procedura incydentów, rejestr dostępu.
- [ ] Osobne środowisko produkcyjne z oddzielnym repozytorium konfiguracji. To repozytorium nadal nie zawiera danych ani kluczy.
- [ ] Jasna informacja dla rodzin, że aplikacja badawcza nie zastępuje zaleceń zespołu leczącego ani kontaktu z nim.

## Rzeczy wykluczone na każdym etapie bez osobnej decyzji
- Automatyczne dawkowanie lub sugestie dawek insuliny.
- Automatyczne zgłoszenia do służb ratunkowych.
- Prawdziwe SMS/push i prawdziwy GPS.
- Zmiana progów klinicznych poza wartości z cytowanych wytycznych lub protokołu.
