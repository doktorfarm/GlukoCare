# GlukoCare • Symulator CGM

Kod demonstracyjnego prototypu GlukoCare, wersja z 5 grudnia 2026:
- fikcyjny strumień CGM, płynny trend, nieaktualne odczyty i eksport demonstracyjny FHIR;
- widoki pacjenta, A, B i fikcyjnego dyżuru; tryb ręczny i scenariusze do pokazu;
- rozdzielone dostarczenie, przejęcie, próba kontaktu oraz wynik;
- testy automatyczne i migracje SQLite.

## Uruchomienie lokalne
Sklonuj repozytorium i otwórz jego folder w terminalu. Do dalszej pracy w Claude Code otwórz ten sam folder. Do uruchomienia demo potrzeba Node.js 24 lub nowszego, bez instalowania pakietów projektu.

```sh
node tests/smoke.mjs
node local.mjs
```

Otwórz http://127.0.0.1:8787. Role można przełączać w kartach tej samej przeglądarki. Serwer wyłącznie lokalny, bez kluczy, kont i dostępu z innych urządzeń. Baza jest w pamięci, więc zatrzymanie procesu usuwa stan demo. Nie wystawiaj lokalnego adaptera do sieci: podstawia on jeden testowy identyfikator tylko po to, aby nie potrzebować logowania w tym pakiecie.

## Pliki
- `worker/index.js`: interfejs, API i stan obiegu.
- `drizzle/`: migracje; zachowaj kolejność istniejących.
- `tests/smoke.mjs`: testy API i logiki widoków.
- `local.mjs`: osobny lokalny adapter HTTP i SQLite.
- `CLAUDE.md`: zakres, reguły bezpieczeństwa i kryteria odbioru.

Pakiet nie zawiera konfiguracji publikacji, danych kont, danych pacjentów ani kluczy. Zmiany lokalne nie aktualizują hostowanego demo. To nie jest narzędzie kliniczne i nie zawiera integracji z prawdziwymi sensorami, dyżurami ani systemami alarmowymi.
