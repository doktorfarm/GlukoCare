# GlukoCare — zasady pracy nad prototypem

- Najpierw uruchom `node tests/smoke.mjs`, sprawdź `worker/index.js` i opisz luki, których testy nie pokrywają. Nie przepisuj projektu od zera.
- To symulacja wyłącznie na danych fikcyjnych. Nie wprowadzaj danych pacjentów, kluczy API, rzeczywistego GPS, wysyłania SMS/push, zgłoszeń do służb ani automatycznego dawkowania. Nie wdrażaj bez osobnej decyzji właściciela.
- Nie utożsamiaj oczekującej dostawy, błędu dostawy, odbioru, przejęcia alertu i kontaktu. Nie przedstawiaj kontaktu jako dowodu udzielenia pomocy. W razie braku kontaktu lub wyniku sprawa zostaje otwarta.
- Spóźniona wiadomość nie może zresetować właściciela. Odróżniaj odczyt stary od świeżego, a chwilową utratę serwera od utraty danych z sensora. Nie modyfikuj zasad klinicznych; czasy na potrzeby demonstracji to tylko parametry demo.
- Zachowaj prosty mobilny interfejs po polsku i czytelne stany dla pacjenta, A, B i fikcyjnego dyżuru. Gdy poprawiasz zachowanie, dodaj test danego przypadku. W podsumowaniu oddziel to, co odtworzono, od tego, czego nie sprawdzono.
