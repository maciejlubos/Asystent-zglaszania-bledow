# 03 – TerminDoc: SMS z błędną godziną wizyty

**Projekt:** TerminDoc · **Klient:** K003 · **Rola:** pracownica recepcji

## Pierwsza wiadomość
> Pacjenci dzwonią, że w SMS-ie mają inną godzinę wizyty niż w systemie.

## Co klient wie
- Placówka: przychodnia przy ul. Lipowej.
- W ciągu ostatnich dni zadzwoniło 4–5 pacjentów.
- W SMS-ie godzina jest o 1 godzinę wcześniejsza niż w grafiku (np. wizyta 10:00, SMS mówi 9:00).
- W panelu recepcji i na koncie pacjenta godzina jest poprawna.
- Problem zauważyli od połowy listopada.
- Dwóch pacjentów przyszło godzinę za wcześnie.
- Oczekiwanie: SMS z tą samą godziną co w systemie.

## Czego klient nie wie
- Czy problem dotyczy też innych placówek.
- Czy przypomnienia e-mail mają poprawną godzinę.

## Oczekiwany wynik
- **Moduł:** Przypomnienia SMS i e-mail (prawdopodobny związek ze zmianą bramki SMS w v5.3 – strefa czasowa)
- **Proponowany priorytet:** Wysoki (dotyczy wielu pacjentów, realne skutki dla przychodni)
- **Do podkreślenia w raporcie:** bot nie pyta o dane pacjentów (PESEL, nazwiska) – wystarczą data i godzina wizyty; zasięg problemu `[brak informacji]`.
