# Rejestr źródeł: wytyczne, standardy, przepisy

Stan na **2026-12-06**. Agent `glukocare-badania` aktualizuje ten plik przy każdej funkcji, która z niego korzysta.

Oznaczenia pewności:
- **PT** potwierdzone w pełnym tekście,
- **S** potwierdzone w streszczeniu lub wynikach wyszukiwania, pełny tekst nieotwarty,
- **M** z wiedzy modelu, do sprawdzenia.

Brak nowszej wersji w wyszukiwaniu nie dowodzi, że jej nie ma.

## Wytyczne kliniczne

| Źródło | Co z niego bierzemy | Pewność | Sprawdzono |
|---|---|---|---|
| ISPAD Clinical Practice Consensus Guidelines 2024, *Horm Res Paediatr* 2024;97(6). Rozdział „Diabetes Technologies: Glucose Monitoring”, [PMC11854985](https://pmc.ncbi.nlm.nih.gov/articles/PMC11854985/) | CGM jako zalecana metoda monitorowania. Osoby z CGM potrzebują też dostępu do glukometru. | S | 2026-12-06 |
| ISPAD 2024, rozdział „Glycemic Targets”, [PMC11854972](https://pmc.ncbi.nlm.nih.gov/articles/PMC11854972/), [Karger](https://karger.com/hrp/article/97/6/546/918393) | Cel HbA1c ≤6,5% (48 mmol/mol), gdy da się go bezpiecznie osiągnąć; ≤7,0% (53 mmol/mol) w innych warunkach. TIR i „time in tight range” wśród metryk. | S | 2026-12-06 |
| ISPAD 2022, cele CGM dla osób <25 r.ż., [PMC10107615](https://pmc.ncbi.nlm.nih.gov/articles/10107615/) | TIR 3,9–10 mmol/l >70%; <3,9 <4%; <3,0 <1%; >10 <25%; >13,9 <5%; CV ≤36%; profil 14-dniowy. W wynikach nie widać, by rozdział z 2024 zmienił te progi. | S | 2026-12-06 |
| Międzynarodowy konsensus TIR (Battelino i wsp., *Diabetes Care* 2019;42(8):1593–1603, doi:10.2337/dci19-0028), [PMC6973648](https://pmc.ncbi.nlm.nih.gov/articles/PMC6973648) | Zakresy: hipoglikemia poziomu 2 <54 mg/dl, poziomu 1 54–69; TIR 70–180; hiperglikemia poziomu 1 181–250, poziomu 2 >250 (S); 14 dni noszenia (S). Wymóg ≥70% aktywnego CGM: M, nie potwierdzono w tekście. Nie znaleziono aktualizacji z lat 2025–2026 dla osób <25 r.ż. Używane w `lib/cgm-metrics.mjs`. | S / M | 2026-12-06 |
| AGP (ambulatory glucose profile) w raporcie CGM, zalecany przez konsensus 2019 | Pasma percentyli według pory dnia. Że konsensus zaleca AGP jako standard raportu: M. Szczegóły metody (przedziały, wygładzanie) nie są ustalone w źródle sprawdzonym w tej sesji. W GlukoCare to decyzje własne, opisane w `stack.md`. | M | 2026-12-06 |
| GMI (Bergenstal i wsp., *Diabetes Care* 2018;41(11):2275–2280, doi:10.2337/dc18-1581) | GMI (%) = 3,31 + 0,02392 × średnia glikemia (mg/dl). Wzór potwierdzony tylko w dokumencie wtórnym (plan analizy statystycznej NCT05362058), nie w artykule. Używane w `lib/cgm-metrics.mjs`. | S | 2026-12-06 |
| ADA Standards of Care in Diabetes—2026, *Diabetes Care* 49(Suppl 1), wydane 8.12.2025, [komunikat ADA](https://diabetes.org/newsroom/press-releases/american-diabetes-association-releases-standards-care-diabetes-2026), sekcja 14 (doi 10.2337/dc26-S014) | Sekcja 14 „Children and Adolescents” z akceptacją ISPAD. Rekomendacja 7.15: CGM od rozpoznania u osób na insulinie (poziom A). | S | 2026-12-06 |
| ADA Standards of Care—2027 | Spodziewane około grudnia 2026. W wyszukiwaniu 2026-12-08 nadal nie znaleziono; na stronie ADA widnieje konferencja o aktualizacji standardów 5–7.02.2027. Sprawdzić ponownie. | do sprawdzenia | 2026-12-08 |
| eA1c wg ADAG (Nathan DM i wsp. *Diabetes Care* 2008;31(8):1473–1478, doi:10.2337/dc08-0545) | eAG (mg/dl) = 28,7 × HbA1c − 46,7. Używane w `lib/diabetes-calc.mjs` (odwrócone: HbA1c ze średniej). | M | 2026-12-08 |
| CKD-EPI 2021 bez rasy (Inker LA i wsp. *N Engl J Med* 2021;385:1737–1749), [NKF](https://www.kidney.org/professionals/ckd-epi-creatinine-equation-2021), [NIDDK](https://www.niddk.nih.gov/research-funding/research-programs/kidney-clinical-research-epidemiology/laboratory/glomerular-filtration-rate-equations/adults) | 142 × min(Scr/κ,1)^α × max(Scr/κ,1)^−1,200 × 0,9938^wiek × 1,012 (K); κ 0,7/0,9, α −0,241/−0,302. Tylko ≥18 lat. | S | 2026-12-08 |
| Przyłóżkowy wzór Schwartza (CKiD; Schwartz GJ i wsp. *J Am Soc Nephrol* 2009;20:629–637), [PMC2653687](https://pmc.ncbi.nlm.nih.gov/articles/PMC2653687) | eGFR = 0,413 × wzrost (cm) / kreatynina (mg/dl); wyprowadzony na dzieciach 1–16 lat. | S | 2026-12-08 |
| KDIGO 2024 Clinical Practice Guideline for CKD | Kategorie G (eGFR) i A (UACR <30, 30–300, >300 mg/g) oraz siatka ryzyka. Używane w `kidneyRisk`. | M | 2026-12-08 |
| HOMA1-IR (Matthews DR i wsp. *Diabetologia* 1985;28:412–419) | glukoza (mg/dl) × insulina (µU/ml) / 405; tylko na czczo, bez sensu przy insulinie egzogennej. | M | 2026-12-08 |
| WHO Growth Reference 2007, BMI dla wieku 5–19 lat (de Onis M i wsp. *Bull WHO* 2007;85:660–667) | Tabela LMS skopiowana z [WorldHealthOrganization/anthroplus](https://github.com/WorldHealthOrganization/anthroplus) (`data-raw/growthstandards/bfawho2007.txt`, commit 7cfcdb3) do `lib/who-bmi.mjs`. Interpolacja L, M, S między miesiącami i korekta powyżej \|z\|>3 jak w anthroplus. Wynik zgodny dla 919 z 919 przypadków z zestawu testowego WHO (`survey_who2007_z.csv`). Kategorie: >+2 SD otyłość, >+1 SD nadwaga, <−2 SD szczupłość, <−3 SD ciężka szczupłość (M). | PT (tabela) / M (kategorie) | 2026-12-08 |
| Wymienniki WW i WBT | 1 WW = 10 g węglowodanów przyswajalnych; 1 WBT = 100 kcal z białka i tłuszczu. Konwencja polska; dokumentu PTD 2026 nie otworzono (wyszukiwanie zwróciło tylko omówienia wersji 2023 i 2025). | M | 2026-12-08 |
| ISPAD 2022, rozdział „Diabetic ketoacidosis and hyperglycemic hyperosmolar state” (Glaser N i wsp. *Pediatr Diabetes* 2022;23:835–856, doi:10.1111/pedi.13406) | Wszystkie trzy kryteria biochemiczne DKA: glukoza >11 mmol/l (200 mg/dl); pH żylne <7,3 lub HCO₃⁻ <18 mmol/l; β-hydroksymaślan ≥3 mmol/l (albo ketony w moczu ≥2+). Ciężkość: łagodna pH <7,3 lub HCO₃⁻ <18; umiarkowana pH <7,2 lub <10; ciężka pH <7,1 lub <5. W streszczeniu kryteria mają stopień (C); przy podziale na ciężkość stopnia nie ma. Klucz stopni nie był w przeczytanej części tekstu. Używane w `lib/ebm.mjs` (klasyfikacja na SOR, bez dawek i płynów). | PT | 2026-12-14 |
| Zalecenia ISPED 2024 dotyczące hipoglikemii u dzieci (Zucchini S i wsp. *Front Endocrinol* 2024;15, doi:10.3389/fendo.2024.1387537) | Ciężka hipoglikemia: zdarzenie z zaburzeniem stanu psychicznego lub fizycznego wymagające pomocy innej osoby, bez progu liczbowego; w domu i szkole leczona od razu glukagonem. Dokument włoski, zgodny z ISPAD 2022 i cytujący go; rozdziału ISPAD 2022 o hipoglikemii nie udało się otworzyć (Scribd bez tekstu). Progi poziomów 1 i 2 biorą się z konsensusu 2019 (wiersz wyżej). Używane w `lib/ebm.mjs`. | PT | 2026-12-14 |
| ISPED 2024: po glukagonie (Zucchini S i wsp. *Front Endocrinol* 2024;15:1387537, rozdz. 5 i 7) | Pomiar i węglowodany co 15 minut aż do ustąpienia hipoglikemii; nudności i wymioty częste po glukagonie; w szpitalu glukoza dożylnie, przedłużana przy nawrotach, gdy dziecko nie przyjmuje doustnie; zaburzenia poznawcze zwykle ustępują w ciągu godziny, po ciężkim epizodzie do 36 godzin. Używane w kryteriach ZRM i SOR (`zrmCriteria`, `sorCriteria`). Rozdziałów 8–10 nie przeczytano. | PT | 2026-12-16 |
| ISPED 2024: wysiłek (Zucchini S i wsp. *Front Endocrinol* 2024;15:1387537, rozdz. 4.2 i 6) | Wysiłek zwiększa ryzyko hipoglikemii, zwłaszcza tlenowy, zaraz po wysiłku i 7–12 godzin później; pomiar przed wysiłkiem, węglowodany przed i po, zmniejszenie insuliny według planu. Używane w zaleceniu `exerciseRecommendation` (bez liczb do dawkowania). | PT | 2026-12-16 |
| ISPED 2024: alkohol (Zucchini S i wsp. *Front Endocrinol* 2024;15:1387537, rozdz. 4.1 i 3.1) | Glikemia spada głównie 8–12 godzin po alkoholu, ryzyko większe we śnie; najlepsza ochrona to świadomość tego działania, zwłaszcza bez węglowodanów; w rejestrze DPV więcej ciężkich hipoglikemii. Mało badań. Tekst nie mówi o słabszym działaniu glukagonu po alkoholu. Używane w `contextRecommendations`. | PT | 2026-12-16 |
| ISPED 2024: szkoła (Zucchini S i wsp. *Front Endocrinol* 2024;15:1387537, rozdz. 5.5 i 5.2) | Szkolenie personelu szkoły; szkolny plan cukrzycy określa objawy i wartości, przy których personel działa i podaje glukagon; glukometr w szkolnym zestawie. Używane w `contextRecommendations`. | PT | 2026-12-16 |
| ISPAD 2022: hipoglikemia (Abraham MB i wsp., [wersja francuska na ispad.org](https://www.ispad.org/asset/7CAE9940-B0FE-496C-966A87FFB196320F), rozdz. 1–7) | Czynniki wyzwalające: nadmiar insuliny, posiłek, wysiłek, sen, u nastolatków alkohol; pomiar z palca, gdy odczyt czujnika nie pasuje do obrazu klinicznego; glukometr zawsze dostępny; glukagon dostępny i opiekunowie przeszkoleni. Rozdziały 8–11 nieprzeczytane. Używane w `contextRecommendations`. | PT | 2026-12-16 |
| Kryteria pozostawienia po hipoglikemii (NASEMSO National Model EMS Clinical Guidelines 2017, za: [przegląd NAEMSP 2018](https://naemsp.org/2018-6-30-can-you-leave-them-be-a-review-of-the-recommendations-of-hypoglycemia-treat-and-release-protocols/); [kurs NAEMSP 2025](https://naemsp.org/wp-content/uploads/2025/07/2025_22_Diabetic-Emergencies.pdf)) | Wszystkie warunki naraz: prawidłowa świadomość, glikemia kontrolna powyżej progu, posiłek, dorosły zostaje, brak drgawek i innych objawów, znana przyczyna, prawidłowe parametry. Tylko dorośli; dla dzieci kryteriów brak. Próg 80 mg/dl z protokołu nie jest używany; kod porównuje z progiem ATTD <70 mg/dl. Dokumentu NASEMSO nie otwarto. | S | 2026-12-16 |
| Konsensus 2025, *Diabetes Technol Ther*: CGM w stadium 2 T1D u dzieci | Czas >140 mg/dl jako możliwy marker progresji. Dotyczy badań przesiewowych, nie leczenia. | S | 2026-12-06 |

## Standardy wymiany danych

| Źródło | Znaczenie | Pewność | Sprawdzono |
|---|---|---|---|
| [HL7 FHIR Continuous Glucose Monitoring IG 1.0.0 (STU1), FHIR R4](https://hl7.org/fhir/uv/cgm/) | Profile surowych odczytów (mg/dl i mmol/l) oraz podsumowań: TIR, GMI, CV, dni noszenia, % aktywności sensora, raport PDF. Operacja `$submit-cgm-bundle`, autoryzacja zwykle przez SMART on FHIR. Docelowy format eksportu w GlukoCare. Kody LOINC i identyfikatory profili w `worker/index.js` skopiowano ze źródła IG (github.com/HL7/cgm, `input/fsh/profiles.fsh`, wersja 1.0.0, FHIR 4.0.1). **Uwaga:** w źródle IG przy kodach dla „very low” (104642-4) i „low” (104641-6) komentarze mówią odwrotnie („level 1” i „level 2”). Używamy przypisania z IG, ale przed eksportem do badania trzeba je sprawdzić w LOINC. | PT (źródło IG) | 2026-12-06 |
| gematik HDDT IG 0.1.0 (ballot) | Niemiecki przykład wykorzystania profili CGM HL7 w programie chorób przewlekłych. Wzorzec, nie wymóg w PL. | S | 2026-12-06 |

## Przepisy (UE i Polska)

| Źródło | Znaczenie dla projektu | Pewność | Sprawdzono |
|---|---|---|---|
| MDR 2017/745: reguła 11 (oprogramowanie), art. 5 ust. 5 (wyroby wytwarzane i używane w tej samej placówce) | Oprogramowanie generujące alerty glikemiczne do decyzji klinicznych najpewniej jest wyrobem medycznym (klasa co najmniej IIa). Wyjątek „in-house” ma własne warunki. Rozstrzyga regulatory/prawnik, nie agent. | M | 2026-12-06 |
| Propozycja Komisji z grudnia 2025: zmiana MDR/IVDR | Może zmienić ścieżkę dla oprogramowania. Status legislacyjny do sprawdzenia. | S | 2026-12-06 |
| AI Act 2024/1689 + porozumienie polityczne w sprawie „Digital Omnibus” (7.05.2026) | Dotyczy tylko funkcji opartych na AI/ML. Dla wyrobów z załącznika I wymogi wysokiego ryzyka przesunięte z 2.08.2027 na 2.08.2028, według [Taylor Wessing](https://www.taylorwessing.com/de/global-data-hub/2026/the-digital-omnibus-proposal/gdh---the-digital-omnibus-changes-to-the-ai-act) i [MedTech Europe](https://www.medtecheurope.org/?p=19055). Potwierdzić w Dz.Urz. UE. | S | 2026-12-06 |
| EHDS, rozporządzenie (UE) 2025/327, w mocy od 26.03.2025 | Wtórne wykorzystanie danych do badań: rozdział IV stosowany od 2029 według jednego źródła, inne podaje 2031. Na razie bez wpływu na prototyp. | S | 2026-12-06 |
| RODO art. 9 i art. 35 (DPIA), art. 89 (badania naukowe) | Dane o zdrowiu dzieci to szczególna kategoria danych. DPIA jest wymagana przed przetwarzaniem prawdziwych danych. | M | 2026-12-06 |
| Ustawa z 9.03.2023 o badaniach klinicznych produktów leczniczych (Dz.U. 2023 poz. 605) | Dotyczy leków. Dla badania z udziałem aplikacji ścieżkę (badanie wyrobu, eksperyment medyczny, badanie obserwacyjne) ustala komisja bioetyczna lub prawnik. Nie znaleziono źródła klasyfikującego badania obserwacyjne. | S | 2026-12-06 |
| Komisje bioetyczne: rozporządzenie Dz.U. 2024 poz. 1699 oraz rozporządzenie MZ z 20.11.2026 zmieniające regulamin Naczelnej Komisji Bioetycznej | Właściwa komisja i skład. Treści zmiany z 2026 nie otwarto. | S | 2026-12-06 |
| Normy: IEC 62304 (cykl życia oprogramowania), ISO 14971 (ryzyko), IEC 62366-1 (użyteczność), IEC 82304-1 | Punkt odniesienia dla dokumentacji, gdy projekt wyjdzie poza prototyp. | M | 2026-12-06 |

## Wyszukiwania bez wyniku (2026-12-08)
- Strony WHO (who.int, cdn.who.int): blokowane przez proxy sesji. Tabelę LMS pobrano z repozytorium WHO na GitHubie.
- PTD, zalecenia 2026: wyszukiwanie nie zwróciło treści dokumentu.
- ADA Standards of Care 2027: nadal nie znaleziono.

## Wyszukiwania bez wyniku (2026-12-06)
- Pełne teksty PMC (konsensus 2019, GMI 2018): host niedostępny z sesji, więc nie otwarto; do potwierdzenia przez osobę z dostępem.
- Aktualizacja konsensusu ATTD TIR na lata 2025–2026 dla osób <25 r.ż.: nie znaleziono.
- ADA Standards of Care 2027: nie znaleziono, prawdopodobnie jeszcze nie wydane.
- Polskie przepisy o klasyfikacji badań nieinterwencyjnych z użyciem aplikacji: nie znaleziono.
