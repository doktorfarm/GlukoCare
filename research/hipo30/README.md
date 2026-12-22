# Hipo za 30 minut: pierwszy trening badawczy

**Tylko badanie.** Nie jest połączone z aplikacją GlukoCare, nie wysyła alarmów, nie podejmuje decyzji klinicznych i nie dawkuje insuliny. Integracja wymaga osobnej decyzji właściciela (patrz `docs/badania/bramki.md`).

## Pytanie

Czy w ciągu najbliższych 30 minut glukoza z CGM spadnie poniżej 70 mg/dl, jeśli teraz jest ≥ 70?

## Dane

- **PEDAP** (dzieci 2–5 lat przy włączeniu, średnio 3,4) i **DCLP5** (6–13 lat, średnio 10,6) z Jaeb Center, pobrane z public.jaeb.org 2026-12-15. Razem 199 dzieci z danymi z pompy Tandem (CGM Dexcom G6 co 5 min, bolusy).
- Dane **nie** są w repozytorium (`.gitignore`). Każdy pobiera je sam ze strony Jaeb.
- Licencja: w paczkach i na stronie nie ma tekstu licencji (szczegóły w `docs/badania/dane-treningowe.md`). Traktujemy to jako użycie badawcze, niekomercyjne. Przed użyciem w produkcie trzeba pisemnej zgody Jaeb.

## Uruchomienie

```
pip install -r requirements.txt
python3 -I prepare.py --pedap "<PEDAP>/Data Files" --dclp5 "<DCLP5>" --out grid.parquet   # ok. 1 min
python3 -I train.py --grid grid.parquet --out out                                         # ok. 4 min, 4 rdzenie
```

## Metoda

- Cechy tylko z przeszłości: obecny CGM, zmiany w 5/15/30/60 min, nachylenie z 30 min, rozrzut i minimum z godziny, uproszczona insulina aktywna z bolusów (liniowo 4 h), pora doby, wiek.
- Porównanie (baseline): reguła z trendu, czyli „prognoza za 30 min = obecna wartość + 6 × nachylenie z 15 min < 70”, podobna do alarmu „niedługo niski” w czytnikach CGM.
- Modele: regresja logistyczna i gradient boosting (scikit-learn).
- **Walidacja po pacjentach**: 5 części, każde dziecko w dokładnie jednej części testowej. Model nigdy nie był oceniany na dziecku, na którym się uczył. Progi alarmu dobierane wyłącznie na danych uczących.
- Dwa punkty pracy: tyle alarmów, ile daje reguła z trendu, oraz o połowę mniej.
- Epizod hipo: pierwszy odczyt < 70 po co najmniej 30 min ≥ 70. Wykryty, jeśli alarm padł 5–30 min przed nim. Alarmy z przerwą 30 min; fałszywy alarm to taki, po którym w 30 min nie było odczytu < 70.

## Wyniki (2026-12-15)

Pełna tabela: [`wyniki-2026-12-15.md`](wyniki-2026-12-15.md), liczby: `metrics-2026-12-15.json`.

| Wszyscy (199 dzieci) | AUROC | Wykryte epizody | Fałszywe alarmy na dobę | Trafne alarmy |
|---|---|---|---|---|
| Trend, pełna liczba alarmów | 0,912 | 95,0% | 5,1 | 20% |
| Gradient boosting, ta sama liczba alarmów | 0,947 | 95,3% | 5,0 | 21% |
| Trend, połowa alarmów | 0,912 | 85,4% | 2,7 | 29% |
| **Gradient boosting, połowa alarmów** | 0,947 | **93,3%** | **2,5** | 34% |

Wniosek: przy tej samej liczbie alarmów co prosta reguła model niewiele zyskuje. Przewaga pojawia się, gdy chcemy mniej alarmów: przy około 2,5 fałszywego alarmu na dobę model wykrywa 93% epizodów, a reguła z trendu 85%. Wyniki są podobne w grupach 2–6, 7–12 i 13+ lat (dla 13+ tylko 24 dzieci).

## Ograniczenia (ważne)

- Wszystkie dzieci miały pompę Tandem z automatycznym podawaniem insuliny (Control-IQ). Nie wiadomo, jak model działa u dzieci na penach lub innych pompach.
- „Epizod” obejmuje także krótkie spadki tuż pod 70. Nie oceniono progu 54 mg/dl (hipo poziomu 2), nocy osobno ani ciężkich epizodów.
- Insulina aktywna jest uproszczona; brak bazy i posiłków w modelu (DCLP5 nie ma węglowodanów w tym pliku).
- Jeden podział losowy, bez przedziałów ufności i bez walidacji zewnętrznej (np. T1DEXIP, polskie dane).
- Liczba fałszywych alarmów to wynik na danych historycznych, nie test z rodzinami.
- Odczyty LOW/HIGH (poza 40–400 mg/dl) usunięte; nie odróżniamy jeszcze awarii sensora od prawdziwego spadku.

## Następne kroki

1. Próg 54 mg/dl, noc osobno, przedziały ufności (bootstrap po pacjentach).
2. Walidacja zewnętrzna na T1DEXIP (wymaga umowy z Vivli/Jaeb) i na danych innych pomp.
3. Kalibracja ryzyka, żeby można było pokazać „ryzyko w %”, a nie tylko alarm tak/nie.
4. Dopiero potem rozmowa o integracji z demo (na danych fikcyjnych).
