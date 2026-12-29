# Dane do trenowania algorytmów GlukoCare

Stan na 2026-12-15. Raport roboczy, nie porada prawna. Warunki licencji każdego zbioru trzeba przeczytać w całości przed pobraniem do celu innego niż badanie naukowe.

## Najkrótsza odpowiedź

1. **Do wykrywania i przewidywania hipo u dzieci dane już istnieją.** Najlepszy start: zbiory Jaeb Center (PEDAP, DCLP5, T1DEXIP, SENCE, CITY) i zbiór zbiorczy MetaboNet. Mają CGM co 5 min, insulinę z pompy, a część także posiłki i ćwiczenia.
2. **Do części „po alarmie” (kto zareagował, ile minut do glukagonu lub glukozy, gdzie był najbliższy glukagon) publicznych danych praktycznie nie ma.** W PEDAP są 4 epizody ciężkiej hipoglikemii na całe badanie, z godziną podaną jako przedział 3-godzinny. Tę część musimy zebrać sami: najpierw na symulacji, potem w pilotażu lub rejestrze.
3. **Użycie komercyjne nie jest rozstrzygnięte dla żadnego zbioru z danymi dzieci.** Wolne licencje (CC BY 4.0) mają tylko małe zbiory dorosłych. Dla produktu trzeba albo zgody Jaeb/Vivli, albo płatnej licencji (np. Tidepool), albo własnych danych.

## 1. Zbiory publiczne: co sprawdziłem

Kolumna „Pewność”: **P** = sprawdzone w źródle pierwotnym (strona, plik); **W** = z publikacji zbiorczej (MetaboNet lub Glucose-ML), do potwierdzenia u źródła.

### Dzieci i młodzież (najważniejsze dla nas)

| Zbiór | Kto, ilu | CGM | Insulina / posiłki / inne | Dostęp i licencja | Pewność |
|---|---|---|---|---|---|
| **PEDAP** (Control-IQ u małych dzieci, 2021–23) | 2–6 lat, 65 osób z pełnym CGM+insulina (MetaboNet) | Dexcom G6, co 5 min | Bazal i bolusy z pompy Tandem, dziennik posiłków i ćwiczeń, ketony, **formularz ciężkiej hipo** (pomoc osoby trzeciej, karetka, glukagon, SOR), kwestionariusze rodziców | Bezpośredni plik ZIP z public.jaeb.org, bez rejestracji. W paczce i na stronie **brak tekstu licencji**; MetaboNet opisuje to jako „Public by JAEB DUA” | P (pobrałem i przejrzałem paczkę) |
| **DCLP5** (Control-IQ u dzieci, 2019–20) | 100 dzieci, śr. 10,6 lat | Dexcom G6 | Insulina z pompy | Jak wyżej (ZIP, Jaeb) | P (link), W (liczby) |
| **T1DEXIP** (ćwiczenia u młodzieży, 2021–22) | 245 nastolatków, śr. 13,8 lat | Dexcom G6, ok. 10 dni | Insulina, ćwiczenia, posiłki | DOI 10.25934/PR00008429; Jaeb lub Vivli, umowa (DUA) | P (DOI), W (liczby) |
| **SENCE** (CGM u dzieci < 8 lat, 2016–19) | małe dzieci | CGM | Głównie CGM, wstrzykiwacze lub pompy | ZIP z Jaeb | P (link) |
| **CITY** (CGM u nastolatków i młodych dorosłych, 2018–19) | nastolatki i młodzi dorośli | CGM | Głównie CGM | ZIP z Jaeb | P (link) |
| **PSO4** (nocna hipoglikemia u dzieci, 2013–14) | dzieci | starszy CGM | Wstrzymywanie pompy w nocy | ZIP z Jaeb | P (link) |
| **FLAIR** | 113 osób, śr. 19 lat | Guardian 3 | Pompa Medtronic | Jaeb (DUA) | W |
| **IOBP2** (iLet, dorośli i dzieci) | 332 osoby, dorośli i dzieci | Dexcom G6 | Pompa iLet | ZIP z Jaeb | P (link), W (liczby) |
| **Loop Observational** | 845 osób, mediana wieku ok. 27, są dzieci | Dexcom G5/G6, 12 mies. | Algorytm Loop | Jaeb (DUA) | W |

### Dorośli (do uzupełnienia i porównań)

| Zbiór | Kto, ilu | CGM | Co zawiera | Dostęp i licencja | Pewność |
|---|---|---|---|---|---|
| **REPLACE-BG** | 208 dorosłych | Dexcom G4, 6 mies. | CGM, insulina | Jaeb | W |
| **DCLP3** | 112 osób, od 14 lat | Dexcom G6, 6 mies. | Pompa Control-IQ | Jaeb | W |
| **T1DEXI** | ok. 500 dorosłych | Dexcom G6, 4 tyg. | Insulina, posiłki, ćwiczenia | Vivli, DUA. Wykorzystanie ograniczone do zatwierdzonego planu analiz, publikacja zgłaszana Vivli 30 dni wcześniej, zakaz reidentyfikacji. Słowo „komercyjne” w DUA nie pada | P (DUA), W (liczby) |
| **OhioT1DM** | 12 dorosłych, 8 tyg. | Medtronic, co 5 min | Insulina, posiłki, ćwiczenia, sen, opaska | Prośba e-mailem z adresu instytucji; strona mówi tylko o udostępnianiu „badaczom”. Brak tekstu licencji, użycie komercyjne niejasne | P |
| **DiaTrend** | 54 dorosłych, 19–74 lata | Dexcom/Abbott/Medtronic | Pompa, węglowodany | Synapse, kontrolowany dostęp, „do celów badawczych i edukacyjnych” | P |
| **D1NAMO** | 9 osób z T1D + 20 zdrowych | **nie CGM**, rzadkie pomiary | EKG, oddech, zdjęcia posiłków | Zenodo, CC BY-SA 4.0 | P |
| **BrisT1D, AZT1D, HUPA-UCM, T1D-UOM** | 14–23 dorosłych każdy | różne | CGM, insulina | CC BY 4.0 (pozwala na użycie komercyjne z podaniem źródła) | W |

### Zbiory zbiorcze i płatne

- **MetaboNet** (metabo-net.org, 2026): 21 zbiorów, 3135 osób, wiek 1–82 lata, ujednolicony format (parquet). Publicznie po zalogowaniu 13 zbiorów (1895 osób), w tym zbiory Jaeb za ich zgodą. Pozostałe 8 (T1DEXI, T1DEXIP, OhioT1DM, DiaTrend, Tidepool i inne) trzeba wnioskować u źródła. Ogólnej licencji ani zdania o użyciu komercyjnym nie znalazłem. To najszybsza droga do pierwszego modelu. (W; strona metabo-net.org nie dała się odczytać automatycznie.)
- **Tidepool Big Data Donation**: dane przekazane przez użytkowników (ponad 48 tys. osób według wpisu z 2023 r.): CGM, pompa, ustawienia, zdarzenia. **Licencjonowane także firmom** (na liście są m.in. Dexcom, Lilly, Roche), płatnie; dla małych badaczy czasem bezpłatnie. Czy są dzieci, strona nie mówi. To realna droga do danych z prawem do produktu. (P)
- **Symulator UVA/Padova, wersja otwarta simglucose**: licencja MIT, 30 wirtualnych pacjentów (10 dzieci, 10 nastolatków, 10 dorosłych), CGM i pompa. Nie modeluje glukagonu ani podania glukozy ratunkowej, ma tylko insulinę i posiłki. Nadaje się do testów i rozszerzeń, nie do „uczenia na prawdzie”. (P)

## 2. Jakie modele mają sens

Kolejność od najbardziej wykonalnego:

1. **Predykcja hipoglikemii za 30 min (i 60 min)** z CGM, insuliny aktywnej i posiłków. Klasyfikacja „czy w ciągu 30 min spadnie < 70 / < 54 mg/dl” plus regresja wartości. Dane: Jaeb pediatryczne + MetaboNet. Oceniać na osobach, których model nie widział (podział po pacjencie, nie po czasie), osobno dla grup wiekowych 2–6, 7–12, 13–17. Miary: czułość, liczba fałszywych alarmów na dobę, mediana czasu wyprzedzenia. Zbiór dziecięcy ma kilkaset osób, więc najpierw proste modele (regresja logistyczna, gradient boosting na cechach trendu), dopiero potem sieci.
2. **Nocna hipo i hipo po wysiłku**: osobne modele lub cechy, dane z T1DEXIP i PSO4.
3. **Rozróżnienie „sensor przestał działać” od „glukoza naprawdę spada”** (kompresja w nocy, utrata sygnału, odczyt stary). Etykiety można budować z luk i porównań z glukometrem w zbiorach Jaeb. Pasuje do zasad CLAUDE.md o odczycie starym i świeżym.
4. **Ryzyko ciężkiej hipo w najbliższych dniach** (kto z pacjentów kliniki potrzebuje dziś uwagi). Danych z etykietą ciężkiego epizodu jest bardzo mało, więc to raczej reguły kliniczne + metryki CGM niż uczenie maszynowe.
5. **Część „po alarmie”**: tu na razie nie trenować modelu, tylko mierzyć. Najpierw zebrać czasy (patrz niżej), potem ewentualnie przewidywać, kto zdąży najszybciej i gdzie brakuje glukagonu.

Czego nie robić: automatycznego dawkowania (wykluczone w CLAUDE.md) i progów klinicznych zmienianych przez model. Model może podpowiadać ryzyko; progi i decyzja zostają po stronie zasad klinicznych i człowieka.

## 3. Dane „po alarmie”, które trzeba zebrać samemu

Publiczne zbiory kończą się na glukozie i insulinie. Brakuje dokładnie tego, co jest przewagą GlukoCare. Minimalny zapis jednego zdarzenia (kolejne stany są osobne, zgodnie z zasadami projektu):

- czas alarmu i wartość CGM (z oznaczeniem, czy odczyt świeży czy stary);
- czas dostarczenia powiadomienia, odebrania i przejęcia sprawy przez każdą osobę (A, B, dyżur), osobno;
- czas pierwszego kontaktu z dzieckiem lub opiekunem na miejscu;
- czas podania glukozy doustnej lub glukagonu, przez kogo, skąd pochodził glukagon (własny, szkoła, apteczka sieci) i czy był ważny;
- czy wezwano ZRM, czas przyjazdu, czy był SOR lub hospitalizacja;
- wynik: glukoza po 15 i 30 min, powrót do normy, sprawa zamknięta lub otwarta;
- przyczyny opóźnień (brak zasięgu, nikt nie przejął, brak glukagonu).

Kluczowa miara: **czas od alarmu do podania glukozy lub glukagonu** (mediana i 90. percentyl), osobno w dzień i w nocy, w szkole i w domu.

Jak to zebrać, od najtańszego:

1. **Symulacja i ćwiczenia „na sucho”** w obecnym demo (dane fikcyjne): zapis czasów reakcji osób odgrywających role. Pozwala zaprojektować formularz i miary bez zgód. Mieści się w obecnym etapie 0.
2. **Retrospektywny przegląd ciężkich hipo w klinice** (dokumentacja, wywiad z rodzicem): ile minut minęło, kto pomógł, czy był glukagon. Wymaga zgody komisji bioetycznej i IOD (bramka 1–2 w `bramki.md`).
3. **Pilotaż prospektywny** z rodzinami i szkołami: GlukoCare zapisuje czasy automatycznie, a rodzic potwierdza podanie. Wymaga zgód, oceny wyrobu medycznego (MDR reguła 11) i umowy powierzenia danych.
4. **Rejestr** wieloośrodkowy (np. we współpracy z siecią poradni diabetologii dziecięcej): jedyna droga do liczb, na których da się później uczyć model.

## 4. Prawo i regulacje (do potwierdzenia przez prawnika i IOD)

- Model przewidujący hipo, który ma wpływać na decyzje, będzie najpewniej oprogramowaniem wyrobu medycznego (MDR, reguła 11) i systemem AI wysokiego ryzyka w rozumieniu AI Act. To dotyczy produktu, nie samego trenowania w badaniu.
- Dane zdrowotne dzieci to szczególna kategoria danych (RODO art. 9). Zbiory zagraniczne są zanonimizowane, ale umowy zabraniają łączenia ich z innymi danymi w sposób, który mógłby kogoś zidentyfikować.
- W umowach Vivli dawca danych dostaje bezpłatną licencję na wyniki i prawo pierwszeństwa do negocjacji licencji wyłącznej. Przed użyciem T1DEXI/T1DEXIP do produktu trzeba to przeczytać z prawnikiem.

## 5. Proponowane kolejne kroki

1. Pobrać PEDAP i DCLP5 (bez rejestracji) i zbudować prosty model hipo za 30 min jako badanie, bez łączenia z aplikacją.
2. Napisać do Jaeb (i Vivli dla T1DEXIP) z pytaniem o użycie w produkcie komercyjnym; równolegle zapytać Tidepool o wycenę licencji.
3. Zaprojektować formularz zdarzenia „po alarmie” na danych fikcyjnych w demo.
4. Przygotować wniosek do komisji bioetycznej na przegląd retrospektywny ciężkich hipo.

## Źródła

- Jaeb Center, zbiory publiczne: https://public.jaeb.org/datasets/diabetes (sprawdzone 2026-12-15; paczka PEDAP Release 5 z 2025-05-12 pobrana i przejrzana)
- MetaboNet: https://arxiv.org/html/2601.11505v2, https://metabo-net.org
- Glucose-ML: https://arxiv.org/html/2507.14077v1
- Vivli Data Use Agreement v1.4: https://vivli.org/Vivli-Data-Use-Agreement
- T1DEXI / T1DEXIP: https://doi.org/10.25934/PR00008428, https://doi.org/10.25934/PR00008429
- OhioT1DM: https://webpages.charlotte.edu/rbunescu/data/ohiot1dm/OhioT1DM-dataset.html
- DiaTrend: https://pmc.ncbi.nlm.nih.gov/articles/PMC10447420/
- D1NAMO: https://zenodo.org/records/5651217
- simglucose: https://github.com/jxx123/simglucose
- Tidepool Big Data Donation: https://tidepool.org/bigdata

Czego nie sprawdziłem: pełnej treści warunków na metabo-net.org (strona niedostępna dla automatycznego odczytu), umów Synapse dla DiaTrend, licencji Tidepool (brak cennika), liczby dzieci w zbiorach Tidepool, dokładnych liczebności zbiorów oznaczonych „W”.

## Aktualizacja 2026-12-15: pierwszy trening

Na PEDAP i DCLP5 (199 dzieci) wytrenowano badawczy model hipo za 30 min. Kod, metoda, wyniki i ograniczenia: [`research/hipo30/`](../../research/hipo30/README.md).
